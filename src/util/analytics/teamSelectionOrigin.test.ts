import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearTeamSelectionOrigin,
  hasTeamSelectionOrigin,
  setTeamSelectionOrigin,
} from './teamSelectionOrigin';

const STORAGE_KEY = 'analytics_team_selection_origin';
const EXPIRY_MS = 30 * 60 * 1000;

describe('teamSelectionOrigin 팀 선정 완료 이력 저장소', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('동일한 숫자 tableId로 저장하면 true를 반환한다', () => {
    setTeamSelectionOrigin(42);

    expect(hasTeamSelectionOrigin(42)).toBe(true);
  });

  it('동일한 guest tableId로 저장하면 true를 반환한다', () => {
    setTeamSelectionOrigin('guest');

    expect(hasTeamSelectionOrigin('guest')).toBe(true);
  });

  it('다른 tableId로 조회하면 false를 반환한다', () => {
    setTeamSelectionOrigin(1);

    expect(hasTeamSelectionOrigin(2)).toBe(false);
    expect(hasTeamSelectionOrigin('guest')).toBe(false);
  });

  it('유효기간 30분 정각까지는 유효하고 1ms 초과 시 false를 반환하며 삭제한다', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-31T12:00:00Z'));

    setTeamSelectionOrigin(7);
    vi.advanceTimersByTime(EXPIRY_MS);
    expect(hasTeamSelectionOrigin(7)).toBe(true);

    vi.advanceTimersByTime(1);
    expect(hasTeamSelectionOrigin(7)).toBe(false);
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('허용 오차를 넘는 미래 타임스탬프가 저장되어 있으면 false를 반환하고 키를 삭제한다', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-31T12:00:00Z'));
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ tableId: 1, timestamp: Date.now() + 2 * 60 * 1000 }),
    );

    expect(hasTeamSelectionOrigin(1)).toBe(false);
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('유효하지 않은 숫자 tableId(NaN, Infinity)는 저장하지 않는다', () => {
    setTeamSelectionOrigin(Number.NaN);
    setTeamSelectionOrigin(Number.POSITIVE_INFINITY);

    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(hasTeamSelectionOrigin(Number.NaN)).toBe(false);
  });

  it('손상된 JSON이 저장되어 있으면 false를 반환하고 키를 삭제한다', () => {
    sessionStorage.setItem(STORAGE_KEY, '{invalid-json');

    expect(hasTeamSelectionOrigin(1)).toBe(false);
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('잘못된 스키마가 저장되어 있으면 false를 반환하고 키를 삭제한다', () => {
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ tableId: true, timestamp: 'not-a-number' }),
    );

    expect(hasTeamSelectionOrigin(1)).toBe(false);
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('clearTeamSelectionOrigin 호출 시 인자 없이 호출하면 무조건 삭제한다', () => {
    setTeamSelectionOrigin(10);
    clearTeamSelectionOrigin();

    expect(hasTeamSelectionOrigin(10)).toBe(false);
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('clearTeamSelectionOrigin에 tableId를 전달하면 일치할 때만 삭제한다', () => {
    setTeamSelectionOrigin(2);

    clearTeamSelectionOrigin(1);
    expect(hasTeamSelectionOrigin(2)).toBe(true);

    clearTeamSelectionOrigin(2);
    expect(hasTeamSelectionOrigin(2)).toBe(false);
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('sessionStorage가 예외를 던져도 안전하게 처리하고 false를 반환한다', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });

    expect(() => setTeamSelectionOrigin(1)).not.toThrow();
    expect(hasTeamSelectionOrigin(1)).toBe(false);
    expect(() => clearTeamSelectionOrigin()).not.toThrow();
    expect(() => clearTeamSelectionOrigin(1)).not.toThrow();
  });
});
