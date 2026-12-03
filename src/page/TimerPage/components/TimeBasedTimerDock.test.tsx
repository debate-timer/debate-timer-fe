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
import TimeBasedTimerDock, {
  type TimeBasedTimerDockProps,
} from './TimeBasedTimerDock';
import { TIME_BASED_DOCK_ROW_CLASS } from './timerDockStyles';

function createDockProps(
  overrides: Partial<TimeBasedTimerDockProps> = {},
): TimeBasedTimerDockProps {
  return {
    selectedStance: 'PROS',
    prosControl: {
      isRunning: false,
      onStart: vi.fn(),
      onPause: vi.fn(),
      onReset: vi.fn(),
    },
    consControl: {
      isRunning: false,
      onStart: vi.fn(),
      onPause: vi.fn(),
      onReset: vi.fn(),
    },
    canSwitchCamp: true,
    isAnswerTimeEnabled: true,
    isAnswerTimerActive: false,
    onSwitchCamp: vi.fn(),
    onToggleAnswerTimer: vi.fn(),
    ...overrides,
  };
}

describe('자유토론 타이머 도크(TimeBasedTimerDock)', () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    resetTooltipCoordinator();
  });

  it('양쪽 주 도크 2개(data-dock-tier="primary")와 중앙 단일 서브 도크 1개(data-dock-tier="sub")로 구성되며 비발언 진영 주 도크도 숨기지 않고 disabled로 상시 표시한다', () => {
    const props = createDockProps({
      selectedStance: 'PROS',
      prosControl: {
        isRunning: true,
        onStart: vi.fn(),
        onPause: vi.fn(),
        onReset: vi.fn(),
      },
    });

    const { rerender } = render(<TimeBasedTimerDock {...props} />);

    const region = screen.getByRole('region', {
      name: '자유토론 타이머 조작부',
    });
    expect(region).toHaveClass(...TIME_BASED_DOCK_ROW_CLASS.split(' '));

    const prosDock = screen.getByTestId('pros-primary-dock');
    const centerSubDock = screen.getByTestId('center-sub-dock');
    const consDock = screen.getByTestId('cons-primary-dock');

    expect(prosDock).toBeVisible();
    expect(prosDock).toHaveAttribute('data-dock-tier', 'primary');
    expect(prosDock).toHaveAttribute('aria-label', '찬성 타이머 조작부');

    expect(centerSubDock).toBeVisible();
    expect(centerSubDock).toHaveAttribute('data-dock-tier', 'sub');
    expect(centerSubDock).toHaveAttribute('aria-label', '보조 조작부');

    expect(consDock).toBeVisible();
    expect(consDock).toHaveAttribute('data-dock-tier', 'primary');
    expect(consDock).toHaveAttribute('aria-label', '반대 타이머 조작부');

    expect(region.querySelectorAll('[data-dock-tier="primary"]')).toHaveLength(
      2,
    );
    expect(region.querySelectorAll('[data-dock-tier="sub"]')).toHaveLength(1);

    expect(
      within(prosDock).getByRole('button', { name: '찬성 타이머 초기화' }),
    ).toBeEnabled();
    expect(
      within(prosDock).getByRole('button', { name: '찬성 타이머 일시정지' }),
    ).toBeEnabled();

    expect(
      within(consDock).getByRole('button', { name: '반대 타이머 초기화' }),
    ).toBeDisabled();
    expect(
      within(consDock).getByRole('button', { name: '반대 타이머 재생' }),
    ).toBeDisabled();

    rerender(
      <TimeBasedTimerDock
        {...createDockProps({
          selectedStance: 'CONS',
          consControl: {
            isRunning: true,
            onStart: vi.fn(),
            onPause: vi.fn(),
            onReset: vi.fn(),
          },
        })}
      />,
    );

    expect(prosDock).toBeVisible();
    expect(
      within(prosDock).getByRole('button', { name: '찬성 타이머 초기화' }),
    ).toBeDisabled();
    expect(
      within(prosDock).getByRole('button', { name: '찬성 타이머 재생' }),
    ).toBeDisabled();

    expect(consDock).toBeVisible();
    expect(
      within(consDock).getByRole('button', { name: '반대 타이머 초기화' }),
    ).toBeEnabled();
    expect(
      within(consDock).getByRole('button', { name: '반대 타이머 일시정지' }),
    ).toBeEnabled();
  });

  it('비발언 진영의 주 도크 버튼을 클릭해도 타이머 콜백이나 진영 전환(onSwitchCamp)이 호출되지 않는다', async () => {
    const user = userEvent.setup();
    const props = createDockProps({ selectedStance: 'PROS' });

    const { rerender } = render(<TimeBasedTimerDock {...props} />);

    await user.click(
      screen.getByRole('button', { name: '반대 타이머 초기화' }),
    );
    await user.click(screen.getByRole('button', { name: '반대 타이머 재생' }));

    expect(props.consControl.onReset).not.toHaveBeenCalled();
    expect(props.consControl.onStart).not.toHaveBeenCalled();
    expect(props.consControl.onPause).not.toHaveBeenCalled();
    expect(props.onSwitchCamp).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: '찬성 타이머 재생' }));
    await user.click(
      screen.getByRole('button', { name: '찬성 타이머 초기화' }),
    );
    expect(props.prosControl.onStart).toHaveBeenCalledTimes(1);
    expect(props.prosControl.onReset).toHaveBeenCalledTimes(1);

    const consSelectedProps = createDockProps({ selectedStance: 'CONS' });
    rerender(<TimeBasedTimerDock {...consSelectedProps} />);

    await user.click(
      screen.getByRole('button', { name: '찬성 타이머 초기화' }),
    );
    await user.click(screen.getByRole('button', { name: '찬성 타이머 재생' }));

    expect(consSelectedProps.prosControl.onReset).not.toHaveBeenCalled();
    expect(consSelectedProps.prosControl.onStart).not.toHaveBeenCalled();
    expect(consSelectedProps.prosControl.onPause).not.toHaveBeenCalled();
    expect(consSelectedProps.onSwitchCamp).not.toHaveBeenCalled();
  });

  it('중앙 서브 도크에 [답변 시간, 진영 전환] 순서로 버튼이 렌더링되며 canSwitchCamp=false 시 진영 전환 버튼이 disabled 처리된다', async () => {
    const user = userEvent.setup();
    const enabledProps = createDockProps({ canSwitchCamp: true });

    const { rerender } = render(<TimeBasedTimerDock {...enabledProps} />);

    const centerSubDock = screen.getByTestId('center-sub-dock');
    const subButtons = within(centerSubDock).getAllByRole('button');
    expect(subButtons).toHaveLength(2);
    expect(subButtons[0]).toHaveAccessibleName('답변 시간');
    expect(subButtons[1]).toHaveAccessibleName('진영 전환');

    expect(subButtons[1]).toBeEnabled();
    await user.click(subButtons[1]);
    expect(enabledProps.onSwitchCamp).toHaveBeenCalledTimes(1);

    const disabledSwitchProps = createDockProps({ canSwitchCamp: false });
    rerender(<TimeBasedTimerDock {...disabledSwitchProps} />);

    const switchButton = within(centerSubDock).getByRole('button', {
      name: '진영 전환',
    });
    expect(switchButton).toBeDisabled();
    await user.click(switchButton);
    expect(disabledSwitchProps.onSwitchCamp).not.toHaveBeenCalled();
  });

  it('선택 진영이 정지 중이거나 답변 시간이 꺼져 있으면 답변 시간 버튼이 disabled 처리되고, 팝오버 활성 시에는 클릭 가능하다', async () => {
    const user = userEvent.setup();

    const disabledFeatureProps = createDockProps({
      selectedStance: 'PROS',
      prosControl: {
        isRunning: true,
        onStart: vi.fn(),
        onPause: vi.fn(),
        onReset: vi.fn(),
      },
      isAnswerTimeEnabled: false,
      isAnswerTimerActive: false,
    });
    const { rerender } = render(
      <TimeBasedTimerDock {...disabledFeatureProps} />,
    );

    const disabledFeatureButton = screen.getByRole('button', {
      name: '답변 시간',
    });
    expect(disabledFeatureButton).toBeDisabled();
    expect(disabledFeatureButton).toHaveAttribute('aria-pressed', 'false');
    await user.click(disabledFeatureButton);
    expect(disabledFeatureProps.onToggleAnswerTimer).not.toHaveBeenCalled();

    const pausedSelectedProps = createDockProps({
      selectedStance: 'CONS',
      prosControl: {
        isRunning: true,
        onStart: vi.fn(),
        onPause: vi.fn(),
        onReset: vi.fn(),
      },
      consControl: {
        isRunning: false,
        onStart: vi.fn(),
        onPause: vi.fn(),
        onReset: vi.fn(),
      },
      isAnswerTimeEnabled: true,
      isAnswerTimerActive: false,
    });
    rerender(<TimeBasedTimerDock {...pausedSelectedProps} />);

    const pausedSelectedButton = screen.getByRole('button', {
      name: '답변 시간',
    });
    expect(pausedSelectedButton).toBeDisabled();
    await user.click(pausedSelectedButton);
    expect(pausedSelectedProps.onToggleAnswerTimer).not.toHaveBeenCalled();

    const runningSelectedProps = createDockProps({
      selectedStance: 'CONS',
      consControl: {
        isRunning: true,
        onStart: vi.fn(),
        onPause: vi.fn(),
        onReset: vi.fn(),
      },
      isAnswerTimeEnabled: true,
      isAnswerTimerActive: false,
    });
    rerender(<TimeBasedTimerDock {...runningSelectedProps} />);

    const runningSelectedButton = screen.getByRole('button', {
      name: '답변 시간',
    });
    expect(runningSelectedButton).toBeEnabled();
    expect(runningSelectedButton).toHaveAttribute('aria-pressed', 'false');
    await user.click(runningSelectedButton);
    expect(runningSelectedProps.onToggleAnswerTimer).toHaveBeenCalledTimes(1);

    const activePopoverWhilePausedProps = createDockProps({
      selectedStance: 'PROS',
      prosControl: {
        isRunning: false,
        onStart: vi.fn(),
        onPause: vi.fn(),
        onReset: vi.fn(),
      },
      isAnswerTimeEnabled: true,
      isAnswerTimerActive: true,
    });
    rerender(<TimeBasedTimerDock {...activePopoverWhilePausedProps} />);

    const activePopoverButton = screen.getByRole('button', {
      name: '답변 시간',
    });
    expect(activePopoverButton).toBeEnabled();
    expect(activePopoverButton).toHaveAttribute('aria-pressed', 'true');
    await user.click(activePopoverButton);
    expect(
      activePopoverWhilePausedProps.onToggleAnswerTimer,
    ).toHaveBeenCalledTimes(1);
  });

  it('각 버튼에 Shift·Enter·Space·R 단축키가 포함된 공용 Tooltip이 연결된다', () => {
    render(
      <TimeBasedTimerDock
        {...createDockProps({
          selectedStance: 'PROS',
          prosControl: {
            isRunning: true,
            onStart: vi.fn(),
            onPause: vi.fn(),
            onReset: vi.fn(),
          },
          canSwitchCamp: true,
          isAnswerTimeEnabled: true,
        })}
      />,
    );

    const cases: Array<{
      buttonName: string;
      expectedText: string;
      shortcut: string;
      isDisabled: boolean;
    }> = [
      {
        buttonName: '찬성 타이머 초기화',
        expectedText: '찬성 타이머 초기화',
        shortcut: '(R)',
        isDisabled: false,
      },
      {
        buttonName: '찬성 타이머 일시정지',
        expectedText: '찬성 타이머 일시정지',
        shortcut: '(Space)',
        isDisabled: false,
      },
      {
        buttonName: '답변 시간',
        expectedText: '답변 시간',
        shortcut: '(Shift)',
        isDisabled: false,
      },
      {
        buttonName: '진영 전환',
        expectedText: '진영 전환',
        shortcut: '(Enter)',
        isDisabled: false,
      },
      {
        buttonName: '반대 타이머 초기화',
        expectedText: '반대 타이머 초기화',
        shortcut: '(R)',
        isDisabled: true,
      },
      {
        buttonName: '반대 타이머 재생',
        expectedText: '반대 타이머 재생',
        shortcut: '(Space)',
        isDisabled: true,
      },
    ];

    cases.forEach((testCase) => {
      const button = screen.getByRole('button', { name: testCase.buttonName });
      const target = testCase.isDisabled
        ? (button.parentElement as HTMLElement)
        : button;

      fireEvent.pointerEnter(target, { pointerType: 'mouse' });
      const tooltip = screen.getByRole('tooltip');
      expect(tooltip).toHaveTextContent(testCase.expectedText);
      expect(tooltip).toHaveTextContent(testCase.shortcut);
      fireEvent.pointerLeave(target, { pointerType: 'mouse' });
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });
  });
});
