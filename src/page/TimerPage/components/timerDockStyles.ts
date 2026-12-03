/**
 * 주 도크(`TimerPrimaryDock`)와 서브 도크(`TimerSubDock`)가 공유하는 외곽 표면 스타일.
 * 배경 색상·테두리·곡률·그림자·블러를 단일 상수로 통일함.
 */
export const TIMER_DOCK_SURFACE_CLASS =
  'inline-flex max-w-full items-center justify-center rounded-3xl border border-neutral-200 bg-white/95 shadow-lg backdrop-blur-xs';

/**
 * 주 도크(`TimerPrimaryDock`)의 반응형 최소 높이와 내부 여백·간격 스타일.
 * 서브 도크보다 큰 치수로 시각적 위계를 구분함.
 */
export const TIMER_PRIMARY_DOCK_SIZE_CLASS =
  'min-h-18 gap-2.5 px-3.5 py-2 md:min-h-20 md:gap-3 md:px-4 md:py-2.5 short:min-h-16 short:gap-2 short:px-3 short:py-1.5';

/**
 * 서브 도크(`TimerSubDock`)의 반응형 최소 높이와 줄바꿈·내부 여백·간격 스타일.
 * 주 도크보다 한 단계 작은 치수로 보조 조작 영역의 위계를 구분함.
 */
export const TIMER_SUB_DOCK_SIZE_CLASS =
  'min-h-14 flex-wrap gap-2 px-2.5 py-1.5 md:min-h-15 md:gap-2.5 md:px-3 md:py-2 short:min-h-13 short:gap-1.5 short:px-2 short:py-1';

/**
 * 중앙 정렬 주 도크와 좌우 보조 슬롯을 배치하는 행 컨테이너 스타일.
 * 좁은 화면에서는 줄바꿈 플렉스로, `md` 이상에서는 3열 그리드로 배치함.
 */
export const CENTERED_PRIMARY_DOCK_ROW_CLASS =
  'flex w-full flex-wrap items-end justify-center gap-3 md:grid md:w-auto md:grid-cols-[1fr_auto_1fr] md:items-end md:gap-4 lg:gap-6 short:gap-2.5';

/**
 * 시간 기반 타이머의 양쪽 팀 도크와 중앙 주 도크를 배치하는 행 컨테이너 스타일.
 * `md`·`lg`·`xl` 화면 폭에 따라 `--tb-col-w` CSS 변수로 좌우 열 너비를 조절함.
 */
export const TIME_BASED_DOCK_ROW_CLASS =
  'flex w-full flex-wrap items-end justify-center gap-3 md:grid md:w-auto md:grid-cols-[var(--tb-col-w,240px)_minmax(216px,auto)_var(--tb-col-w,240px)] md:items-end md:justify-items-center md:gap-5 lg:[--tb-col-w:400px] lg:gap-8 xl:[--tb-col-w:560px] short:gap-2.5';
