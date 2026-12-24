import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import AnswerTimeTimer from './AnswerTimeTimer';

describe('답변 시간 타이머', () => {
  it('설정을 끄면 버튼을 숨기고 다시 켜면 표시한다', () => {
    const props = {
      owner: 'NORMAL' as const,
      answerTimerState: null,
      isMainTimerRunning: true,
      onClick: vi.fn(),
    };
    const { rerender } = render(<AnswerTimeTimer {...props} isEnabled />);

    expect(
      screen.getByRole('button', { name: '답변시간 타이머 시작' }),
    ).toBeEnabled();

    rerender(<AnswerTimeTimer {...props} isEnabled={false} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();

    rerender(<AnswerTimeTimer {...props} isEnabled />);
    expect(
      screen.getByRole('button', { name: '답변시간 타이머 시작' }),
    ).toBeEnabled();
  });

  it('기능이 켜져 있고 주 타이머만 정지한 경우 버튼을 비활성화해 표시한다', () => {
    render(
      <AnswerTimeTimer
        owner="PROS"
        answerTimerState={null}
        isMainTimerRunning={false}
        onClick={vi.fn()}
      />,
    );

    expect(
      screen.getByRole('button', { name: '답변시간 타이머 시작' }),
    ).toBeDisabled();
  });

  it.each([
    ['running', '답변 시간 정지'],
    ['stopped', '답변 시간 닫기'],
  ] as const)(
    '답변 시간이 %s 상태면 진행 막대 대신 같은 자리의 버튼으로 %s 조작을 제공한다',
    async (status, label) => {
      const user = userEvent.setup();
      const handleClick = vi.fn();
      render(
        <AnswerTimeTimer
          owner="NORMAL"
          answerTimerState={{ owner: 'NORMAL', status, elapsedTime: 12 }}
          isMainTimerRunning
          onClick={handleClick}
        />,
      );

      const button = screen.getByRole('button', { name: label });
      await user.click(button);
      expect(handleClick).toHaveBeenCalledWith('NORMAL', true);
      // 마우스로 누른 뒤 포커스를 풀어 Space가 주 타이머 단축키로 가게 함
      expect(button).not.toHaveFocus();
      expect(screen.queryByText(/12\.0초/)).not.toBeInTheDocument();
    },
  );
});
