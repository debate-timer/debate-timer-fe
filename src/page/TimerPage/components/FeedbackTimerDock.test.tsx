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
import FeedbackTimerDock from './FeedbackTimerDock';

describe('피드백 타이머 도크(FeedbackTimerDock)', () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    resetTooltipCoordinator();
  });

  it('좌·우 서브 도크 2개와 중앙 브랜드 강조 주 도크 1개를 렌더링하며 정지 중 시간 조절 4개 버튼이 -300·-60·60·300으로 onAdjustTime을 호출한다', async () => {
    const user = userEvent.setup();
    const handleAdjustTime = vi.fn();
    const handleStart = vi.fn();

    render(
      <FeedbackTimerDock
        isRunning={false}
        onAdjustTime={handleAdjustTime}
        onStart={handleStart}
        onPause={vi.fn()}
        onReset={vi.fn()}
        onGoToDebateEnd={vi.fn()}
        className="custom-feedback-dock"
      />,
    );

    const region = screen.getByRole('region', {
      name: '피드백 타이머 조작부',
    });
    expect(region).toHaveClass('custom-feedback-dock');

    const subDocks = region.querySelectorAll('[data-dock-tier="sub"]');
    const primaryDocks = region.querySelectorAll('[data-dock-tier="primary"]');

    expect(subDocks).toHaveLength(2);
    expect(primaryDocks).toHaveLength(1);

    const playButton = screen.getByRole('button', { name: '재생' });
    expect(playButton).toHaveClass('bg-brand');
    expect(playButton).toBeEnabled();

    fireEvent.pointerEnter(playButton, { pointerType: 'mouse' });
    const playTooltip = screen.getByText('재생').closest('div');
    expect(playTooltip).toBeInTheDocument();
    expect(playTooltip?.textContent).not.toContain('(');
    fireEvent.pointerLeave(playButton, { pointerType: 'mouse' });

    await user.click(playButton);
    expect(handleStart).toHaveBeenCalledTimes(1);

    const timeAdjustToolbar = screen.getByRole('toolbar', {
      name: '시간 조절 조작부',
    });
    const adjustButtons = within(timeAdjustToolbar).getAllByRole('button');
    expect(adjustButtons).toHaveLength(4);

    const expectedAdjustments: ReadonlyArray<[string, number, string]> = [
      ['-5분', -300, '5분 줄이기'],
      ['-1분', -60, '1분 줄이기'],
      ['+1분', 60, '1분 늘리기'],
      ['+5분', 300, '5분 늘리기'],
    ];

    for (const [label, deltaSeconds, tooltipText] of expectedAdjustments) {
      const button = within(timeAdjustToolbar).getByRole('button', {
        name: label,
      });
      expect(button).toHaveClass('tabular-nums');

      fireEvent.pointerEnter(button, { pointerType: 'mouse' });
      expect(screen.getByRole('tooltip')).toHaveTextContent(tooltipText);
      fireEvent.pointerLeave(button, { pointerType: 'mouse' });

      await user.click(button);
      expect(handleAdjustTime).toHaveBeenLastCalledWith(deltaSeconds);
    }

    expect(handleAdjustTime).toHaveBeenCalledTimes(4);
  });

  it('실행 중(isRunning=true)에는 좌측 시간 조절 4개 버튼만 disabled 처리되고 우측 종료 화면 이동 버튼은 활성 상태를 유지한다', async () => {
    const user = userEvent.setup();
    const handleAdjustTime = vi.fn();
    const handlePause = vi.fn();
    const handleGoToDebateEnd = vi.fn();

    render(
      <FeedbackTimerDock
        isRunning
        onAdjustTime={handleAdjustTime}
        onStart={vi.fn()}
        onPause={handlePause}
        onReset={vi.fn()}
        onGoToDebateEnd={handleGoToDebateEnd}
      />,
    );

    const timeAdjustToolbar = screen.getByRole('toolbar', {
      name: '시간 조절 조작부',
    });
    const adjustButtons = within(timeAdjustToolbar).getAllByRole('button');
    expect(adjustButtons).toHaveLength(4);

    adjustButtons.forEach((button) => {
      expect(button).toBeDisabled();
    });

    for (const button of adjustButtons) {
      await user.click(button);
    }
    expect(handleAdjustTime).not.toHaveBeenCalled();

    const pauseButton = screen.getByRole('button', { name: '일시정지' });
    expect(pauseButton).toBeEnabled();
    await user.click(pauseButton);
    expect(handlePause).toHaveBeenCalledTimes(1);

    const navigationToolbar = screen.getByRole('toolbar', {
      name: '화면 이동 조작부',
    });
    const returnButton = within(navigationToolbar).getByRole('button', {
      name: '토론 종료 화면으로 돌아가기',
    });
    expect(returnButton).toBeEnabled();

    await user.click(returnButton);
    expect(handleGoToDebateEnd).toHaveBeenCalledTimes(1);
  });

  it('canStart=false이고 정지 중이면 재생 버튼이 비활성화되고 초기화 버튼은 활성 상태를 유지한다', async () => {
    const user = userEvent.setup();
    const handleStart = vi.fn();
    const handleReset = vi.fn();

    render(
      <FeedbackTimerDock
        isRunning={false}
        canStart={false}
        onAdjustTime={vi.fn()}
        onStart={handleStart}
        onPause={vi.fn()}
        onReset={handleReset}
        onGoToDebateEnd={vi.fn()}
      />,
    );

    const playButton = screen.getByRole('button', { name: '재생' });
    const resetButton = screen.getByRole('button', { name: '타이머 초기화' });

    expect(playButton).toBeDisabled();
    expect(resetButton).toBeEnabled();

    await user.click(playButton);
    expect(handleStart).not.toHaveBeenCalled();

    await user.click(resetButton);
    expect(handleReset).toHaveBeenCalledTimes(1);
  });

  it('우측 서브 도크 버튼은 텍스트 없이 아이콘만 표시하며 접근 가능한 이름과 마우스 호버 공용 Tooltip으로 토론 종료 화면 이동을 안내하고 클릭 시 onGoToDebateEnd를 호출한다', async () => {
    const user = userEvent.setup();
    const handleGoToDebateEnd = vi.fn();

    render(
      <FeedbackTimerDock
        isRunning={false}
        onAdjustTime={vi.fn()}
        onStart={vi.fn()}
        onPause={vi.fn()}
        onReset={vi.fn()}
        onGoToDebateEnd={handleGoToDebateEnd}
      />,
    );

    const navigationToolbar = screen.getByRole('toolbar', {
      name: '화면 이동 조작부',
    });
    const returnButton = within(navigationToolbar).getByRole('button', {
      name: '토론 종료 화면으로 돌아가기',
    });

    expect(returnButton).toHaveClass('size-11', 'shrink-0', 'p-0');
    expect(returnButton.textContent).toBe('');

    const icon = returnButton.querySelector('svg');
    expect(icon).toBeInTheDocument();
    expect(icon).toHaveAttribute('aria-hidden', 'true');

    fireEvent.pointerEnter(returnButton, { pointerType: 'mouse' });
    expect(screen.getByText('토론 종료 화면으로 돌아가기')).toBeInTheDocument();

    fireEvent.pointerLeave(returnButton, { pointerType: 'mouse' });
    expect(
      screen.queryByText('토론 종료 화면으로 돌아가기'),
    ).not.toBeInTheDocument();

    await user.click(returnButton);
    expect(handleGoToDebateEnd).toHaveBeenCalledTimes(1);
  });
});
