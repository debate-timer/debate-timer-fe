import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetTooltipCoordinator } from '../../../components/Tooltip/tooltipCoordinator';
import {
  LONG_PRESS_DELAY_MS,
  TOUCH_DISMISS_DELAY_MS,
} from '../../../components/Tooltip/useTooltip';
import TimerPrimaryDock, {
  type TimerPrimaryDockTone,
} from './TimerPrimaryDock';
import {
  TIMER_DOCK_SURFACE_CLASS,
  TIMER_PRIMARY_DOCK_SIZE_CLASS,
} from './timerDockStyles';

describe('주 타이머 도크(TimerPrimaryDock)', () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    resetTooltipCoordinator();
  });

  it('초기화 버튼과 재생/일시정지 버튼을 순서대로 렌더링하고 상태에 따라 onStart·onPause·onReset을 호출한다', async () => {
    const user = userEvent.setup();
    const handleStart = vi.fn();
    const handlePause = vi.fn();
    const handleReset = vi.fn();

    const { rerender } = render(
      <TimerPrimaryDock
        isRunning={false}
        tone="PROS"
        onStart={handleStart}
        onPause={handlePause}
        onReset={handleReset}
      />,
    );

    const toolbar = screen.getByRole('toolbar', { name: '주 타이머 조작부' });
    const buttons = within(toolbar).getAllByRole('button');
    expect(buttons).toHaveLength(2);
    expect(buttons[0]).toHaveAccessibleName('타이머 초기화');
    expect(buttons[1]).toHaveAccessibleName('재생');
    expect(buttons[1]).toHaveAttribute('aria-pressed', 'false');

    await user.click(buttons[0]);
    expect(handleReset).toHaveBeenCalledTimes(1);

    await user.click(buttons[1]);
    expect(handleStart).toHaveBeenCalledTimes(1);
    expect(handlePause).not.toHaveBeenCalled();

    rerender(
      <TimerPrimaryDock
        isRunning
        tone="PROS"
        onStart={handleStart}
        onPause={handlePause}
        onReset={handleReset}
      />,
    );

    expect(buttons[1]).toHaveAccessibleName('일시정지');
    expect(buttons[1]).toHaveAttribute('aria-pressed', 'true');

    await user.click(buttons[1]);
    expect(handlePause).toHaveBeenCalledTimes(1);
  });

  it.each<{ tone: TimerPrimaryDockTone; expectedClass: string }>([
    { tone: 'PROS', expectedClass: 'bg-stance-blue' },
    { tone: 'CONS', expectedClass: 'bg-stance-red' },
    { tone: 'NEUTRAL', expectedClass: 'bg-neutral-900' },
    { tone: 'BRAND', expectedClass: 'bg-brand' },
  ])(
    'tone($tone)에 맞는 강조 색상 클래스를 적용하고 data-dock-tier="primary" 및 통일 외곽 클래스를 가진다',
    ({ tone, expectedClass }) => {
      render(
        <TimerPrimaryDock
          isRunning={false}
          tone={tone}
          onStart={vi.fn()}
          onPause={vi.fn()}
          onReset={vi.fn()}
          data-testid="primary-dock"
        />,
      );

      const toolbar = screen.getByTestId('primary-dock');
      expect(toolbar).toHaveAttribute('data-dock-tier', 'primary');
      expect(toolbar).toHaveClass(
        TIMER_DOCK_SURFACE_CLASS,
        TIMER_PRIMARY_DOCK_SIZE_CLASS,
      );

      const playButton = screen.getByRole('button', { name: '재생' });
      expect(playButton).toHaveClass(expectedClass);
    },
  );

  it('isDisabled가 true이면 두 버튼 모두 disabled 처리되어 클릭이 차단되지만 마우스 호버·터치 롱프레스(450ms) 시 공용 툴팁은 정상 노출된다', async () => {
    const user = userEvent.setup();
    const handleStart = vi.fn();
    const handlePause = vi.fn();
    const handleReset = vi.fn();

    render(
      <TimerPrimaryDock
        isRunning={false}
        tone="CONS"
        isDisabled
        playPauseShortcut="Space"
        resetShortcut="R"
        onStart={handleStart}
        onPause={handlePause}
        onReset={handleReset}
      />,
    );

    const toolbar = screen.getByRole('toolbar', { name: '주 타이머 조작부' });
    expect(toolbar).toHaveClass('opacity-45', 'grayscale-[30%]');

    const resetButton = screen.getByRole('button', { name: '타이머 초기화' });
    const playButton = screen.getByRole('button', { name: '재생' });
    expect(resetButton).toBeDisabled();
    expect(playButton).toBeDisabled();

    await user.click(resetButton);
    await user.click(playButton);
    expect(handleReset).not.toHaveBeenCalled();
    expect(handleStart).not.toHaveBeenCalled();
    expect(handlePause).not.toHaveBeenCalled();

    vi.useFakeTimers();

    const resetWrapper = resetButton.parentElement as HTMLElement;
    fireEvent.pointerEnter(resetWrapper, { pointerType: 'mouse' });
    const resetTooltip = screen.getByRole('tooltip');
    expect(resetTooltip).toHaveTextContent('타이머 초기화');
    expect(resetTooltip).toHaveTextContent('(R)');

    fireEvent.pointerLeave(resetWrapper, { pointerType: 'mouse' });
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

    const playWrapper = playButton.parentElement as HTMLElement;
    fireEvent.pointerDown(playWrapper, {
      pointerType: 'touch',
      isPrimary: true,
      pointerId: 1,
      clientX: 40,
      clientY: 40,
    });
    act(() => {
      vi.advanceTimersByTime(LONG_PRESS_DELAY_MS);
    });

    const playTooltip = screen.getByRole('tooltip');
    expect(playTooltip).toHaveTextContent('재생');
    expect(playTooltip).toHaveTextContent('(Space)');

    fireEvent.pointerUp(playWrapper, {
      pointerType: 'touch',
      isPrimary: true,
      pointerId: 1,
    });
    act(() => {
      vi.advanceTimersByTime(TOUCH_DISMISS_DELAY_MS);
    });
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('isPlayDisabled가 true이고 정지 중이면 재생 버튼만 비활성화되고 초기화 버튼은 활성 상태를 유지한다', async () => {
    const user = userEvent.setup();
    const handleStart = vi.fn();
    const handlePause = vi.fn();
    const handleReset = vi.fn();

    const { rerender } = render(
      <TimerPrimaryDock
        isRunning={false}
        tone="BRAND"
        isPlayDisabled
        onStart={handleStart}
        onPause={handlePause}
        onReset={handleReset}
      />,
    );

    const resetButton = screen.getByRole('button', { name: '타이머 초기화' });
    const playButton = screen.getByRole('button', { name: '재생' });

    expect(resetButton).toBeEnabled();
    expect(playButton).toBeDisabled();

    await user.click(resetButton);
    expect(handleReset).toHaveBeenCalledTimes(1);

    await user.click(playButton);
    expect(handleStart).not.toHaveBeenCalled();

    rerender(
      <TimerPrimaryDock
        isRunning
        tone="BRAND"
        isPlayDisabled
        onStart={handleStart}
        onPause={handlePause}
        onReset={handleReset}
      />,
    );

    const pauseButton = screen.getByRole('button', { name: '일시정지' });
    expect(pauseButton).toBeEnabled();

    await user.click(pauseButton);
    expect(handlePause).toHaveBeenCalledTimes(1);
  });

  it('단축키(Space, R) 전달 시 툴팁에 버튼 역할과 단축키를 함께 표시하고 생략 시 역할만 표시한다', () => {
    const { rerender } = render(
      <TimerPrimaryDock
        isRunning={false}
        tone="PROS"
        playPauseShortcut="Space"
        resetShortcut="R"
        onStart={vi.fn()}
        onPause={vi.fn()}
        onReset={vi.fn()}
      />,
    );

    const resetButton = screen.getByRole('button', { name: '타이머 초기화' });
    const playButton = screen.getByRole('button', { name: '재생' });

    fireEvent.pointerEnter(resetButton, { pointerType: 'mouse' });
    const resetTooltip = screen.getByRole('tooltip');
    expect(resetTooltip).toHaveTextContent('타이머 초기화');
    expect(resetTooltip).toHaveTextContent('(R)');
    fireEvent.pointerLeave(resetButton, { pointerType: 'mouse' });

    fireEvent.pointerEnter(playButton, { pointerType: 'mouse' });
    const playTooltip = screen.getByRole('tooltip');
    expect(playTooltip).toHaveTextContent('재생');
    expect(playTooltip).toHaveTextContent('(Space)');
    fireEvent.pointerLeave(playButton, { pointerType: 'mouse' });

    rerender(
      <TimerPrimaryDock
        isRunning={false}
        tone="PROS"
        onStart={vi.fn()}
        onPause={vi.fn()}
        onReset={vi.fn()}
      />,
    );

    fireEvent.pointerEnter(resetButton, { pointerType: 'mouse' });
    const resetTextTooltip = screen.getByText('타이머 초기화').closest('div');
    expect(resetTextTooltip).toBeInTheDocument();
    expect(resetTextTooltip).toHaveTextContent('타이머 초기화');
    expect(resetTextTooltip?.textContent).not.toContain('(');
    fireEvent.pointerLeave(resetButton, { pointerType: 'mouse' });

    fireEvent.pointerEnter(playButton, { pointerType: 'mouse' });
    const playTextTooltip = screen.getByText('재생').closest('div');
    expect(playTextTooltip).toBeInTheDocument();
    expect(playTextTooltip).toHaveTextContent('재생');
    expect(playTextTooltip?.textContent).not.toContain('(');
  });

  it('초기화 버튼과 재생/일시정지 버튼은 시각적 위계를 구분하는 크기 대비 클래스를 가진다', () => {
    const { rerender } = render(
      <TimerPrimaryDock
        isRunning={false}
        tone="PROS"
        onStart={vi.fn()}
        onPause={vi.fn()}
        onReset={vi.fn()}
      />,
    );

    const resetButton = screen.getByRole('button', { name: '타이머 초기화' });
    const playButton = screen.getByRole('button', { name: '재생' });

    expect(resetButton).toHaveClass('size-11', 'md:size-12', 'short:size-11');
    expect(playButton).toHaveClass('size-15', 'md:size-16', 'short:size-13');

    const resetIcon = resetButton.querySelector('svg');
    const playIcon = playButton.querySelector('svg');
    expect(resetIcon).toHaveClass('size-4.5', 'md:size-5');
    expect(playIcon).toHaveClass('size-6', 'translate-x-0.5', 'md:size-7');

    rerender(
      <TimerPrimaryDock
        isRunning
        tone="PROS"
        onStart={vi.fn()}
        onPause={vi.fn()}
        onReset={vi.fn()}
      />,
    );

    const pauseButton = screen.getByRole('button', { name: '일시정지' });
    expect(pauseButton).toHaveClass('size-15', 'md:size-16', 'short:size-13');

    const pauseIcon = pauseButton.querySelector('svg');
    expect(pauseIcon).toHaveClass('size-7', 'md:size-8');
  });
});
