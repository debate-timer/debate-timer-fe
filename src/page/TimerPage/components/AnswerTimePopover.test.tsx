import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetTooltipCoordinator } from '../../../components/Tooltip/tooltipCoordinator';
import shouldIgnoreTimerHotkey from '../hooks/shouldIgnoreTimerHotkey';
import AnswerTimePopover from './AnswerTimePopover';

describe('답변 시간 팝오버', () => {
  afterEach(() => {
    cleanup();
    resetTooltipCoordinator();
  });

  it('isOpen이 true일 때 경과 시간(소수 첫째 자리), 보장 상태, progressbar 및 정지·초기화·닫기 버튼을 렌더링한다', () => {
    render(
      <AnswerTimePopover
        isOpen
        elapsedTime={12.34}
        answerTime={30}
        status="running"
        onStop={vi.fn()}
        onReset={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    const region = screen.getByRole('region', { name: '답변 시간 타이머' });
    expect(region).toBeInTheDocument();
    expect(screen.getByText('보장 중')).toBeInTheDocument();
    expect(screen.getByText('12.3초')).toBeInTheDocument();
    expect(screen.getByText('/ 30초')).toBeInTheDocument();

    const progressbar = screen.getByRole('progressbar', {
      name: '답변 시간 타이머',
    });
    expect(progressbar).toHaveAttribute('aria-valuemin', '0');
    expect(progressbar).toHaveAttribute('aria-valuemax', '30');
    expect(progressbar).toHaveAttribute('aria-valuenow', '12.3');

    expect(
      screen.getByRole('button', { name: '답변 시간 정지' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '답변 시간 초기화' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '답변 시간 닫기' }),
    ).toBeInTheDocument();
  });

  it('진행 중(running)에는 정지·초기화·닫기 버튼이 모두 활성화되며 클릭 시 각각 onStop·onReset·onClose를 호출한다', async () => {
    const user = userEvent.setup();
    const handleStop = vi.fn();
    const handleReset = vi.fn();
    const handleClose = vi.fn();

    render(
      <AnswerTimePopover
        isOpen
        elapsedTime={0}
        answerTime={30}
        status="running"
        onStop={handleStop}
        onReset={handleReset}
        onClose={handleClose}
      />,
    );

    const stopButton = screen.getByRole('button', { name: '답변 시간 정지' });
    const resetButton = screen.getByRole('button', {
      name: '답변 시간 초기화',
    });
    const closeButton = screen.getByRole('button', { name: '답변 시간 닫기' });

    expect(stopButton).toBeEnabled();
    expect(resetButton).toBeEnabled();
    expect(closeButton).toBeEnabled();

    await user.click(stopButton);
    await user.click(resetButton);
    await user.click(closeButton);

    expect(handleStop).toHaveBeenCalledTimes(1);
    expect(handleReset).toHaveBeenCalledTimes(1);
    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  it('정지 상태(stopped)에서는 정지 버튼이 disabled 처리되고 경과 시간이 0초이면 초기화 버튼도 disabled 처리된다', () => {
    const { rerender } = render(
      <AnswerTimePopover
        isOpen
        elapsedTime={0}
        answerTime={30}
        status="stopped"
        onStop={vi.fn()}
        onReset={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(
      screen.getByRole('button', { name: '답변 시간 정지' }),
    ).toBeDisabled();
    expect(
      screen.getByRole('button', { name: '답변 시간 초기화' }),
    ).toBeDisabled();
    expect(
      screen.getByRole('button', { name: '답변 시간 닫기' }),
    ).toBeEnabled();

    rerender(
      <AnswerTimePopover
        isOpen
        elapsedTime={8.5}
        answerTime={30}
        status="stopped"
        onStop={vi.fn()}
        onReset={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(
      screen.getByRole('button', { name: '답변 시간 정지' }),
    ).toBeDisabled();
    expect(
      screen.getByRole('button', { name: '답변 시간 초기화' }),
    ).toBeEnabled();
  });

  it('경과 시간이 보장 시간(answerTime) 이상이면 보장됨 상태를 표시하고 progressbar가 100%를 넘지 않는다', () => {
    render(
      <AnswerTimePopover
        isOpen
        elapsedTime={42.7}
        answerTime={30}
        status="running"
        onStop={vi.fn()}
        onReset={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByText('보장됨')).toBeInTheDocument();
    expect(screen.queryByText('보장 중')).not.toBeInTheDocument();
    expect(screen.getByText('42.7초')).toBeInTheDocument();

    const progressbar = screen.getByRole('progressbar', {
      name: '답변 시간 타이머',
    });
    expect(progressbar).toHaveAttribute('aria-valuenow', '30');

    const fillBar = progressbar.firstElementChild as HTMLElement;
    expect(fillBar).toHaveStyle({ width: '100%' });
  });

  it('음수 경과 시간이 전달되어도 0.0초와 0%로 안전하게 표시한다', () => {
    render(
      <AnswerTimePopover
        isOpen
        elapsedTime={-3.2}
        answerTime={30}
        status="stopped"
        onStop={vi.fn()}
        onReset={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByText('0.0초')).toBeInTheDocument();

    const progressbar = screen.getByRole('progressbar', {
      name: '답변 시간 타이머',
    });
    expect(progressbar).toHaveAttribute('aria-valuenow', '0');

    const fillBar = progressbar.firstElementChild as HTMLElement;
    expect(fillBar).toHaveStyle({ width: '0%' });
  });

  it('팝오버가 열려 있어도 data-timer-overlay나 role="dialog"를 포함하지 않아 shouldIgnoreTimerHotkey가 주 타이머 키 입력을 차단하지 않는다', () => {
    const { container } = render(
      <AnswerTimePopover
        isOpen
        elapsedTime={5}
        answerTime={30}
        status="running"
        onStop={vi.fn()}
        onReset={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(container.querySelector('[data-timer-overlay]')).toBeNull();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();

    const keyEvent = new KeyboardEvent('keydown', { key: ' ' });
    Object.defineProperty(keyEvent, 'target', { value: document.body });
    expect(shouldIgnoreTimerHotkey(keyEvent)).toBe(false);
  });

  it('isOpen이 false이면 팝오버를 표시하지 않고 마우스 호버 시 버튼 툴팁을 표시한다', () => {
    const { rerender } = render(
      <AnswerTimePopover
        isOpen={false}
        elapsedTime={0}
        answerTime={30}
        status="stopped"
        onStop={vi.fn()}
        onReset={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(
      screen.queryByRole('region', { name: '답변 시간 타이머' }),
    ).not.toBeInTheDocument();

    rerender(
      <AnswerTimePopover
        isOpen
        elapsedTime={10}
        answerTime={30}
        status="running"
        onStop={vi.fn()}
        onReset={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    const stopButton = screen.getByRole('button', { name: '답변 시간 정지' });
    fireEvent.pointerEnter(stopButton, { pointerType: 'mouse' });
    expect(screen.getByText('답변 시간 정지')).toBeInTheDocument();
  });
});
