import { describe, expect, it } from 'vitest';
import {
  QUICK_RETURN_THRESHOLD_MS,
  shouldReuseSpeakingTime,
} from './shouldReuseSpeakingTime';

describe('shouldReuseSpeakingTime', () => {
  const base = {
    isSpeakingTimerAvailable: true,
    speakingTimer: 30,
    isOpponentDone: false,
    lastYieldedAt: 0,
    now: 0,
  };

  it('발언 시간을 남기고 2초 이내에 되돌아오면 이어서 사용한다', () => {
    expect(shouldReuseSpeakingTime({ ...base, now: 1000 })).toBe(true);
  });

  it('정확히 2초에 되돌아와도 이어서 사용한다', () => {
    expect(
      shouldReuseSpeakingTime({ ...base, now: QUICK_RETURN_THRESHOLD_MS }),
    ).toBe(true);
  });

  it('2초가 지나서 되돌아오면 초기화한다', () => {
    expect(
      shouldReuseSpeakingTime({ ...base, now: QUICK_RETURN_THRESHOLD_MS + 1 }),
    ).toBe(false);
  });

  it('1회당 발언 시간을 모두 쓰고 떠났다면 2초 이내라도 초기화한다', () => {
    expect(
      shouldReuseSpeakingTime({ ...base, speakingTimer: 0, now: 1000 }),
    ).toBe(false);
  });

  it('넘기는 팀의 전체 시간이 소진되었다면 초기화한다', () => {
    expect(
      shouldReuseSpeakingTime({ ...base, isOpponentDone: true, now: 1000 }),
    ).toBe(false);
  });

  it('발언권을 넘긴 기록이 없으면 초기화한다', () => {
    expect(
      shouldReuseSpeakingTime({ ...base, lastYieldedAt: null, now: 1000 }),
    ).toBe(false);
  });

  it('1회당 발언 시간을 사용하지 않으면 초기화한다', () => {
    expect(
      shouldReuseSpeakingTime({
        ...base,
        isSpeakingTimerAvailable: false,
        speakingTimer: null,
        now: 1000,
      }),
    ).toBe(false);
  });
});
