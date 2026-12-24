/** 타이머 조작부 레이아웃 모드. */
export type TimerControlLayout = 'CLASSIC' | 'DOCK';

/** 도크 모드 자동 숨김 지연 시간(초). */
export type TimerControlHideDelay = 1 | 2 | 3 | 4 | 5;

/** 타이머 조작부 설정 전체 계약. */
export interface TimerControlSettings {
  layout: TimerControlLayout;
  autoHide: boolean;
  hideDelay: TimerControlHideDelay;
}

/** SettingsController.change()와 비회원 저장소에 전달하는 중첩 변경값(non-null 필드만 허용). */
export interface TimerControlSettingsChanges {
  layout?: TimerControlLayout;
  autoHide?: boolean;
  hideDelay?: TimerControlHideDelay;
}

/** PATCH /api/member/settings 요청에서 기존 값 유지(null·생략)를 표현하는 중첩 객체 타입. */
export interface NullableTimerControlSettingsPatch {
  layout?: TimerControlLayout | null;
  autoHide?: boolean | null;
  hideDelay?: TimerControlHideDelay | null;
}

/** 지원하는 타이머 조작부 레이아웃 목록. */
export const TIMER_CONTROL_LAYOUTS = ['CLASSIC', 'DOCK'] as const;

/** 지원하는 도크 자동 숨김 지연 시간(초) 목록. */
export const TIMER_CONTROL_HIDE_DELAYS = [1, 2, 3, 4, 5] as const;

/** 타이머 조작부 설정 기본값. */
export const DEFAULT_TIMER_CONTROL_SETTINGS: TimerControlSettings = {
  layout: 'DOCK',
  autoHide: false,
  hideDelay: 3,
};
