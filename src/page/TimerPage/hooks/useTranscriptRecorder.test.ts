import { act, renderHook } from '@testing-library/react';
import useMultiDeviceTranscriber from './useMultiDeviceTranscriber';
import useTranscriptRecorder from './useTranscriptRecorder';

vi.mock('./useMultiDeviceTranscriber', () => ({ default: vi.fn() }));

const multiDevice = {
  isSupported: true,
  isEnabled: false,
  isStarting: false,
  isListening: false,
  pendingCount: 1,
  failedCount: 0,
  error: null,
  session: null as { sessionKey: string; joinCode: string } | null,
  enable: vi.fn(async () => {}),
  disable: vi.fn(),
  discard: vi.fn(),
};

const params = {
  tableId: 7,
  timeBoxIndex: 0,
  team: null,
  isRunning: true,
  lang: 'ko-KR',
  getSegmentVersion: () => 7,
};

// 끝나지 않은 시작 응답이 다음 테스트로 넘어가지 않게 한다.
afterEach(() => {
  multiDevice.enable.mockReset();
  multiDevice.enable.mockImplementation(async () => {});
});

describe('다기기 녹음 기록 훅', () => {
  beforeEach(() => {
    vi.mocked(useMultiDeviceTranscriber).mockReturnValue({ ...multiDevice });
    multiDevice.enable.mockClear();
    multiDevice.disable.mockClear();
    multiDevice.discard.mockClear();
  });

  it('공유 이벤트 version을 다기기 녹음에 넘긴다', () => {
    renderHook(() => useTranscriptRecorder(params));

    const passed = vi.mocked(useMultiDeviceTranscriber).mock.lastCall![0];
    expect(passed.getSegmentVersion()).toBe(7);
  });

  it('켜면 다기기 녹음을 켜고 그 상태와 녹음 세션을 보여준다', async () => {
    const { result, rerender } = renderHook(() =>
      useTranscriptRecorder(params),
    );

    await act(() => result.current.enable());
    vi.mocked(useMultiDeviceTranscriber).mockReturnValue({
      ...multiDevice,
      isEnabled: true,
      session: { sessionKey: 'session-1', joinCode: 'join' },
    });
    rerender();

    expect(multiDevice.enable).toHaveBeenCalledWith('ko-KR');
    expect(result.current).toMatchObject({
      isEnabled: true,
      pendingCount: 1,
      failedCount: 0,
    });
    expect(result.current.multiDeviceSession).toEqual({
      sessionKey: 'session-1',
      joinCode: 'join',
    });
  });

  it('끄면 끝낸 세션의 참가 정보를 돌려준다', async () => {
    const closed = { sessionKey: 'session-1', joinCode: 'join' };
    multiDevice.disable.mockReturnValueOnce(closed);
    const { result } = renderHook(() => useTranscriptRecorder(params));
    await act(() => result.current.enable());

    let returned: unknown;
    act(() => {
      returned = result.current.disable();
    });

    expect(returned).toEqual(closed);
  });

  it('시작 대기 중에 끄면 대기를 풀고, 늦게 끝난 이전 시작이 새 시작의 대기를 지우지 않는다', async () => {
    const starts: (() => void)[] = [];
    const pendingStart = () =>
      new Promise<void>((resolve) => starts.push(resolve));
    multiDevice.enable
      .mockImplementationOnce(pendingStart)
      .mockImplementationOnce(pendingStart);
    const { result } = renderHook(() => useTranscriptRecorder(params));

    let first!: Promise<void>;
    act(() => {
      first = result.current.enable();
    });
    expect(result.current.isPending).toBe(true);

    act(() => {
      result.current.disable();
    });
    expect(result.current.isPending).toBe(false);

    act(() => {
      void result.current.enable();
    });
    expect(multiDevice.enable).toHaveBeenCalledTimes(2);
    await act(async () => {
      starts[0]();
      await first;
    });
    expect(result.current.isPending).toBe(true);
  });

  it('테이블이 바뀌면 녹음을 버린다', () => {
    const { rerender } = renderHook(
      ({ tableId }) => useTranscriptRecorder({ ...params, tableId }),
      { initialProps: { tableId: 7 } },
    );

    rerender({ tableId: 8 });

    expect(multiDevice.discard).toHaveBeenCalledTimes(1);
  });
});

it('UI 언어를 바꿔도 최초 기록 언어를 유지한다', async () => {
  vi.mocked(useMultiDeviceTranscriber).mockReturnValue({ ...multiDevice });
  const { result, rerender } = renderHook(
    ({ lang }) => useTranscriptRecorder({ ...params, lang }),
    { initialProps: { lang: 'ko-KR' } },
  );
  await act(async () => {
    await result.current.enable();
  });
  rerender({ lang: 'en-US' });
  expect(vi.mocked(useMultiDeviceTranscriber).mock.lastCall?.[0].lang).toBe(
    'ko-KR',
  );
  await act(() => result.current.enable());
  expect(multiDevice.enable).toHaveBeenLastCalledWith('ko-KR');
});
