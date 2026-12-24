import {
  calculateTooltipPosition,
  hasExceededMoveThreshold,
  TOOLTIP_OFFSET,
  TOOLTIP_VIEWPORT_MARGIN,
  TOUCH_MOVE_THRESHOLD_PX,
  type TooltipPlacement,
  type TooltipRect,
  type TooltipSize,
  type TooltipViewport,
} from './tooltipPosition';

function createTriggerRect(overrides: Partial<TooltipRect> = {}): TooltipRect {
  const left = overrides.left ?? 150;
  const top = overrides.top ?? 200;
  const width = overrides.width ?? 100;
  const height = overrides.height ?? 40;

  return {
    left,
    top,
    width,
    height,
    right: overrides.right ?? left + width,
    bottom: overrides.bottom ?? top + height,
  };
}

const DEFAULT_TOOLTIP_SIZE: TooltipSize = { width: 120, height: 32 };
const DEFAULT_VIEWPORT: TooltipViewport = { width: 400, height: 500 };

describe('툴팁 위치 계산', () => {
  it.each<{
    preferredPlacement: TooltipPlacement;
    expectedPlacement: TooltipPlacement;
    expectedLeft: number;
    expectedTop: number;
  }>([
    {
      preferredPlacement: 'top',
      expectedPlacement: 'top',
      expectedLeft: 140,
      expectedTop: 160,
    },
    {
      preferredPlacement: 'bottom',
      expectedPlacement: 'bottom',
      expectedLeft: 140,
      expectedTop: 248,
    },
  ])(
    '$preferredPlacement 배치일 때 트리거 가로 중앙에 맞춘 좌표를 계산한다',
    ({ preferredPlacement, expectedPlacement, expectedLeft, expectedTop }) => {
      const result = calculateTooltipPosition({
        triggerRect: createTriggerRect(),
        tooltipSize: DEFAULT_TOOLTIP_SIZE,
        viewport: DEFAULT_VIEWPORT,
        preferredPlacement,
      });

      expect(result).toEqual({
        left: expectedLeft,
        top: expectedTop,
        placement: expectedPlacement,
        maxWidth: DEFAULT_VIEWPORT.width - TOOLTIP_VIEWPORT_MARGIN * 2,
      });
    },
  );

  it('좌측 뷰포트 경계를 넘으면 좌측 여백 안으로 클램핑한다', () => {
    const result = calculateTooltipPosition({
      triggerRect: createTriggerRect({ left: 10, width: 20 }),
      tooltipSize: { width: 120, height: 32 },
      viewport: DEFAULT_VIEWPORT,
      preferredPlacement: 'top',
    });

    expect(result.left).toBe(TOOLTIP_VIEWPORT_MARGIN);
  });

  it('우측 뷰포트 경계를 넘으면 우측 여백 안으로 클램핑한다', () => {
    const result = calculateTooltipPosition({
      triggerRect: createTriggerRect({ left: 370, width: 20 }),
      tooltipSize: { width: 120, height: 32 },
      viewport: DEFAULT_VIEWPORT,
      preferredPlacement: 'top',
    });

    expect(result.left).toBe(
      DEFAULT_VIEWPORT.width - TOOLTIP_VIEWPORT_MARGIN - 120,
    );
  });

  it('상단 공간이 부족하고 하단 공간이 충분하면 bottom으로 자동 반전한다', () => {
    const result = calculateTooltipPosition({
      triggerRect: createTriggerRect({ top: 20, height: 40 }),
      tooltipSize: { width: 120, height: 40 },
      viewport: DEFAULT_VIEWPORT,
      preferredPlacement: 'top',
    });

    expect(result.placement).toBe('bottom');
    expect(result.top).toBe(60 + TOOLTIP_OFFSET);
  });

  it('하단 공간이 부족하고 상단 공간이 충분하면 top으로 자동 반전한다', () => {
    const result = calculateTooltipPosition({
      triggerRect: createTriggerRect({ top: 440, height: 40 }),
      tooltipSize: { width: 120, height: 40 },
      viewport: DEFAULT_VIEWPORT,
      preferredPlacement: 'bottom',
    });

    expect(result.placement).toBe('top');
    expect(result.top).toBe(440 - TOOLTIP_OFFSET - 40);
  });

  it('상·하단 모두 공간이 부족하면 더 넓은 방향을 선택하고 뷰포트 내부로 세로 클램핑한다', () => {
    // trigger: top 35 ~ bottom 65, viewport height 110, tooltip height 50, offset 8, margin 8
    // availableAbove = 35 - 8 - 8 = 19, availableBelow = 110 - 8 - (65 + 8) = 29
    // top 선호지만 하단이 더 넓으므로 bottom 선택 후 maxTop = 110 - 8 - 50 = 52로 클램핑
    const bottomWiderResult = calculateTooltipPosition({
      triggerRect: createTriggerRect({ top: 35, height: 30 }),
      tooltipSize: { width: 100, height: 50 },
      viewport: { width: 300, height: 110 },
      preferredPlacement: 'top',
    });

    expect(bottomWiderResult.placement).toBe('bottom');
    expect(bottomWiderResult.top).toBe(52);

    // trigger: top 55 ~ bottom 85, viewport height 110, tooltip height 50, offset 8, margin 8
    // availableAbove = 55 - 8 - 8 = 39, availableBelow = 110 - 8 - (85 + 8) = 9
    // bottom 선호지만 상단이 더 넓으므로 top 선택 후 minTop = 8로 클램핑
    const topWiderResult = calculateTooltipPosition({
      triggerRect: createTriggerRect({ top: 55, height: 30 }),
      tooltipSize: { width: 100, height: 50 },
      viewport: { width: 300, height: 110 },
      preferredPlacement: 'bottom',
    });

    expect(topWiderResult.placement).toBe('top');
    expect(topWiderResult.top).toBe(8);
  });

  it('visualViewport의 offsetLeft와 offsetTop 오프셋을 좌표 및 클램핑에 반영한다', () => {
    const result = calculateTooltipPosition({
      triggerRect: createTriggerRect({
        left: 10,
        top: 60,
        width: 20,
        height: 30,
      }),
      tooltipSize: { width: 120, height: 32 },
      viewport: {
        width: 300,
        height: 400,
        offsetLeft: 24,
        offsetTop: 50,
      },
      preferredPlacement: 'top',
    });

    // availableAbove = 60 - 8 - (50 + 8) = -6 (< 32), availableBelow = 450 - 8 - 98 = 344 -> bottom 반전
    expect(result.placement).toBe('bottom');
    expect(result.top).toBe(90 + TOOLTIP_OFFSET);
    expect(result.left).toBe(24 + TOOLTIP_VIEWPORT_MARGIN);
  });

  it('툴팁 너비가 뷰포트 최대 너비보다 크면 maxWidth로 제한하고 좌측 여백에 맞춘다', () => {
    const viewport: TooltipViewport = {
      width: 200,
      height: 400,
      offsetLeft: 12,
      offsetTop: 0,
    };
    const result = calculateTooltipPosition({
      triggerRect: createTriggerRect({ left: 100, top: 200, width: 40 }),
      tooltipSize: { width: 320, height: 32 },
      viewport,
      preferredPlacement: 'top',
    });

    expect(result.maxWidth).toBe(200 - TOOLTIP_VIEWPORT_MARGIN * 2);
    expect(result.left).toBe(12 + TOOLTIP_VIEWPORT_MARGIN);
  });
});

describe('터치 이동 임계값 판정', () => {
  it.each([
    {
      description: '이동 거리가 0px이면 임계값 초과가 아니다',
      start: { x: 100, y: 100 },
      current: { x: 100, y: 100 },
      expected: false,
    },
    {
      description: '직선 이동 거리가 정확히 10px이면 임계값 초과가 아니다',
      start: { x: 100, y: 100 },
      current: { x: 110, y: 100 },
      expected: false,
    },
    {
      description: '대각선 이동 거리가 정확히 10px이면 임계값 초과가 아니다',
      start: { x: 100, y: 100 },
      current: { x: 106, y: 108 },
      expected: false,
    },
    {
      description: '직선 이동 거리가 10px을 초과하면 임계값 초과다',
      start: { x: 100, y: 100 },
      current: { x: 100, y: 111 },
      expected: true,
    },
    {
      description: '대각선 이동 거리가 10px을 초과하면 임계값 초과다',
      start: { x: 100, y: 100 },
      current: { x: 108, y: 108 },
      expected: true,
    },
  ])('$description', ({ start, current, expected }) => {
    expect(TOUCH_MOVE_THRESHOLD_PX).toBe(10);
    expect(hasExceededMoveThreshold(start, current)).toBe(expected);
  });
});
