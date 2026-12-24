import { type RefObject } from 'react';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetTooltipCoordinator } from './tooltipCoordinator';
import useTooltip, {
  CLICK_SUPPRESS_WINDOW_MS,
  LONG_PRESS_DELAY_MS,
  TOUCH_DISMISS_DELAY_MS,
} from './useTooltip';

interface TooltipHarnessProps {
  label?: string;
  disabled?: boolean;
  onClick?: () => void;
}

function TooltipHarness(props: TooltipHarnessProps) {
  const { label = '트리거', disabled = false, onClick } = props;
  const { tooltipId, isOpen, openSource, close, triggerRef, triggerHandlers } =
    useTooltip({ disabled });

  return (
    <div>
      <button
        type="button"
        ref={triggerRef as RefObject<HTMLButtonElement | null>}
        {...triggerHandlers}
        onClick={onClick}
      >
        {label}
      </button>
      <button type="button" onClick={close}>
        {`${label}-닫기`}
      </button>
      {isOpen && (
        <div
          role="tooltip"
          id={tooltipId}
          data-open-source={openSource ?? 'none'}
        >
          {`${label}-툴팁`}
        </div>
      )}
    </div>
  );
}

describe('공용 툴팁 입력 상태 머신(useTooltip)', () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    resetTooltipCoordinator();
  });

  describe('마우스 입력 경로', () => {
    it('pointerType이 mouse인 pointerEnter와 pointerLeave로 열리고 닫힌다', () => {
      render(<TooltipHarness />);
      const trigger = screen.getByRole('button', { name: '트리거' });

      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' });
      const tooltip = screen.getByRole('tooltip');
      expect(tooltip).toBeInTheDocument();
      expect(tooltip).toHaveAttribute('data-open-source', 'mouse');

      fireEvent.pointerLeave(trigger, { pointerType: 'mouse' });
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    it('pointerType이 touch인 pointerEnter와 pointerLeave는 호버로 열리지 않는다', () => {
      render(<TooltipHarness />);
      const trigger = screen.getByRole('button', { name: '트리거' });

      fireEvent.pointerEnter(trigger, { pointerType: 'touch' });
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

      fireEvent.pointerLeave(trigger, { pointerType: 'touch' });
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });
  });

  describe('터치 롱프레스 입력 경로', () => {
    it('449ms 시점에는 열리지 않고 450ms 경과 시 열린다', () => {
      vi.useFakeTimers();
      render(<TooltipHarness />);
      const trigger = screen.getByRole('button', { name: '트리거' });

      fireEvent.pointerDown(trigger, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 1,
        clientX: 100,
        clientY: 100,
      });

      act(() => {
        vi.advanceTimersByTime(LONG_PRESS_DELAY_MS - 1);
      });
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(1);
      });
      const tooltip = screen.getByRole('tooltip');
      expect(tooltip).toBeInTheDocument();
      expect(tooltip).toHaveAttribute('data-open-source', 'touch');
    });

    it('450ms 전 짧은 탭은 툴팁이 열리지 않고 onClick이 정상 실행된다', () => {
      vi.useFakeTimers();
      const onClick = vi.fn();
      render(<TooltipHarness onClick={onClick} />);
      const trigger = screen.getByRole('button', { name: '트리거' });

      fireEvent.pointerDown(trigger, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 1,
        clientX: 100,
        clientY: 100,
      });

      act(() => {
        vi.advanceTimersByTime(200);
      });

      fireEvent.pointerUp(trigger, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 1,
        clientX: 100,
        clientY: 100,
      });
      fireEvent.click(trigger);

      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
      expect(onClick).toHaveBeenCalledTimes(1);

      act(() => {
        vi.advanceTimersByTime(LONG_PRESS_DELAY_MS);
      });
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    it('롱프레스 발동 후 pointerUp 시 직후 click을 억제하고 1999ms까지 유지되다가 2000ms에 자동 닫힌다', () => {
      vi.useFakeTimers();
      const onClick = vi.fn();
      render(<TooltipHarness onClick={onClick} />);
      const trigger = screen.getByRole('button', { name: '트리거' });

      fireEvent.pointerDown(trigger, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 1,
        clientX: 100,
        clientY: 100,
      });

      act(() => {
        vi.advanceTimersByTime(LONG_PRESS_DELAY_MS);
      });
      expect(screen.getByRole('tooltip')).toBeInTheDocument();

      fireEvent.pointerUp(trigger, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 1,
        clientX: 100,
        clientY: 100,
      });
      fireEvent.click(trigger);
      expect(onClick).not.toHaveBeenCalled();

      act(() => {
        vi.advanceTimersByTime(TOUCH_DISMISS_DELAY_MS - 1);
      });
      expect(screen.getByRole('tooltip')).toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    it('롱프레스 후 click이 발생하지 않아도 500ms 안전 만료 후 다음 일반 click은 정상 동작한다', () => {
      vi.useFakeTimers();
      const onClick = vi.fn();
      render(<TooltipHarness onClick={onClick} />);
      const trigger = screen.getByRole('button', { name: '트리거' });

      fireEvent.pointerDown(trigger, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 1,
        clientX: 100,
        clientY: 100,
      });

      act(() => {
        vi.advanceTimersByTime(LONG_PRESS_DELAY_MS);
      });

      fireEvent.pointerUp(trigger, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 1,
        clientX: 100,
        clientY: 100,
      });

      act(() => {
        vi.advanceTimersByTime(CLICK_SUPPRESS_WINDOW_MS);
      });

      fireEvent.click(trigger);
      expect(onClick).toHaveBeenCalledTimes(1);
    });

    it('롱프레스 대기 중 이동 임계값(10px) 이내는 취소하지 않고 초과(> 10px)하면 450ms에 도달해도 열리지 않는다', () => {
      vi.useFakeTimers();
      render(<TooltipHarness />);
      const trigger = screen.getByRole('button', { name: '트리거' });

      fireEvent.pointerDown(trigger, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 1,
        clientX: 100,
        clientY: 100,
      });

      fireEvent.pointerMove(trigger, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 1,
        clientX: 110,
        clientY: 100,
      });

      act(() => {
        vi.advanceTimersByTime(LONG_PRESS_DELAY_MS);
      });
      expect(screen.getByRole('tooltip')).toBeInTheDocument();

      fireEvent.keyDown(window, { key: 'Escape' });
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

      fireEvent.pointerDown(trigger, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 2,
        clientX: 100,
        clientY: 100,
      });

      fireEvent.pointerMove(trigger, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 2,
        clientX: 111,
        clientY: 100,
      });

      act(() => {
        vi.advanceTimersByTime(LONG_PRESS_DELAY_MS);
      });
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    it('보조 터치(isPrimary: false)는 롱프레스를 시작하지 않는다', () => {
      vi.useFakeTimers();
      render(<TooltipHarness />);
      const trigger = screen.getByRole('button', { name: '트리거' });

      fireEvent.pointerDown(trigger, {
        pointerType: 'touch',
        isPrimary: false,
        pointerId: 2,
        clientX: 100,
        clientY: 100,
      });

      act(() => {
        vi.advanceTimersByTime(LONG_PRESS_DELAY_MS);
      });
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    it('롱프레스 대기 중 스크롤이 발생하면 450ms에 도달해도 열리지 않는다', () => {
      vi.useFakeTimers();
      render(<TooltipHarness />);
      const trigger = screen.getByRole('button', { name: '트리거' });

      fireEvent.pointerDown(trigger, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 1,
        clientX: 100,
        clientY: 100,
      });

      fireEvent.scroll(window);

      act(() => {
        vi.advanceTimersByTime(LONG_PRESS_DELAY_MS);
      });
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    it('롱프레스 대기 중 pointercancel이 발생하면 450ms에 도달해도 열리지 않는다', () => {
      vi.useFakeTimers();
      render(<TooltipHarness />);
      const trigger = screen.getByRole('button', { name: '트리거' });

      fireEvent.pointerDown(trigger, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 1,
        clientX: 100,
        clientY: 100,
      });

      fireEvent.pointerCancel(trigger, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 1,
      });

      act(() => {
        vi.advanceTimersByTime(LONG_PRESS_DELAY_MS);
      });
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    it('터치 툴팁 열림 중 바깥 영역 pointerdown 시 즉시 닫힌다', () => {
      vi.useFakeTimers();
      render(
        <div>
          <TooltipHarness />
          <button type="button">바깥 영역</button>
        </div>,
      );
      const trigger = screen.getByRole('button', { name: '트리거' });

      fireEvent.pointerDown(trigger, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 1,
        clientX: 100,
        clientY: 100,
      });
      act(() => {
        vi.advanceTimersByTime(LONG_PRESS_DELAY_MS);
      });
      expect(screen.getByRole('tooltip')).toBeInTheDocument();

      fireEvent.pointerDown(screen.getByRole('button', { name: '바깥 영역' }), {
        pointerType: 'touch',
      });
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    it('터치 툴팁 열림 중 스크롤 시 즉시 닫힌다', () => {
      vi.useFakeTimers();
      render(<TooltipHarness />);
      const trigger = screen.getByRole('button', { name: '트리거' });

      fireEvent.pointerDown(trigger, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 1,
        clientX: 100,
        clientY: 100,
      });
      act(() => {
        vi.advanceTimersByTime(LONG_PRESS_DELAY_MS);
      });
      expect(screen.getByRole('tooltip')).toBeInTheDocument();

      fireEvent.scroll(window);
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    it('터치 툴팁 열림 중 Escape 키 입력 시 즉시 닫힌다', () => {
      vi.useFakeTimers();
      render(<TooltipHarness />);
      const trigger = screen.getByRole('button', { name: '트리거' });

      fireEvent.pointerDown(trigger, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 1,
        clientX: 100,
        clientY: 100,
      });
      act(() => {
        vi.advanceTimersByTime(LONG_PRESS_DELAY_MS);
      });
      expect(screen.getByRole('tooltip')).toBeInTheDocument();

      fireEvent.keyDown(window, { key: 'Escape' });
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    it('한 툴팁이 열린 상태에서 다른 툴팁을 롱프레스하면 기존 툴팁이 즉시 닫힌다', () => {
      vi.useFakeTimers();
      render(
        <div>
          <TooltipHarness label="첫번째" />
          <TooltipHarness label="두번째" />
        </div>,
      );
      const firstTrigger = screen.getByRole('button', { name: '첫번째' });
      const secondTrigger = screen.getByRole('button', { name: '두번째' });

      fireEvent.pointerEnter(firstTrigger, { pointerType: 'mouse' });
      expect(screen.getByText('첫번째-툴팁')).toBeInTheDocument();

      fireEvent.pointerDown(secondTrigger, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 2,
        clientX: 200,
        clientY: 100,
      });
      act(() => {
        vi.advanceTimersByTime(LONG_PRESS_DELAY_MS);
      });

      expect(screen.queryByText('첫번째-툴팁')).not.toBeInTheDocument();
      expect(screen.getByText('두번째-툴팁')).toBeInTheDocument();
    });

    it('터치 롱프레스 중 contextmenu는 차단되고 일반 마우스 우클릭은 허용된다', () => {
      vi.useFakeTimers();
      render(<TooltipHarness />);
      const trigger = screen.getByRole('button', { name: '트리거' });

      const mouseContextMenuEvent = new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
      });
      fireEvent(trigger, mouseContextMenuEvent);
      expect(mouseContextMenuEvent.defaultPrevented).toBe(false);

      fireEvent.pointerDown(trigger, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 1,
        clientX: 100,
        clientY: 100,
      });

      const pendingContextMenuEvent = new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
      });
      fireEvent(trigger, pendingContextMenuEvent);
      expect(pendingContextMenuEvent.defaultPrevented).toBe(true);

      act(() => {
        vi.advanceTimersByTime(LONG_PRESS_DELAY_MS);
      });

      const openContextMenuEvent = new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
      });
      fireEvent(trigger, openContextMenuEvent);
      expect(openContextMenuEvent.defaultPrevented).toBe(true);
    });

    it('새 터치를 시작하면 이전 롱프레스의 클릭 억제 타이머와 플래그를 초기화한다', () => {
      vi.useFakeTimers();
      const onClick = vi.fn();
      render(<TooltipHarness onClick={onClick} />);
      const trigger = screen.getByRole('button', { name: '트리거' });

      // 첫 번째 롱프레스 후 클릭 없이 손가락을 뗌 (억제 타이머 500ms 예약)
      fireEvent.pointerDown(trigger, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 1,
        clientX: 100,
        clientY: 100,
      });
      act(() => {
        vi.advanceTimersByTime(LONG_PRESS_DELAY_MS);
      });
      fireEvent.pointerUp(trigger, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 1,
        clientX: 100,
        clientY: 100,
      });

      // 40ms 뒤 두 번째 터치를 롱프레스하면 첫 타이머(잔여 460ms)가 두 번째 억제를 조기 해제하지 않아야 함
      act(() => {
        vi.advanceTimersByTime(40);
      });
      fireEvent.pointerDown(trigger, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 2,
        clientX: 100,
        clientY: 100,
      });
      act(() => {
        vi.advanceTimersByTime(LONG_PRESS_DELAY_MS);
      });
      act(() => {
        vi.advanceTimersByTime(100);
      });
      fireEvent.pointerUp(trigger, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 2,
        clientX: 100,
        clientY: 100,
      });
      fireEvent.click(trigger);

      expect(onClick).toHaveBeenCalledTimes(0);

      // 클릭 억제 윈도우가 지난 뒤 롱프레스 직후 짧은 탭을 시작하면 이전 억제 플래그에 막히지 않아야 함
      act(() => {
        vi.advanceTimersByTime(600);
      });
      fireEvent.pointerDown(trigger, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 3,
        clientX: 100,
        clientY: 100,
      });
      act(() => {
        vi.advanceTimersByTime(LONG_PRESS_DELAY_MS);
      });
      fireEvent.pointerUp(trigger, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 3,
        clientX: 100,
        clientY: 100,
      });
      fireEvent.pointerDown(trigger, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 4,
        clientX: 100,
        clientY: 100,
      });
      fireEvent.pointerUp(trigger, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 4,
        clientX: 100,
        clientY: 100,
      });
      fireEvent.click(trigger);

      expect(onClick).toHaveBeenCalledTimes(1);
    });
  });

  describe('키보드 입력 경로', () => {
    it('Tab keydown 후 focus 시 열리고 blur와 Escape로 닫힌다', () => {
      render(<TooltipHarness />);
      const trigger = screen.getByRole('button', { name: '트리거' });

      fireEvent.keyDown(document, { key: 'Tab' });
      fireEvent.focus(trigger);

      const tooltip = screen.getByRole('tooltip');
      expect(tooltip).toBeInTheDocument();
      expect(tooltip).toHaveAttribute('data-open-source', 'keyboard');

      fireEvent.blur(trigger);
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

      fireEvent.keyDown(document, { key: 'Tab' });
      fireEvent.focus(trigger);
      expect(screen.getByRole('tooltip')).toBeInTheDocument();

      fireEvent.keyDown(window, { key: 'Escape' });
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    it('마우스 pointerdown 후 focus에는 툴팁이 열리지 않는다', () => {
      render(<TooltipHarness />);
      const trigger = screen.getByRole('button', { name: '트리거' });

      fireEvent.pointerDown(trigger, { pointerType: 'mouse' });
      fireEvent.focus(trigger);

      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    it('키보드 포커스로 열린 상태에서 마우스가 진입 후 이탈해도 포커스가 남아 있으면 유지되고 blur 시 닫힌다', () => {
      render(<TooltipHarness />);
      const trigger = screen.getByRole('button', { name: '트리거' });

      fireEvent.keyDown(document, { key: 'Tab' });
      fireEvent.focus(trigger);
      expect(screen.getByRole('tooltip')).toBeInTheDocument();

      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' });
      expect(screen.getByRole('tooltip')).toBeInTheDocument();

      fireEvent.pointerLeave(trigger, { pointerType: 'mouse' });
      expect(screen.getByRole('tooltip')).toBeInTheDocument();

      fireEvent.blur(trigger);
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    it('마우스 호버 중 키보드 포커스가 들어온 뒤 blur되어도 마우스 호버가 유지 중이면 열려 있고 이탈 시 닫힌다', () => {
      render(<TooltipHarness />);
      const trigger = screen.getByRole('button', { name: '트리거' });

      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' });
      fireEvent.keyDown(document, { key: 'Tab' });
      fireEvent.focus(trigger);
      expect(screen.getByRole('tooltip')).toBeInTheDocument();

      fireEvent.blur(trigger);
      expect(screen.getByRole('tooltip')).toBeInTheDocument();

      fireEvent.pointerLeave(trigger, { pointerType: 'mouse' });
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });
  });

  describe('비활성화 및 언마운트 수명 정리', () => {
    it('disabled가 true로 전환되면 열린 툴팁이 닫히고 대기 중인 롱프레스 타이머도 취소된다', () => {
      vi.useFakeTimers();
      const { rerender } = render(<TooltipHarness disabled={false} />);
      const trigger = screen.getByRole('button', { name: '트리거' });

      fireEvent.pointerDown(trigger, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 1,
        clientX: 100,
        clientY: 100,
      });

      rerender(<TooltipHarness disabled />);

      act(() => {
        vi.advanceTimersByTime(LONG_PRESS_DELAY_MS);
      });
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

      rerender(<TooltipHarness disabled={false} />);
      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' });
      expect(screen.getByRole('tooltip')).toBeInTheDocument();

      rerender(<TooltipHarness disabled />);
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' });
      fireEvent.keyDown(document, { key: 'Tab' });
      fireEvent.focus(trigger);
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    it('언마운트 시 진행 중인 타이머를 모두 정리해 예외 없이 종료한다', () => {
      vi.useFakeTimers();
      const clearTimeoutSpy = vi.spyOn(window, 'clearTimeout');
      const { unmount } = render(<TooltipHarness />);
      const trigger = screen.getByRole('button', { name: '트리거' });

      fireEvent.pointerDown(trigger, {
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 1,
        clientX: 100,
        clientY: 100,
      });

      unmount();
      expect(clearTimeoutSpy).toHaveBeenCalled();

      act(() => {
        vi.advanceTimersByTime(LONG_PRESS_DELAY_MS + TOUCH_DISMISS_DELAY_MS);
      });
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });
  });
});
