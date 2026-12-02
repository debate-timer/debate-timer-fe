import { DEFAULT_TIMER_CONTROL_SETTINGS } from '../types/timerControl';
import {
  readGuestSettings,
  saveGuestSettings,
  SettingsController,
  type SettingsValues,
} from './settingsController';

function createMemoryStorage() {
  const store = new Map<string, string>();

  return {
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
    removeItem(key: string) {
      store.delete(key);
    },
    clear() {
      store.clear();
    },
  };
}

describe('전역 설정 저장', () => {
  it('초기 스냅샷에 타이머 조작부 기본값을 포함한다', () => {
    const controller = new SettingsController(vi.fn());

    expect(controller.getSnapshot()).toEqual({
      language: null,
      volume: 0.5,
      timerControl: { layout: 'DOCK', autoHide: false, hideDelay: 3 },
      status: 'saved',
    });

    controller.dispose();
  });

  it('직접 변경한 필드만 저장하고 서버 응답을 적용한다', async () => {
    const save = vi.fn().mockResolvedValue({
      language: null,
      volume: 0.7,
      timerControl: DEFAULT_TIMER_CONTROL_SETTINGS,
    });
    const controller = new SettingsController(save);
    controller.change({ volume: 0.7 });
    await controller.flush();
    expect(save).toHaveBeenCalledWith({ volume: 0.7 });
    expect(controller.getSnapshot().volume).toBe(0.7);
    controller.dispose();
  });

  it('실패하면 적용값과 미저장 변경을 유지하고 수동으로 재시도한다', async () => {
    const save = vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue({
        language: 'en',
        volume: 0.5,
        timerControl: DEFAULT_TIMER_CONTROL_SETTINGS,
      });
    const controller = new SettingsController(save);
    controller.change({ language: 'en' });
    expect(await controller.flush()).toBe(false);
    expect(controller.getSnapshot().language).toBe('en');
    expect(controller.getSnapshot().status).toBe('error');
    expect(await controller.retry()).toBe(true);
    controller.dispose();
  });

  it('늦은 조회가 직접 선택을 덮어쓰지 않는다', () => {
    const controller = new SettingsController(vi.fn());
    controller.change({ volume: 0.9 });
    controller.load({
      language: 'ko',
      volume: 0.2,
      timerControl: DEFAULT_TIMER_CONTROL_SETTINGS,
    });
    expect(controller.getSnapshot().volume).toBe(0.9);
    controller.dispose();
  });

  it('늦은 조회 응답에서 직접 선택한 타이머 조작부 필드만 유지하고 나머지는 서버값을 반영한다', () => {
    const controller = new SettingsController(vi.fn());
    controller.change({ timerControl: { autoHide: true } });
    controller.load({
      language: 'ko',
      volume: 0.2,
      timerControl: { layout: 'CLASSIC', autoHide: false, hideDelay: 5 },
    });

    expect(controller.getSnapshot()).toEqual({
      language: 'ko',
      volume: 0.2,
      timerControl: { layout: 'CLASSIC', autoHide: true, hideDelay: 5 },
      status: 'pending',
    });

    controller.dispose();
  });

  it('500ms 디바운스 동안 중첩 타이머 조작부 변경을 병합해 함께 저장한다', async () => {
    vi.useFakeTimers();
    const save = vi.fn().mockResolvedValue({
      language: null,
      volume: 0.5,
      timerControl: { layout: 'CLASSIC', autoHide: true, hideDelay: 3 },
    });
    const controller = new SettingsController(save);

    try {
      controller.change({ timerControl: { layout: 'CLASSIC' } });
      await vi.advanceTimersByTimeAsync(200);
      controller.change({ timerControl: { autoHide: true } });
      await vi.advanceTimersByTimeAsync(499);
      expect(save).not.toHaveBeenCalled();

      await vi.advanceTimersByTimeAsync(1);
      expect(save).toHaveBeenCalledTimes(1);
      expect(save).toHaveBeenCalledWith({
        timerControl: { layout: 'CLASSIC', autoHide: true },
      });
    } finally {
      controller.dispose();
      vi.useRealTimers();
    }
  });

  it('연속 변경은 직렬로 최신값을 저장한다', async () => {
    let finish!: (value: SettingsValues) => void;
    const save = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            finish = resolve;
          }),
      )
      .mockResolvedValue({
        language: null,
        volume: 0.9,
        timerControl: DEFAULT_TIMER_CONTROL_SETTINGS,
      });
    const controller = new SettingsController(save);
    controller.change({ volume: 0.2 });
    const done = controller.flush();
    controller.change({ volume: 0.9 });
    expect(save).toHaveBeenCalledTimes(1);
    finish({
      language: null,
      volume: 0.2,
      timerControl: DEFAULT_TIMER_CONTROL_SETTINGS,
    });
    await done;
    expect(save).toHaveBeenLastCalledWith({ volume: 0.9 });
    expect(controller.getSnapshot().volume).toBe(0.9);
    controller.dispose();
  });

  it('직렬 저장 중 추가된 중첩 타이머 조작부 변경을 첫 응답이 덮어쓰지 않고 다음 요청으로 보낸다', async () => {
    let finishFirst!: (value: SettingsValues) => void;
    let finishSecond!: (value: SettingsValues) => void;
    const save = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            finishFirst = resolve;
          }),
      )
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            finishSecond = resolve;
          }),
      );
    const controller = new SettingsController(save);
    controller.change({ timerControl: { layout: 'DOCK' } });
    const done = controller.flush();
    controller.change({ timerControl: { hideDelay: 5 } });

    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenNthCalledWith(1, {
      timerControl: { layout: 'DOCK' },
    });

    finishFirst({
      language: null,
      volume: 0.5,
      timerControl: { layout: 'DOCK', autoHide: false, hideDelay: 3 },
    });
    await vi.waitFor(() => {
      expect(save).toHaveBeenCalledTimes(2);
    });

    expect(save).toHaveBeenNthCalledWith(2, {
      timerControl: { hideDelay: 5 },
    });
    expect(controller.getSnapshot().timerControl).toEqual({
      layout: 'DOCK',
      autoHide: false,
      hideDelay: 5,
    });

    finishSecond({
      language: null,
      volume: 0.5,
      timerControl: { layout: 'DOCK', autoHide: false, hideDelay: 5 },
    });
    await done;

    expect(controller.getSnapshot().timerControl).toEqual({
      layout: 'DOCK',
      autoHide: false,
      hideDelay: 5,
    });
    expect(controller.getSnapshot().status).toBe('saved');

    controller.dispose();
  });

  it('폐기된 계정의 응답은 적용하지 않는다', async () => {
    let finish!: (value: SettingsValues) => void;
    const controller = new SettingsController(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    controller.change({ volume: 0.2 });
    const done = controller.flush();
    controller.dispose();
    finish({
      language: null,
      volume: 0.1,
      timerControl: DEFAULT_TIMER_CONTROL_SETTINGS,
    });
    expect(await done).toBe(false);
    expect(controller.getSnapshot().volume).toBe(0.2);
  });

  it('직접 선택 없는 늦은 조회를 적용한다', () => {
    const controller = new SettingsController(vi.fn());
    controller.load({
      language: 'en',
      volume: 0.2,
      timerControl: DEFAULT_TIMER_CONTROL_SETTINGS,
    });
    expect(controller.getSnapshot().language).toBe('en');
    expect(controller.hasDirectLanguage()).toBe(false);
    controller.dispose();
  });

  it('500ms로 묶고 실패 후 자동 반복 없이 다음 직접 변경 때 재시도한다', async () => {
    vi.useFakeTimers();
    const save = vi.fn().mockRejectedValue(new Error('offline'));
    const controller = new SettingsController(save);
    try {
      controller.change({ volume: 0.1 });
      await vi.advanceTimersByTimeAsync(300);
      controller.change({ volume: 0.7 });
      await vi.advanceTimersByTimeAsync(499);
      expect(save).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1);
      expect(save).toHaveBeenCalledWith({ volume: 0.7 });
      await vi.advanceTimersByTimeAsync(2000);
      expect(save).toHaveBeenCalledTimes(1);
      controller.change({ volume: 0.9 });
      await vi.advanceTimersByTimeAsync(500);
      expect(save).toHaveBeenCalledTimes(2);
      expect(save).toHaveBeenLastCalledWith({ volume: 0.9 });
      expect(controller.getSnapshot().status).toBe('error');
    } finally {
      controller.dispose();
      vi.useRealTimers();
    }
  });

  it('타이머 조작부 저장 실패 후 자동 반복 없이 다음 직접 변경과 병합해 재시도한다', async () => {
    vi.useFakeTimers();
    const save = vi.fn().mockRejectedValue(new Error('offline'));
    const controller = new SettingsController(save);

    try {
      controller.change({ timerControl: { layout: 'CLASSIC' } });
      await vi.advanceTimersByTimeAsync(500);
      expect(save).toHaveBeenCalledTimes(1);
      expect(save).toHaveBeenLastCalledWith({
        timerControl: { layout: 'CLASSIC' },
      });
      expect(controller.getSnapshot().status).toBe('error');

      await vi.advanceTimersByTimeAsync(2000);
      expect(save).toHaveBeenCalledTimes(1);

      controller.change({ timerControl: { autoHide: true } });
      await vi.advanceTimersByTimeAsync(500);
      expect(save).toHaveBeenCalledTimes(2);
      expect(save).toHaveBeenLastCalledWith({
        timerControl: { layout: 'CLASSIC', autoHide: true },
      });
      expect(controller.getSnapshot().status).toBe('error');
    } finally {
      controller.dispose();
      vi.useRealTimers();
    }
  });

  it('로그아웃 직전에는 진행 중 요청을 기다리지 않고 최신 미저장 필드를 발행한다', () => {
    const save = vi.fn(() => new Promise<never>(() => {}));
    const issue = vi.fn(() => new Promise<never>(() => {}));
    const controller = new SettingsController(save, issue);
    controller.change({ volume: 0.2 });
    void controller.flush();
    controller.change({ language: 'en', volume: 0.9 });
    controller.issueBeforeLogout();
    expect(issue).toHaveBeenCalledWith({ language: 'en', volume: 0.9 });
    controller.dispose();
  });

  it('로그아웃 직전에는 진행 중 요청과 미저장 중첩 타이머 조작부 변경을 병합해 발행한다', () => {
    const save = vi.fn(() => new Promise<never>(() => {}));
    const issue = vi.fn(() => new Promise<never>(() => {}));
    const controller = new SettingsController(save, issue);

    controller.change({ timerControl: { layout: 'DOCK', hideDelay: 2 } });
    void controller.flush();
    controller.change({ timerControl: { autoHide: true, hideDelay: 5 } });
    controller.issueBeforeLogout();

    expect(issue).toHaveBeenCalledWith({
      timerControl: { layout: 'DOCK', autoHide: true, hideDelay: 5 },
    });

    controller.dispose();
  });

  it('로그아웃 직전 발행 실패는 처리되지 않은 거절로 전파하지 않는다', async () => {
    const issue = vi.fn().mockRejectedValue(new Error('offline'));
    const controller = new SettingsController(issue, issue);
    controller.change({ volume: 0.8 });
    await controller.flush();
    controller.issueBeforeLogout();
    expect(issue).toHaveBeenCalledTimes(2);
    await Promise.resolve();
    controller.dispose();
  });

  it('미변경 기본값은 로그아웃 직전에 발행하지 않는다', () => {
    const save = vi.fn();
    const controller = new SettingsController(save, save);
    controller.issueBeforeLogout();
    expect(save).not.toHaveBeenCalled();
    controller.dispose();
  });

  it('잘못되었거나 빈 변경은 스냅샷과 상태 및 저장 타이머를 바꾸지 않고 무시한다', async () => {
    vi.useFakeTimers();
    const save = vi.fn();
    const listener = vi.fn();
    const controller = new SettingsController(save);
    controller.subscribe(listener);

    try {
      const initialSnapshot = controller.getSnapshot();

      controller.change({});
      controller.change({ timerControl: {} });
      controller.change({ timerControl: { hideDelay: 6 as never } });
      controller.change({
        timerControl: { layout: 'CLASSIC', hideDelay: 0 as never },
      });

      await vi.advanceTimersByTimeAsync(1000);

      expect(controller.getSnapshot()).toBe(initialSnapshot);
      expect(controller.getSnapshot().status).toBe('saved');
      expect(listener).not.toHaveBeenCalled();
      expect(save).not.toHaveBeenCalled();
    } finally {
      controller.dispose();
      vi.useRealTimers();
    }
  });

  it('autoHide를 true에서 false로 전환해도 false 값이 누락되지 않고 저장한다', async () => {
    const save = vi
      .fn()
      .mockResolvedValueOnce({
        language: null,
        volume: 0.5,
        timerControl: { layout: 'DOCK', autoHide: true, hideDelay: 3 },
      })
      .mockResolvedValueOnce({
        language: null,
        volume: 0.5,
        timerControl: { layout: 'DOCK', autoHide: false, hideDelay: 3 },
      });
    const controller = new SettingsController(save);

    controller.change({ timerControl: { autoHide: true } });
    await controller.flush();

    controller.change({ timerControl: { autoHide: false } });
    await controller.flush();

    expect(save).toHaveBeenNthCalledWith(2, {
      timerControl: { autoHide: false },
    });
    expect(controller.getSnapshot().timerControl.autoHide).toBe(false);

    controller.dispose();
  });
});

describe('비회원 localStorage 설정 저장소', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('저장된 값이 없거나 유효하지 않으면 타이머 조작부 기본값을 반환한다', () => {
    const storage = createMemoryStorage();
    vi.stubGlobal('localStorage', storage);

    storage.setItem('guest-settings-timer-control-layout', 'INVALID');
    storage.setItem('guest-settings-timer-control-auto-hide', 'yes');
    storage.setItem('guest-settings-timer-control-hide-delay', '9');

    expect(readGuestSettings()).toEqual({
      language: null,
      volume: 0.5,
      timerControl: { layout: 'DOCK', autoHide: false, hideDelay: 3 },
    });
  });

  it('변경된 언어, 음량, 타이머 조작부 필드를 저장하고 읽은 설정을 반환한다', async () => {
    const storage = createMemoryStorage();
    vi.stubGlobal('localStorage', storage);

    const saved = await saveGuestSettings({
      language: 'en',
      volume: 0.8,
      timerControl: { layout: 'CLASSIC', autoHide: true, hideDelay: 5 },
    });

    expect(saved).toEqual({
      language: 'en',
      volume: 0.8,
      timerControl: { layout: 'CLASSIC', autoHide: true, hideDelay: 5 },
    });
    expect(storage.getItem('guest-settings-timer-control-layout')).toBe(
      'CLASSIC',
    );
    expect(storage.getItem('guest-settings-timer-control-auto-hide')).toBe(
      'true',
    );
    expect(storage.getItem('guest-settings-timer-control-hide-delay')).toBe(
      '5',
    );
  });
});
