import { useCallback, useEffect, useState } from 'react';
import { TimeBasedStance } from '../../../types/type';
import {
  getTimeoutUsage,
  parseTimeoutUsage,
  setTimeoutUsage,
  TimeoutTeamUsage,
  TimeoutUsage,
} from '../../../util/timeoutUsage';

export interface TimeoutUsageControls {
  /** 찬성·반대 팀별 사용 횟수와 누적 사용 시간(초) */
  usage: TimeoutUsage;
  /** 팀의 사용 횟수를 1 올림 */
  incrementCount: (team: TimeBasedStance) => void;
  /** 팀의 누적 사용 시간에 경과 초를 더함 (0 이하는 무시) */
  addSeconds: (team: TimeBasedStance, seconds: number) => void;
  /** 사용자가 직접 수정한 횟수·누적 시간을 반영함 */
  updateTeamUsage: (
    team: TimeBasedStance,
    changes: Partial<TimeoutTeamUsage>,
  ) => void;
}

/**
 * 시간표(라우트 ID)별 팀 작전 시간 사용 기록을 관리하는 훅.
 * 값이 바뀔 때마다 localStorage에 저장해 새로고침·차례 이동 후에도 유지하며,
 * 초기화는 토론을 새로 시작하는 시간표 개요 화면이 담당함.
 */
export default function useTimeoutUsage(
  tableKey: string,
): TimeoutUsageControls {
  const [usage, setUsage] = useState<TimeoutUsage>(() =>
    getTimeoutUsage(tableKey),
  );

  useEffect(() => {
    setTimeoutUsage(tableKey, usage);
  }, [tableKey, usage]);

  const updateTeamUsage = useCallback(
    (team: TimeBasedStance, changes: Partial<TimeoutTeamUsage>) => {
      // 직접 입력값도 저장값과 같은 규칙(0 이상의 정수)으로 정규화함
      setUsage((current) =>
        parseTimeoutUsage({
          ...current,
          [team]: { ...current[team], ...changes },
        }),
      );
    },
    [],
  );

  const incrementCount = useCallback((team: TimeBasedStance) => {
    setUsage((current) => ({
      ...current,
      [team]: { ...current[team], count: current[team].count + 1 },
    }));
  }, []);

  const addSeconds = useCallback((team: TimeBasedStance, seconds: number) => {
    if (!Number.isFinite(seconds) || seconds <= 0) {
      return;
    }

    setUsage((current) => ({
      ...current,
      [team]: {
        ...current[team],
        seconds: current[team].seconds + Math.floor(seconds),
      },
    }));
  }, []);

  return { usage, incrementCount, addSeconds, updateTeamUsage };
}
