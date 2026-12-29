import {
  useCallback,
  useRef,
  useState,
  useEffect,
  Dispatch,
  SetStateAction,
} from 'react';

/**
 * 토론에서 사용하는 커스텀 타이머 훅
 * - 전체시간, 전체시간 + 발언 당 시간(2가지) 모드 지원
 */
export function useTimeBasedTimer(): TimeBasedTimerLogics {
  // 전체 남은 시간 (null이면 타이머 미사용)
  const [totalTimer, setTotalTimer] = useState<number | null>(null);

  // 발언당 시간 타이머(=각 phase별 제한시간, 모드 전환 가능)
  const [speakingTimer, setSpeakingTimer] = useState<number | null>(null);

  // 기본(초기) 시간값 (reset 등에서 참조)
  const [defaultTime, setDefaultTime] = useState<{
    defaultTotalTimer: number | null;
    defaultSpeakingTimer: number | null;
  }>({ defaultTotalTimer: 0, defaultSpeakingTimer: null });

  // 1회당 발언 시간 사용 여부는 순서 설정값으로 판단
  // (남은 발언 시간 값으로 판단하면 이전 순서의 값이 섞였을 때 모드가 바뀜)
  const isSpeakingTimerAvailable = defaultTime.defaultSpeakingTimer !== null;

  // 현재 타이머 동작중 여부
  const [isRunning, setIsRunning] = useState(false);

  // setInterval() 저장용 ref
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  // 타이머가 0이 되면 true (완료 상태)
  const [isDone, setIsDone] = useState(false);

  // 실제 시간 계산용 레퍼런스
  const targetTimeRef = useRef<number | null>(null);
  const speakingTargetTimeRef = useRef<number | null>(null);

  // 콜백에서 최신 남은 시간을 읽기 위한 레퍼런스
  const totalTimerRef = useRef<number | null>(null);
  const speakingTimerRef = useRef<number | null>(null);
  useEffect(() => {
    totalTimerRef.current = totalTimer;
  }, [totalTimer]);
  useEffect(() => {
    speakingTimerRef.current = speakingTimer;
  }, [speakingTimer]);

  // 현재 턴을 시작했던 전체/발언 시간 (초기화 시 이 값으로 되돌림)
  // - 순서 진입(setTimers)과 팀 전환(resetTimerForNextPhase) 시점에 기록
  const turnStartTimesRef = useRef<CaughtUpTimes>({
    totalTimer: null,
    speakingTimer: null,
  });

  // 이 팀이 마지막으로 발언권을 넘긴 시각(ms)
  // - 2초 이내에 되돌아왔는지 판단해 1회당 발언 시간 초기화 여부를 결정
  const lastYieldedAtRef = useRef<number | null>(null);

  /**
   * 타이머 시작을 위해 사용하는 저수준 함수
   */
  const setTimerInterval = useCallback(() => {
    // isRunning 상태를 true로 바꿔주고 인터벌 처리
    setIsRunning(true);

    // 목표 시각에 기반하여 타이머 계산
    intervalRef.current = setInterval(() => {
      // 목표 시각 레퍼런스의 유효성 확인
      if (targetTimeRef.current === null) {
        return;
      }

      // 현재 시각 확인
      const now = Date.now();

      // 목표 시각까지 얼마나 더 필요한지, 남은 시간을 초 단위로 계산
      const remainingTotal = targetTimeRef.current - now;
      const remainingSeconds = Math.max(0, Math.ceil(remainingTotal / 1000));

      // 계산한 남은 시간을 타이머에 반영
      setTotalTimer(remainingSeconds);

      // 1회당 발언 시간 타이머도 사용하고 있을 경우, 마찬가지로 남은 시간 계산
      if (isSpeakingTimerAvailable) {
        if (speakingTargetTimeRef.current === null) {
          return;
        }

        const remainingSpeaking = speakingTargetTimeRef.current - now;
        const remainingSpeakingSeconds = Math.max(
          0,
          Math.ceil(remainingSpeaking / 1000),
        );
        setSpeakingTimer(remainingSpeakingSeconds);
      }
    }, 200);
  }, [isSpeakingTimerAvailable]);

  /**
   * 타이머 카운트다운 시작
   * - 이미 실행 중이면 무시
   * - isDone(완료) 상태일 땐 시작X
   * - 1초마다 totalTimer, speakingTimer(필요시) 감소
   */
  const startTimer = useCallback(() => {
    if (intervalRef.current !== null || totalTimer === null || isDone) {
      return;
    }

    // 목표 시각을 실제 시각 기반으로 계산
    // 예를 들어, 현재 시각이 오후 13시 00분 30초인데, 1회당 발언 시간이 30초라면,
    // 1회당 발언 시간이 모두 끝나는 시간은 13시 01분 00초이므로,
    // 해당 시간을 목표 시간으로 두는 식임
    const startTime = Date.now();
    targetTimeRef.current = startTime + totalTimer * 1000;
    speakingTargetTimeRef.current =
      isSpeakingTimerAvailable && speakingTimer !== null
        ? startTime + speakingTimer * 1000
        : null;

    // 타이머 인터벌 시작
    setTimerInterval();
  }, [
    isDone,
    isSpeakingTimerAvailable,
    setTimerInterval,
    speakingTimer,
    totalTimer,
  ]);

  /**
   * 타이머 일시정지
   * - setInterval 해제, 동작 멈춤
   */
  const pauseTimer = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    setIsRunning(false);
  }, []);

  /**
   * 현재 턴을 시작했던 시간으로 복원
   */
  const resetCurrentTimer = useCallback(() => {
    // 초기화를 위해 타이머 정지
    pauseTimer();

    // 타이머가 초기화되었으니 이제부터는 당연히 다시 동작 가능하기 때문에,
    // isDone을 false로 설정
    setIsDone(false);

    setTotalTimer(turnStartTimesRef.current.totalTimer);
    setSpeakingTimer(turnStartTimesRef.current.speakingTimer);
  }, [pauseTimer]);

  /**
   * 현재 턴을 시작했던 전체/발언 시간
   * - 초기화 직후 상태를 청중에게 공유할 때 사용
   */
  const getTurnStartTimes = useCallback(
    (): CaughtUpTimes => turnStartTimesRef.current,
    [],
  );

  /**
   * 발언자 전환 시 타이머 리셋/초기화
   * - 발언 타이머 사용중이면 default값(또는 totalTimer 이하)로 재설정
   * - 전체 타이머는 초기값(defaultTotalTimer)로 리셋
   */
  const resetTimerForNextPhase = useCallback(
    (isOpponentDone: boolean): number => {
      if (
        isSpeakingTimerAvailable &&
        defaultTime.defaultSpeakingTimer !== null &&
        totalTimer !== null
      ) {
        // # 1회당 발언 시간을 사용할 경우

        // 다음 발언 시간 계산
        // - 상대방 시간 모두 소진 시, 남아있는 전체 발언 시간을 모두 1회당 발언 시간으로 사용
        // - 상대방 시간이 남았을 때, 1회당 발언 시간과 남은 전체 발언 시간 중 더 작은 것을 사용
        const nextSpeakingTime = isOpponentDone
          ? totalTimer
          : Math.min(totalTimer, defaultTime.defaultSpeakingTimer);

        // 계산한 시간을 1회당 발언 시간으로 설정
        setSpeakingTimer(nextSpeakingTime);
        turnStartTimesRef.current = {
          totalTimer,
          speakingTimer: nextSpeakingTime,
        };
        return nextSpeakingTime;
      } else {
        // # 1회당 발언 시간을 사용하지 않을 경우

        // 전체 발언 시간 타이머는 초기값으로 리셋
        turnStartTimesRef.current = { totalTimer, speakingTimer: null };
        if (totalTimer === 0 || totalTimer === null) {
          return 0;
        }
        return totalTimer;
      }
    },
    [defaultTime.defaultSpeakingTimer, isSpeakingTimerAvailable, totalTimer],
  );

  /**
   * 발언자 전환 시 타이머 리셋/초기화 후 즉시 실행
   * - 발언 타이머 사용중이면 default값(또는 totalTimer 이하)로 재설정
   * - 전체 타이머는 초기값(defaultTotalTimer)로 리셋
   */
  const resetAndStartTimer = useCallback(
    (isOpponentDone: boolean) => {
      console.log(`# resetAndStartTimer 호출`);
      const newTime = resetTimerForNextPhase(isOpponentDone);

      if (intervalRef.current !== null || totalTimer === null || isDone) {
        return;
      }

      // 목표 시각을 실제 시각 기반으로 계산
      // 예를 들어, 현재 시각이 오후 13시 00분 30초인데, 1회당 발언 시간이 30초라면,
      // 1회당 발언 시간이 모두 끝나는 시간은 13시 01분 00초이므로,
      // 해당 시간을 목표 시간으로 두는 식임
      const startTime = Date.now();
      targetTimeRef.current = startTime + totalTimer * 1000;
      speakingTargetTimeRef.current = isSpeakingTimerAvailable
        ? startTime + newTime * 1000
        : null;

      // 타이머 인터벌 시작
      setTimerInterval();
    },
    [
      resetTimerForNextPhase,
      setTimerInterval,
      isDone,
      isSpeakingTimerAvailable,
      totalTimer,
    ],
  );

  /**
   * 외부에서 전체/발언 타이머를 지정값으로 재설정
   * - start/pause 후 원하는 값 지정할 때 사용
   */
  const setTimers = useCallback(
    (total: number | null, speaking: number | null = null) => {
      pauseTimer();
      setTotalTimer(total);
      setSpeakingTimer(speaking);
      turnStartTimesRef.current = {
        totalTimer: total,
        speakingTimer: speaking,
      };
    },
    [pauseTimer],
  );

  /**
   * 타이머 상태값 모두 초기화 (clear)
   * - phase 전환 등 모든 값 리셋할 때 사용
   */
  const clearTimer = useCallback(() => {
    pauseTimer();
    setDefaultTime({ defaultTotalTimer: 0, defaultSpeakingTimer: null });
    setTotalTimer(null);
    setSpeakingTimer(null);
    setIsDone(false);
    turnStartTimesRef.current = { totalTimer: null, speakingTimer: null };
    targetTimeRef.current = null;
    speakingTargetTimeRef.current = null;
    intervalRef.current = null;
    // 순서가 바뀌면 이전 순서의 전환 기록으로 발언 시간을 이어가지 않도록 지움
    lastYieldedAtRef.current = null;
  }, [pauseTimer]);

  /**
   * 이 팀이 발언권을 넘긴(진영 전환으로 비활성화된) 시각을 기록
   */
  const markYielded = useCallback(() => {
    lastYieldedAtRef.current = Date.now();
  }, []);

  /**
   * 마지막으로 발언권을 넘긴 시각 (기록이 없으면 null)
   */
  const getLastYieldedAt = useCallback(() => lastYieldedAtRef.current, []);

  /**
   * 남은 시간을 실제 시각 기준으로 즉시 다시 계산합니다.
   * 백그라운드 탭에서는 브라우저가 인터벌을 억제해 표시가 밀리므로,
   * 탭이 돌아왔을 때 다음 인터벌을 기다리지 않고 맞추는 데 사용합니다.
   * @returns 보정된 전체/발언 남은 시간 (정지 상태면 현재 값 그대로)
   */
  const catchUpToClock = useCallback((): CaughtUpTimes => {
    if (intervalRef.current === null || targetTimeRef.current === null) {
      return {
        totalTimer: totalTimerRef.current,
        speakingTimer: speakingTimerRef.current,
      };
    }

    const now = Date.now();
    const remainingTotal = Math.max(
      0,
      Math.ceil((targetTimeRef.current - now) / 1000),
    );
    totalTimerRef.current = remainingTotal;
    setTotalTimer(remainingTotal);

    if (speakingTargetTimeRef.current === null) {
      return { totalTimer: remainingTotal, speakingTimer: null };
    }

    const remainingSpeaking = Math.max(
      0,
      Math.ceil((speakingTargetTimeRef.current - now) / 1000),
    );
    speakingTimerRef.current = remainingSpeaking;
    setSpeakingTimer(remainingSpeaking);
    return { totalTimer: remainingTotal, speakingTimer: remainingSpeaking };
  }, []);

  useEffect(() => () => pauseTimer(), [pauseTimer]);

  return {
    totalTimer,
    speakingTimer,
    isRunning,
    isDone,
    defaultTime,
    isSpeakingTimerAvailable,
    startTimer,
    pauseTimer,
    resetTimerForNextPhase,
    resetAndStartTimer,
    resetCurrentTimer,
    getTurnStartTimes,
    setTimers,
    setDefaultTime,
    setIsDone,
    clearTimer,
    catchUpToClock,
    markYielded,
    getLastYieldedAt,
  };
}

export interface CaughtUpTimes {
  totalTimer: number | null;
  speakingTimer: number | null;
}

export interface TimeBasedTimerLogics {
  totalTimer: number | null;
  speakingTimer: number | null;
  isRunning: boolean;
  isDone: boolean;
  defaultTime: {
    defaultTotalTimer: number | null;
    defaultSpeakingTimer: number | null;
  };
  isSpeakingTimerAvailable: boolean;
  startTimer: () => void;
  pauseTimer: () => void;
  resetTimerForNextPhase: (isOpponentDone: boolean) => number;
  resetAndStartTimer: (isOpponentDone: boolean) => void;
  resetCurrentTimer: () => void;
  getTurnStartTimes: () => CaughtUpTimes;
  setTimers: (total: number | null, speaking?: number | null) => void;
  setDefaultTime: Dispatch<
    SetStateAction<{
      defaultTotalTimer: number | null;
      defaultSpeakingTimer: number | null;
    }>
  >;
  setIsDone: Dispatch<SetStateAction<boolean>>;
  clearTimer: () => void;
  catchUpToClock: () => CaughtUpTimes;
  markYielded: () => void;
  getLastYieldedAt: () => number | null;
}
