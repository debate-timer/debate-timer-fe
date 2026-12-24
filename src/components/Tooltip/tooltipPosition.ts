/** 트리거와 툴팁 사이의 기본 세로 간격(px) */
export const TOOLTIP_OFFSET = 8;

/** 뷰포트 가장자리로부터 유지할 최소 여백(px) */
export const TOOLTIP_VIEWPORT_MARGIN = 8;

/** 터치 롱프레스 중 이동 취소를 판정하는 거리 임계값(px) */
export const TOUCH_MOVE_THRESHOLD_PX = 10;

/** 툴팁의 세로 배치 방향 */
export type TooltipPlacement = 'top' | 'bottom';

/** 트리거 요소의 뷰포트 기준 사각 영역 */
export interface TooltipRect {
  top: number;
  bottom: number;
  left: number;
  right: number;
  width: number;
  height: number;
}

/** 측정된 툴팁 요소의 크기 */
export interface TooltipSize {
  width: number;
  height: number;
}

/** 레이아웃 또는 visualViewport 기준의 가시 뷰포트 정보 */
export interface TooltipViewport {
  width: number;
  height: number;
  offsetLeft?: number;
  offsetTop?: number;
}

/** 툴팁 위치 계산에 필요한 입력 매개변수 */
export interface CalculateTooltipPositionParams {
  triggerRect: TooltipRect;
  tooltipSize: TooltipSize;
  viewport: TooltipViewport;
  preferredPlacement: TooltipPlacement;
  offset?: number;
  margin?: number;
}

/** 뷰포트 경계와 배치 반전을 반영한 최종 툴팁 좌표 및 최대 너비 */
export interface ComputedTooltipPosition {
  left: number;
  top: number;
  placement: TooltipPlacement;
  maxWidth: number;
}

/** 2차원 평면 상의 좌표 */
export interface TooltipPoint {
  x: number;
  y: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * 트리거 위치·툴팁 크기·뷰포트 경계를 바탕으로 툴팁의 배치 방향과 고정 좌표를 계산한다.
 * 선호 방향의 여백이 부족하고 반대 방향이 더 넓으면 배치를 자동 반전하며,
 * 최종 좌표와 너비가 뷰포트 안전 여백을 넘지 않도록 보정한다.
 */
export function calculateTooltipPosition(
  params: CalculateTooltipPositionParams,
): ComputedTooltipPosition {
  const {
    triggerRect,
    tooltipSize,
    viewport,
    preferredPlacement,
    offset = TOOLTIP_OFFSET,
    margin = TOOLTIP_VIEWPORT_MARGIN,
  } = params;

  const vpLeft = viewport.offsetLeft ?? 0;
  const vpTop = viewport.offsetTop ?? 0;
  const vpRight = vpLeft + viewport.width;
  const vpBottom = vpTop + viewport.height;

  const availableAbove = triggerRect.top - offset - (vpTop + margin);
  const availableBelow = vpBottom - margin - (triggerRect.bottom + offset);

  let placement: TooltipPlacement = preferredPlacement;
  if (
    preferredPlacement === 'top' &&
    availableAbove < tooltipSize.height &&
    availableBelow > availableAbove
  ) {
    placement = 'bottom';
  } else if (
    preferredPlacement === 'bottom' &&
    availableBelow < tooltipSize.height &&
    availableAbove > availableBelow
  ) {
    placement = 'top';
  }

  const rawTop =
    placement === 'top'
      ? triggerRect.top - offset - tooltipSize.height
      : triggerRect.bottom + offset;
  const minTop = vpTop + margin;
  const maxTop = Math.max(minTop, vpBottom - margin - tooltipSize.height);
  const top = clamp(rawTop, minTop, maxTop);

  const maxWidth = Math.max(0, viewport.width - margin * 2);
  const effectiveWidth = Math.min(tooltipSize.width, maxWidth);
  const rawLeft = triggerRect.left + triggerRect.width / 2 - effectiveWidth / 2;
  const minLeft = vpLeft + margin;
  const maxLeft = Math.max(minLeft, vpRight - margin - effectiveWidth);
  const left = clamp(rawLeft, minLeft, maxLeft);

  return {
    left,
    top,
    placement,
    maxWidth,
  };
}

/**
 * 시작 지점과 현재 지점 사이의 유클리드 거리가 임계값을 초과했는지 판별한다.
 */
export function hasExceededMoveThreshold(
  start: TooltipPoint,
  current: TooltipPoint,
  thresholdPx = TOUCH_MOVE_THRESHOLD_PX,
): boolean {
  const dx = current.x - start.x;
  const dy = current.y - start.y;

  return dx * dx + dy * dy > thresholdPx * thresholdPx;
}
