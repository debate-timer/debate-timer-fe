import { describe, expect, it } from 'vitest';
import {
  DEFAULT_TIMER_CONTROL_SETTINGS,
  type TimerControlSettings,
  type TimerControlSettingsChanges,
} from '../types/timerControl';
import {
  isTimerControlLayout,
  mergeTimerControlChanges,
  mergeTimerControlSettings,
  normalizeTimerControlSettings,
  parseGuestTimerControlValues,
  validateTimerControlChanges,
} from './timerControlSettings';

describe('timerControlSettings 유틸리티', () => {
  describe('isTimerControlLayout 레이아웃 판별 함수', () => {
    it.each(['CLASSIC', 'DOCK'] as const)(
      '유효한 레이아웃 %s에 대해 true를 반환한다',
      (layout) => {
        expect(isTimerControlLayout(layout)).toBe(true);
      },
    );

    it.each(['classic', '', null, undefined, 123])(
      '유효하지 않은 값 %o에 대해 false를 반환한다',
      (value) => {
        expect(isTimerControlLayout(value)).toBe(false);
      },
    );
  });

  describe('normalizeTimerControlSettings 설정 정규화 함수', () => {
    it('모든 필드가 유효한 객체를 정규화해 새 객체로 반환한다', () => {
      const input: TimerControlSettings = {
        layout: 'CLASSIC',
        autoHide: true,
      };

      const result = normalizeTimerControlSettings(input);

      expect(result).toEqual({
        layout: 'CLASSIC',
        autoHide: true,
      });
      expect(result).not.toBe(input);
    });

    it.each([null, undefined, 'DOCK', 123, true, ['CLASSIC']])(
      '일반 객체가 아닌 입력 %o에 대해 기본값 사본을 반환한다',
      (value) => {
        const result = normalizeTimerControlSettings(value);

        expect(result).toEqual(DEFAULT_TIMER_CONTROL_SETTINGS);
        expect(result).not.toBe(DEFAULT_TIMER_CONTROL_SETTINGS);
      },
    );

    it('일부 필드가 손상된 경우 유효한 필드만 유지하고 나머지는 기본값으로 채운다', () => {
      const result = normalizeTimerControlSettings({
        layout: 'INVALID',
        autoHide: true,
      });

      expect(result).toEqual({
        layout: DEFAULT_TIMER_CONTROL_SETTINGS.layout,
        autoHide: true,
      });
    });

    it('커스텀 fallback을 전달하면 누락되거나 손상된 필드를 해당 값으로 채운다', () => {
      const customFallback: TimerControlSettings = {
        layout: 'CLASSIC',
        autoHide: true,
      };

      const fromNonObject = normalizeTimerControlSettings(null, customFallback);
      const fromPartialCorrupt = normalizeTimerControlSettings(
        { layout: 'DOCK', autoHide: 'yes' },
        customFallback,
      );

      expect(fromNonObject).toEqual(customFallback);
      expect(fromNonObject).not.toBe(customFallback);
      expect(fromPartialCorrupt).toEqual({
        layout: 'DOCK',
        autoHide: true,
      });
    });

    it('입력 객체와 fallback 객체를 변경하지 않는다', () => {
      const input = { layout: 'CLASSIC', autoHide: 'invalid' };
      const fallback: TimerControlSettings = {
        layout: 'DOCK',
        autoHide: false,
      };

      const result = normalizeTimerControlSettings(input, fallback);
      result.autoHide = true;

      expect(input).toEqual({
        layout: 'CLASSIC',
        autoHide: 'invalid',
      });
      expect(fallback).toEqual({
        layout: 'DOCK',
        autoHide: false,
      });
    });
  });

  describe('mergeTimerControlSettings 설정 병합 함수', () => {
    it('patch가 없으면 base의 사본을 반환한다', () => {
      const base: TimerControlSettings = {
        layout: 'CLASSIC',
        autoHide: true,
      };

      const result = mergeTimerControlSettings(base);

      expect(result).toEqual(base);
      expect(result).not.toBe(base);
    });

    it('부분 변경값만 덮어쓰고 나머지 필드는 유지한다', () => {
      const base: TimerControlSettings = {
        layout: 'DOCK',
        autoHide: false,
      };

      const result = mergeTimerControlSettings(base, {
        layout: 'CLASSIC',
      });

      expect(result).toEqual({
        layout: 'CLASSIC',
        autoHide: false,
      });
    });

    it('autoHide를 true에서 false로 전환할 때 false 값을 누락하지 않는다', () => {
      const base: TimerControlSettings = {
        layout: 'DOCK',
        autoHide: true,
      };

      const result = mergeTimerControlSettings(base, { autoHide: false });

      expect(result).toEqual({
        layout: 'DOCK',
        autoHide: false,
      });
    });

    it('원본 base와 patch를 변경하지 않고 새 객체를 반환한다', () => {
      const base: TimerControlSettings = {
        layout: 'DOCK',
        autoHide: false,
      };
      const patch: TimerControlSettingsChanges = { layout: 'CLASSIC' };

      const result = mergeTimerControlSettings(base, patch);
      result.autoHide = true;

      expect(base).toEqual({
        layout: 'DOCK',
        autoHide: false,
      });
      expect(patch).toEqual({ layout: 'CLASSIC' });
    });
  });

  describe('mergeTimerControlChanges 변경값 병합 함수', () => {
    it('서로 다른 하위 필드를 합친 새 객체를 반환한다', () => {
      const result = mergeTimerControlChanges(
        { layout: 'CLASSIC' },
        { autoHide: true },
      );

      expect(result).toEqual({
        layout: 'CLASSIC',
        autoHide: true,
      });
    });

    it('동일 필드가 있으면 next 값으로 덮어쓴다', () => {
      const result = mergeTimerControlChanges(
        { layout: 'CLASSIC', autoHide: true },
        { autoHide: false },
      );

      expect(result).toEqual({
        layout: 'CLASSIC',
        autoHide: false,
      });
    });

    it('양쪽 모두 비어 있거나 undefined이면 undefined를 반환한다', () => {
      expect(mergeTimerControlChanges()).toBeUndefined();
      expect(mergeTimerControlChanges(undefined, undefined)).toBeUndefined();
      expect(mergeTimerControlChanges({}, undefined)).toBeUndefined();
      expect(mergeTimerControlChanges(undefined, {})).toBeUndefined();
      expect(mergeTimerControlChanges({}, {})).toBeUndefined();
      expect(
        mergeTimerControlChanges(
          { layout: undefined },
          { autoHide: undefined },
        ),
      ).toBeUndefined();
    });
  });

  describe('validateTimerControlChanges 변경값 검증 함수', () => {
    it('유효한 단일 필드와 복합 필드를 검증해 정의된 키만 정규화해 반환한다', () => {
      expect(validateTimerControlChanges({ layout: 'CLASSIC' })).toEqual({
        isValid: true,
        normalized: { layout: 'CLASSIC' },
      });
      expect(validateTimerControlChanges({ autoHide: false })).toEqual({
        isValid: true,
        normalized: { autoHide: false },
      });
      expect(
        validateTimerControlChanges({
          layout: 'DOCK',
          autoHide: true,
        }),
      ).toEqual({
        isValid: true,
        normalized: {
          layout: 'DOCK',
          autoHide: true,
        },
      });
    });

    it('빈 객체나 모든 필드가 undefined인 객체는 normalized가 undefined인 유효 결과를 반환한다', () => {
      expect(validateTimerControlChanges({})).toEqual({
        isValid: true,
        normalized: undefined,
      });
      expect(
        validateTimerControlChanges({
          layout: undefined,
          autoHide: undefined,
        }),
      ).toEqual({
        isValid: true,
        normalized: undefined,
      });
    });

    it('유효한 필드와 무효한 필드가 섞여 있으면 전체를 거절한다', () => {
      expect(
        validateTimerControlChanges({ layout: 'DOCK', autoHide: 'yes' }),
      ).toEqual({ isValid: false });
    });

    it.each([
      null,
      undefined,
      'DOCK',
      123,
      true,
      [],
      ['CLASSIC'],
      { autoHide: 'true' },
      { layout: 'classic' },
      { layout: null },
      { autoHide: null },
    ])('무효한 입력 %o는 거절한다', (value) => {
      expect(validateTimerControlChanges(value)).toEqual({ isValid: false });
    });
  });

  describe('parseGuestTimerControlValues 비회원 저장값 파싱 함수', () => {
    it('모든 값이 null이면 기본 설정값을 반환한다', () => {
      expect(
        parseGuestTimerControlValues({
          layout: null,
          autoHide: null,
        }),
      ).toEqual(DEFAULT_TIMER_CONTROL_SETTINGS);
    });

    it('정상 문자열을 파싱한다', () => {
      expect(
        parseGuestTimerControlValues({
          layout: 'CLASSIC',
          autoHide: 'true',
        }),
      ).toEqual({
        layout: 'CLASSIC',
        autoHide: true,
      });

      expect(
        parseGuestTimerControlValues({
          layout: 'DOCK',
          autoHide: 'false',
        }),
      ).toEqual({
        layout: 'DOCK',
        autoHide: false,
      });
    });

    it.each([
      {
        raw: { layout: 'INVALID', autoHide: 'yes' },
        expected: DEFAULT_TIMER_CONTROL_SETTINGS,
      },
      {
        raw: { layout: 'CLASSIC', autoHide: '' },
        expected: {
          layout: 'CLASSIC',
          autoHide: DEFAULT_TIMER_CONTROL_SETTINGS.autoHide,
        },
      },
      {
        raw: { layout: '', autoHide: 'true' },
        expected: {
          layout: DEFAULT_TIMER_CONTROL_SETTINGS.layout,
          autoHide: true,
        },
      },
      {
        raw: { layout: 'DOCK', autoHide: 'false' },
        expected: {
          layout: 'DOCK',
          autoHide: false,
        },
      },
      {
        raw: { layout: 'INVALID', autoHide: 'true' },
        expected: {
          layout: DEFAULT_TIMER_CONTROL_SETTINGS.layout,
          autoHide: true,
        },
      },
    ])(
      '손상 문자열 입력 %o에 대해 필드별로 기본값 fallback을 적용한다',
      ({ raw, expected }) => {
        expect(parseGuestTimerControlValues(raw)).toEqual(expected);
      },
    );
  });
});
