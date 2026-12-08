import { describe, expect, it } from 'vitest';
import { getTimerStatusByTime } from './timerBackground';

describe('타이머 배경 상태', () => {
  it.each([
    [31, 'default'],
    [30, 'warning'],
    [11, 'warning'],
    [10, 'danger'],
    [0, 'danger'],
    [-1, 'expired'],
  ])('실행 중 %i초에는 %s 상태를 반환한다', (time, expected) => {
    expect(getTimerStatusByTime(time, true)).toBe(expected);
  });

  it('실행 중에도 남은 시간이 없으면 기본 상태를 반환한다', () => {
    expect(getTimerStatusByTime(null, true)).toBe('default');
  });

  it.each([30, 10, 0, -1])('정지 중 %i초에는 기본 상태를 반환한다', (time) => {
    expect(getTimerStatusByTime(time, false)).toBe('default');
  });
});
