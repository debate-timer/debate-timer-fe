import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import useTimeoutTimer, { UseTimeoutTimerOptions } from './useTimeoutTimer';

describe('작전 시간 타이머 훅', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-03T12:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('초기 상태는 0초 정지 상태이며 0초일 때는 startTimer를 호출해도 실행되지 않는다', () => {
    const baselineTimers = vi.getTimerCount();
    const { result } = renderHook(() => useTimeoutTimer());

    expect(result.current.timer).toBe(0);
    expect(result.current.isRunning).toBe(false);

    act(() => {
      result.current.startTimer();
    });

    expect(result.current.timer).toBe(0);
    expect(result.current.isRunning).toBe(false);
    expect(vi.getTimerCount()).toBe(baselineTimers);
  });

  it.each([
    { initialSeconds: 45.9, expected: 45 },
    { initialSeconds: 0, expected: 0 },
    { initialSeconds: -10, expected: 0 },
    { initialSeconds: Number.NaN, expected: 0 },
    { initialSeconds: Number.POSITIVE_INFINITY, expected: 0 },
  ])(
    '초기 옵션 initialSeconds($initialSeconds)를 0 이상의 정수로 정규화한다',
    ({ initialSeconds, expected }) => {
      const { result } = renderHook(() => useTimeoutTimer({ initialSeconds }));

      expect(result.current.timer).toBe(expected);
      expect(result.current.isRunning).toBe(false);
    },
  );

  it('시간을 추가한 뒤 시작하면 실제 시각 기준으로 감소하고 0초에 도달하면 음수로 내려가지 않고 자동 정지한다', () => {
    const { result } = renderHook(() => useTimeoutTimer());

    act(() => {
      result.current.adjustTime(5);
    });
    expect(result.current.timer).toBe(5);
    expect(result.current.isRunning).toBe(false);

    act(() => {
      result.current.startTimer();
    });
    expect(result.current.isRunning).toBe(true);

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current.timer).toBe(4);
    expect(result.current.isRunning).toBe(true);

    // 백그라운드 지연 등으로 실제 시각이 크게 흘러도 다음 틱에서 실제 남은 초로 보정한다
    vi.setSystemTime(new Date('2026-12-03T12:00:04Z'));
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(result.current.timer).toBe(1);

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current.timer).toBe(0);
    expect(result.current.isRunning).toBe(false);

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(result.current.timer).toBe(0);
    expect(result.current.isRunning).toBe(false);
  });

  it('실행 중 adjustTime으로 시간을 가감해도 인터벌 틱에서 이전 목표 시각으로 되돌아가지 않는다', () => {
    const { result } = renderHook(() =>
      useTimeoutTimer({ initialSeconds: 10 }),
    );

    act(() => {
      result.current.startTimer();
    });
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(result.current.timer).toBe(7);

    act(() => {
      result.current.adjustTime(30);
    });
    expect(result.current.timer).toBe(37);
    expect(result.current.isRunning).toBe(true);

    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(result.current.timer).toBe(37);

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current.timer).toBe(36);

    act(() => {
      result.current.adjustTime(-10);
    });
    expect(result.current.timer).toBe(26);

    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(result.current.timer).toBe(26);

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current.timer).toBe(25);
  });

  it('실행 중 음수 차감으로 0초 이하가 되면 0초로 고정되고 즉시 정지한다', () => {
    const baselineTimers = vi.getTimerCount();
    const { result } = renderHook(() =>
      useTimeoutTimer({ initialSeconds: 10 }),
    );

    act(() => {
      result.current.startTimer();
    });
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(result.current.timer).toBe(8);

    act(() => {
      result.current.adjustTime(-30);
    });
    expect(result.current.timer).toBe(0);
    expect(result.current.isRunning).toBe(false);
    expect(vi.getTimerCount()).toBe(baselineTimers);

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(result.current.timer).toBe(0);
    expect(result.current.isRunning).toBe(false);
  });

  it('정지 상태에서도 시간 가감과 일시정지가 정상 동작하며 하한은 0초다', () => {
    const { result } = renderHook(() =>
      useTimeoutTimer({ initialSeconds: 10 }),
    );

    act(() => {
      result.current.startTimer();
      vi.advanceTimersByTime(2000);
    });
    expect(result.current.timer).toBe(8);

    act(() => {
      result.current.pauseTimer();
    });
    expect(result.current.isRunning).toBe(false);
    expect(result.current.timer).toBe(8);

    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(result.current.timer).toBe(8);

    act(() => {
      result.current.adjustTime(-30);
    });
    expect(result.current.timer).toBe(0);
  });

  it('인터벌 틱이 지연된 상태에서 일시정지하면 실제 남은 시간으로 동기화되고 재개 시 지연 시간이 다시 더해지지 않는다', () => {
    const { result } = renderHook(() =>
      useTimeoutTimer({ initialSeconds: 10 }),
    );

    act(() => {
      result.current.startTimer();
    });
    expect(result.current.timer).toBe(10);
    expect(result.current.isRunning).toBe(true);

    // 인터벌 틱 없이 시스템 시각만 3.5초 경과한 상태(실제 남은 시간 6.5초 -> 표시 7초)
    vi.setSystemTime(new Date('2026-12-03T12:00:03.500Z'));

    act(() => {
      result.current.pauseTimer();
    });
    expect(result.current.isRunning).toBe(false);
    expect(result.current.timer).toBe(7);

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(result.current.timer).toBe(7);

    act(() => {
      result.current.startTimer();
    });
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current.timer).toBe(6);
    expect(result.current.isRunning).toBe(true);
  });

  it('실행 중 소수 초 시점에 시간을 조정해도 오차가 누적되지 않고 조정된 목표 시각이 현재 이하이면 0초로 정지한다', () => {
    const baselineTimers = vi.getTimerCount();
    const { result } = renderHook(() =>
      useTimeoutTimer({ initialSeconds: 60 }),
    );

    act(() => {
      result.current.startTimer();
    });
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(result.current.timer).toBe(60);

    // 0.5초 경과 시점에 +30초 조정 시 목표 시각은 90.5초가 아니라 90초여야 한다
    act(() => {
      result.current.adjustTime(30);
    });
    expect(result.current.timer).toBe(90);
    expect(result.current.isRunning).toBe(true);

    // 0.5초 더 경과하면(총 1초) 남은 시간은 89초가 된다
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(result.current.timer).toBe(89);

    // 89초 더 경과하면(총 90초) 정확히 0초로 정지한다
    act(() => {
      vi.advanceTimersByTime(89000);
    });
    expect(result.current.timer).toBe(0);
    expect(result.current.isRunning).toBe(false);
    expect(vi.getTimerCount()).toBe(baselineTimers);

    // 실행 중 소수 초 시점에 차감해 조정된 목표 시각이 현재 시각 이하가 되면 즉시 0초로 정지한다
    act(() => {
      result.current.resetTimer(10);
    });
    act(() => {
      result.current.startTimer();
    });
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(result.current.timer).toBe(10);

    act(() => {
      result.current.adjustTime(-9.5);
    });
    expect(result.current.timer).toBe(0);
    expect(result.current.isRunning).toBe(false);
    expect(vi.getTimerCount()).toBe(baselineTimers);
  });

  it('resetTimer 호출 시 정지 후 0초(또는 지정값)로 초기화되고 pauseRevision 증가 시 실행 중인 타이머가 일시정지된다', () => {
    const { result, rerender } = renderHook(
      (props: UseTimeoutTimerOptions) => useTimeoutTimer(props),
      {
        initialProps: { initialSeconds: 15, pauseRevision: 0 },
      },
    );

    act(() => {
      result.current.startTimer();
      vi.advanceTimersByTime(2000);
    });
    expect(result.current.timer).toBe(13);
    expect(result.current.isRunning).toBe(true);

    rerender({ initialSeconds: 15, pauseRevision: 1 });
    expect(result.current.isRunning).toBe(false);
    expect(result.current.timer).toBe(13);

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(result.current.timer).toBe(13);

    act(() => {
      result.current.startTimer();
      vi.advanceTimersByTime(1000);
    });
    expect(result.current.timer).toBe(12);
    expect(result.current.isRunning).toBe(true);

    act(() => {
      result.current.resetTimer();
    });
    expect(result.current.timer).toBe(0);
    expect(result.current.isRunning).toBe(false);

    act(() => {
      result.current.resetTimer(45.7);
    });
    expect(result.current.timer).toBe(45);
    expect(result.current.isRunning).toBe(false);
  });

  it('언마운트 시 등록된 타이머 인터벌을 정리한다', () => {
    const baselineTimers = vi.getTimerCount();
    const clearIntervalSpy = vi.spyOn(globalThis, 'clearInterval');
    const { result, unmount } = renderHook(() =>
      useTimeoutTimer({ initialSeconds: 20 }),
    );

    act(() => {
      result.current.startTimer();
      result.current.startTimer();
    });
    expect(vi.getTimerCount()).toBe(baselineTimers + 1);

    unmount();

    expect(clearIntervalSpy).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(baselineTimers);
    clearIntervalSpy.mockRestore();
  });

  describe('경과 시간 알림(onElapse)', () => {
    const totalElapsed = (onElapse: ReturnType<typeof vi.fn>) =>
      onElapse.mock.calls.reduce((sum, [seconds]) => sum + seconds, 0);

    it('실행 중 실제로 흐른 초만 알리고 0초 도달까지 합이 시작 시간과 같다', () => {
      const onElapse = vi.fn();
      const { result } = renderHook(() =>
        useTimeoutTimer({ initialSeconds: 3, onElapse }),
      );

      act(() => {
        result.current.startTimer();
      });
      act(() => {
        vi.advanceTimersByTime(1000);
      });
      expect(totalElapsed(onElapse)).toBeCloseTo(1);

      act(() => {
        vi.advanceTimersByTime(5000);
      });
      expect(result.current.timer).toBe(0);
      expect(totalElapsed(onElapse)).toBeCloseTo(3);
    });

    it('시간 가감과 정지 상태의 조정은 경과 시간으로 알리지 않는다', () => {
      const onElapse = vi.fn();
      const { result } = renderHook(() =>
        useTimeoutTimer({ initialSeconds: 60, onElapse }),
      );

      act(() => {
        result.current.adjustTime(-30);
        result.current.startTimer();
      });
      act(() => {
        vi.advanceTimersByTime(2000);
      });
      act(() => {
        result.current.adjustTime(30);
      });
      act(() => {
        vi.advanceTimersByTime(1000);
      });
      act(() => {
        result.current.pauseTimer();
        result.current.adjustTime(-10);
      });

      expect(result.current.timer).toBe(47);
      expect(totalElapsed(onElapse)).toBeCloseTo(3);
    });

    it('틱 사이에 일시정지해도 그 사이 흐른 시간을 빠뜨리지 않는다', () => {
      const onElapse = vi.fn();
      const { result } = renderHook(() =>
        useTimeoutTimer({ initialSeconds: 10, onElapse }),
      );

      act(() => {
        result.current.startTimer();
      });
      act(() => {
        vi.advanceTimersByTime(1100);
      });
      act(() => {
        vi.setSystemTime(Date.now() + 1000);
        result.current.pauseTimer();
      });

      expect(result.current.timer).toBe(8);
      expect(totalElapsed(onElapse)).toBeCloseTo(2.1);
    });

    it('정지와 재개를 반복해도 실제로 흐른 시간(소수 초 포함)을 모두 알린다', () => {
      const onElapse = vi.fn();
      const { result } = renderHook(() =>
        useTimeoutTimer({ initialSeconds: 30, onElapse }),
      );

      for (let i = 0; i < 2; i += 1) {
        act(() => {
          result.current.startTimer();
        });
        act(() => {
          vi.advanceTimersByTime(1900);
        });
        act(() => {
          result.current.pauseTimer();
        });
      }

      expect(totalElapsed(onElapse)).toBeCloseTo(3.8);
    });

    it('0초 도달이 틱보다 늦게 감지되어도 목표 시각 이후의 시간은 알리지 않는다', () => {
      const onElapse = vi.fn();
      const { result } = renderHook(() =>
        useTimeoutTimer({ initialSeconds: 1, onElapse }),
      );

      act(() => {
        result.current.startTimer();
      });
      act(() => {
        vi.setSystemTime(Date.now() + 1500);
        vi.advanceTimersByTime(200);
      });

      expect(result.current.timer).toBe(0);
      expect(totalElapsed(onElapse)).toBeCloseTo(1);
    });

    it('콜백이 바뀌면 이후 경과 시간은 최신 콜백으로 알린다', () => {
      const first = vi.fn();
      const second = vi.fn();
      const { result, rerender } = renderHook(
        ({ onElapse }) => useTimeoutTimer({ initialSeconds: 10, onElapse }),
        { initialProps: { onElapse: first } },
      );

      act(() => {
        result.current.startTimer();
      });
      act(() => {
        vi.advanceTimersByTime(1000);
      });
      rerender({ onElapse: second });
      act(() => {
        vi.advanceTimersByTime(1000);
      });

      expect(totalElapsed(first)).toBeCloseTo(1);
      expect(totalElapsed(second)).toBeCloseTo(1);
    });
  });
});
