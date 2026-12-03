import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetTooltipCoordinator } from '../../../components/Tooltip/tooltipCoordinator';
import { Stance } from '../../../types/type';
import NormalTimerDock, { type NormalTimerDockProps } from './NormalTimerDock';
import { CENTERED_PRIMARY_DOCK_ROW_CLASS } from './timerDockStyles';

function renderNormalTimerDock(overrides: Partial<NormalTimerDockProps> = {}) {
  const defaultProps: NormalTimerDockProps = {
    stance: 'PROS',
    isRunning: false,
    isAnswerTimeEnabled: true,
    isAnswerTimerActive: false,
    isAdditionalTimerAvailable: true,
    isTimeoutOpen: false,
    onStart: vi.fn(),
    onPause: vi.fn(),
    onReset: vi.fn(),
    onToggleAnswerTimer: vi.fn(),
    onOpenTimeoutModal: vi.fn(),
  };

  return {
    ...render(<NormalTimerDock {...defaultProps} {...overrides} />),
    props: { ...defaultProps, ...overrides },
  };
}

describe('일반 타이머 도크(NormalTimerDock)', () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    resetTooltipCoordinator();
  });

  it('좌측 작전 시간 서브 도크, 중앙 주 도크, 우측 답변 시간 서브 도크를 3개의 독립된 도크로 렌더링한다', () => {
    renderNormalTimerDock({ className: 'custom-normal-dock' });

    const region = screen.getByRole('region', { name: '일반 타이머 조작부' });
    expect(region).toHaveClass(
      ...CENTERED_PRIMARY_DOCK_ROW_CLASS.split(' '),
      'custom-normal-dock',
    );

    const toolbars = within(region).getAllByRole('toolbar');
    const timeoutSubDock = within(region).getByRole('toolbar', {
      name: '작전 시간 조작부',
    });
    const primaryDock = within(region).getByRole('toolbar', {
      name: '주 타이머 조작부',
    });
    const answerSubDock = within(region).getByRole('toolbar', {
      name: '답변 시간 조작부',
    });

    expect(toolbars).toEqual([timeoutSubDock, primaryDock, answerSubDock]);

    expect(timeoutSubDock).toHaveAttribute('data-testid', 'timeout-sub-dock');
    expect(timeoutSubDock).toHaveAttribute('data-dock-tier', 'sub');
    expect(timeoutSubDock).toHaveClass('md:justify-self-end');

    expect(primaryDock).toHaveAttribute('data-dock-tier', 'primary');
    expect(primaryDock).toHaveClass('md:justify-self-center');

    expect(answerSubDock).toHaveAttribute('data-testid', 'answer-sub-dock');
    expect(answerSubDock).toHaveAttribute('data-dock-tier', 'sub');
    expect(answerSubDock).toHaveClass('md:justify-self-start');

    expect(timeoutSubDock).not.toContainElement(primaryDock);
    expect(timeoutSubDock).not.toContainElement(answerSubDock);
    expect(primaryDock).not.toContainElement(timeoutSubDock);
    expect(primaryDock).not.toContainElement(answerSubDock);
    expect(answerSubDock).not.toContainElement(timeoutSubDock);
    expect(answerSubDock).not.toContainElement(primaryDock);

    const timeoutButtons = within(timeoutSubDock).getAllByRole('button');
    expect(timeoutButtons).toHaveLength(1);
    expect(timeoutButtons[0]).toHaveAccessibleName('작전 시간');

    const answerButtons = within(answerSubDock).getAllByRole('button');
    expect(answerButtons).toHaveLength(1);
    expect(answerButtons[0]).toHaveAccessibleName('답변 시간');
  });

  it('답변 시간 비활성화(isAnswerTimeEnabled=false) 또는 주 타이머 정지 상태에서도 답변 시간 버튼을 숨기지 않고 disabled로 유지하며, 팝오버 열림(isAnswerTimerActive=true) 상태에서는 클릭 시 onToggleAnswerTimer를 호출한다', async () => {
    const user = userEvent.setup();
    const handleToggleAnswerTimer = vi.fn();

    const { rerender } = render(
      <NormalTimerDock
        stance="PROS"
        isRunning
        isAnswerTimeEnabled={false}
        isAnswerTimerActive={false}
        isAdditionalTimerAvailable
        onStart={vi.fn()}
        onPause={vi.fn()}
        onReset={vi.fn()}
        onToggleAnswerTimer={handleToggleAnswerTimer}
        onOpenTimeoutModal={vi.fn()}
      />,
    );

    const answerButton = screen.getByRole('button', { name: '답변 시간' });
    expect(answerButton).toBeInTheDocument();
    expect(answerButton).toBeDisabled();

    await user.click(answerButton);
    expect(handleToggleAnswerTimer).not.toHaveBeenCalled();

    rerender(
      <NormalTimerDock
        stance="PROS"
        isRunning={false}
        isAnswerTimeEnabled
        isAnswerTimerActive={false}
        isAdditionalTimerAvailable
        onStart={vi.fn()}
        onPause={vi.fn()}
        onReset={vi.fn()}
        onToggleAnswerTimer={handleToggleAnswerTimer}
        onOpenTimeoutModal={vi.fn()}
      />,
    );

    expect(
      screen.getByRole('button', { name: '답변 시간' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '답변 시간' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '답변 시간' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );

    await user.click(screen.getByRole('button', { name: '답변 시간' }));
    expect(handleToggleAnswerTimer).not.toHaveBeenCalled();

    rerender(
      <NormalTimerDock
        stance="PROS"
        isRunning={false}
        isAnswerTimeEnabled
        isAnswerTimerActive
        isAdditionalTimerAvailable
        onStart={vi.fn()}
        onPause={vi.fn()}
        onReset={vi.fn()}
        onToggleAnswerTimer={handleToggleAnswerTimer}
        onOpenTimeoutModal={vi.fn()}
      />,
    );

    const activeAnswerButton = screen.getByRole('button', {
      name: '답변 시간',
    });
    expect(activeAnswerButton).toBeEnabled();
    expect(activeAnswerButton).toHaveAttribute('aria-pressed', 'true');

    await user.click(activeAnswerButton);
    expect(handleToggleAnswerTimer).toHaveBeenCalledTimes(1);

    rerender(
      <NormalTimerDock
        stance="PROS"
        isRunning
        isAnswerTimeEnabled
        isAnswerTimerActive={false}
        isAdditionalTimerAvailable
        onStart={vi.fn()}
        onPause={vi.fn()}
        onReset={vi.fn()}
        onToggleAnswerTimer={handleToggleAnswerTimer}
        onOpenTimeoutModal={vi.fn()}
      />,
    );

    const runningAnswerButton = screen.getByRole('button', {
      name: '답변 시간',
    });
    expect(runningAnswerButton).toBeEnabled();
    await user.click(runningAnswerButton);
    expect(handleToggleAnswerTimer).toHaveBeenCalledTimes(2);
  });

  it('보조 작전 시간 사용 불가(isAdditionalTimerAvailable=false) 상태에서도 작전 시간 버튼을 숨기지 않고 disabled로 유지하며 사용 가능 시 클릭하면 onOpenTimeoutModal을 호출한다', async () => {
    const user = userEvent.setup();
    const handleOpenTimeoutModal = vi.fn();

    const { rerender } = render(
      <NormalTimerDock
        stance="CONS"
        isRunning={false}
        isAnswerTimeEnabled
        isAnswerTimerActive={false}
        isAdditionalTimerAvailable={false}
        onStart={vi.fn()}
        onPause={vi.fn()}
        onReset={vi.fn()}
        onToggleAnswerTimer={vi.fn()}
        onOpenTimeoutModal={handleOpenTimeoutModal}
      />,
    );

    const disabledTimeoutButton = screen.getByRole('button', {
      name: '작전 시간',
    });
    expect(disabledTimeoutButton).toBeInTheDocument();
    expect(disabledTimeoutButton).toBeDisabled();
    expect(disabledTimeoutButton).toHaveAttribute('aria-pressed', 'false');

    await user.click(disabledTimeoutButton);
    expect(handleOpenTimeoutModal).not.toHaveBeenCalled();

    rerender(
      <NormalTimerDock
        stance="CONS"
        isRunning={false}
        isAnswerTimeEnabled
        isAnswerTimerActive={false}
        isAdditionalTimerAvailable
        isTimeoutOpen
        onStart={vi.fn()}
        onPause={vi.fn()}
        onReset={vi.fn()}
        onToggleAnswerTimer={vi.fn()}
        onOpenTimeoutModal={handleOpenTimeoutModal}
      />,
    );

    const enabledTimeoutButton = screen.getByRole('button', {
      name: '작전 시간',
    });
    expect(enabledTimeoutButton).toBeEnabled();
    expect(enabledTimeoutButton).toHaveAttribute('aria-pressed', 'true');

    await user.click(enabledTimeoutButton);
    expect(handleOpenTimeoutModal).toHaveBeenCalledTimes(1);
  });

  it.each<{ stance: Stance; expectedClass: string }>([
    { stance: 'PROS', expectedClass: 'bg-stance-blue' },
    { stance: 'CONS', expectedClass: 'bg-stance-red' },
    { stance: 'NEUTRAL', expectedClass: 'bg-neutral-900' },
  ])(
    '진영($stance)에 맞는 주 도크 강조 색상을 적용한다',
    ({ stance, expectedClass }) => {
      renderNormalTimerDock({ stance, isRunning: false });

      const playButton = screen.getByRole('button', { name: '재생' });
      expect(playButton).toHaveClass(expectedClass);
    },
  );

  it('실행 상태에 따라 주 도크 재생·일시정지·초기화 콜백과 단축키 툴팁(Space, R, Shift)이 동작한다', async () => {
    const user = userEvent.setup();
    const handleStart = vi.fn();
    const handlePause = vi.fn();
    const handleReset = vi.fn();

    const { rerender } = render(
      <NormalTimerDock
        stance="NEUTRAL"
        isRunning={false}
        isAnswerTimeEnabled
        isAnswerTimerActive={false}
        isAdditionalTimerAvailable
        onStart={handleStart}
        onPause={handlePause}
        onReset={handleReset}
        onToggleAnswerTimer={vi.fn()}
        onOpenTimeoutModal={vi.fn()}
      />,
    );

    const resetButton = screen.getByRole('button', { name: '타이머 초기화' });
    const playButton = screen.getByRole('button', { name: '재생' });
    const answerButton = screen.getByRole('button', { name: '답변 시간' });
    const timeoutButton = screen.getByRole('button', { name: '작전 시간' });

    await user.click(resetButton);
    expect(handleReset).toHaveBeenCalledTimes(1);

    await user.click(playButton);
    expect(handleStart).toHaveBeenCalledTimes(1);
    expect(handlePause).not.toHaveBeenCalled();

    fireEvent.pointerEnter(resetButton, { pointerType: 'mouse' });
    let tooltip = screen.getByRole('tooltip');
    expect(tooltip).toHaveTextContent('타이머 초기화');
    expect(tooltip).toHaveTextContent('(R)');
    fireEvent.pointerLeave(resetButton, { pointerType: 'mouse' });

    fireEvent.pointerEnter(playButton, { pointerType: 'mouse' });
    tooltip = screen.getByRole('tooltip');
    expect(tooltip).toHaveTextContent('재생');
    expect(tooltip).toHaveTextContent('(Space)');
    fireEvent.pointerLeave(playButton, { pointerType: 'mouse' });

    const answerWrapper = answerButton.parentElement as HTMLElement;
    fireEvent.pointerEnter(answerWrapper, { pointerType: 'mouse' });
    tooltip = screen.getByRole('tooltip');
    expect(tooltip).toHaveTextContent('답변 시간');
    expect(tooltip).toHaveTextContent('(Shift)');
    fireEvent.pointerLeave(answerWrapper, { pointerType: 'mouse' });

    fireEvent.pointerEnter(timeoutButton, { pointerType: 'mouse' });
    const timeoutTooltip = screen
      .getAllByText('작전 시간')
      .map((element) => element.closest('[data-placement]'))
      .find((element): element is HTMLElement => element !== null);
    expect(timeoutTooltip).toBeInTheDocument();
    expect(timeoutTooltip).toHaveTextContent('작전 시간');
    expect(timeoutTooltip?.textContent).not.toContain('(');
    fireEvent.pointerLeave(timeoutButton, { pointerType: 'mouse' });

    rerender(
      <NormalTimerDock
        stance="NEUTRAL"
        isRunning
        isAnswerTimeEnabled
        isAnswerTimerActive={false}
        isAdditionalTimerAvailable
        onStart={handleStart}
        onPause={handlePause}
        onReset={handleReset}
        onToggleAnswerTimer={vi.fn()}
        onOpenTimeoutModal={vi.fn()}
      />,
    );

    const pauseButton = screen.getByRole('button', { name: '일시정지' });
    await user.click(pauseButton);
    expect(handlePause).toHaveBeenCalledTimes(1);

    fireEvent.pointerEnter(pauseButton, { pointerType: 'mouse' });
    tooltip = screen.getByRole('tooltip');
    expect(tooltip).toHaveTextContent('일시정지');
    expect(tooltip).toHaveTextContent('(Space)');
    fireEvent.pointerLeave(pauseButton, { pointerType: 'mouse' });
  });
});
