import { CSSProperties } from 'react';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { resetTooltipCoordinator } from '../../../components/Tooltip/tooltipCoordinator';
import {
  LONG_PRESS_DELAY_MS,
  TOUCH_DISMISS_DELAY_MS,
} from '../../../components/Tooltip/useTooltip';
import { ROUND_CONTROL_COOLDOWN_MS } from './RoundControlRow';
import TimerTurnNavigateButtons from './TimerTurnNavigateButtons';

describe('TimerTurnNavigateButtons', () => {
  const setup = (
    overrideProps: Partial<{
      index: number;
      totalRounds: number;
      dockClearance: number;
      style: CSSProperties;
    }> = {},
  ) => {
    const { index = 1, totalRounds = 3, dockClearance, style } = overrideProps;
    const goToOtherItem = vi.fn();
    const openDoneModal = vi.fn();
    const onEvent = vi.fn((invoke: () => void) => {
      invoke();
    });

    const renderElement = (nextIndex: number) => (
      <div className="relative">
        <div>중앙 타이머 본문</div>
        <TimerTurnNavigateButtons
          index={nextIndex}
          totalRounds={totalRounds}
          goToOtherItem={goToOtherItem}
          openDoneModal={openDoneModal}
          onEvent={onEvent}
          dockClearance={dockClearance}
          style={style}
        />
      </div>
    );

    const view = render(renderElement(index));
    const user = userEvent.setup({
      advanceTimers: vi.advanceTimersByTime,
    });

    return {
      goToOtherItem,
      openDoneModal,
      onEvent,
      user,
      moveTo: (nextIndex: number) => view.rerender(renderElement(nextIndex)),
    };
  };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('jest', {
      advanceTimersByTime: vi.advanceTimersByTime.bind(vi),
    });
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.useRealTimers();
    resetTooltipCoordinator();
  });

  it('첫 차례(index=0)에서는 이전 차례 버튼을 숨기되 좌·우 슬롯 컨테이너는 모두 유지되어 레이아웃 대칭을 보존한다', () => {
    setup({ index: 0, totalRounds: 3 });

    const leftSlot = screen.getByTestId('turn-nav-left-slot');
    const rightSlot = screen.getByTestId('turn-nav-right-slot');

    expect(leftSlot).toBeInTheDocument();
    expect(rightSlot).toBeInTheDocument();
    expect(leftSlot).toHaveClass(
      'size-12',
      'shrink-0',
      'md:size-14',
      'short:size-11',
    );
    expect(rightSlot).toHaveClass(
      'size-12',
      'shrink-0',
      'md:size-14',
      'short:size-11',
    );

    expect(
      screen.queryByRole('button', { name: '이전 차례' }),
    ).not.toBeInTheDocument();
    expect(leftSlot).toBeEmptyDOMElement();

    const nextButton = screen.getByRole('button', { name: '다음 차례' });
    expect(rightSlot).toContainElement(nextButton);
    expect(screen.getByText('중앙 타이머 본문')).toBeInTheDocument();
  });

  it('중간 차례에서는 이전 차례와 다음 차례 아이콘 버튼을 모두 표시하고 클릭 시 각각 BEFORE·NEXT 이벤트를 발행한다', async () => {
    const { goToOtherItem, onEvent, user } = setup({
      index: 1,
      totalRounds: 3,
    });

    const prevButton = screen.getByRole('button', { name: '이전 차례' });
    const nextButton = screen.getByRole('button', { name: '다음 차례' });

    expect(prevButton).toHaveAttribute('type', 'button');
    expect(nextButton).toHaveAttribute('type', 'button');

    await user.click(prevButton);
    expect(onEvent).toHaveBeenCalledTimes(1);
    expect(onEvent).toHaveBeenLastCalledWith(expect.any(Function), 'BEFORE');
    expect(goToOtherItem).toHaveBeenCalledWith(true);

    act(() => {
      vi.advanceTimersByTime(ROUND_CONTROL_COOLDOWN_MS);
    });

    await user.click(nextButton);
    expect(onEvent).toHaveBeenCalledTimes(2);
    expect(onEvent).toHaveBeenLastCalledWith(expect.any(Function), 'NEXT');
    expect(goToOtherItem).toHaveBeenCalledWith(false);
  });

  it('마지막 차례(index=totalRounds-1)에서는 다음 차례 자리에 토론 종료 아이콘 버튼을 표시하고 클릭 시 FINISHED 이벤트를 발행한다', async () => {
    const { openDoneModal, onEvent, user } = setup({
      index: 2,
      totalRounds: 3,
    });

    const leftSlot = screen.getByTestId('turn-nav-left-slot');
    const rightSlot = screen.getByTestId('turn-nav-right-slot');

    expect(leftSlot).toContainElement(
      screen.getByRole('button', { name: '이전 차례' }),
    );
    expect(
      screen.queryByRole('button', { name: '다음 차례' }),
    ).not.toBeInTheDocument();

    const finishButton = screen.getByRole('button', { name: '토론 종료' });
    expect(rightSlot).toContainElement(finishButton);

    await user.click(finishButton);
    expect(onEvent).toHaveBeenCalledTimes(1);
    expect(onEvent).toHaveBeenCalledWith(expect.any(Function), 'FINISHED');
    expect(openDoneModal).toHaveBeenCalledTimes(1);
  });

  it('타임박스가 1개뿐인 경우(index=0, totalRounds=1) 이전 차례는 숨기고 우측에 즉시 토론 종료 버튼을 표시한다', async () => {
    const { openDoneModal, onEvent, user } = setup({
      index: 0,
      totalRounds: 1,
    });

    const leftSlot = screen.getByTestId('turn-nav-left-slot');
    const rightSlot = screen.getByTestId('turn-nav-right-slot');

    expect(leftSlot).toBeEmptyDOMElement();
    expect(
      screen.queryByRole('button', { name: '이전 차례' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: '다음 차례' }),
    ).not.toBeInTheDocument();

    const finishButton = screen.getByRole('button', { name: '토론 종료' });
    expect(rightSlot).toContainElement(finishButton);

    await user.click(finishButton);
    expect(onEvent).toHaveBeenCalledTimes(1);
    expect(onEvent).toHaveBeenCalledWith(expect.any(Function), 'FINISHED');
    expect(openDoneModal).toHaveBeenCalledTimes(1);
  });

  it('마지막 직전 차례에서 다음 차례를 더블클릭해도 500ms 쿨다운 동안 같은 자리의 토론 종료가 실행되지 않으며 500ms 경과 후에는 실행된다', async () => {
    const { goToOtherItem, openDoneModal, onEvent, moveTo, user } = setup({
      index: 1,
      totalRounds: 3,
    });

    await user.click(screen.getByRole('button', { name: '다음 차례' }));
    expect(onEvent).toHaveBeenCalledTimes(1);
    expect(onEvent).toHaveBeenLastCalledWith(expect.any(Function), 'NEXT');
    expect(goToOtherItem).toHaveBeenCalledWith(false);

    moveTo(2);
    const finishButton = screen.getByRole('button', { name: '토론 종료' });
    await user.click(finishButton);

    expect(onEvent).toHaveBeenCalledTimes(1);
    expect(onEvent).not.toHaveBeenCalledWith(expect.any(Function), 'FINISHED');
    expect(openDoneModal).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(ROUND_CONTROL_COOLDOWN_MS - 1);
    });
    await user.click(finishButton);
    expect(onEvent).toHaveBeenCalledTimes(1);
    expect(openDoneModal).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    await user.click(finishButton);
    expect(onEvent).toHaveBeenCalledTimes(2);
    expect(onEvent).toHaveBeenLastCalledWith(expect.any(Function), 'FINISHED');
    expect(openDoneModal).toHaveBeenCalledTimes(1);
  });

  it('각 버튼은 텍스트 없이 아이콘만 렌더링하며 마우스 호버·터치 롱프레스(450ms) 시 역할 툴팁을 표시한다', () => {
    const { onEvent, moveTo } = setup({ index: 1, totalRounds: 3 });

    const prevButton = screen.getByRole('button', { name: '이전 차례' });
    const nextButton = screen.getByRole('button', { name: '다음 차례' });

    expect(prevButton).toHaveTextContent('');
    expect(nextButton).toHaveTextContent('');
    expect(prevButton.querySelector('svg')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
    expect(nextButton.querySelector('svg')).toHaveAttribute(
      'aria-hidden',
      'true',
    );

    expect(screen.queryByText('이전 차례')).not.toBeInTheDocument();
    fireEvent.pointerEnter(prevButton, { pointerType: 'mouse' });
    expect(screen.getByText('이전 차례')).toBeInTheDocument();
    fireEvent.pointerLeave(prevButton, { pointerType: 'mouse' });
    expect(screen.queryByText('이전 차례')).not.toBeInTheDocument();

    expect(screen.queryByText('다음 차례')).not.toBeInTheDocument();
    fireEvent.pointerDown(nextButton, {
      pointerType: 'touch',
      isPrimary: true,
      pointerId: 1,
      clientX: 100,
      clientY: 100,
    });
    act(() => {
      vi.advanceTimersByTime(LONG_PRESS_DELAY_MS - 1);
    });
    expect(screen.queryByText('다음 차례')).not.toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.getByText('다음 차례')).toBeInTheDocument();

    fireEvent.pointerUp(nextButton, {
      pointerType: 'touch',
      isPrimary: true,
      pointerId: 1,
      clientX: 100,
      clientY: 100,
    });
    fireEvent.click(nextButton);
    expect(onEvent).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(TOUCH_DISMISS_DELAY_MS);
    });
    expect(screen.queryByText('다음 차례')).not.toBeInTheDocument();

    moveTo(2);
    const finishButton = screen.getByRole('button', { name: '토론 종료' });
    expect(finishButton).toHaveTextContent('');
    expect(finishButton.querySelector('svg')).toHaveAttribute(
      'aria-hidden',
      'true',
    );

    fireEvent.pointerEnter(finishButton, { pointerType: 'mouse' });
    expect(screen.getByText('토론 종료')).toBeInTheDocument();
    fireEvent.pointerLeave(finishButton, { pointerType: 'mouse' });
    expect(screen.queryByText('토론 종료')).not.toBeInTheDocument();
  });

  it('루트는 z-index 없이 pointer-events-none으로 동작하고 버튼만 pointer-events-auto를 가진다', () => {
    const { moveTo } = setup({ index: 0, totalRounds: 3 });

    const leftSlot = screen.getByTestId('turn-nav-left-slot');
    const rightSlot = screen.getByTestId('turn-nav-right-slot');
    const root = leftSlot.parentElement;
    const timerLayer = screen.getByText('중앙 타이머 본문');

    expect(root).not.toBeNull();
    expect(root).not.toContainElement(timerLayer);
    expect(root).toHaveClass('pointer-events-none');
    expect(root).not.toHaveClass('pointer-events-auto');
    expect(root?.className).not.toMatch(/(?:^|\s)z-\[?[^\s]+/);

    expect(leftSlot).toHaveClass('pointer-events-none');
    expect(leftSlot).not.toHaveClass('pointer-events-auto');
    expect(rightSlot).toHaveClass('pointer-events-none');
    expect(rightSlot).not.toHaveClass('pointer-events-auto');

    const nextButton = screen.getByRole('button', { name: '다음 차례' });
    expect(nextButton).toHaveClass('pointer-events-auto');
    expect(nextButton).not.toHaveClass('pointer-events-none');

    moveTo(1);
    const prevButton = screen.getByRole('button', { name: '이전 차례' });
    expect(prevButton).toHaveClass('pointer-events-auto');
    expect(prevButton).not.toHaveClass('pointer-events-none');

    moveTo(2);
    const finishButton = screen.getByRole('button', { name: '토론 종료' });
    expect(finishButton).toHaveClass('pointer-events-auto');
    expect(finishButton).not.toHaveClass('pointer-events-none');
  });

  it('수직 중앙 및 --dock-clearance 하한선 클래스가 적용되며 dockClearance prop 전달 시 --dock-clearance CSS 변수가 설정된다', () => {
    setup({ index: 1, totalRounds: 3 });

    const defaultRoot = screen.getByTestId('turn-nav-left-slot').parentElement;
    expect(defaultRoot).toHaveClass(
      'pointer-events-none',
      'absolute',
      'inset-x-0',
      'top-[min(50%,calc(100%-var(--dock-clearance,var(--dock-clearance-default))))]',
      'flex',
      '-translate-y-1/2',
      'items-center',
      'justify-between',
      'px-3',
      'md:px-6',
      '[--dock-clearance-default:148px]',
      'short:[--dock-clearance-default:108px]',
    );
    expect(defaultRoot?.style.getPropertyValue('--dock-clearance')).toBe('');

    cleanup();
    setup({
      index: 1,
      totalRounds: 3,
      dockClearance: 180,
      style: { opacity: 0.9 },
    });
    const customRoot = screen.getByTestId('turn-nav-left-slot').parentElement;
    expect(customRoot?.style.getPropertyValue('--dock-clearance')).toBe(
      '180px',
    );
    expect(customRoot?.style.opacity).toBe('0.9');

    cleanup();
    setup({ index: 1, totalRounds: 3, dockClearance: 0 });
    const zeroRoot = screen.getByTestId('turn-nav-left-slot').parentElement;
    expect(zeroRoot?.style.getPropertyValue('--dock-clearance')).toBe('0px');

    cleanup();
    setup({ index: 1, totalRounds: 3, dockClearance: -10 });
    const negativeRoot = screen.getByTestId('turn-nav-left-slot').parentElement;
    expect(negativeRoot?.style.getPropertyValue('--dock-clearance')).toBe('');

    cleanup();
    setup({ index: 1, totalRounds: 3, dockClearance: Number.NaN });
    const nanRoot = screen.getByTestId('turn-nav-left-slot').parentElement;
    expect(nanRoot?.style.getPropertyValue('--dock-clearance')).toBe('');
  });

  it('이전·다음·토론 종료 버튼은 도크와 동일한 shadow-lg 클래스를 가진다', () => {
    const { moveTo } = setup({ index: 1, totalRounds: 3 });

    const prevButton = screen.getByRole('button', { name: '이전 차례' });
    const nextButton = screen.getByRole('button', { name: '다음 차례' });

    expect(prevButton).toHaveClass('shadow-lg');
    expect(prevButton).not.toHaveClass('shadow-sm');
    expect(nextButton).toHaveClass('shadow-lg');
    expect(nextButton).not.toHaveClass('shadow-sm');

    moveTo(2);
    const finishButton = screen.getByRole('button', { name: '토론 종료' });
    expect(finishButton).toHaveClass('shadow-lg');
    expect(finishButton).not.toHaveClass('shadow-sm');
  });
});
