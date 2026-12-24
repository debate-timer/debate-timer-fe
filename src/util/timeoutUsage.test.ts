import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  clearTimeoutUsage,
  createEmptyTimeoutUsage,
  getTimeoutUsage,
  parseTimeoutUsage,
  setTimeoutUsage,
} from './timeoutUsage';

describe('작전 시간 사용 기록 저장소(timeoutUsage)', () => {
  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  describe('parseTimeoutUsage', () => {
    it('올바른 기록은 팀별 횟수와 초를 그대로 반환한다', () => {
      expect(
        parseTimeoutUsage({
          PROS: { count: 2, seconds: 75 },
          CONS: { count: 1, seconds: 30 },
        }),
      ).toEqual({
        PROS: { count: 2, seconds: 75 },
        CONS: { count: 1, seconds: 30 },
      });
    });

    it.each([
      ['null', null],
      ['문자열', 'broken'],
      ['배열', []],
      ['팀 누락', { PROS: { count: 1, seconds: 1 } }],
    ])('%s 값은 빈 기록으로 처리한다', (_, raw) => {
      expect(parseTimeoutUsage(raw)).toEqual(createEmptyTimeoutUsage());
    });

    it('음수·소수·숫자가 아닌 값은 0 이상의 정수로 정규화한다', () => {
      expect(
        parseTimeoutUsage({
          PROS: { count: -3, seconds: 12.7 },
          CONS: { count: '2', seconds: Number.NaN },
        }),
      ).toEqual({
        PROS: { count: 0, seconds: 12 },
        CONS: { count: 0, seconds: 0 },
      });
    });
  });

  describe('저장·조회·초기화', () => {
    it('저장한 기록은 같은 시간표 키로 다시 조회된다', () => {
      setTimeoutUsage('12', {
        PROS: { count: 1, seconds: 40 },
        CONS: { count: 0, seconds: 0 },
      });

      expect(getTimeoutUsage('12')).toEqual({
        PROS: { count: 1, seconds: 40 },
        CONS: { count: 0, seconds: 0 },
      });
      expect(getTimeoutUsage('13')).toEqual(createEmptyTimeoutUsage());
    });

    it('초기화하면 해당 시간표의 기록만 지운다', () => {
      const usage = {
        PROS: { count: 1, seconds: 10 },
        CONS: { count: 2, seconds: 20 },
      };
      setTimeoutUsage('12', usage);
      setTimeoutUsage('guest', usage);

      clearTimeoutUsage('12');

      expect(getTimeoutUsage('12')).toEqual(createEmptyTimeoutUsage());
      expect(getTimeoutUsage('guest')).toEqual(usage);
    });

    it('JSON이 깨진 저장값은 빈 기록으로 조회한다', () => {
      localStorage.setItem('TimeoutUsage:12', '{broken');

      expect(getTimeoutUsage('12')).toEqual(createEmptyTimeoutUsage());
    });

    it('브라우저 저장소 접근이 실패해도 예외를 던지지 않는다', () => {
      vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
        throw new Error('blocked');
      });
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new Error('blocked');
      });
      vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
        throw new Error('blocked');
      });

      expect(getTimeoutUsage('12')).toEqual(createEmptyTimeoutUsage());
      expect(() =>
        setTimeoutUsage('12', createEmptyTimeoutUsage()),
      ).not.toThrow();
      expect(() => clearTimeoutUsage('12')).not.toThrow();
    });
  });
});
