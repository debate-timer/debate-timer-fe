import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import AnswerTimeBadge from './AnswerTimeBadge';

describe('답변 시간 원형 게이지(AnswerTimeBadge)', () => {
  it('답변 시간이 없거나 다른 타이머의 답변 시간이면 표시하지 않는다', () => {
    const { rerender, container } = render(
      <AnswerTimeBadge
        owner="NORMAL"
        answerTime={30}
        answerTimerState={null}
        onClick={vi.fn()}
      />,
    );
    expect(container).toBeEmptyDOMElement();

    rerender(
      <AnswerTimeBadge
        owner="PROS"
        answerTime={30}
        answerTimerState={{ owner: 'CONS', status: 'running', elapsedTime: 3 }}
        onClick={vi.fn()}
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('진행 중이면 경과 시간을 정수 초로 표시하고 누르면 답변 시간 조작을 요청한다', async () => {
    const user = userEvent.setup();
    const handleClick = vi.fn();
    render(
      <AnswerTimeBadge
        owner="NORMAL"
        answerTime={30}
        answerTimerState={{
          owner: 'NORMAL',
          status: 'running',
          elapsedTime: 8.7,
        }}
        onClick={handleClick}
      />,
    );

    const badge = screen.getByRole('button', { name: '답변 시간 8초' });
    expect(badge).toHaveTextContent('8');
    expect(badge).toHaveAttribute('data-state', 'running');

    await user.click(badge);
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('설정 시간을 넘으면 게이지를 꽉 채운 진회색으로 바꾸고 숫자는 계속 표시한다', () => {
    render(
      <AnswerTimeBadge
        owner="NORMAL"
        answerTime={30}
        answerTimerState={{
          owner: 'NORMAL',
          status: 'running',
          elapsedTime: 42,
        }}
        onClick={vi.fn()}
      />,
    );

    const badge = screen.getByRole('button', { name: '답변 시간 42초' });
    expect(badge).toHaveAttribute('data-state', 'over');
  });

  it('정지하면 회색 게이지와 일시정지 아이콘으로 멈춘 상태를 알린다', () => {
    render(
      <AnswerTimeBadge
        owner="PROS"
        answerTime={30}
        answerTimerState={{ owner: 'PROS', status: 'stopped', elapsedTime: 12 }}
        onClick={vi.fn()}
      />,
    );

    const badge = screen.getByRole('button', {
      name: '답변 시간 12초 정지됨',
    });
    expect(badge).toHaveAttribute('data-state', 'stopped');
    expect(screen.getByTestId('answer-time-paused-icon')).toBeInTheDocument();
  });

  it('닫히는 중에는 마지막 값을 유지한 채 사라지는 상태로 표시하고 누를 수 없다', () => {
    render(
      <AnswerTimeBadge
        owner="NORMAL"
        answerTime={30}
        answerTimerState={{
          owner: 'NORMAL',
          status: 'resetting',
          elapsedTime: 15,
        }}
        onClick={vi.fn()}
      />,
    );

    const badge = screen.getByRole('button', { name: '답변 시간 15초' });
    expect(badge).toHaveAttribute('data-closing', 'true');
    expect(badge).toBeDisabled();
  });
});
