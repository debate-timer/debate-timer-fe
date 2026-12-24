import {
  cloneElement,
  type HTMLAttributes,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
  type Ref,
  useCallback,
  useLayoutEffect,
  useRef,
} from 'react';
import { createPortal } from 'react-dom';
import clsx from 'clsx';
import { resolveShouldDescribeTrigger } from './tooltipCoordinator';
import {
  calculateTooltipPosition,
  type TooltipPlacement,
} from './tooltipPosition';
import useTooltip from './useTooltip';

export type { TooltipPlacement } from './tooltipPosition';

/** 툴팁 트리거로 전달되는 단일 React 자식 요소의 속성 계약 */
export interface TooltipTriggerElementProps extends HTMLAttributes<HTMLElement> {
  ref?: Ref<HTMLElement>;
  disabled?: boolean;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
}

/** 공용 `Tooltip` 컴포넌트 Props */
export interface TooltipProps {
  content: ReactNode;
  shortcut?: string;
  placement?: TooltipPlacement;
  disabled?: boolean;
  describeTrigger?: boolean;
  className?: string;
  children: ReactElement<TooltipTriggerElementProps>;
}

const TOOLTIP_SURFACE_CLASS =
  'pointer-events-none fixed z-[70] w-max rounded-lg bg-neutral-900 px-3 py-2 text-ui-caption wrap-break-word text-white shadow-md animate-tooltip-in motion-reduce:animate-none';
const DISABLED_WRAPPER_CLASS =
  'inline-flex cursor-not-allowed select-none touch-manipulation';

function attachRef<T>(
  ref: Ref<T> | undefined,
  value: T,
): (() => void) | undefined {
  if (!ref) {
    return undefined;
  }

  if (typeof ref === 'function') {
    const cleanup = ref(value);
    if (typeof cleanup === 'function') {
      return cleanup;
    }

    return () => {
      ref(null);
    };
  }

  ref.current = value;
  return () => {
    ref.current = null;
  };
}

function composeEventHandler<E>(
  childHandler: ((event: E) => void) | undefined,
  tooltipHandler: (event: E) => void,
): (event: E) => void {
  return (event: E) => {
    childHandler?.(event);
    tooltipHandler(event);
  };
}

/**
 * 트리거 요소에 대한 보조 설명과 선택적 단축키를 포털 기반 말풍선으로 제공하는 공용 툴팁 컴포넌트.
 *
 * - 배치: `placement`(`'top'` | `'bottom'`)를 기준으로 `document.body` 포털에 고정 좌표로 배치되며,
 *   뷰포트 공간이 부족하면 반대 방향으로 자동 반전하고 좌우 여백 안쪽으로 좌표를 클램핑함.
 * - 단축키: `shortcut`이 전달되면 본문 뒤에 `(단축키)` 형태로 보조 표시함.
 * - 입력 경로: 마우스 호버(`pointerType: 'mouse'`), 터치 롱프레스(450ms·클릭 억제·2초 자동 닫힘),
 *   키보드 `focus-visible` 세 입력 경로를 지원하며 `Escape` 키로 즉시 닫을 수 있음.
 * - 중복 낭독 방지: 트리거 `aria-label`과 `content`가 동일하고 `shortcut`이 없으면 `aria-hidden="true"`를
 *   부여하고 `role="tooltip"`·`aria-describedby` 연결을 생략함(`describeTrigger`로 재정의 가능).
 * - 비활성 트리거: `disabled` 속성이 있는 자식 요소는 포인터 이벤트 수신을 위해 `<span>` 래퍼로 감싸며,
 *   활성 트리거는 `ul > li` 같은 DOM 구조 보존을 위해 래퍼 없이 `cloneElement`로 병합함.
 * - 호출자 책임: `children`은 `ref`와 포인터·포커스·`aria-describedby` props를 전달받을 수 있는
 *   단일 HTML 요소(또는 이를 전달하는 컴포넌트)여야 하며, 제품 UI 문구와 `aria-label`은 호출자가 번역해 전달함.
 */
export default function Tooltip(props: TooltipProps) {
  const {
    content,
    shortcut,
    placement = 'top',
    disabled = false,
    describeTrigger,
    className,
    children,
  } = props;

  const hasContent =
    content !== null &&
    content !== undefined &&
    content !== false &&
    (typeof content !== 'string' || content.trim().length > 0);
  const isTooltipDisabled = disabled || !hasContent;

  const { tooltipId, isOpen, triggerRef, triggerHandlers } = useTooltip({
    disabled: isTooltipDisabled,
  });
  const tooltipRef = useRef<HTMLDivElement | null>(null);

  const childProps = children.props;
  const isChildDisabled = Boolean(childProps.disabled);
  const shouldDescribe = resolveShouldDescribeTrigger({
    content,
    shortcut,
    triggerAriaLabel: childProps['aria-label'],
    describeTrigger,
  });

  const setTriggerRef = useCallback(
    (node: HTMLElement | null) => {
      if (!node) {
        triggerRef.current = null;
        return;
      }

      triggerRef.current = node;
      const childCleanup = attachRef(childProps.ref, node);
      return () => {
        triggerRef.current = null;
        childCleanup?.();
      };
    },
    [childProps.ref, triggerRef],
  );

  const setWrapperRef = useCallback(
    (node: HTMLSpanElement | null) => {
      triggerRef.current = node;
    },
    [triggerRef],
  );

  useLayoutEffect(() => {
    if (!isOpen) {
      return;
    }

    const updatePosition = () => {
      const triggerNode = triggerRef.current;
      const tooltipNode = tooltipRef.current;

      if (!triggerNode || !tooltipNode) {
        return;
      }

      const triggerRect = triggerNode.getBoundingClientRect();
      const tooltipRect = tooltipNode.getBoundingClientRect();
      const visualViewport = window.visualViewport;
      const viewport = {
        width:
          visualViewport?.width ??
          (document.documentElement.clientWidth || window.innerWidth),
        height: visualViewport?.height ?? window.innerHeight,
        offsetLeft: visualViewport?.offsetLeft ?? 0,
        offsetTop: visualViewport?.offsetTop ?? 0,
      };

      const position = calculateTooltipPosition({
        triggerRect,
        tooltipSize: {
          width: tooltipRect.width,
          height: tooltipRect.height,
        },
        viewport,
        preferredPlacement: placement,
      });

      tooltipNode.style.left = `${position.left}px`;
      tooltipNode.style.top = `${position.top}px`;
      tooltipNode.style.maxWidth = `${position.maxWidth}px`;
      tooltipNode.dataset.placement = position.placement;
    };

    updatePosition();

    const triggerNode = triggerRef.current;
    const tooltipNode = tooltipRef.current;
    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(updatePosition)
        : null;

    if (resizeObserver && triggerNode && tooltipNode) {
      resizeObserver.observe(triggerNode);
      resizeObserver.observe(tooltipNode);
    }

    const visualViewport = window.visualViewport;
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    visualViewport?.addEventListener('resize', updatePosition);
    visualViewport?.addEventListener('scroll', updatePosition);

    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      visualViewport?.removeEventListener('resize', updatePosition);
      visualViewport?.removeEventListener('scroll', updatePosition);
    };
  }, [isOpen, placement, content, shortcut, triggerRef]);

  const mergedDescribedBy =
    shouldDescribe && isOpen
      ? [childProps['aria-describedby'], tooltipId].filter(Boolean).join(' ')
      : childProps['aria-describedby'];

  const handleClickCapture = (event: MouseEvent<HTMLElement>) => {
    triggerHandlers.onClickCapture(event);

    if (!event.defaultPrevented) {
      childProps.onClickCapture?.(event);
    }
  };

  const mergedHandlers = {
    onPointerEnter: composeEventHandler(
      childProps.onPointerEnter,
      triggerHandlers.onPointerEnter,
    ),
    onPointerLeave: composeEventHandler(
      childProps.onPointerLeave,
      triggerHandlers.onPointerLeave,
    ),
    onPointerDown: composeEventHandler(
      childProps.onPointerDown,
      triggerHandlers.onPointerDown,
    ),
    onPointerMove: composeEventHandler(
      childProps.onPointerMove,
      triggerHandlers.onPointerMove,
    ),
    onPointerUp: composeEventHandler(
      childProps.onPointerUp,
      triggerHandlers.onPointerUp,
    ),
    onPointerCancel: composeEventHandler(
      childProps.onPointerCancel,
      triggerHandlers.onPointerCancel,
    ),
    onContextMenu: composeEventHandler(
      childProps.onContextMenu,
      triggerHandlers.onContextMenu,
    ),
    onFocus: composeEventHandler(childProps.onFocus, triggerHandlers.onFocus),
    onBlur: composeEventHandler(childProps.onBlur, triggerHandlers.onBlur),
    onClickCapture: handleClickCapture,
  };

  const wrapperPointerHandlers = {
    onPointerEnter: triggerHandlers.onPointerEnter,
    onPointerLeave: triggerHandlers.onPointerLeave,
    onPointerDown: triggerHandlers.onPointerDown,
    onPointerMove: triggerHandlers.onPointerMove,
    onPointerUp: triggerHandlers.onPointerUp,
    onPointerCancel: triggerHandlers.onPointerCancel,
    onContextMenu: triggerHandlers.onContextMenu,
  };

  const tooltipPortal =
    isOpen && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={tooltipRef}
            id={shouldDescribe ? tooltipId : undefined}
            role={shouldDescribe ? 'tooltip' : undefined}
            aria-hidden={shouldDescribe ? undefined : true}
            data-placement={placement}
            className={clsx(TOOLTIP_SURFACE_CLASS, className)}
          >
            <span>{content}</span>
            {shortcut && (
              <span className="ml-1.5 text-neutral-300">({shortcut})</span>
            )}
          </div>,
          document.body,
        )
      : null;

  const triggerElement = isChildDisabled ? (
    // 비활성 버튼은 브라우저가 포인터 이벤트를 차단하므로 래퍼 span에서 마우스·터치 입력을 수신함.
    <span
      ref={setWrapperRef}
      className={DISABLED_WRAPPER_CLASS}
      style={{ WebkitTouchCallout: 'none' }}
      {...wrapperPointerHandlers}
    >
      {cloneElement(children, {
        className: clsx(childProps.className, 'pointer-events-none'),
        'aria-describedby': mergedDescribedBy,
      })}
    </span>
  ) : (
    cloneElement(children, {
      ref: setTriggerRef,
      className: clsx(childProps.className, 'touch-manipulation select-none'),
      style: { WebkitTouchCallout: 'none', ...childProps.style },
      'aria-describedby': mergedDescribedBy,
      ...mergedHandlers,
    })
  );

  return (
    <>
      {triggerElement}
      {tooltipPortal}
    </>
  );
}
