import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetTooltipCoordinator } from '../../../components/Tooltip/tooltipCoordinator';
import {
  LONG_PRESS_DELAY_MS,
  TOUCH_DISMISS_DELAY_MS,
} from '../../../components/Tooltip/useTooltip';
import DTRightArrow from '../../../components/icons/RightArrow';
import TimerSubDock, { TimerSubDockButton } from './TimerSubDock';
import {
  TIMER_DOCK_SURFACE_CLASS,
  TIMER_SUB_DOCK_SIZE_CLASS,
} from './timerDockStyles';

describe('TimerSubDock', () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
    resetTooltipCoordinator();
  });

  it('서브 도크는 data-dock-tier="sub" 및 주 도크와 동일한 외곽 표면 클래스(TIMER_DOCK_SURFACE_CLASS)와 서브 높이 클래스(TIMER_SUB_DOCK_SIZE_CLASS)를 가진다', () => {
    const { rerender } = render(
      <TimerSubDock className="custom-sub-dock">
        <TimerSubDockButton
          aria-label="답변 시간"
          tooltipContent="답변 시간 열기"
        >
          답변 시간
        </TimerSubDockButton>
      </TimerSubDock>,
    );

    const toolbar = screen.getByRole('toolbar', { name: '보조 조작부' });
    expect(toolbar).toHaveAttribute('data-dock-tier', 'sub');
    expect(toolbar).toHaveClass(
      ...TIMER_DOCK_SURFACE_CLASS.split(' '),
      ...TIMER_SUB_DOCK_SIZE_CLASS.split(' '),
      'custom-sub-dock',
    );

    rerender(
      <TimerSubDock aria-label="화면 이동 조작부">
        <TimerSubDockButton
          aria-label="종료 화면"
          tooltipContent="토론 종료 화면으로 돌아가기"
        >
          종료 화면
        </TimerSubDockButton>
      </TimerSubDock>,
    );

    expect(
      screen.getByRole('toolbar', { name: '화면 이동 조작부' }),
    ).toBeInTheDocument();
  });

  it('TimerSubDockButton은 isActive 생략 시 aria-pressed를 부여하지 않고, isActive가 boolean이면 aria-pressed와 활성 스타일을 반영한다', () => {
    const { rerender } = render(
      <TimerSubDock>
        <TimerSubDockButton
          aria-label="답변 시간"
          tooltipContent="답변 시간 타이머 열기"
        >
          답변 시간
        </TimerSubDockButton>
      </TimerSubDock>,
    );

    const button = screen.getByRole('button', { name: '답변 시간' });
    expect(button).toHaveAttribute('type', 'button');
    expect(button).not.toHaveAttribute('aria-pressed');
    expect(button).toHaveClass(
      'border-neutral-200',
      'bg-neutral-100',
      'text-neutral-800',
    );

    rerender(
      <TimerSubDock>
        <TimerSubDockButton
          aria-label="답변 시간"
          tooltipContent="답변 시간 타이머 열기"
          isActive={false}
        >
          답변 시간
        </TimerSubDockButton>
      </TimerSubDock>,
    );

    expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(button).toHaveClass(
      'border-neutral-200',
      'bg-neutral-100',
      'text-neutral-800',
    );

    rerender(
      <TimerSubDock>
        <TimerSubDockButton
          aria-label="답변 시간"
          tooltipContent="답변 시간 타이머 닫기"
          isActive
        >
          답변 시간
        </TimerSubDockButton>
      </TimerSubDock>,
    );

    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(button).toHaveClass(
      'border-brand-hover',
      'bg-brand/25',
      'text-neutral-900',
    );
  });

  describe('공용 Tooltip 통합 및 입력 경로', () => {
    it('TimerSubDockButton은 마우스 호버 시 단축키가 포함된 공용 Tooltip을 표시하고 이탈 시 닫는다', () => {
      render(
        <TimerSubDock>
          <TimerSubDockButton
            aria-label="답변 시간"
            tooltipContent="답변 시간 열기"
            shortcut="Shift"
          >
            답변 시간
          </TimerSubDockButton>
        </TimerSubDock>,
      );

      const button = screen.getByRole('button', { name: '답변 시간' });
      fireEvent.pointerEnter(button, { pointerType: 'mouse' });

      const tooltip = screen.getByRole('tooltip');
      expect(tooltip).toHaveTextContent('답변 시간 열기');
      expect(tooltip).toHaveTextContent('(Shift)');

      fireEvent.pointerLeave(button, { pointerType: 'mouse' });
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    it('TimerSubDockButton은 터치 롱프레스(450ms) 시 단축키가 포함된 공용 Tooltip을 표시하고 직후 클릭을 억제한다', () => {
      vi.useFakeTimers();
      const handleClick = vi.fn();

      render(
        <TimerSubDock>
          <TimerSubDockButton
            aria-label="답변 시간"
            tooltipContent="답변 시간 열기"
            shortcut="Shift"
            onClick={handleClick}
          >
            답변 시간
          </TimerSubDockButton>
        </TimerSubDock>,
      );

      const button = screen.getByRole('button', { name: '답변 시간' });
      fireEvent.pointerDown(button, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 1,
        clientX: 100,
        clientY: 100,
      });

      act(() => {
        vi.advanceTimersByTime(LONG_PRESS_DELAY_MS);
      });

      const tooltip = screen.getByRole('tooltip');
      expect(tooltip).toHaveTextContent('답변 시간 열기');
      expect(tooltip).toHaveTextContent('(Shift)');

      fireEvent.pointerUp(button, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 1,
        clientX: 100,
        clientY: 100,
      });
      fireEvent.click(button);

      expect(handleClick).not.toHaveBeenCalled();

      act(() => {
        vi.advanceTimersByTime(TOUCH_DISMISS_DELAY_MS);
      });
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    it('TimerSubDockButton은 키보드 포커스 시 단축키가 포함된 공용 Tooltip을 표시하고 Escape로 닫는다', async () => {
      const user = userEvent.setup();

      render(
        <TimerSubDock>
          <TimerSubDockButton
            aria-label="작전 시간"
            tooltipContent="작전 시간 사용"
            shortcut="Enter"
          >
            작전 시간
          </TimerSubDockButton>
        </TimerSubDock>,
      );

      const button = screen.getByRole('button', { name: '작전 시간' });
      await user.tab();

      expect(button).toHaveFocus();
      const tooltip = screen.getByRole('tooltip');
      expect(tooltip).toHaveTextContent('작전 시간 사용');
      expect(tooltip).toHaveTextContent('(Enter)');

      await user.keyboard('{Escape}');
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
      expect(button).toHaveFocus();
    });

    it('disabled 상태에서도 마우스 호버와 터치 롱프레스 시 단축키가 포함된 공용 Tooltip이 동작한다', () => {
      vi.useFakeTimers();

      render(
        <TimerSubDock>
          <TimerSubDockButton
            aria-label="작전 시간"
            tooltipContent="현재 차례에서는 사용할 수 없음"
            shortcut="Enter"
            disabled
          >
            작전 시간
          </TimerSubDockButton>
        </TimerSubDock>,
      );

      const disabledButton = screen.getByRole('button', { name: '작전 시간' });
      expect(disabledButton).toBeDisabled();
      expect(disabledButton).toHaveClass(
        'disabled:cursor-not-allowed',
        'disabled:border-neutral-200',
        'disabled:bg-neutral-50',
        'disabled:text-neutral-400',
      );

      const wrapper = disabledButton.parentElement as HTMLElement;
      fireEvent.pointerEnter(wrapper, { pointerType: 'mouse' });

      let tooltip = screen.getByRole('tooltip');
      expect(tooltip).toHaveTextContent('현재 차례에서는 사용할 수 없음');
      expect(tooltip).toHaveTextContent('(Enter)');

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

      tooltip = screen.getByRole('tooltip');
      expect(tooltip).toHaveTextContent('현재 차례에서는 사용할 수 없음');
      expect(tooltip).toHaveTextContent('(Enter)');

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
  });

  it('iconOnly 변형은 정사각형 44px(size-11) 치수를 적용하고 클릭 시 onClick을 호출한다', async () => {
    const user = userEvent.setup();
    const handleClick = vi.fn();

    render(
      <TimerSubDock aria-label="화면 이동 조작부">
        <TimerSubDockButton
          iconOnly
          aria-label="토론 종료 화면으로 돌아가기"
          tooltipContent="토론 종료 화면으로 돌아가기"
          onClick={handleClick}
        >
          <DTRightArrow aria-hidden="true" className="size-5" />
        </TimerSubDockButton>
      </TimerSubDock>,
    );

    const button = screen.getByRole('button', {
      name: '토론 종료 화면으로 돌아가기',
    });
    expect(button).toHaveClass('size-11', 'shrink-0', 'p-0');
    expect(button).not.toHaveClass('px-3.5');

    await user.click(button);
    expect(handleClick).toHaveBeenCalledTimes(1);
  });
});
