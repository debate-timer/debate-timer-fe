import {
  NullableTimerControlSettingsPatch,
  TimerControlHideDelay,
  TimerControlLayout,
} from '../../types/timerControl';
import { SupportedLang } from '../../util/languageRouting';

export type TimerControlSettingsPatchWithChange =
  | {
      layout: TimerControlLayout;
      autoHide?: boolean | null;
      hideDelay?: TimerControlHideDelay | null;
    }
  | {
      layout?: TimerControlLayout | null;
      autoHide: boolean;
      hideDelay?: TimerControlHideDelay | null;
    }
  | {
      layout?: TimerControlLayout | null;
      autoHide?: boolean | null;
      hideDelay: TimerControlHideDelay;
    };

// PATCH /api/member/settings: 최상위와 timerControl 내부의 생략·null은 기존 값 유지이며 최소 한 필드는 변경값이어야 함.
export type PatchMemberSettingsRequestType =
  | {
      language: SupportedLang;
      volume?: number | null;
      timerControl?: NullableTimerControlSettingsPatch | null;
    }
  | {
      language?: SupportedLang | null;
      volume: number;
      timerControl?: NullableTimerControlSettingsPatch | null;
    }
  | {
      language?: SupportedLang | null;
      volume?: number | null;
      timerControl: TimerControlSettingsPatchWithChange;
    };
