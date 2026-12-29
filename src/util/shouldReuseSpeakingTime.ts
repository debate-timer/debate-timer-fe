/** 진영 전환 후 같은 진영으로 되돌아온 것을 실수·짧은 첨언으로 보는 시간(ms) */
export const QUICK_RETURN_THRESHOLD_MS = 2000;

interface ShouldReuseSpeakingTimeParams {
  isSpeakingTimerAvailable: boolean;
  /** 되돌아오는 진영이 떠날 때 남긴 1회당 발언 시간 */
  speakingTimer: number | null;
  /** 넘기는 진영의 전체 시간 소진 여부 */
  isOpponentDone: boolean;
  /** 되돌아오는 진영이 마지막으로 발언권을 넘긴 시각(ms) */
  lastYieldedAt: number | null;
  now: number;
}

/**
 * 진영 전환 시 받는 진영의 1회당 발언 시간을 초기화하지 않고 이어서 사용할지 판단합니다.
 * 발언 시간을 남긴 채 떠난 진영이 2초 이내에 되돌아온 경우에만 이어서 사용합니다.
 */
export function shouldReuseSpeakingTime({
  isSpeakingTimerAvailable,
  speakingTimer,
  isOpponentDone,
  lastYieldedAt,
  now,
}: ShouldReuseSpeakingTimeParams): boolean {
  return (
    isSpeakingTimerAvailable &&
    speakingTimer !== null &&
    speakingTimer > 0 &&
    !isOpponentDone &&
    lastYieldedAt !== null &&
    now - lastYieldedAt <= QUICK_RETURN_THRESHOLD_MS
  );
}
