import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetTooltipCoordinator } from '../../../components/Tooltip/tooltipCoordinator';
import NormalTimerDock, { type NormalTimerDockProps } from './NormalTimerDock';

function renderNormalTimerDock(overrides: Partial<NormalTimerDockProps> = {}) {
  const defaultProps: NormalTimerDockProps = {
    stance: 'PROS',
    isRunning: false,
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
    onStart: vi.fn(),
    onPause: vi.fn(),
    onReset: vi.fn(),
    onToggleAnswerTimer: vi.fn(),
    onOpenTimeoutModal: vi.fn(),
  };
  const props = { ...defaultProps, ...overrides };

  return { ...render(<NormalTimerDock {...props} />), props };
}

describe('일반 타이머 도크(NormalTimerDock)', () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    resetTooltipCoordinator();
  });

  it('왼쪽 작전 시간 보조 도크, 가운데 주 도크(이전·초기화·재생·다음), 오른쪽 답변 시간 보조 도크로 배치한다', () => {
    renderNormalTimerDock();

    const region = screen.getByRole('region', { name: '일반 타이머 조작부' });
    const [left, primary, right] = Array.from(region.children);

    expect(
      within(left as HTMLElement).getByRole('button', { name: '작전 시간' }),
    ).toBeInTheDocument();
    expect(
      within(primary as HTMLElement)
        .getAllByRole('button')
        .map((button) => button.getAttribute('aria-label')),
    ).toEqual(['이전 차례', '타이머 초기화', '재생', '다음 차례']);
    expect(
      within(right as HTMLElement).getByRole('button', {
        name: '답변 시간 타이머',
      }),
    ).toBeInTheDocument();
  });

  it('답변 시간을 쓰지 않으면 오른쪽 보조 도크를 숨기고 주 도크 위치는 그대로 둔다', () => {
    renderNormalTimerDock({ isAnswerTimeEnabled: false });

    const region = screen.getByRole('region', { name: '일반 타이머 조작부' });
    expect(region.children).toHaveLength(3);
    expect(
      screen.queryByRole('button', { name: '답변 시간 타이머' }),
    ).not.toBeInTheDocument();
    expect(region.children[2]).toBeEmptyDOMElement();
  });

  it('답변 시간 버튼은 주 타이머가 정지해 있고 답변 시간이 꺼져 있으면 비활성화하고, 켜져 있으면 눌러서 정지·닫을 수 있다', async () => {
    const user = userEvent.setup();
    const { rerender, props } = renderNormalTimerDock();
    expect(
      screen.getByRole('button', { name: '답변 시간 타이머' }),
    ).toBeDisabled();

    rerender(<NormalTimerDock {...props} isAnswerTimerActive />);
    const answerButton = screen.getByRole('button', {
      name: '답변 시간 타이머',
    });
    expect(answerButton).toHaveAttribute('aria-pressed', 'true');
    await user.click(answerButton);
    expect(props.onToggleAnswerTimer).toHaveBeenCalledTimes(1);
  });

  it('차례 이동 버튼은 짧은 글자(이전·다음·종료)로 표시하고 접근성 이름은 차례 이동·토론 종료로 유지한다', () => {
    const { rerender, props } = renderNormalTimerDock();

    expect(screen.getByRole('button', { name: '이전 차례' })).toHaveTextContent(
      /^이전$/,
    );
    expect(screen.getByRole('button', { name: '다음 차례' })).toHaveTextContent(
      /^다음$/,
    );

    rerender(
      <NormalTimerDock
        {...props}
        turn={{ ...props.turn, isLastRound: true }}
      />,
    );
    expect(screen.getByRole('button', { name: '토론 종료' })).toHaveTextContent(
      /^종료$/,
    );
  });

  it('첫 차례에서는 이전 차례를 비활성화하고 마지막 차례에서는 다음 차례 자리에 토론 종료를 둔다', async () => {
    const user = userEvent.setup();
    const turn = {
      isFirstRound: true,
      isLastRound: true,
      onPrev: vi.fn(),
      onNext: vi.fn(),
      onFinish: vi.fn(),
    };
    renderNormalTimerDock({ turn });

    expect(screen.getByRole('button', { name: '이전 차례' })).toBeDisabled();
    expect(
      screen.queryByRole('button', { name: '다음 차례' }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '토론 종료' }));
    expect(turn.onFinish).toHaveBeenCalledTimes(1);
  });

  it('재생·일시정지·초기화·작전 시간·차례 이동 콜백을 호출한다', async () => {
    const user = userEvent.setup();
    const { rerender, props } = renderNormalTimerDock();

    await user.click(screen.getByRole('button', { name: '재생' }));
    expect(props.onStart).toHaveBeenCalledTimes(1);
    rerender(<NormalTimerDock {...props} isRunning />);
    await user.click(screen.getByRole('button', { name: '일시정지' }));
    expect(props.onPause).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: '타이머 초기화' }));
    expect(props.onReset).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: '작전 시간' }));
    expect(props.onOpenTimeoutModal).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: '이전 차례' }));
    await user.click(screen.getByRole('button', { name: '다음 차례' }));
    expect(props.turn.onPrev).toHaveBeenCalledTimes(1);
    expect(props.turn.onNext).toHaveBeenCalledTimes(1);
  });

  it('단축키가 있는 버튼에 마우스를 올리면 단축키만 툴팁으로 보여준다', async () => {
    const user = userEvent.setup();
    renderNormalTimerDock({ isRunning: true });

    await user.hover(screen.getByRole('button', { name: '일시정지' }));
    const tooltip = await screen.findByRole('tooltip');
    expect(tooltip).toHaveTextContent(/^Space$/);
  });

  it('좁은 화면용 아이콘 전용 배치에서도 버튼 이름을 접근성 이름으로 유지한다', () => {
    renderNormalTimerDock({ isCompact: true });

    const timeoutButton = screen.getByRole('button', { name: '작전 시간' });
    expect(within(timeoutButton).queryByText('작전 시간')).toHaveClass(
      'sr-only',
    );
  });
});
