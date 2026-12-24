import {
  DEFAULT_TIMER_CONTROL_SETTINGS,
  type TimerControlHideDelay,
  type TimerControlLayout,
  type TimerControlSettings,
  type TimerControlSettingsChanges,
} from '../types/timerControl';

const MIN_HIDE_DELAY = 1;
const MAX_HIDE_DELAY = 5;
const GUEST_HIDE_DELAY_REGEX = /^[1-5]$/;

/** 타이머 조작부 변경값 검증 결과. */
export type ValidateTimerControlChangesResult =
  | { isValid: true; normalized?: TimerControlSettingsChanges }
  | { isValid: false };

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function buildDefinedChanges(
  source: TimerControlSettingsChanges,
): TimerControlSettingsChanges | undefined {
  const normalized: TimerControlSettingsChanges = {};

  if (source.layout !== undefined) {
    normalized.layout = source.layout;
  }

  if (source.autoHide !== undefined) {
    normalized.autoHide = source.autoHide;
  }

  if (source.hideDelay !== undefined) {
    normalized.hideDelay = source.hideDelay;
  }

  if (Object.keys(normalized).length === 0) {
    return undefined;
  }

  return normalized;
}

function parseGuestAutoHide(rawValue: string | null): boolean {
  if (rawValue === 'true') {
    return true;
  }

  if (rawValue === 'false') {
    return false;
  }

  return DEFAULT_TIMER_CONTROL_SETTINGS.autoHide;
}

function parseGuestHideDelay(rawValue: string | null): TimerControlHideDelay {
  if (rawValue === null) {
    return DEFAULT_TIMER_CONTROL_SETTINGS.hideDelay;
  }

  const trimmed = rawValue.trim();

  if (!GUEST_HIDE_DELAY_REGEX.test(trimmed)) {
    return DEFAULT_TIMER_CONTROL_SETTINGS.hideDelay;
  }

  const parsed = Number(trimmed);

  if (!isTimerControlHideDelay(parsed)) {
    return DEFAULT_TIMER_CONTROL_SETTINGS.hideDelay;
  }

  return parsed;
}

/** 값이 유효한 타이머 조작부 레이아웃('CLASSIC' | 'DOCK')인지 판별함. */
export function isTimerControlLayout(
  value: unknown,
): value is TimerControlLayout {
  return value === 'CLASSIC' || value === 'DOCK';
}

/** 값이 유효한 도크 자동 숨김 지연 시간(1~5 정수)인지 판별함. */
export function isTimerControlHideDelay(
  value: unknown,
): value is TimerControlHideDelay {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= MIN_HIDE_DELAY &&
    value <= MAX_HIDE_DELAY
  );
}

/** 알 수 없는 입력값을 검증해 유효한 필드만 취하고 나머지는 fallback으로 채운 새 설정 객체를 반환함. */
export function normalizeTimerControlSettings(
  value: unknown,
  fallback: TimerControlSettings = DEFAULT_TIMER_CONTROL_SETTINGS,
): TimerControlSettings {
  if (!isPlainRecord(value)) {
    return { ...fallback };
  }

  return {
    layout: isTimerControlLayout(value.layout) ? value.layout : fallback.layout,
    autoHide:
      typeof value.autoHide === 'boolean' ? value.autoHide : fallback.autoHide,
    hideDelay: isTimerControlHideDelay(value.hideDelay)
      ? value.hideDelay
      : fallback.hideDelay,
  };
}

/** 기준 설정에 부분 변경값을 병합한 새 설정 객체를 반환함. */
export function mergeTimerControlSettings(
  base: TimerControlSettings,
  patch?: TimerControlSettingsChanges,
): TimerControlSettings {
  if (!patch) {
    return { ...base };
  }

  return {
    layout: patch.layout !== undefined ? patch.layout : base.layout,
    autoHide: patch.autoHide !== undefined ? patch.autoHide : base.autoHide,
    hideDelay: patch.hideDelay !== undefined ? patch.hideDelay : base.hideDelay,
  };
}

/** 두 부분 변경값 객체를 병합하며(next 우선), 정의된 키가 없으면 undefined를 반환함. */
export function mergeTimerControlChanges(
  base?: TimerControlSettingsChanges,
  next?: TimerControlSettingsChanges,
): TimerControlSettingsChanges | undefined {
  return buildDefinedChanges({
    layout: next?.layout !== undefined ? next.layout : base?.layout,
    autoHide: next?.autoHide !== undefined ? next.autoHide : base?.autoHide,
    hideDelay: next?.hideDelay !== undefined ? next.hideDelay : base?.hideDelay,
  });
}

/** 부분 변경값 입력이 유효한지 원자적으로 검증하고 정의된 키만 정규화해 반환함. */
export function validateTimerControlChanges(
  value: unknown,
): ValidateTimerControlChangesResult {
  if (!isPlainRecord(value)) {
    return { isValid: false };
  }

  let layout: TimerControlLayout | undefined;

  if (value.layout !== undefined) {
    if (!isTimerControlLayout(value.layout)) {
      return { isValid: false };
    }

    layout = value.layout;
  }

  let autoHide: boolean | undefined;

  if (value.autoHide !== undefined) {
    if (typeof value.autoHide !== 'boolean') {
      return { isValid: false };
    }

    autoHide = value.autoHide;
  }

  let hideDelay: TimerControlHideDelay | undefined;

  if (value.hideDelay !== undefined) {
    if (!isTimerControlHideDelay(value.hideDelay)) {
      return { isValid: false };
    }

    hideDelay = value.hideDelay;
  }

  return {
    isValid: true,
    normalized: buildDefinedChanges({ layout, autoHide, hideDelay }),
  };
}

/** 비회원 localStorage 문자열 원시값을 파싱해 필드별 기본값 fallback이 적용된 설정을 반환함. */
export function parseGuestTimerControlValues(raw: {
  layout: string | null;
  autoHide: string | null;
  hideDelay: string | null;
}): TimerControlSettings {
  return {
    layout: isTimerControlLayout(raw.layout)
      ? raw.layout
      : DEFAULT_TIMER_CONTROL_SETTINGS.layout,
    autoHide: parseGuestAutoHide(raw.autoHide),
    hideDelay: parseGuestHideDelay(raw.hideDelay),
  };
}
