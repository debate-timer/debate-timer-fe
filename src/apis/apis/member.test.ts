import { http, HttpResponse } from 'msw';
import axios from 'axios';
import { server } from '../../mocks/server';
import { TimerControlSettings } from '../../types/timerControl';
import { ApiUrl } from '../endpoints';
import { PatchMemberSettingsRequestType } from '../requests/member';
import {
  GetMemberFeatureFlagsResponseType,
  GetMemberSettingsResponseType,
} from '../responses/member';
import {
  getMemberFeatureFlags,
  logout,
  getMemberSettings,
  patchMemberSettings,
} from './member';

const DEFAULT_TIMER_CONTROL: TimerControlSettings = {
  layout: 'DOCK',
  autoHide: false,
  hideDelay: 3,
};

describe('회원 API', () => {
  it.each([
    {
      scenario: '액세스 토큰과 회원 ID가 모두 있을 때',
      token: 'logout-account',
      memberId: '10',
    },
    { scenario: '회원 ID만 남았을 때', token: null, memberId: '10' },
    { scenario: '로컬 인증 정보가 모두 없을 때', token: null, memberId: null },
  ])(
    '$scenario 인증 헤더 없이 로그아웃하고 204를 성공으로 처리한다',
    async ({ token, memberId }) => {
      if (token) localStorage.setItem('accessToken', token);
      if (memberId) localStorage.setItem('memberId', memberId);
      server.use(
        http.post(`${ApiUrl.member}/logout`, async ({ request }) => {
          expect(request.headers.get('Authorization')).toBeNull();
          expect(request.credentials).toBe('include');
          expect(await request.json()).toBeNull();
          expect(new URL(request.url).search).toBe('');
          return new HttpResponse(null, { status: 204 });
        }),
      );
      try {
        expect(await logout()).toBe(true);
      } finally {
        localStorage.clear();
      }
    },
  );

  it('인증 정보 없이 시작한 로그아웃은 전송 전에 로그인하면 취소한다', async () => {
    const sent = vi.fn();
    server.use(
      http.post(`${ApiUrl.member}/logout`, () => {
        sent();
        return new HttpResponse(null, { status: 204 });
      }),
    );
    try {
      const pending = logout();
      localStorage.setItem('accessToken', 'new-account');
      localStorage.setItem('memberId', '11');

      await expect(pending).rejects.toMatchObject({ code: 'ERR_CANCELED' });
      expect(sent).not.toHaveBeenCalled();
    } finally {
      localStorage.clear();
    }
  });
  it('로그인한 회원의 피쳐 플래그를 조회한다', async () => {
    const response: GetMemberFeatureFlagsResponseType = {
      featureFlags: ['TRANSCRIPT'],
    };
    let requestedMethod: string | null = null;
    server.use(
      http.get(`${ApiUrl.member}/feature-flags`, ({ request }) => {
        requestedMethod = request.method;
        return HttpResponse.json(response);
      }),
    );

    const data = await getMemberFeatureFlags();

    expect(requestedMethod).toBe('GET');
    expect(data).toEqual(response);
  });
});

describe('회원 설정 API', () => {
  beforeEach(() => {
    localStorage.setItem('accessToken', 'settings-account-a');
    localStorage.setItem('memberId', '1');
  });

  afterEach(() => {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('memberId');
    vi.restoreAllMocks();
  });

  it('인증 헤더로 본인 설정을 조회하고 별도 매개변수를 보내지 않는다', async () => {
    server.use(
      http.get('/api/member/settings', ({ request }) => {
        expect(request.method).toBe('GET');
        expect(request.headers.get('Authorization')).toBe('settings-account-a');
        expect(new URL(request.url).search).toBe('');
        return HttpResponse.json({
          language: null,
          volume: 0.5,
          timerControl: DEFAULT_TIMER_CONTROL,
        });
      }),
    );
    expect(await getMemberSettings()).toEqual({
      language: null,
      volume: 0.5,
      timerControl: DEFAULT_TIMER_CONTROL,
    });
  });

  it('기존 회원의 CLASSIC 레이아웃 서버 응답을 그대로 수신한다', async () => {
    const serverSettings: GetMemberSettingsResponseType = {
      language: 'ko',
      volume: 0.6,
      timerControl: {
        layout: 'CLASSIC',
        autoHide: true,
        hideDelay: 4,
      },
    };
    server.use(
      http.get('/api/member/settings', () => HttpResponse.json(serverSettings)),
    );

    expect(await getMemberSettings()).toEqual(serverSettings);
  });

  it('수정 요청은 선택한 필드만 보내고 서버의 정규화 결과를 반환한다', async () => {
    server.use(
      http.patch('/api/member/settings', async ({ request }) => {
        expect(request.headers.get('Authorization')).toBe('settings-account-a');
        expect(await request.json()).toEqual({ volume: 0.74 });
        return HttpResponse.json({
          language: 'en',
          volume: 0.7,
          timerControl: DEFAULT_TIMER_CONTROL,
        });
      }),
    );
    expect(await patchMemberSettings({ volume: 0.74 })).toEqual({
      language: 'en',
      volume: 0.7,
      timerControl: DEFAULT_TIMER_CONTROL,
    });
  });

  it('기본값과 부분 수정을 유지하며 계정별 모의 설정을 분리한다', async () => {
    expect(await getMemberSettings()).toEqual({
      language: null,
      volume: 0.5,
      timerControl: DEFAULT_TIMER_CONTROL,
    });
    await patchMemberSettings({ language: 'en' });
    expect(await patchMemberSettings({ volume: 0.76 })).toEqual({
      language: 'en',
      volume: 0.8,
      timerControl: DEFAULT_TIMER_CONTROL,
    });
    localStorage.setItem('accessToken', 'settings-account-b');
    expect(await getMemberSettings()).toEqual({
      language: null,
      volume: 0.5,
      timerControl: DEFAULT_TIMER_CONTROL,
    });
    localStorage.setItem('accessToken', 'settings-account-a');
    expect(await getMemberSettings()).toEqual({
      language: 'en',
      volume: 0.8,
      timerControl: DEFAULT_TIMER_CONTROL,
    });
  });

  it('계정별로 timerControl 모의 설정을 분리해 유지한다', async () => {
    await patchMemberSettings({
      timerControl: { layout: 'CLASSIC', autoHide: true, hideDelay: 5 },
    });

    localStorage.setItem('accessToken', 'settings-account-b');
    expect(await getMemberSettings()).toEqual({
      language: null,
      volume: 0.5,
      timerControl: DEFAULT_TIMER_CONTROL,
    });
    await patchMemberSettings({
      timerControl: { layout: 'DOCK', autoHide: true, hideDelay: 1 },
    });

    localStorage.setItem('accessToken', 'settings-account-a');
    expect(await getMemberSettings()).toEqual({
      language: null,
      volume: 0.5,
      timerControl: { layout: 'CLASSIC', autoHide: true, hideDelay: 5 },
    });
  });

  it('timerControl 단일 하위 필드를 수정해도 나머지 하위 필드와 언어·음량을 유지한다', async () => {
    await patchMemberSettings({
      language: 'en',
      volume: 0.8,
      timerControl: { layout: 'DOCK', autoHide: true, hideDelay: 4 },
    });

    expect(
      await patchMemberSettings({ timerControl: { layout: 'CLASSIC' } }),
    ).toEqual({
      language: 'en',
      volume: 0.8,
      timerControl: { layout: 'CLASSIC', autoHide: true, hideDelay: 4 },
    });

    expect(
      await patchMemberSettings({ timerControl: { autoHide: false } }),
    ).toEqual({
      language: 'en',
      volume: 0.8,
      timerControl: { layout: 'CLASSIC', autoHide: false, hideDelay: 4 },
    });

    expect(
      await patchMemberSettings({ timerControl: { hideDelay: 2 } }),
    ).toEqual({
      language: 'en',
      volume: 0.8,
      timerControl: { layout: 'CLASSIC', autoHide: false, hideDelay: 2 },
    });
  });

  it.each([0, 1])('음량 경계 %s를 저장한다', async (volume) => {
    expect(await patchMemberSettings({ volume })).toEqual({
      language: null,
      volume,
      timerControl: DEFAULT_TIMER_CONTROL,
    });
  });

  it.each([1, 5] as const)(
    '숨김 지연 시간 경계값 %s초를 저장한다',
    async (hideDelay) => {
      expect(
        await patchMemberSettings({ timerControl: { hideDelay } }),
      ).toEqual({
        language: null,
        volume: 0.5,
        timerControl: {
          ...DEFAULT_TIMER_CONTROL,
          hideDelay,
        },
      });
    },
  );

  it.each([
    {
      body: { language: null, volume: 0 },
      expected: {
        language: 'en',
        volume: 0,
        timerControl: DEFAULT_TIMER_CONTROL,
      },
    },
    {
      body: { language: 'ko', volume: null },
      expected: {
        language: 'ko',
        volume: 0.8,
        timerControl: DEFAULT_TIMER_CONTROL,
      },
    },
  ] as const)(
    '명시적 null 필드를 유지하고 나머지 설정을 수정한다: %j',
    async ({ body, expected }) => {
      await patchMemberSettings({ language: 'en', volume: 0.8 });
      expect(await patchMemberSettings(body)).toEqual(expected);
      expect(await getMemberSettings()).toEqual(expected);
    },
  );

  it.each<{
    body: PatchMemberSettingsRequestType;
    expected: GetMemberSettingsResponseType;
  }>([
    {
      body: {
        language: null,
        volume: null,
        timerControl: { layout: null, autoHide: true, hideDelay: null },
      },
      expected: {
        language: 'en',
        volume: 0.8,
        timerControl: { layout: 'CLASSIC', autoHide: true, hideDelay: 4 },
      },
    },
    {
      body: { language: 'ko', timerControl: null },
      expected: {
        language: 'ko',
        volume: 0.8,
        timerControl: { layout: 'CLASSIC', autoHide: false, hideDelay: 4 },
      },
    },
    {
      body: { language: 'ko', timerControl: {} },
      expected: {
        language: 'ko',
        volume: 0.8,
        timerControl: { layout: 'CLASSIC', autoHide: false, hideDelay: 4 },
      },
    },
    {
      body: {
        language: 'ko',
        timerControl: { layout: null, autoHide: null, hideDelay: null },
      },
      expected: {
        language: 'ko',
        volume: 0.8,
        timerControl: { layout: 'CLASSIC', autoHide: false, hideDelay: 4 },
      },
    },
  ])(
    '중첩 null·생략 필드를 유지하고 나머지 설정을 수정한다: %j',
    async ({ body, expected }) => {
      await patchMemberSettings({
        language: 'en',
        volume: 0.8,
        timerControl: { layout: 'CLASSIC', autoHide: false, hideDelay: 4 },
      });
      expect(await patchMemberSettings(body)).toEqual(expected);
      expect(await getMemberSettings()).toEqual(expected);
    },
  );

  it.each([
    {},
    { language: null },
    { volume: null },
    { language: null, volume: null },
    { language: null, volume: 1.04 },
    { language: 'fr', volume: null },
    { language: 'fr' },
    { volume: '0.5' },
    { volume: -0.1 },
    { volume: 1.04 },
    { timerControl: {} },
    { timerControl: { layout: null, autoHide: null, hideDelay: null } },
    { language: null, volume: null, timerControl: null },
    { language: null, timerControl: { layout: null } },
    { timerControl: 'DOCK' },
    { timerControl: [] },
    { timerControl: { layout: 'INVALID' } },
    { timerControl: { autoHide: 'true' } },
    { timerControl: { hideDelay: 0 } },
    { timerControl: { hideDelay: 6 } },
    { timerControl: { hideDelay: 2.5 } },
    { timerControl: { hideDelay: '3' } },
    { language: 'ko', timerControl: { hideDelay: 6 } },
    null,
  ])('잘못된 수정 요청 %j의 오류를 전달한다', async (body) => {
    // 외부 입력에 대한 모의 서버의 거절 응답도 HTTP 경계를 통해 검증함.
    await expect(patchMemberSettings(body as never)).rejects.toMatchObject({
      status: 400,
    });
    expect(await getMemberSettings()).toEqual({
      language: null,
      volume: 0.5,
      timerControl: DEFAULT_TIMER_CONTROL,
    });
  });

  it('서버 오류를 기본 설정으로 바꾸지 않는다', async () => {
    server.use(
      http.get('/api/member/settings', () =>
        HttpResponse.json({ message: '실패' }, { status: 500 }),
      ),
    );
    await expect(getMemberSettings()).rejects.toMatchObject({
      status: 500,
      data: { message: '실패' },
    });
  });

  it('인증 없는 모의 설정 요청을 거절한다', async () => {
    // 인증 interceptor의 재발급·이동 부수 효과 없이 핸들러 권한을 검증함.
    const response = await fetch('/api/member/settings');
    expect(response.status).toBe(401);
  });

  it.each(['GET', 'PATCH'])(
    '%s 검사 직후 계정이 바뀌면 다른 계정 토큰으로 전송하지 않는다',
    async (method) => {
      const sent = vi.fn();
      const handler = ({ request }: { request: Request }) => {
        sent(request.headers.get('Authorization'));
        return HttpResponse.json({
          language: 'en',
          volume: 0.8,
          timerControl: DEFAULT_TIMER_CONTROL,
        });
      };
      server.use(
        http.get('/api/member/settings', handler),
        http.patch('/api/member/settings', handler),
      );
      const pending =
        method === 'GET'
          ? getMemberSettings()
          : patchMemberSettings({ volume: 0.8 });
      const rejected = pending.then(
        () => false,
        () => true,
      );
      localStorage.setItem('memberId', '2');
      localStorage.setItem('accessToken', 'token-b');
      expect(await rejected).toBe(true);
      expect(sent).not.toHaveBeenCalled();
      expect(localStorage.getItem('accessToken')).toBe('token-b');
    },
  );

  it('늦은 조회 응답도 다른 계정으로 전환한 뒤에는 반환하지 않는다', async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const received = vi.fn();
    server.use(
      http.get('/api/member/settings', async () => {
        received();
        await gate;
        return HttpResponse.json({
          language: 'ko',
          volume: 0.3,
          timerControl: DEFAULT_TIMER_CONTROL,
        });
      }),
    );
    const rejected = getMemberSettings().then(
      () => false,
      () => true,
    );
    await vi.waitFor(() => expect(received).toHaveBeenCalledTimes(1));
    localStorage.setItem('memberId', '2');
    localStorage.setItem('accessToken', 'token-b');
    release();
    expect(await rejected).toBe(true);
  });

  it.each(['success', 'failure'])(
    '401 재발급 중 계정 전환 후 %s가 도착해도 재전송·인증 변경을 하지 않는다',
    async (result) => {
      const sent = vi.fn();
      server.use(
        http.patch('/api/member/settings', () => {
          sent();
          return HttpResponse.json(null, { status: 401 });
        }),
      );
      let release!: () => void;
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      const refresh = vi.spyOn(axios, 'post').mockImplementation(async () => {
        await gate;
        if (result === 'failure') {
          throw new Error('재발급 실패');
        }
        return { headers: { authorization: 'Bearer refreshed-other-token' } };
      });
      const rejected = patchMemberSettings({ volume: 0.8 }).then(
        () => false,
        () => true,
      );
      await vi.waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
      localStorage.setItem('memberId', '2');
      localStorage.setItem('accessToken', 'token-b');
      release();
      expect(await rejected).toBe(true);
      expect(sent).toHaveBeenCalledTimes(1);
      expect(localStorage.getItem('accessToken')).toBe('token-b');
      expect(localStorage.getItem('memberId')).toBe('2');
    },
  );

  it('동일 계정의 정상 재발급은 새 토큰으로 한 번 재시도한다', async () => {
    const tokens: Array<string | null> = [];
    server.use(
      http.patch('/api/member/settings', ({ request }) => {
        tokens.push(request.headers.get('Authorization'));
        return tokens.length === 1
          ? HttpResponse.json(null, { status: 401 })
          : HttpResponse.json({
              language: null,
              volume: 0.8,
              timerControl: DEFAULT_TIMER_CONTROL,
            });
      }),
    );
    vi.spyOn(axios, 'post').mockResolvedValue({
      headers: { authorization: 'Bearer refreshed-a' },
    });
    expect(await patchMemberSettings({ volume: 0.8 })).toEqual({
      language: null,
      volume: 0.8,
      timerControl: DEFAULT_TIMER_CONTROL,
    });
    expect(tokens).toEqual(['settings-account-a', 'refreshed-a']);
    expect(localStorage.getItem('memberId')).toBe('1');
  });
});
