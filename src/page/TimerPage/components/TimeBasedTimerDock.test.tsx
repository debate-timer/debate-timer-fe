import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetTooltipCoordinator } from '../../../components/Tooltip/tooltipCoordinator';
import TimeBasedTimerDock, {
  type TimeBasedTimerDockProps,
} from './TimeBasedTimerDock';

function createControl(isRunning = false) {
  return {
    isRunning,
    onStart: vi.fn(),
    onPause: vi.fn(),
    onReset: vi.fn(),
  };
}

function renderTimeBasedTimerDock(
  overrides: Partial<TimeBasedTimerDockProps> = {},
) {
  const defaultProps: TimeBasedTimerDockProps = {
    selectedStance: 'PROS',
    prosControl: createControl(),
    consControl: createControl(),
    canSwitchCamp: true,
    isAnswerTimeEnabled: true,
    isAnswerTimerActive: false,
    isTimeoutOpen: false,
    turn: {
      isFirstRound: false,
      isLastRound: false,
      onPrev: vi.fn(),
      onNext: vi.fn(),
      onFinish: vi.fn(),
    },
    onSwitchCamp: vi.fn(),
    onToggleAnswerTimer: vi.fn(),
    onOpenTimeoutModal: vi.fn(),
  };
  const props = { ...defaultProps, ...overrides };

  return { ...render(<TimeBasedTimerDock {...props} />), props };
}

describe('자유토론 타이머 도크(TimeBasedTimerDock)', () => {
  afterEach(() => {
    cleanup();
    resetTooltipCoordinator();
  });

  it('주 도크에 이전·찬성 조작·진영 전환·반대 조작·다음을 두고 양옆에 작전 시간과 답변 시간 보조 도크를 둔다', () => {
    renderTimeBasedTimerDock();

    const region = screen.getByRole('region', {
      name: '자유토론 타이머 조작부',
    });
    const [left, primary, right] = Array.from(region.children);

    expect(
      within(left as HTMLElement).getByRole('button', { name: '작전 시간' }),
    ).toBeEnabled();
    expect(
      within(primary as HTMLElement)
        .getAllByRole('button')
        .map((button) => button.getAttribute('aria-label')),
    ).toEqual([
      '이전 차례',
      '찬성 타이머 초기화',
      '찬성 타이머 재생',
      '진영 전환',
      '반대 타이머 초기화',
      '반대 타이머 재생',
      '다음 차례',
    ]);
    expect(
      within(right as HTMLElement).getByRole('button', {
        name: '답변 시간 타이머',
      }),
    ).toBeInTheDocument();
  });

  it('발언하지 않는 진영의 조작은 숨기지 않고 비활성화한다', async () => {
    const user = userEvent.setup();
    const { props } = renderTimeBasedTimerDock({ selectedStance: 'CONS' });

    expect(
      screen.getByRole('button', { name: '찬성 타이머 재생' }),
    ).toBeDisabled();
    await user.click(screen.getByRole('button', { name: '반대 타이머 재생' }));
    expect(props.consControl.onStart).toHaveBeenCalledTimes(1);
    expect(props.prosControl.onStart).not.toHaveBeenCalled();
  });

  it('상대 진영이 시간을 모두 쓰면 진영 전환을 비활성화하고, 가능하면 눌러서 전환한다', async () => {
    const user = userEvent.setup();
    const { rerender, props } = renderTimeBasedTimerDock({
      canSwitchCamp: false,
    });
    expect(screen.getByRole('button', { name: '진영 전환' })).toBeDisabled();

    rerender(<TimeBasedTimerDock {...props} canSwitchCamp />);
    await user.click(screen.getByRole('button', { name: '진영 전환' }));
    expect(props.onSwitchCamp).toHaveBeenCalledTimes(1);
  });

  it('좁은 화면용 아이콘 전용 배치에서는 진영 전환 글자도 숨기고 접근성 이름은 유지한다', () => {
    renderTimeBasedTimerDock({ isCompact: true });

    const switchButton = screen.getByRole('button', { name: '진영 전환' });
    expect(within(switchButton).getByText('진영 전환')).toHaveClass('sr-only');
  });

  it('진영 전환에 마우스를 올리면 Enter 단축키만 보여준다', async () => {
    const user = userEvent.setup();
    renderTimeBasedTimerDock();

    await user.hover(screen.getByRole('button', { name: '진영 전환' }));
    expect(await screen.findByRole('tooltip')).toHaveTextContent(/^Enter$/);
  });

  it('답변 시간은 발언 중인 진영이 실행 중일 때만 시작할 수 있고, 꺼져 있으면 오른쪽 보조 도크를 숨긴다', () => {
    const { rerender, props } = renderTimeBasedTimerDock({
      prosControl: createControl(true),
    });
    expect(
      screen.getByRole('button', { name: '답변 시간 타이머' }),
    ).toBeEnabled();

    rerender(
      <TimeBasedTimerDock {...props} prosControl={createControl(false)} />,
    );
    expect(
      screen.getByRole('button', { name: '답변 시간 타이머' }),
    ).toBeDisabled();

    rerender(<TimeBasedTimerDock {...props} isAnswerTimeEnabled={false} />);
    expect(
      screen.queryByRole('button', { name: '답변 시간 타이머' }),
    ).not.toBeInTheDocument();
  });
});
