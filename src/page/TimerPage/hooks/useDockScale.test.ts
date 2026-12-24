import { describe, expect, it } from 'vitest';
import { computeDockScale } from './useDockScale';

describe('도크 배율 계산(computeDockScale)', () => {
  it('1440×900 화면에서 1배로 두고 화면 크기에 비례해 0.75~1.6배로 제한한다', () => {
    expect(
      computeDockScale({ width: 1440, height: 900, neededWidth: 800 }),
    ).toEqual({
      scale: 1,
      isCompact: false,
    });
    expect(
      computeDockScale({ width: 1920, height: 1080, neededWidth: 800 }).scale,
    ).toBeCloseTo(1.2);
    expect(
      computeDockScale({ width: 3840, height: 2160, neededWidth: 800 }).scale,
    ).toBe(1.6);
    expect(
      computeDockScale({ width: 1290, height: 670, neededWidth: 800 }).scale,
    ).toBe(0.75);
  });

  it('배율을 적용해도 화면 폭을 넘으면 0.6배까지 더 줄인다', () => {
    const result = computeDockScale({
      width: 1000,
      height: 900,
      neededWidth: 1300,
    });

    expect(result.isCompact).toBe(false);
    expect(result.scale).toBeCloseTo((1000 - 32) / 1300);
  });

  it('0.6배로도 넘치면 아이콘 전용 배치로 바꾸라고 알린다', () => {
    expect(
      computeDockScale({ width: 700, height: 900, neededWidth: 1300 }),
    ).toEqual({ scale: 0.6, isCompact: true });
  });

  it('아이콘 전용 배치의 폭을 알면 그 폭이 화면에 맞도록 화면 기준 배율 안에서 다시 키우거나 0.5배까지 줄인다', () => {
    expect(
      computeDockScale({
        width: 700,
        height: 900,
        neededWidth: 1300,
        compactWidth: 800,
      }),
    ).toEqual({ scale: 0.75, isCompact: true });

    const narrow = computeDockScale({
      width: 700,
      height: 900,
      neededWidth: 1300,
      compactWidth: 1200,
    });
    expect(narrow.isCompact).toBe(true);
    expect(narrow.scale).toBeCloseTo((700 - 32) / 1200);

    expect(
      computeDockScale({
        width: 500,
        height: 900,
        neededWidth: 1300,
        compactWidth: 1200,
      }).scale,
    ).toBe(0.5);
  });

  it('측정 전(0)이면 화면 크기 기준 배율만 반환한다', () => {
    expect(
      computeDockScale({ width: 1440, height: 900, neededWidth: 0 }),
    ).toEqual({ scale: 1, isCompact: false });
  });
});
