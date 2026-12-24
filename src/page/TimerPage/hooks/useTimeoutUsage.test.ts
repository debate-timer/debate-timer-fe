import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { getTimeoutUsage, setTimeoutUsage } from '../../../util/timeoutUsage';
import useTimeoutUsage from './useTimeoutUsage';

describe('작전 시간 사용 기록 훅(useTimeoutUsage)', () => {
  afterEach(() => {
    localStorage.clear();
  });

  it('저장된 시간표 기록으로 시작한다', () => {
    setTimeoutUsage('7', {
      PROS: { count: 2, seconds: 90 },
      CONS: { count: 0, seconds: 0 },
    });

    const { result } = renderHook(() => useTimeoutUsage('7'));

    expect(result.current.usage.PROS).toEqual({ count: 2, seconds: 90 });
  });

  it('횟수 증가와 경과 시간 누적을 저장소에 바로 반영한다', () => {
    const { result } = renderHook(() => useTimeoutUsage('7'));

    act(() => {
      result.current.incrementCount('CONS');
      result.current.addSeconds('CONS', 2);
      result.current.addSeconds('CONS', 1);
    });

    expect(result.current.usage.CONS).toEqual({ count: 1, seconds: 3 });
    expect(getTimeoutUsage('7').CONS).toEqual({ count: 1, seconds: 3 });
  });

  it('직접 수정한 값은 0 이상의 정수로 저장한다', () => {
    const { result } = renderHook(() => useTimeoutUsage('7'));

    act(() => {
      result.current.updateTeamUsage('PROS', { count: 4.8 });
      result.current.updateTeamUsage('PROS', { seconds: -5 });
    });

    expect(result.current.usage.PROS).toEqual({ count: 4, seconds: 0 });
    expect(getTimeoutUsage('7').PROS).toEqual({ count: 4, seconds: 0 });
  });

  it('0초 이하의 경과 시간은 무시한다', () => {
    const { result } = renderHook(() => useTimeoutUsage('7'));

    act(() => {
      result.current.addSeconds('PROS', 0);
      result.current.addSeconds('PROS', -3);
    });

    expect(result.current.usage.PROS.seconds).toBe(0);
  });
});
