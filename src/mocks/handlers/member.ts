import { http, HttpResponse } from 'msw';
import { ApiUrl } from '../../apis/endpoints';
import { GetMemberSettingsResponseType } from '../../apis/responses/member';
import {
  DEFAULT_TIMER_CONTROL_SETTINGS,
  NullableTimerControlSettingsPatch,
} from '../../types/timerControl';
import { isSupportedLang, SupportedLang } from '../../util/languageRouting';
import {
  isTimerControlHideDelay,
  isTimerControlLayout,
} from '../../util/timerControlSettings';

const MEMBER_SETTINGS = new Map<string, GetMemberSettingsResponseType>();

/** 테스트 사이에 모의 계정 설정이 남지 않도록 초기화함. */
export function resetMemberSettings(): void {
  MEMBER_SETTINGS.clear();
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function getSettings(token: string): GetMemberSettingsResponseType {
  const saved = MEMBER_SETTINGS.get(token);
  if (!saved) {
    return {
      language: null,
      volume: 0.5,
      timerControl: { ...DEFAULT_TIMER_CONTROL_SETTINGS },
    };
  }
  return {
    language: saved.language,
    volume: saved.volume,
    timerControl: { ...saved.timerControl },
  };
}

function isValidTimerControlPatch(
  value: unknown,
): value is NullableTimerControlSettingsPatch {
  if (!isPlainObject(value)) {
    return false;
  }
  if (
    'layout' in value &&
    value.layout !== null &&
    value.layout !== undefined &&
    !isTimerControlLayout(value.layout)
  ) {
    return false;
  }
  if (
    'autoHide' in value &&
    value.autoHide !== null &&
    value.autoHide !== undefined &&
    typeof value.autoHide !== 'boolean'
  ) {
    return false;
  }
  if (
    'hideDelay' in value &&
    value.hideDelay !== null &&
    value.hideDelay !== undefined &&
    !isTimerControlHideDelay(value.hideDelay)
  ) {
    return false;
  }
  return true;
}

function isSettingsPatch(value: unknown): value is {
  language?: SupportedLang | null;
  volume?: number | null;
  timerControl?: NullableTimerControlSettingsPatch | null;
} {
  if (!isPlainObject(value)) {
    return false;
  }
  if (
    'language' in value &&
    value.language !== null &&
    value.language !== undefined &&
    (typeof value.language !== 'string' || !isSupportedLang(value.language))
  ) {
    return false;
  }
  if (
    'volume' in value &&
    value.volume !== null &&
    value.volume !== undefined &&
    (typeof value.volume !== 'number' ||
      !Number.isFinite(value.volume) ||
      value.volume < 0 ||
      value.volume > 1)
  ) {
    return false;
  }
  let timerControl: NullableTimerControlSettingsPatch | null | undefined;
  if (
    'timerControl' in value &&
    value.timerControl !== null &&
    value.timerControl !== undefined
  ) {
    if (!isValidTimerControlPatch(value.timerControl)) {
      return false;
    }
    timerControl = value.timerControl;
  }
  const hasLanguageChange = value.language != null;
  const hasVolumeChange = value.volume != null;
  const hasTimerControlChange =
    timerControl != null &&
    (timerControl.layout != null ||
      timerControl.autoHide != null ||
      timerControl.hideDelay != null);
  return hasLanguageChange || hasVolumeChange || hasTimerControlChange;
}

export const memberHandlers = [
  http.get(ApiUrl.memberSettings, ({ request }) => {
    const token = request.headers.get('Authorization');
    if (!token) {
      return HttpResponse.json({ message: '인증이 필요함' }, { status: 401 });
    }
    return HttpResponse.json(getSettings(token));
  }),
  http.patch(ApiUrl.memberSettings, async ({ request }) => {
    const token = request.headers.get('Authorization');
    if (!token) {
      return HttpResponse.json({ message: '인증이 필요함' }, { status: 401 });
    }
    const body: unknown = await request.json().catch(() => null);
    if (!isSettingsPatch(body)) {
      return HttpResponse.json(
        { message: '잘못된 설정 요청' },
        { status: 400 },
      );
    }
    const previous = getSettings(token);
    const patchTimerControl = body.timerControl;
    const settings: GetMemberSettingsResponseType = {
      language: body.language ?? previous.language,
      volume:
        body.volume == null
          ? previous.volume
          : Math.round(body.volume * 10) / 10,
      timerControl: {
        layout: patchTimerControl?.layout ?? previous.timerControl.layout,
        autoHide: patchTimerControl?.autoHide ?? previous.timerControl.autoHide,
        hideDelay:
          patchTimerControl?.hideDelay ?? previous.timerControl.hideDelay,
      },
    };
    MEMBER_SETTINGS.set(token, settings);
    return HttpResponse.json(settings);
  }),
  // GET /api/member/feature-flags
  // 개발 모드에서는 모든 기능을 볼 수 있도록 전부 내려준다.
  http.get(`${ApiUrl.member}/feature-flags`, () => {
    return HttpResponse.json({
      featureFlags: ['TRANSCRIPT', 'MULTI_DEVICE_RECORDING'],
    });
  }),

  // POST "/api/member"
  http.post(ApiUrl.member, async () => {
    return HttpResponse.json({
      id: 1,
      nickname: '홍길동',
    });
  }),

  // GET /api/table?memberId={memberId}
  http.get(ApiUrl.table, ({ request }) => {
    const url = new URL(request.url);
    const memberId = url.searchParams.get('memberId');
    console.log(`# memberId = ${memberId}`);

    return HttpResponse.json({
      tables: [
        {
          id: 1,
          name: '테이블 1',
          type: 'PARLIAMENTARY',
          duration: '1800',
        },
        {
          id: 2,
          name: '테이블 2',
          type: 'PARLIAMENTARY',
          duration: '1750',
        },
        {
          id: 3,
          name: '테이블 1',
          type: 'PARLIAMENTARY',
          duration: '1800',
        },
        {
          id: 4,
          name: '테이블 2',
          type: 'PARLIAMENTARY',
          duration: '1750',
        },
        {
          id: 5,
          name: '테이블 1',
          type: 'PARLIAMENTARY',
          duration: '1800',
        },
        {
          id: 6,
          name: '테이블 2',
          type: 'PARLIAMENTARY',
          duration: '1750',
        },
        {
          id: 7,
          name: '테이블 1',
          type: 'PARLIAMENTARY',
          duration: '1800',
        },
        {
          id: 8,
          name: '테이블 2',
          type: 'PARLIAMENTARY',
          duration: '1750',
        },
      ],
    });
  }),
];
