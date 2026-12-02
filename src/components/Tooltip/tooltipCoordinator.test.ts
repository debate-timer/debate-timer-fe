import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ensureInputModalityTracking,
  isTriggerFocusVisible,
  registerActiveTooltip,
  resetTooltipCoordinator,
  resolveShouldDescribeTrigger,
  unregisterActiveTooltip,
} from './tooltipCoordinator';

describe('툴팁 조율기(tooltipCoordinator)', () => {
  afterEach(() => {
    resetTooltipCoordinator();
  });

  describe('단일 활성 툴팁 조율', () => {
    it('새 툴팁을 등록하면 이전에 활성화된 다른 툴팁의 close를 즉시 호출한다', () => {
      const firstClose = vi.fn();
      const secondClose = vi.fn();

      registerActiveTooltip('tooltip-1', firstClose);
      registerActiveTooltip('tooltip-2', secondClose);

      expect(firstClose).toHaveBeenCalledTimes(1);
      expect(secondClose).not.toHaveBeenCalled();
    });

    it('같은 ID로 다시 등록할 때는 자신의 close를 호출하지 않는다', () => {
      const firstClose = vi.fn();
      const updatedClose = vi.fn();

      registerActiveTooltip('tooltip-1', firstClose);
      registerActiveTooltip('tooltip-1', updatedClose);

      expect(firstClose).not.toHaveBeenCalled();
      expect(updatedClose).not.toHaveBeenCalled();

      const otherClose = vi.fn();
      registerActiveTooltip('tooltip-2', otherClose);

      expect(firstClose).not.toHaveBeenCalled();
      expect(updatedClose).toHaveBeenCalledTimes(1);
    });

    it('이전 툴팁의 close 콜백이 unregisterActiveTooltip을 호출해도 새 활성 툴팁을 유지한다', () => {
      const firstClose = vi.fn(() => {
        unregisterActiveTooltip('tooltip-1');
      });
      const secondClose = vi.fn();

      registerActiveTooltip('tooltip-1', firstClose);
      registerActiveTooltip('tooltip-2', secondClose);

      expect(firstClose).toHaveBeenCalledTimes(1);

      registerActiveTooltip('tooltip-3', vi.fn());
      expect(secondClose).toHaveBeenCalledTimes(1);
    });

    it('unregisterActiveTooltip은 일치하는 ID만 해제하고 다른 활성 툴팁은 유지한다', () => {
      const activeClose = vi.fn();
      const nextClose = vi.fn();

      registerActiveTooltip('tooltip-1', activeClose);
      unregisterActiveTooltip('tooltip-other');

      registerActiveTooltip('tooltip-2', nextClose);
      expect(activeClose).toHaveBeenCalledTimes(1);

      unregisterActiveTooltip('tooltip-2');
      registerActiveTooltip('tooltip-3', vi.fn());
      expect(nextClose).not.toHaveBeenCalled();
    });
  });

  describe('전역 입력 모달리티 추적', () => {
    it('ensureInputModalityTracking 이후 Tab keydown 뒤에는 true, pointerdown 뒤에는 false를 반환한다', () => {
      const button = document.createElement('button');
      document.body.appendChild(button);

      try {
        ensureInputModalityTracking();

        document.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }),
        );
        expect(isTriggerFocusVisible(button)).toBe(true);

        document.dispatchEvent(new Event('pointerdown', { bubbles: true }));
        expect(isTriggerFocusVisible(button)).toBe(false);
      } finally {
        button.remove();
      }
    });

    it.each([
      { key: 'k', modifier: { ctrlKey: true } },
      { key: 'k', modifier: { metaKey: true } },
      { key: 'k', modifier: { altKey: true } },
    ])(
      '조합키($key) 입력은 모달리티를 keyboard로 바꾸지 않는다',
      ({ key, modifier }) => {
        const button = document.createElement('button');
        document.body.appendChild(button);

        try {
          ensureInputModalityTracking();
          document.dispatchEvent(new Event('pointerdown', { bubbles: true }));

          document.dispatchEvent(
            new KeyboardEvent('keydown', {
              key,
              bubbles: true,
              ...modifier,
            }),
          );

          expect(isTriggerFocusVisible(button)).toBe(false);
        } finally {
          button.remove();
        }
      },
    );
  });

  describe('접근성 중복 낭독 방지 판별', () => {
    it('aria-label과 content가 앞뒤 공백 포함 동일 문자열이고 단축키가 없으면 false를 반환한다', () => {
      expect(
        resolveShouldDescribeTrigger({
          content: '  일시정지  ',
          triggerAriaLabel: '일시정지',
        }),
      ).toBe(false);
    });

    it('aria-label과 동일 문구라도 유효한 shortcut이 있으면 true를 반환한다', () => {
      expect(
        resolveShouldDescribeTrigger({
          content: '일시정지',
          triggerAriaLabel: '일시정지',
          shortcut: 'Space',
        }),
      ).toBe(true);
    });

    it('공백만 있는 shortcut은 없는 것으로 취급한다', () => {
      expect(
        resolveShouldDescribeTrigger({
          content: '일시정지',
          triggerAriaLabel: '일시정지',
          shortcut: '   ',
        }),
      ).toBe(false);
    });

    it('aria-label과 다른 설명 문구거나 aria-label이 없으면 true를 반환한다', () => {
      expect(
        resolveShouldDescribeTrigger({
          content: '현재 발언 타이머를 일시정지합니다',
          triggerAriaLabel: '일시정지',
        }),
      ).toBe(true);

      expect(
        resolveShouldDescribeTrigger({
          content: '일시정지',
        }),
      ).toBe(true);

      expect(
        resolveShouldDescribeTrigger({
          content: ['일시정지', ' 단축키'],
          triggerAriaLabel: '일시정지',
        }),
      ).toBe(true);
    });

    it('describeTrigger가 명시되면 자동 판별보다 우선한다', () => {
      expect(
        resolveShouldDescribeTrigger({
          content: '일시정지',
          triggerAriaLabel: '일시정지',
          describeTrigger: true,
        }),
      ).toBe(true);

      expect(
        resolveShouldDescribeTrigger({
          content: '상세 안내 문구',
          triggerAriaLabel: '일시정지',
          shortcut: 'Space',
          describeTrigger: false,
        }),
      ).toBe(false);
    });
  });
});
