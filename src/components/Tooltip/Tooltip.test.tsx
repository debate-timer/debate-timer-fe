import { createRef, type ReactNode } from 'react';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Tooltip from './Tooltip';
import { resetTooltipCoordinator } from './tooltipCoordinator';
import { LONG_PRESS_DELAY_MS, TOUCH_DISMISS_DELAY_MS } from './useTooltip';

function createDomRect(
  left: number,
  top: number,
  width: number,
  height: number,
): DOMRect {
  return {
    x: left,
    y: top,
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    toJSON: () => ({}),
  };
}

describe('공용 Tooltip 컴포넌트', () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
    resetTooltipCoordinator();
  });

  describe('마우스 입력 경로', () => {
    it('pointerType이 mouse인 진입 시 document.body 포털에 노출되고 이탈 시 사라진다', () => {
      const { container } = render(
        <Tooltip content="타이머 시작">
          <button type="button">시작</button>
        </Tooltip>,
      );

      const trigger = screen.getByRole('button', { name: '시작' });
      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' });

      const tooltip = screen.getByRole('tooltip', { name: '타이머 시작' });
      expect(tooltip).toBeInTheDocument();
      expect(tooltip.parentElement).toBe(document.body);
      expect(container.contains(tooltip)).toBe(false);

      fireEvent.pointerLeave(trigger, { pointerType: 'mouse' });
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });
  });

  describe('터치 입력 경로', () => {
    it('450ms 미만 짧은 탭 시 툴팁이 노출되지 않고 sticky hover 없이 onClick이 1회 실행된다', () => {
      vi.useFakeTimers();
      const handleClick = vi.fn();

      render(
        <Tooltip content="타이머 시작">
          <button type="button" onClick={handleClick}>
            시작
          </button>
        </Tooltip>,
      );

      const trigger = screen.getByRole('button', { name: '시작' });
      fireEvent.pointerEnter(trigger, { pointerType: 'touch' });
      fireEvent.pointerDown(trigger, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 1,
        clientX: 100,
        clientY: 100,
      });

      act(() => {
        vi.advanceTimersByTime(200);
      });

      fireEvent.pointerUp(trigger, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 1,
        clientX: 100,
        clientY: 100,
      });
      fireEvent.click(trigger);
      fireEvent.pointerLeave(trigger, { pointerType: 'touch' });

      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
      expect(handleClick).toHaveBeenCalledTimes(1);

      act(() => {
        vi.advanceTimersByTime(LONG_PRESS_DELAY_MS);
      });
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    it('450ms 롱프레스 시 툴팁이 노출되고 직후 onClick이 억제되며 2000ms 후 자동으로 닫힌다', () => {
      vi.useFakeTimers();
      const handleClick = vi.fn();

      render(
        <Tooltip content="타이머 시작">
          <button type="button" onClick={handleClick}>
            시작
          </button>
        </Tooltip>,
      );

      const trigger = screen.getByRole('button', { name: '시작' });
      fireEvent.pointerDown(trigger, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 1,
        clientX: 100,
        clientY: 100,
      });

      act(() => {
        vi.advanceTimersByTime(LONG_PRESS_DELAY_MS);
      });

      expect(
        screen.getByRole('tooltip', { name: '타이머 시작' }),
      ).toBeInTheDocument();

      fireEvent.pointerUp(trigger, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 1,
        clientX: 100,
        clientY: 100,
      });
      fireEvent.click(trigger);

      expect(handleClick).not.toHaveBeenCalled();

      act(() => {
        vi.advanceTimersByTime(TOUCH_DISMISS_DELAY_MS - 1);
      });
      expect(screen.getByRole('tooltip')).toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    it('터치 롱프레스 중 이동 임계값 초과(> 10px) 시 예약이 취소된다', () => {
      vi.useFakeTimers();

      render(
        <Tooltip content="타이머 시작">
          <button type="button">시작</button>
        </Tooltip>,
      );

      const trigger = screen.getByRole('button', { name: '시작' });
      fireEvent.pointerDown(trigger, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 1,
        clientX: 100,
        clientY: 100,
      });
      fireEvent.pointerMove(trigger, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 1,
        clientX: 111,
        clientY: 100,
      });

      act(() => {
        vi.advanceTimersByTime(LONG_PRESS_DELAY_MS);
      });
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    it('터치 롱프레스 중 스크롤 시 예약이 취소된다', () => {
      vi.useFakeTimers();

      render(
        <Tooltip content="타이머 시작">
          <button type="button">시작</button>
        </Tooltip>,
      );

      const trigger = screen.getByRole('button', { name: '시작' });
      fireEvent.pointerDown(trigger, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 1,
        clientX: 100,
        clientY: 100,
      });
      fireEvent.scroll(window);

      act(() => {
        vi.advanceTimersByTime(LONG_PRESS_DELAY_MS);
      });
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    it('터치 롱프레스 중 pointercancel 시 예약이 취소된다', () => {
      vi.useFakeTimers();

      render(
        <Tooltip content="타이머 시작">
          <button type="button">시작</button>
        </Tooltip>,
      );

      const trigger = screen.getByRole('button', { name: '시작' });
      fireEvent.pointerDown(trigger, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 1,
        clientX: 100,
        clientY: 100,
      });
      fireEvent.pointerCancel(trigger, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 1,
      });

      act(() => {
        vi.advanceTimersByTime(LONG_PRESS_DELAY_MS);
      });
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    it('터치 툴팁 열림 중 바깥 영역 터치 시 즉시 닫힌다', () => {
      vi.useFakeTimers();

      render(
        <div>
          <div data-testid="outside-area">바깥 영역</div>
          <Tooltip content="타이머 시작">
            <button type="button">시작</button>
          </Tooltip>
        </div>,
      );

      const trigger = screen.getByRole('button', { name: '시작' });
      fireEvent.pointerDown(trigger, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 1,
        clientX: 100,
        clientY: 100,
      });

      act(() => {
        vi.advanceTimersByTime(LONG_PRESS_DELAY_MS);
      });
      fireEvent.pointerUp(trigger, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 1,
      });

      expect(screen.getByRole('tooltip')).toBeInTheDocument();

      fireEvent.pointerDown(screen.getByTestId('outside-area'), {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 2,
      });

      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    it('터치 툴팁 열림 중 다른 Tooltip 롱프레스 시 기존 툴팁이 즉시 닫히고 새 툴팁만 노출된다', () => {
      vi.useFakeTimers();

      render(
        <div>
          <Tooltip content="첫 번째 안내">
            <button type="button">첫 번째</button>
          </Tooltip>
          <Tooltip content="두 번째 안내">
            <button type="button">두 번째</button>
          </Tooltip>
        </div>,
      );

      const firstTrigger = screen.getByRole('button', { name: '첫 번째' });
      const secondTrigger = screen.getByRole('button', { name: '두 번째' });

      fireEvent.pointerDown(firstTrigger, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 1,
        clientX: 50,
        clientY: 50,
      });
      act(() => {
        vi.advanceTimersByTime(LONG_PRESS_DELAY_MS);
      });
      fireEvent.pointerUp(firstTrigger, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 1,
      });

      expect(
        screen.getByRole('tooltip', { name: '첫 번째 안내' }),
      ).toBeInTheDocument();

      fireEvent.pointerDown(secondTrigger, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 2,
        clientX: 150,
        clientY: 50,
      });
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(LONG_PRESS_DELAY_MS);
      });

      expect(
        screen.getByRole('tooltip', { name: '두 번째 안내' }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('tooltip', { name: '첫 번째 안내' }),
      ).not.toBeInTheDocument();
    });

    it('터치 툴팁 열림 중 스크롤 시 즉시 닫힌다', () => {
      vi.useFakeTimers();

      render(
        <Tooltip content="타이머 시작">
          <button type="button">시작</button>
        </Tooltip>,
      );

      const trigger = screen.getByRole('button', { name: '시작' });
      fireEvent.pointerDown(trigger, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 1,
        clientX: 100,
        clientY: 100,
      });
      act(() => {
        vi.advanceTimersByTime(LONG_PRESS_DELAY_MS);
      });

      expect(screen.getByRole('tooltip')).toBeInTheDocument();

      fireEvent.scroll(window);
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    it('터치 툴팁 열림 중 Escape 시 즉시 닫힌다', () => {
      vi.useFakeTimers();

      render(
        <Tooltip content="타이머 시작">
          <button type="button">시작</button>
        </Tooltip>,
      );

      const trigger = screen.getByRole('button', { name: '시작' });
      fireEvent.pointerDown(trigger, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 1,
        clientX: 100,
        clientY: 100,
      });
      act(() => {
        vi.advanceTimersByTime(LONG_PRESS_DELAY_MS);
      });

      expect(screen.getByRole('tooltip')).toBeInTheDocument();

      fireEvent.keyDown(window, { key: 'Escape' });
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });
  });

  describe('키보드 입력 경로', () => {
    it('Tab 포커스 시 노출되고 Escape로 닫히며 포커스는 유지되고 blur 시 닫힌다', async () => {
      const user = userEvent.setup();

      render(
        <div>
          <Tooltip content="타이머 시작">
            <button type="button">시작</button>
          </Tooltip>
          <button type="button">다음</button>
        </div>,
      );

      const trigger = screen.getByRole('button', { name: '시작' });
      const nextButton = screen.getByRole('button', { name: '다음' });

      await user.tab();
      expect(trigger).toHaveFocus();
      expect(
        screen.getByRole('tooltip', { name: '타이머 시작' }),
      ).toBeInTheDocument();

      await user.keyboard('{Escape}');
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
      expect(trigger).toHaveFocus();

      await user.tab();
      expect(nextButton).toHaveFocus();

      await user.tab({ shift: true });
      expect(trigger).toHaveFocus();
      expect(
        screen.getByRole('tooltip', { name: '타이머 시작' }),
      ).toBeInTheDocument();

      await user.tab();
      expect(nextButton).toHaveFocus();
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    it('마우스 클릭으로 포커스가 이동한 경우에는 툴팁이 노출되지 않는다', async () => {
      const user = userEvent.setup();

      render(
        <Tooltip content="타이머 시작">
          <button type="button">시작</button>
        </Tooltip>,
      );

      const trigger = screen.getByRole('button', { name: '시작' });
      await user.click(trigger);
      await user.unhover(trigger);

      expect(trigger).toHaveFocus();
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

      await user.click(document.body);
      fireEvent.pointerDown(trigger, { pointerType: 'mouse' });
      fireEvent.focus(trigger);

      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });
  });

  describe('단축키와 접근성(ARIA)', () => {
    it('shortcut 전달 시 내용과 단축키가 함께 표시되고 role="tooltip"과 기존 aria-describedby가 병합된다', () => {
      render(
        <div>
          <span id="existing-hint">추가 안내</span>
          <Tooltip content="재생" shortcut="Space">
            <button
              type="button"
              aria-label="재생"
              aria-describedby="existing-hint"
            >
              아이콘
            </button>
          </Tooltip>
        </div>,
      );

      const trigger = screen.getByRole('button', { name: '재생' });
      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' });

      const tooltip = screen.getByRole('tooltip');
      expect(tooltip).toHaveTextContent('재생');
      expect(tooltip).toHaveTextContent('(Space)');
      expect(tooltip.id).not.toBe('');
      expect(trigger).toHaveAttribute(
        'aria-describedby',
        `existing-hint ${tooltip.id}`,
      );

      fireEvent.pointerLeave(trigger, { pointerType: 'mouse' });
      expect(trigger).toHaveAttribute('aria-describedby', 'existing-hint');
    });

    it('버튼 aria-label과 content가 동일하고 shortcut이 없으면 aria-hidden="true"를 부여하고 연결하지 않는다', () => {
      render(
        <Tooltip content="재생">
          <button type="button" aria-label="재생">
            아이콘
          </button>
        </Tooltip>,
      );

      const trigger = screen.getByRole('button', { name: '재생' });
      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' });

      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
      const tooltipElement = screen.getByText('재생').closest('div');
      expect(tooltipElement).toHaveAttribute('aria-hidden', 'true');
      expect(tooltipElement).not.toHaveAttribute('role');
      expect(tooltipElement).not.toHaveAttribute('id');
      expect(trigger).not.toHaveAttribute('aria-describedby');
    });
  });

  describe('위치 계산과 뷰포트 경계 대응', () => {
    it('placement="top"/"bottom" 배치, 상하 자동 반전, 좌우 뷰포트 클램핑을 적용한다', () => {
      vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(
        300,
      );
      vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(200);

      let currentTriggerRect = createDomRect(130, 100, 40, 32);
      const tooltipRect = createDomRect(0, 0, 100, 36);

      vi.spyOn(
        HTMLElement.prototype,
        'getBoundingClientRect',
      ).mockImplementation(function mockGetBoundingClientRect(
        this: HTMLElement,
      ) {
        if (this.getAttribute('role') === 'tooltip') {
          return tooltipRect;
        }

        return currentTriggerRect;
      });

      const { rerender } = render(
        <Tooltip content="안내 문구" placement="top">
          <button type="button">버튼</button>
        </Tooltip>,
      );

      const trigger = screen.getByRole('button', { name: '버튼' });
      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' });

      let tooltip = screen.getByRole('tooltip');
      expect(tooltip.dataset.placement).toBe('top');
      expect(tooltip.style.top).toBe('56px');
      expect(tooltip.style.left).toBe('100px');
      expect(tooltip.style.maxWidth).toBe('284px');

      rerender(
        <Tooltip content="안내 문구" placement="bottom">
          <button type="button">버튼</button>
        </Tooltip>,
      );

      tooltip = screen.getByRole('tooltip');
      expect(tooltip.dataset.placement).toBe('bottom');
      expect(tooltip.style.top).toBe('140px');
      expect(tooltip.style.left).toBe('100px');

      fireEvent.pointerLeave(trigger, { pointerType: 'mouse' });

      currentTriggerRect = createDomRect(10, 10, 40, 32);
      rerender(
        <Tooltip content="안내 문구" placement="top">
          <button type="button">버튼</button>
        </Tooltip>,
      );

      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' });
      tooltip = screen.getByRole('tooltip');
      expect(tooltip.dataset.placement).toBe('bottom');
      expect(tooltip.style.top).toBe('50px');
      expect(tooltip.style.left).toBe('8px');

      fireEvent.pointerLeave(trigger, { pointerType: 'mouse' });

      currentTriggerRect = createDomRect(260, 100, 36, 32);
      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' });
      tooltip = screen.getByRole('tooltip');
      expect(tooltip.style.left).toBe('192px');
    });
  });

  describe('비활성 트리거, 모션 감소, 비활성화 및 자식 속성 보존', () => {
    it('disabled 버튼 자식에서도 마우스 호버와 터치 롱프레스로 툴팁이 노출된다', () => {
      vi.useFakeTimers();

      render(
        <Tooltip content="저장할 수 없음">
          <button type="button" disabled>
            저장
          </button>
        </Tooltip>,
      );

      const disabledButton = screen.getByRole('button', { name: '저장' });
      const wrapper = disabledButton.parentElement as HTMLElement;

      fireEvent.pointerEnter(wrapper, { pointerType: 'mouse' });
      expect(
        screen.getByRole('tooltip', { name: '저장할 수 없음' }),
      ).toBeInTheDocument();

      fireEvent.pointerLeave(wrapper, { pointerType: 'mouse' });
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

      fireEvent.pointerDown(wrapper, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 1,
        clientX: 40,
        clientY: 40,
      });
      act(() => {
        vi.advanceTimersByTime(LONG_PRESS_DELAY_MS);
      });
      expect(
        screen.getByRole('tooltip', { name: '저장할 수 없음' }),
      ).toBeInTheDocument();

      fireEvent.pointerUp(wrapper, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 1,
      });
      act(() => {
        vi.advanceTimersByTime(TOUCH_DISMISS_DELAY_MS);
      });
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    it('motion-reduce:animate-none 및 animate-tooltip-in 클래스를 적용한다', () => {
      render(
        <Tooltip content="애니메이션 확인">
          <button type="button">버튼</button>
        </Tooltip>,
      );

      const trigger = screen.getByRole('button', { name: '버튼' });
      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' });

      const tooltip = screen.getByRole('tooltip');
      expect(tooltip).toHaveClass(
        'animate-tooltip-in',
        'motion-reduce:animate-none',
      );
    });

    it('disabled prop이 true이면 툴팁이 노출되지 않는다', () => {
      render(
        <Tooltip content="비활성 툴팁" disabled>
          <button type="button">버튼</button>
        </Tooltip>,
      );

      const trigger = screen.getByRole('button', { name: '버튼' });
      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' });

      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    it.each<ReactNode>(['', '   ', null, undefined, false])(
      'content가 비어 있으면(%p) 툴팁이 노출되지 않는다',
      (emptyContent) => {
        render(
          <Tooltip content={emptyContent}>
            <button type="button">버튼</button>
          </Tooltip>,
        );

        const trigger = screen.getByRole('button', { name: '버튼' });
        fireEvent.pointerEnter(trigger, { pointerType: 'mouse' });

        expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
      },
    );

    it('기존 자식의 객체/함수 ref와 onClick, onFocus 핸들러를 손상 없이 유지한다', async () => {
      const user = userEvent.setup();
      const objectRef = createRef<HTMLButtonElement>();
      const handleObjectRefClick = vi.fn();
      const handleObjectRefFocus = vi.fn();

      render(
        <Tooltip content="안내">
          <button
            ref={objectRef}
            type="button"
            onClick={handleObjectRefClick}
            onFocus={handleObjectRefFocus}
          >
            객체 참조 버튼
          </button>
        </Tooltip>,
      );

      const objectButton = screen.getByRole('button', {
        name: '객체 참조 버튼',
      });
      expect(objectRef.current).toBe(objectButton);

      await user.tab();
      expect(handleObjectRefFocus).toHaveBeenCalledTimes(1);

      await user.click(objectButton);
      expect(handleObjectRefClick).toHaveBeenCalledTimes(1);

      cleanup();

      const callbackRef = vi.fn();
      render(
        <Tooltip content="안내">
          <button ref={callbackRef} type="button">
            콜백 참조 버튼
          </button>
        </Tooltip>,
      );

      const callbackButton = screen.getByRole('button', {
        name: '콜백 참조 버튼',
      });
      expect(callbackRef).toHaveBeenCalledWith(callbackButton);
    });

    it('자식 콜백 ref가 반환한 정리 함수와 객체 ref 정리를 언마운트·교체 시 실행한다', () => {
      const cleanupA = vi.fn();
      const cleanupB = vi.fn();
      const callbackRefA = vi.fn(() => cleanupA);
      const callbackRefB = vi.fn(() => cleanupB);
      const nullArgCallbackRef = vi.fn();
      const objectRef = createRef<HTMLButtonElement>();

      const { rerender, unmount } = render(
        <Tooltip content="안내">
          <button ref={callbackRefA} type="button">
            정리 함수 버튼
          </button>
        </Tooltip>,
      );

      expect(callbackRefA).toHaveBeenCalledTimes(1);
      expect(cleanupA).not.toHaveBeenCalled();

      rerender(
        <Tooltip content="안내">
          <button ref={callbackRefB} type="button">
            정리 함수 버튼
          </button>
        </Tooltip>,
      );

      expect(cleanupA).toHaveBeenCalledTimes(1);
      expect(callbackRefA).toHaveBeenCalledTimes(1);
      expect(callbackRefB).toHaveBeenCalledTimes(1);

      rerender(
        <Tooltip content="안내">
          <button ref={nullArgCallbackRef} type="button">
            정리 함수 버튼
          </button>
        </Tooltip>,
      );

      expect(cleanupB).toHaveBeenCalledTimes(1);

      rerender(
        <Tooltip content="안내">
          <button ref={objectRef} type="button">
            정리 함수 버튼
          </button>
        </Tooltip>,
      );

      expect(nullArgCallbackRef).toHaveBeenLastCalledWith(null);
      expect(objectRef.current).toBeInstanceOf(HTMLButtonElement);

      unmount();

      expect(objectRef.current).toBeNull();
    });
  });
});
