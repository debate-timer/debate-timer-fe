import type { TimerBGState } from '../types/type';

const TIME_THRESHOLDS = {
  WARNING_MAX: 30,
  DANGER_MAX: 10,
  DANGER_MIN: 0,
} as const;

/** 사회자·청중 화면이 공유하는 타이머 본문의 배경 상태를 판정함. */
export function getTimerStatusByTime(
  time: number | null,
  isRunning: boolean,
): TimerBGState {
  if (!isRunning || typeof time !== 'number') {
    return 'default';
  }
  if (
    time > TIME_THRESHOLDS.DANGER_MAX &&
    time <= TIME_THRESHOLDS.WARNING_MAX
  ) {
    return 'warning';
  }
  if (
    time >= TIME_THRESHOLDS.DANGER_MIN &&
    time <= TIME_THRESHOLDS.DANGER_MAX
  ) {
    return 'danger';
  }
  if (time < TIME_THRESHOLDS.DANGER_MIN) {
    return 'expired';
  }
  return 'default';
}
