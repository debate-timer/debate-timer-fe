import {
  type FocusEvent,
  type MouseEvent,
  type PointerEvent,
  type RefObject,
  useCallback,
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
} from 'react';
import {
  ensureInputModalityTracking,
  isTriggerFocusVisible,
  registerActiveTooltip,
  unregisterActiveTooltip,
} from './tooltipCoordinator';
import { hasExceededMoveThreshold } from './tooltipPosition';

/** 터치 롱프레스로 툴팁이 열리기까지 필요한 지연 시간(ms) */
export const LONG_PRESS_DELAY_MS = 450;

/** 터치 롱프레스 해제 후 툴팁이 자동으로 닫히기까지의 유지 시간(ms) */
export const TOUCH_DISMISS_DELAY_MS = 2000;

/** 터치 롱프레스 직후 의도치 않은 click 전파를 억제하는 안전 만료 시간(ms) */
export const CLICK_SUPPRESS_WINDOW_MS = 500;

/** 툴팁이 열린 입력 경로 유형 */
export type TooltipOpenSource = 'mouse' | 'touch' | 'keyboard';

/** `useTooltip` 훅 옵션 */
export interface UseTooltipOptions {
  disabled?: boolean;
}

/** 툴팁 트리거 요소에 연결할 이벤트 핸들러 모음 */
export interface TooltipTriggerHandlers {
  onPointerEnter: (event: PointerEvent<HTMLElement>) => void;
  onPointerLeave: (event: PointerEvent<HTMLElement>) => void;
  onPointerDown: (event: PointerEvent<HTMLElement>) => void;
  onPointerMove: (event: PointerEvent<HTMLElement>) => void;
  onPointerUp: (event: PointerEvent<HTMLElement>) => void;
  onPointerCancel: (event: PointerEvent<HTMLElement>) => void;
  onClickCapture: (event: MouseEvent<HTMLElement>) => void;
  onContextMenu: (event: MouseEvent<HTMLElement>) => void;
  onFocus: (event: FocusEvent<HTMLElement>) => void;
  onBlur: (event: FocusEvent<HTMLElement>) => void;
}

/** `useTooltip` 훅 반환값 */
export interface UseTooltipResult {
  tooltipId: string;
  isOpen: boolean;
  openSource: TooltipOpenSource | null;
  close: () => void;
  triggerRef: RefObject<HTMLElement | null>;
  triggerHandlers: TooltipTriggerHandlers;
}

function clearTimerRef(timerRef: RefObject<number | null>): void {
  if (timerRef.current !== null) {
    window.clearTimeout(timerRef.current);
    timerRef.current = null;
  }
}

/**
 * 마우스 호버, 터치 롱프레스, 키보드 focus-visible 세 입력 경로를 조율하는 공용 툴팁 상태 머신 훅.
 * 터치 환경의 sticky hover를 차단하고, 롱프레스 이동·스크롤 취소, 직후 click 억제,
 * 단일 활성 툴팁 조율 및 Escape/바깥 영역 닫기를 관리함.
 */
export default function useTooltip(
  options: UseTooltipOptions = {},
): UseTooltipResult {
  const { disabled = false } = options;
  const tooltipId = useId();
  const [openSource, setOpenSource] = useState<TooltipOpenSource | null>(null);
  const [isTouchPending, setIsTouchPending] = useState(false);

  const triggerRef = useRef<HTMLElement | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const autoDismissTimerRef = useRef<number | null>(null);
  const clickSuppressTimerRef = useRef<number | null>(null);
  const touchOriginRef = useRef<{
    pointerId: number;
    x: number;
    y: number;
  } | null>(null);
  const isLongPressTriggeredRef = useRef(false);
  const suppressNextClickRef = useRef(false);
  const isKeyboardActiveRef = useRef(false);
  const isMouseHoveredRef = useRef(false);

  const isOpen = openSource !== null && !disabled;

  const clearLongPressTimer = useCallback(() => {
    clearTimerRef(longPressTimerRef);
    touchOriginRef.current = null;
    setIsTouchPending(false);
  }, []);

  const clearAutoDismissTimer = useCallback(() => {
    clearTimerRef(autoDismissTimerRef);
  }, []);

  const clearClickSuppressTimer = useCallback(() => {
    clearTimerRef(clickSuppressTimerRef);
  }, []);

  const close = useCallback(() => {
    clearLongPressTimer();
    clearAutoDismissTimer();
    isLongPressTriggeredRef.current = false;
    isKeyboardActiveRef.current = false;
    setOpenSource(null);
  }, [clearAutoDismissTimer, clearLongPressTimer]);

  const handleCloseEvent = useEffectEvent(() => {
    close();
  });

  const handlePendingScrollEvent = useEffectEvent(() => {
    clearLongPressTimer();
  });

  const handleDisabledResetEvent = useEffectEvent(() => {
    close();
    isMouseHoveredRef.current = false;
    suppressNextClickRef.current = false;
    clearClickSuppressTimer();
  });

  useEffect(() => {
    ensureInputModalityTracking();

    return () => {
      clearTimerRef(longPressTimerRef);
      clearTimerRef(autoDismissTimerRef);
      clearTimerRef(clickSuppressTimerRef);
    };
  }, []);

  useEffect(() => {
    if (!disabled) {
      return;
    }

    handleDisabledResetEvent();
  }, [disabled]);

  useEffect(() => {
    if (!isTouchPending) {
      return;
    }

    const handlePendingScroll = () => {
      handlePendingScrollEvent();
    };

    window.addEventListener('scroll', handlePendingScroll, true);

    return () => {
      window.removeEventListener('scroll', handlePendingScroll, true);
    };
  }, [isTouchPending]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleForceClose = () => {
      handleCloseEvent();
    };

    registerActiveTooltip(tooltipId, handleForceClose);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        handleCloseEvent();
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);

    if (openSource !== 'touch') {
      return () => {
        window.removeEventListener('keydown', handleKeyDown, true);
        unregisterActiveTooltip(tooltipId);
      };
    }

    const handleOutsidePointerDown = (event: globalThis.PointerEvent) => {
      if (
        event.target instanceof Node &&
        !triggerRef.current?.contains(event.target)
      ) {
        handleCloseEvent();
      }
    };

    const handleTouchOpenScroll = () => {
      handleCloseEvent();
    };

    document.addEventListener('pointerdown', handleOutsidePointerDown, true);
    window.addEventListener('scroll', handleTouchOpenScroll, true);

    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      document.removeEventListener(
        'pointerdown',
        handleOutsidePointerDown,
        true,
      );
      window.removeEventListener('scroll', handleTouchOpenScroll, true);
      unregisterActiveTooltip(tooltipId);
    };
  }, [isOpen, openSource, tooltipId]);

  const handlePointerEnter = (event: PointerEvent<HTMLElement>) => {
    if (disabled || event.pointerType !== 'mouse') {
      return;
    }

    isMouseHoveredRef.current = true;
    clearAutoDismissTimer();
    setOpenSource((current) => (current === 'keyboard' ? current : 'mouse'));
  };

  const handlePointerLeave = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType !== 'mouse') {
      return;
    }

    isMouseHoveredRef.current = false;
    setOpenSource((current) => {
      if (current !== 'mouse') {
        return current;
      }

      return isKeyboardActiveRef.current ? 'keyboard' : null;
    });
  };

  const handlePointerDown = (event: PointerEvent<HTMLElement>) => {
    if (
      disabled ||
      event.pointerType !== 'touch' ||
      event.isPrimary === false
    ) {
      return;
    }

    clearLongPressTimer();
    clearAutoDismissTimer();
    clearClickSuppressTimer();
    suppressNextClickRef.current = false;
    isLongPressTriggeredRef.current = false;
    touchOriginRef.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
    };
    setIsTouchPending(true);

    longPressTimerRef.current = window.setTimeout(() => {
      longPressTimerRef.current = null;
      setIsTouchPending(false);
      isLongPressTriggeredRef.current = true;
      suppressNextClickRef.current = true;
      setOpenSource('touch');
    }, LONG_PRESS_DELAY_MS);
  };

  const handlePointerMove = (event: PointerEvent<HTMLElement>) => {
    if (
      event.pointerType !== 'touch' ||
      longPressTimerRef.current === null ||
      !touchOriginRef.current ||
      touchOriginRef.current.pointerId !== event.pointerId
    ) {
      return;
    }

    if (
      hasExceededMoveThreshold(touchOriginRef.current, {
        x: event.clientX,
        y: event.clientY,
      })
    ) {
      clearLongPressTimer();
    }
  };

  const handlePointerUp = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType !== 'touch') {
      return;
    }

    if (
      touchOriginRef.current &&
      touchOriginRef.current.pointerId !== event.pointerId
    ) {
      return;
    }

    clearLongPressTimer();

    if (isLongPressTriggeredRef.current) {
      isLongPressTriggeredRef.current = false;
      clearAutoDismissTimer();
      autoDismissTimerRef.current = window.setTimeout(() => {
        autoDismissTimerRef.current = null;
        setOpenSource(null);
      }, TOUCH_DISMISS_DELAY_MS);

      clearClickSuppressTimer();
      clickSuppressTimerRef.current = window.setTimeout(() => {
        clickSuppressTimerRef.current = null;
        suppressNextClickRef.current = false;
      }, CLICK_SUPPRESS_WINDOW_MS);
    }
  };

  const handlePointerCancel = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType !== 'touch') {
      return;
    }

    if (
      touchOriginRef.current &&
      touchOriginRef.current.pointerId !== event.pointerId
    ) {
      return;
    }

    clearLongPressTimer();
    isLongPressTriggeredRef.current = false;
  };

  const handleClickCapture = (event: MouseEvent<HTMLElement>) => {
    if (suppressNextClickRef.current) {
      event.preventDefault();
      event.stopPropagation();
      suppressNextClickRef.current = false;
      clearClickSuppressTimer();
    }
  };

  const handleContextMenu = (event: MouseEvent<HTMLElement>) => {
    if (
      touchOriginRef.current !== null ||
      isLongPressTriggeredRef.current ||
      openSource === 'touch'
    ) {
      event.preventDefault();
    }
  };

  const handleFocus = (event: FocusEvent<HTMLElement>) => {
    if (disabled || !isTriggerFocusVisible(event.currentTarget)) {
      return;
    }

    isKeyboardActiveRef.current = true;
    clearAutoDismissTimer();
    setOpenSource('keyboard');
  };

  const handleBlur = () => {
    isKeyboardActiveRef.current = false;
    setOpenSource((current) => {
      if (current !== 'keyboard') {
        return current;
      }

      return isMouseHoveredRef.current ? 'mouse' : null;
    });
  };

  return {
    tooltipId,
    isOpen,
    openSource,
    close,
    triggerRef,
    triggerHandlers: {
      onPointerEnter: handlePointerEnter,
      onPointerLeave: handlePointerLeave,
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerUp,
      onPointerCancel: handlePointerCancel,
      onClickCapture: handleClickCapture,
      onContextMenu: handleContextMenu,
      onFocus: handleFocus,
      onBlur: handleBlur,
    },
  };
}
