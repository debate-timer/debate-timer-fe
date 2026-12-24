import { describe, expect, it } from 'vitest';
import { computeFitScale } from './useFitScale';

describe('타이머 본문 채우기 배율(computeFitScale)', () => {
  it('남은 공간에서 가로·세로 중 먼저 닿는 쪽에 맞춘 최대 배율의 85%로 비율을 유지한 채 키운다', () => {
    // 가용 1872×(1003-128-32=843) 안에 800×500 본문: 세로 기준 최대 1.686배의 85%
    expect(
      computeFitScale({
        availableWidth: 1920,
        availableHeight: 1003,
        reservedBottom: 128,
        contentWidth: 800,
        contentHeight: 500,
      }),
    ).toBeCloseTo((843 / 500) * 0.85);
  });

  it('공간이 부족하면 줄이되 0.4배 아래로는 줄이지 않는다', () => {
    expect(
      computeFitScale({
        availableWidth: 1290,
        availableHeight: 593,
        reservedBottom: 108,
        contentWidth: 830,
        contentHeight: 500,
      }),
    ).toBeCloseTo(((593 - 108 - 32) / 500) * 0.85);
    expect(
      computeFitScale({
        availableWidth: 200,
        availableHeight: 200,
        reservedBottom: 0,
        contentWidth: 830,
        contentHeight: 500,
      }),
    ).toBe(0.4);
  });

  it('측정 전(크기 0)이면 1배를 반환한다', () => {
    expect(
      computeFitScale({
        availableWidth: 1440,
        availableHeight: 800,
        reservedBottom: 100,
        contentWidth: 0,
        contentHeight: 0,
      }),
    ).toBe(1);
  });
});
