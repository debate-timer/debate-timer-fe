import { useCallback, useEffect, useRef, useState } from 'react';

const TICK_INTERVAL_MS = 200;
const MS_PER_SECOND = 1000;

export interface UseTimeoutTimerOptions {
  /** 초기 남은 시간(초). 유한한 양수만 내림 적용되며 그 외 값은 0으로 처리 */
  initialSeconds?: number;
  /** 외부에서 일시정지를 요청할 때 증가시키는 리비전 번호 */
  pauseRevision?: number;
}

export interface TimeoutTimerControls {
  /** 현재 남은 시간(초, 항상 0 이상의 정수) */
  timer: number;
  /** 현재 카운트다운 진행 여부 */
  isRunning: boolean;
  /** timer > 0이고 실행 중이 아닐 때 카운트다운 시작 */
  startTimer: () => void;
  /** 카운트다운 일시정지 (현재 남은 시간 보존) */
  pauseTimer: () => void;
  /** 카운트다운 정지 및 0초(또는 지정 초)로 초기화 */
  resetTimer: (nextSeconds?: number) => void;
  /** 정지·실행 상태 모두에서 초 단위로 시간을 가감 (하한 0초, 0초가 되면 자동 정지) */
  adjustTime: (deltaSeconds: number) => void;
}

/**
 * 초 단위 입력값을 0 이상의 정수로 정규화함
 */
function normalizeSeconds(seconds?: number): number {
  if (
    typeof seconds !== 'number' ||
    !Number.isFinite(seconds) ||
    seconds <= 0
  ) {
    return 0;
  }

  return Math.floor(seconds);
}

/**
 * 목표 시각 기준 남은 초를 0 이상의 정수로 계산함
 */
function getRemainingSeconds(targetTime: number): number {
  return Math.max(0, Math.ceil((targetTime - Date.now()) / MS_PER_SECOND));
}

/**
 * DOCK 전용 작전 시간 모달이 사용하는 카운트다운 훅.
 * 0초 도달 시 자동 정지만 수행하며 모달 닫기 같은 부수 효과를 갖지 않음.
 */
export default function useTimeoutTimer(
  options: UseTimeoutTimerOptions = {},
): TimeoutTimerControls {
  const { initialSeconds, pauseRevision = 0 } = options;
  const normalizedInitialSeconds = normalizeSeconds(initialSeconds);

  const [timer, setTimer] = useState<number>(normalizedInitialSeconds);
  const [isRunning, setIsRunning] = useState(false);

  // 콜백과 인터벌 틱이 클로저에 갇히지 않고 최신 남은 시간과 목표 시각을 참조하도록 ref로 동기화
  const timerRef = useRef<number>(normalizedInitialSeconds);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const targetTimeRef = useRef<number | null>(null);
  const prevRevisionRef = useRef<number>(pauseRevision);

  const syncTimer = useCallback((nextSeconds: number) => {
    timerRef.current = nextSeconds;
    setTimer(nextSeconds);
  }, []);

  const pauseTimer = useCallback(() => {
    if (intervalRef.current !== null) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    if (targetTimeRef.current !== null) {
      syncTimer(getRemainingSeconds(targetTimeRef.current));
      targetTimeRef.current = null;
    }

    setIsRunning(false);
  }, [syncTimer]);

  const startTimer = useCallback(() => {
    if (intervalRef.current !== null || timerRef.current <= 0) {
      return;
    }

    targetTimeRef.current = Date.now() + timerRef.current * MS_PER_SECOND;
    setIsRunning(true);

    intervalRef.current = setInterval(() => {
      if (targetTimeRef.current === null) {
        return;
      }

      const remainingSeconds = getRemainingSeconds(targetTimeRef.current);

      if (remainingSeconds <= 0) {
        pauseTimer();
        syncTimer(0);
        return;
      }

      syncTimer(remainingSeconds);
    }, TICK_INTERVAL_MS);
  }, [pauseTimer, syncTimer]);

  const resetTimer = useCallback(
    (nextSeconds = 0) => {
      pauseTimer();
      syncTimer(normalizeSeconds(nextSeconds));
    },
    [pauseTimer, syncTimer],
  );

  const adjustTime = useCallback(
    (deltaSeconds: number) => {
      if (!Number.isFinite(deltaSeconds)) {
        return;
      }

      if (intervalRef.current !== null && targetTimeRef.current !== null) {
        const nextTargetTime =
          targetTimeRef.current + deltaSeconds * MS_PER_SECOND;

        if (nextTargetTime <= Date.now()) {
          pauseTimer();
          syncTimer(0);
          return;
        }

        // 실행 중 시간 변경 시 소수 초 오차가 누적되지 않도록 기존 목표 시각에서 직접 가감
        targetTimeRef.current = nextTargetTime;
        syncTimer(getRemainingSeconds(nextTargetTime));
        return;
      }

      syncTimer(Math.max(0, timerRef.current + deltaSeconds));
    },
    [pauseTimer, syncTimer],
  );

  useEffect(() => {
    if (pauseRevision > prevRevisionRef.current) {
      pauseTimer();
    }

    prevRevisionRef.current = pauseRevision;
  }, [pauseRevision, pauseTimer]);

  useEffect(() => {
    return () => {
      pauseTimer();
    };
  }, [pauseTimer]);

  return {
    timer,
    isRunning,
    startTimer,
    pauseTimer,
    resetTimer,
    adjustTime,
  };
}
