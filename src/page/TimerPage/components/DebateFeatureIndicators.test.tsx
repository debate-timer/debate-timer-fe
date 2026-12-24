import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { resetTooltipCoordinator } from '../../../components/Tooltip/tooltipCoordinator';
import {
  LONG_PRESS_DELAY_MS,
  TOUCH_DISMISS_DELAY_MS,
} from '../../../components/Tooltip/useTooltip';
import DebateFeatureIndicators from './DebateFeatureIndicators';

describe('토론 기능 상태 표시', () => {
  afterEach(() => {
    vi.useRealTimers();
    resetTooltipCoordinator();
  });

  it('각 기능의 이름과 상태를 제공하고 키보드로 설명에 접근한다', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <DebateFeatureIndicators
        statuses={{ share: 'inactive', transcript: 'active', answer: 'error' }}
        hasTranscriptFlag
      />,
    );
    expect(
      screen.getByRole('list', { name: '토론 기능 상태' }),
    ).toHaveAttribute('aria-live', 'polite');
    const share = screen.getByRole('listitem', {
      name: '실시간 공유: 비활성화',
    });
    expect(
      screen.getByRole('listitem', { name: '속기록: 활성화' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('listitem', { name: '답변 시간: 오류' }),
    ).toBeInTheDocument();
    await user.tab();
    expect(share).toHaveFocus();
    expect(screen.getByText('실시간 공유: 비활성화')).toBeInTheDocument();
    rerender(
      <DebateFeatureIndicators
        statuses={{
          share: 'active',
          transcript: 'inactive',
          answer: 'inactive',
        }}
        hasTranscriptFlag
      />,
    );
    expect(
      screen.getByRole('listitem', { name: '실시간 공유: 활성화' }),
    ).toBeInTheDocument();
  });

  it('속기록 피쳐 플래그가 없으면 속기록 상태 인디케이터를 숨긴다', () => {
    render(
      <DebateFeatureIndicators
        statuses={{ share: 'inactive', transcript: 'active', answer: 'error' }}
        hasTranscriptFlag={false}
      />,
    );
    expect(
      screen.getByRole('listitem', { name: '실시간 공유: 비활성화' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('listitem', { name: /속기록/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('listitem', { name: '답변 시간: 오류' }),
    ).toBeInTheDocument();
  });

  it('마우스 호버 시 툴팁이 노출되고 이탈 시 사라지며 중복 낭독을 방지한다', () => {
    render(
      <DebateFeatureIndicators
        statuses={{ share: 'inactive', transcript: 'active', answer: 'error' }}
        hasTranscriptFlag
      />,
    );

    const share = screen.getByRole('listitem', {
      name: '실시간 공유: 비활성화',
    });
    expect(screen.queryByText('실시간 공유: 비활성화')).not.toBeInTheDocument();

    fireEvent.pointerEnter(share, { pointerType: 'mouse' });

    const tooltipElement = screen
      .getByText('실시간 공유: 비활성화')
      .closest('div');
    expect(tooltipElement).toBeInTheDocument();
    expect(tooltipElement).toHaveAttribute('aria-hidden', 'true');
    expect(tooltipElement).not.toHaveAttribute('role');
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    expect(share).not.toHaveAttribute('aria-describedby');

    fireEvent.pointerLeave(share, { pointerType: 'mouse' });
    expect(screen.queryByText('실시간 공유: 비활성화')).not.toBeInTheDocument();
  });

  it('키보드 Tab 포커스로 툴팁이 노출되고 Escape 입력 시 포커스를 유지한 채 닫힌다', async () => {
    const user = userEvent.setup();
    render(
      <DebateFeatureIndicators
        statuses={{ share: 'inactive', transcript: 'active', answer: 'error' }}
        hasTranscriptFlag
      />,
    );

    const share = screen.getByRole('listitem', {
      name: '실시간 공유: 비활성화',
    });
    await user.tab();
    expect(share).toHaveFocus();
    expect(screen.getByText('실시간 공유: 비활성화')).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(screen.queryByText('실시간 공유: 비활성화')).not.toBeInTheDocument();
    expect(share).toHaveFocus();
  });

  it('터치 롱프레스(450ms) 시 툴팁이 노출되고 손을 뗀 뒤 2000ms 경과 시 자동으로 닫힌다', () => {
    vi.useFakeTimers();
    render(
      <DebateFeatureIndicators
        statuses={{ share: 'inactive', transcript: 'active', answer: 'error' }}
        hasTranscriptFlag
      />,
    );

    const share = screen.getByRole('listitem', {
      name: '실시간 공유: 비활성화',
    });
    fireEvent.pointerDown(share, {
      pointerType: 'touch',
      isPrimary: true,
      pointerId: 1,
      clientX: 100,
      clientY: 100,
    });
    expect(screen.queryByText('실시간 공유: 비활성화')).not.toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(LONG_PRESS_DELAY_MS);
    });
    expect(screen.getByText('실시간 공유: 비활성화')).toBeInTheDocument();

    fireEvent.pointerUp(share, {
      pointerType: 'touch',
      isPrimary: true,
      pointerId: 1,
      clientX: 100,
      clientY: 100,
    });

    act(() => {
      vi.advanceTimersByTime(TOUCH_DISMISS_DELAY_MS - 1);
    });
    expect(screen.getByText('실시간 공유: 비활성화')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.queryByText('실시간 공유: 비활성화')).not.toBeInTheDocument();
  });
});
