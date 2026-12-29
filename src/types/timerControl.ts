/** 타이머 조작부 레이아웃 모드. */
export type TimerControlLayout = 'CLASSIC' | 'DOCK';

/** 타이머 조작부 설정 전체 계약. */
export interface TimerControlSettings {
  layout: TimerControlLayout;
  autoHide: boolean;
}

/** SettingsController.change()와 비회원 저장소에 전달하는 중첩 변경값(non-null 필드만 허용). */
export interface TimerControlSettingsChanges {
  layout?: TimerControlLayout;
  autoHide?: boolean;
}

/** PATCH /api/member/settings 요청에서 기존 값 유지(null·생략)를 표현하는 중첩 객체 타입. */
export interface NullableTimerControlSettingsPatch {
  layout?: TimerControlLayout | null;
  autoHide?: boolean | null;
}

/** 지원하는 타이머 조작부 레이아웃 목록. */
export const TIMER_CONTROL_LAYOUTS = ['CLASSIC', 'DOCK'] as const;

/** 타이머 조작부 설정 기본값. */
export const DEFAULT_TIMER_CONTROL_SETTINGS: TimerControlSettings = {
  layout: 'DOCK',
  autoHide: false,
};
