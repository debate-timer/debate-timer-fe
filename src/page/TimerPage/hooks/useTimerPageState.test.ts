import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useGetDebateTableData } from '../../../hooks/query/useGetDebateTableData';
import { DebateTableData } from '../../../types/type';
import { useTimerPageState } from './useTimerPageState';

vi.mock('../../../hooks/query/useGetDebateTableData');
vi.mock('./useBellSound', () => ({
  useBellSound: () => ({ volume: 1, updateVolume: vi.fn() }),
}));

const TABLE_DATA: DebateTableData = {
  info: {
    name: '자유토론',
    agenda: '논제',
    prosTeamName: '찬성',
    consTeamName: '반대',
  },
  table: [
    {
      stance: 'NEUTRAL',
      speechType: '자유토론',
      bell: null,
      boxType: 'TIME_BASED',
      time: null,
      timePerTeam: 120,
      timePerSpeaking: 30,
      speaker: null,
    },
  ],
};

function renderTimerPageState() {
  vi.mocked(useGetDebateTableData).mockReturnValue({
    data: TABLE_DATA,
    isLoading: false,
    isError: false,
    isRefetching: false,
    isRefetchError: false,
    refetch: vi.fn(),
  } as unknown as ReturnType<typeof useGetDebateTableData>);

  return renderHook(() => useTimerPageState(1));
}

describe('useTimerPageState', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-30T10:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('자유토론 진영 전환', () => {
    // 찬성이 5초 발언한 뒤 반대로 전환한 상태를 만든다
    function switchToConsAfterProsSpoke() {
      const hook = renderTimerPageState();
      act(() => {
        hook.result.current.timer1.startTimer();
      });
      act(() => {
        vi.advanceTimersByTime(5000);
      });
      act(() => {
        hook.result.current.switchCamp();
      });
      return hook;
    }

    it('2초 이내에 되돌아오면 남은 1회당 발언 시간을 이어서 사용한다', () => {
      const { result } = switchToConsAfterProsSpoke();

      act(() => {
        vi.advanceTimersByTime(1000);
      });
      act(() => {
        result.current.switchCamp();
      });

      expect(result.current.prosConsSelected).toBe('PROS');
      expect(result.current.timer1.speakingTimer).toBe(25);
      expect(result.current.timer1.isRunning).toBe(true);
    });

    it('2초가 지나서 되돌아오면 1회당 발언 시간을 초기화한다', () => {
      const { result } = switchToConsAfterProsSpoke();

      act(() => {
        vi.advanceTimersByTime(3000);
      });
      act(() => {
        result.current.switchCamp();
      });

      expect(result.current.prosConsSelected).toBe('PROS');
      expect(result.current.timer1.speakingTimer).toBe(30);
      expect(result.current.timer1.isRunning).toBe(true);
    });

    it('1회당 발언 시간을 모두 쓰고 넘겼다면 2초 이내에 되돌아와도 초기화한다', () => {
      const { result } = renderTimerPageState();
      act(() => {
        result.current.timer1.startTimer();
      });
      act(() => {
        vi.advanceTimersByTime(30000);
      });
      expect(result.current.timer1.speakingTimer).toBe(0);

      act(() => {
        result.current.switchCamp();
      });
      act(() => {
        vi.advanceTimersByTime(1000);
      });
      act(() => {
        result.current.switchCamp();
      });

      expect(result.current.prosConsSelected).toBe('PROS');
      expect(result.current.timer1.speakingTimer).toBe(30);
      expect(result.current.timer1.totalTimer).toBe(90);
    });

    it('정지 상태에서 2초 이내에 되돌아오면 남은 값을 유지한 채 정지한다', () => {
      const { result } = switchToConsAfterProsSpoke();

      act(() => {
        result.current.timer2.pauseTimer();
      });
      act(() => {
        result.current.switchCamp();
      });

      expect(result.current.prosConsSelected).toBe('PROS');
      expect(result.current.timer1.speakingTimer).toBe(25);
      expect(result.current.timer1.isRunning).toBe(false);
    });
  });
});
