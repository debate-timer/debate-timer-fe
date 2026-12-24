import {
  DEFAULT_TIMER_CONTROL_SETTINGS,
  type TimerControlSettings,
  type TimerControlSettingsChanges,
} from '../types/timerControl';
import { isSupportedLang, type SupportedLang } from './languageRouting';
import {
  mergeTimerControlChanges,
  mergeTimerControlSettings,
  normalizeTimerControlSettings,
  parseGuestTimerControlValues,
  validateTimerControlChanges,
} from './timerControlSettings';

const DEFAULT_VOLUME = 0.5;
const SAVE_DEBOUNCE_MS = 500;
const GUEST_LANGUAGE_STORAGE_KEY = 'guest-settings-language';
const GUEST_VOLUME_STORAGE_KEY = 'timer-volume';
const GUEST_TIMER_CONTROL_LAYOUT_STORAGE_KEY =
  'guest-settings-timer-control-layout';
const GUEST_TIMER_CONTROL_AUTO_HIDE_STORAGE_KEY =
  'guest-settings-timer-control-auto-hide';
const GUEST_TIMER_CONTROL_HIDE_DELAY_STORAGE_KEY =
  'guest-settings-timer-control-hide-delay';

export interface SettingsValues {
  language: SupportedLang | null;
  volume: number;
  timerControl: TimerControlSettings;
}

export interface SettingsSnapshot extends SettingsValues {
  status: 'saved' | 'pending' | 'saving' | 'error';
}

export interface SettingsChanges {
  language?: SupportedLang;
  volume?: number;
  timerControl?: TimerControlSettingsChanges;
}

function mergeSettingsChanges(
  base: SettingsChanges,
  next: SettingsChanges,
): SettingsChanges {
  const merged: SettingsChanges = {};
  const language = next.language !== undefined ? next.language : base.language;
  const volume = next.volume !== undefined ? next.volume : base.volume;
  const timerControl = mergeTimerControlChanges(
    base.timerControl,
    next.timerControl,
  );

  if (language !== undefined) {
    merged.language = language;
  }

  if (volume !== undefined) {
    merged.volume = volume;
  }

  if (timerControl !== undefined) {
    merged.timerControl = timerControl;
  }

  return merged;
}

function applySettingsChanges(
  base: SettingsValues,
  changes: SettingsChanges,
): SettingsValues {
  return {
    language: changes.language !== undefined ? changes.language : base.language,
    volume: changes.volume !== undefined ? changes.volume : base.volume,
    timerControl: mergeTimerControlSettings(
      base.timerControl,
      changes.timerControl,
    ),
  };
}

function hasSettingsChanges(changes: SettingsChanges): boolean {
  return (
    changes.language !== undefined ||
    changes.volume !== undefined ||
    (changes.timerControl !== undefined &&
      Object.keys(changes.timerControl).length > 0)
  );
}

function normalizeSettingsValues(
  values: SettingsValues,
  fallbackTimerControl: TimerControlSettings,
): SettingsValues {
  return {
    language: values.language,
    volume: values.volume,
    timerControl: normalizeTimerControlSettings(
      values.timerControl,
      fallbackTimerControl,
    ),
  };
}

function normalizeSettingsChanges(
  values: SettingsChanges,
): SettingsChanges | null {
  const normalized: SettingsChanges = {};

  if (values.language !== undefined) {
    if (!isSupportedLang(values.language)) {
      return null;
    }

    normalized.language = values.language;
  }

  if (values.volume !== undefined) {
    if (
      !Number.isFinite(values.volume) ||
      values.volume < 0 ||
      values.volume > 1
    ) {
      return null;
    }

    normalized.volume = Math.round(values.volume * 10) / 10;
  }

  if (values.timerControl !== undefined) {
    const result = validateTimerControlChanges(values.timerControl);

    if (!result.isValid) {
      return null;
    }

    if (result.normalized !== undefined) {
      normalized.timerControl = result.normalized;
    }
  }

  return hasSettingsChanges(normalized) ? normalized : null;
}

/** 직접 선택만 직렬 저장하며 늦은 응답과 계정 수명을 분리함. */
export class SettingsController {
  private snapshot: SettingsSnapshot = {
    language: null,
    volume: DEFAULT_VOLUME,
    timerControl: { ...DEFAULT_TIMER_CONTROL_SETTINGS },
    status: 'saved',
  };
  private dirty: SettingsChanges = {};
  private selected: SettingsChanges = {};
  private inFlight: SettingsChanges = {};
  private listeners = new Set<() => void>();
  private timer?: ReturnType<typeof setTimeout>;
  private running?: Promise<boolean>;
  private disposed = false;

  constructor(
    private save: (changes: SettingsChanges) => Promise<SettingsValues>,
    private issue: (changes: SettingsChanges) => Promise<SettingsValues> = save,
  ) {}

  getSnapshot = () => this.snapshot;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private publish(values: Partial<SettingsSnapshot>) {
    this.snapshot = {
      ...this.snapshot,
      ...values,
      timerControl: values.timerControl
        ? { ...values.timerControl }
        : this.snapshot.timerControl,
    };
    this.listeners.forEach((listener) => listener());
  }

  load(values: SettingsValues) {
    if (this.disposed) {
      return;
    }

    const normalizedValues = normalizeSettingsValues(
      values,
      this.snapshot.timerControl,
    );
    this.publish(applySettingsChanges(normalizedValues, this.selected));
  }

  change(values: SettingsChanges) {
    const normalizedChanges = normalizeSettingsChanges(values);

    if (normalizedChanges === null || this.disposed) {
      return;
    }

    this.dirty = mergeSettingsChanges(this.dirty, normalizedChanges);
    this.selected = mergeSettingsChanges(this.selected, normalizedChanges);
    this.publish({
      ...applySettingsChanges(this.snapshot, normalizedChanges),
      status: 'pending',
    });
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      void this.flush();
    }, SAVE_DEBOUNCE_MS);
  }

  flush = async (): Promise<boolean> => {
    clearTimeout(this.timer);

    if (this.disposed) {
      return false;
    }

    if (this.running) {
      const success = await this.running;
      return success ? this.flush() : false;
    }

    if (this.snapshot.status === 'error') {
      return false;
    }

    if (!hasSettingsChanges(this.dirty)) {
      this.publish({ status: 'saved' });
      return true;
    }

    const changes = this.dirty;
    this.inFlight = changes;
    this.dirty = {};
    this.publish({ status: 'saving' });
    this.running = (async () => {
      try {
        const result = await this.save(changes);

        if (this.disposed) {
          return false;
        }

        const normalizedResult = normalizeSettingsValues(
          result,
          this.snapshot.timerControl,
        );
        this.publish({
          ...applySettingsChanges(normalizedResult, this.dirty),
          status: hasSettingsChanges(this.dirty) ? 'pending' : 'saved',
        });
        return true;
      } catch {
        if (!this.disposed) {
          this.dirty = mergeSettingsChanges(changes, this.dirty);
          this.publish({ status: 'error' });
        }

        return false;
      }
    })();

    const success = await this.running;
    this.running = undefined;
    this.inFlight = {};
    return success ? this.flush() : false;
  };

  /** 최종 변경을 발행하고 응답을 기다리지 않는 로그아웃 전용 경계임. */
  issueBeforeLogout = (): void => {
    clearTimeout(this.timer);
    const changes = mergeSettingsChanges(this.inFlight, this.dirty);

    if (this.disposed || !hasSettingsChanges(changes)) {
      return;
    }

    try {
      void this.issue(changes).catch(() => {});
    } catch {
      /* 발행 실패로 로그아웃을 차단하지 않음. */
    }
  };

  retry = async () => {
    if (!hasSettingsChanges(this.dirty) && !hasSettingsChanges(this.selected)) {
      try {
        this.load(await this.save({}));
        this.publish({ status: 'saved' });
        return true;
      } catch {
        this.fail();
        return false;
      }
    }

    if (!hasSettingsChanges(this.dirty)) {
      this.dirty = mergeSettingsChanges({}, this.selected);
    }

    this.publish({ status: 'pending' });
    return this.flush();
  };

  hasDirectLanguage() {
    return this.selected.language !== undefined;
  }

  activate() {
    this.disposed = false;
  }

  fail() {
    this.publish({ status: 'error' });
  }

  dispose() {
    this.disposed = true;
    clearTimeout(this.timer);
  }
}

export function readGuestSettings(): SettingsValues {
  const raw = localStorage.getItem(GUEST_VOLUME_STORAGE_KEY);
  const value = raw === null || raw.trim() === '' ? NaN : Number(raw);
  const language = localStorage.getItem(GUEST_LANGUAGE_STORAGE_KEY);
  return {
    language: language !== null && isSupportedLang(language) ? language : null,
    volume:
      Number.isFinite(value) && value >= 0 && value <= 1
        ? Math.round(value * 10) / 10
        : DEFAULT_VOLUME,
    timerControl: parseGuestTimerControlValues({
      layout: localStorage.getItem(GUEST_TIMER_CONTROL_LAYOUT_STORAGE_KEY),
      autoHide: localStorage.getItem(GUEST_TIMER_CONTROL_AUTO_HIDE_STORAGE_KEY),
      hideDelay: localStorage.getItem(
        GUEST_TIMER_CONTROL_HIDE_DELAY_STORAGE_KEY,
      ),
    }),
  };
}

export async function saveGuestSettings(
  changes: SettingsChanges,
): Promise<SettingsValues> {
  if (changes.language !== undefined) {
    localStorage.setItem(GUEST_LANGUAGE_STORAGE_KEY, changes.language);
  }

  if (changes.volume !== undefined) {
    localStorage.setItem(GUEST_VOLUME_STORAGE_KEY, String(changes.volume));
  }

  if (changes.timerControl?.layout !== undefined) {
    localStorage.setItem(
      GUEST_TIMER_CONTROL_LAYOUT_STORAGE_KEY,
      changes.timerControl.layout,
    );
  }

  if (changes.timerControl?.autoHide !== undefined) {
    localStorage.setItem(
      GUEST_TIMER_CONTROL_AUTO_HIDE_STORAGE_KEY,
      String(changes.timerControl.autoHide),
    );
  }

  if (changes.timerControl?.hideDelay !== undefined) {
    localStorage.setItem(
      GUEST_TIMER_CONTROL_HIDE_DELAY_STORAGE_KEY,
      String(changes.timerControl.hideDelay),
    );
  }

  return readGuestSettings();
}
