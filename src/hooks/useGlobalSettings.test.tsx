import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { StrictMode, PropsWithChildren } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import useGlobalSettings from './useGlobalSettings';
import GlobalSettingsProvider from '../components/GlobalSettingsProvider/GlobalSettingsProvider';
import { server } from '../mocks/server';
import { ApiUrl } from '../apis/endpoints';
import {
  setAccessToken,
  setMemberId,
  removeAccessToken,
  removeMemberId,
} from '../util/accessToken';

function createWrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return function Wrapper(props: PropsWithChildren) {
    return (
      <StrictMode>
        <QueryClientProvider client={client}>
          <GlobalSettingsProvider>{props.children}</GlobalSettingsProvider>
        </QueryClientProvider>
      </StrictMode>
    );
  };
}
afterEach(() => {
  cleanup();
  removeAccessToken();
  removeMemberId();
  localStorage.clear();
  vi.restoreAllMocks();
});
describe('전역 설정 상태 연결', () => {
  it('비회원 음량을 읽고 직접 변경만 저장한다', async () => {
    localStorage.setItem('timer-volume', '0.24');
    const { result } = renderHook(useGlobalSettings, {
      wrapper: createWrapper(),
    });
    expect(result.current.volume).toBe(0.2);
    await act(async () => {
      result.current.controller.change({ language: 'en' });
      await result.current.controller.flush();
    });
    expect(localStorage.getItem('guest-settings-language')).toBe('en');
    expect(localStorage.getItem('timer-volume')).toBe('0.24');
  });
  it('로그인과 로그아웃 때 회원값과 원래 비회원값을 분리한다', async () => {
    localStorage.setItem('timer-volume', '0.2');
    server.use(
      http.get(`${ApiUrl.member}/settings`, () =>
        HttpResponse.json({
          language: 'en',
          volume: 0.8,
          timerControl: { layout: 'DOCK', autoHide: false, hideDelay: 3 },
        }),
      ),
    );
    const { result } = renderHook(useGlobalSettings, {
      wrapper: createWrapper(),
    });
    act(() => {
      setAccessToken('member-a');
      setMemberId(1);
    });
    await waitFor(() => expect(result.current.volume).toBe(0.8));
    act(() => {
      removeAccessToken();
      removeMemberId();
    });
    await waitFor(() => expect(result.current.volume).toBe(0.2));
    expect(result.current.language).toBe(null);
  });
  it('초기 조회 실패에도 직접 변경한 필드만 저장한다', async () => {
    setAccessToken('member-a');
    setMemberId(1);
    const bodies: unknown[] = [];
    server.use(
      http.get(
        `${ApiUrl.member}/settings`,
        () => new HttpResponse(null, { status: 500 }),
      ),
      http.patch(`${ApiUrl.member}/settings`, async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json({
          language: 'en',
          volume: 0.3,
          timerControl: { layout: 'DOCK', autoHide: false, hideDelay: 3 },
        });
      }),
    );
    const { result } = renderHook(useGlobalSettings, {
      wrapper: createWrapper(),
    });
    await waitFor(() => expect(result.current.loadStatus).toBe('error'));
    await act(async () => {
      result.current.controller.change({ language: 'en' });
      await result.current.controller.flush();
    });
    expect(bodies).toEqual([{ language: 'en' }]);
    expect(result.current.volume).toBe(0.3);
  });
  it('저장소 실패에도 적용값과 수동 재시도를 유지한다', async () => {
    const { result } = renderHook(useGlobalSettings, {
      wrapper: createWrapper(),
    });
    const spy = vi
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new Error('blocked');
      });
    await act(async () => {
      result.current.controller.change({ volume: 0.9 });
      await result.current.controller.flush();
    });
    expect(result.current.status).toBe('error');
    expect(result.current.volume).toBe(0.9);
    spy.mockRestore();
    await act(async () => {
      await result.current.controller.retry();
    });
    expect(localStorage.getItem('timer-volume')).toBe('0.9');
  });
});

describe('전역 설정 타이머 조작부 연결', () => {
  it('비회원은 기본값을 사용하고 변경한 하위 키만 부분 저장한다', async () => {
    const { result } = renderHook(useGlobalSettings, {
      wrapper: createWrapper(),
    });
    expect(result.current.timerControl).toEqual({
      layout: 'DOCK',
      autoHide: false,
      hideDelay: 3,
    });
    await act(async () => {
      result.current.controller.change({ timerControl: { autoHide: true } });
      await result.current.controller.flush();
    });
    expect(result.current.timerControl).toEqual({
      layout: 'DOCK',
      autoHide: true,
      hideDelay: 3,
    });
    expect(localStorage.getItem('guest-settings-timer-control-auto-hide')).toBe(
      'true',
    );
    expect(
      localStorage.getItem('guest-settings-timer-control-layout'),
    ).toBeNull();
    expect(
      localStorage.getItem('guest-settings-timer-control-hide-delay'),
    ).toBeNull();
  });

  it('비회원 저장소 손상값은 기본값으로 복구하고 유효한 일부 키는 보존한다', () => {
    localStorage.setItem('guest-settings-timer-control-layout', 'UNKNOWN');
    localStorage.setItem('guest-settings-timer-control-auto-hide', 'yes');
    localStorage.setItem('guest-settings-timer-control-hide-delay', '9');
    const { result, unmount } = renderHook(useGlobalSettings, {
      wrapper: createWrapper(),
    });
    expect(result.current.timerControl).toEqual({
      layout: 'DOCK',
      autoHide: false,
      hideDelay: 3,
    });

    unmount();
    localStorage.clear();
    localStorage.setItem('guest-settings-timer-control-layout', 'CLASSIC');
    localStorage.setItem('guest-settings-timer-control-hide-delay', '9');
    const { result: partialResult } = renderHook(useGlobalSettings, {
      wrapper: createWrapper(),
    });
    expect(partialResult.current.timerControl).toEqual({
      layout: 'CLASSIC',
      autoHide: false,
      hideDelay: 3,
    });
  });

  it('기존 회원 로그인과 로그아웃 때 타이머 조작부 회원값과 비회원값을 분리한다', async () => {
    localStorage.setItem('guest-settings-timer-control-layout', 'DOCK');
    localStorage.setItem('guest-settings-timer-control-auto-hide', 'true');
    localStorage.setItem('guest-settings-timer-control-hide-delay', '5');
    const patchBodies: unknown[] = [];
    server.use(
      http.get(`${ApiUrl.member}/settings`, () =>
        HttpResponse.json({
          language: 'en',
          volume: 0.8,
          timerControl: { layout: 'CLASSIC', autoHide: false, hideDelay: 2 },
        }),
      ),
      http.patch(`${ApiUrl.member}/settings`, async ({ request }) => {
        patchBodies.push(await request.json());
        return HttpResponse.json({
          language: 'en',
          volume: 0.8,
          timerControl: { layout: 'CLASSIC', autoHide: false, hideDelay: 2 },
        });
      }),
    );
    const { result } = renderHook(useGlobalSettings, {
      wrapper: createWrapper(),
    });
    expect(result.current.timerControl).toEqual({
      layout: 'DOCK',
      autoHide: true,
      hideDelay: 5,
    });
    act(() => {
      setAccessToken('member-a');
      setMemberId(1);
    });
    await waitFor(() =>
      expect(result.current.timerControl).toEqual({
        layout: 'CLASSIC',
        autoHide: false,
        hideDelay: 2,
      }),
    );
    expect(patchBodies).toEqual([]);
    act(() => {
      removeAccessToken();
      removeMemberId();
    });
    await waitFor(() =>
      expect(result.current.timerControl).toEqual({
        layout: 'DOCK',
        autoHide: true,
        hideDelay: 5,
      }),
    );
    expect(patchBodies).toEqual([]);
  });

  it('초기 조회 실패에도 타이머 조작부 단일 변경 필드만 PATCH로 전송한다', async () => {
    setAccessToken('member-a');
    setMemberId(1);
    const bodies: unknown[] = [];
    server.use(
      http.get(
        `${ApiUrl.member}/settings`,
        () => new HttpResponse(null, { status: 500 }),
      ),
      http.patch(`${ApiUrl.member}/settings`, async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json({
          language: 'ko',
          volume: 0.4,
          timerControl: { layout: 'CLASSIC', autoHide: true, hideDelay: 4 },
        });
      }),
    );
    const { result } = renderHook(useGlobalSettings, {
      wrapper: createWrapper(),
    });
    await waitFor(() => expect(result.current.loadStatus).toBe('error'));
    await act(async () => {
      result.current.controller.change({ timerControl: { hideDelay: 4 } });
      await result.current.controller.flush();
    });
    expect(bodies).toEqual([{ timerControl: { hideDelay: 4 } }]);
    expect(result.current.timerControl).toEqual({
      layout: 'CLASSIC',
      autoHide: true,
      hideDelay: 4,
    });
  });

  it('비회원 저장소 실패 뒤 재시도로 타이머 조작부 설정을 저장한다', async () => {
    const { result } = renderHook(useGlobalSettings, {
      wrapper: createWrapper(),
    });
    const spy = vi
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new Error('blocked');
      });
    await act(async () => {
      result.current.controller.change({
        timerControl: { layout: 'CLASSIC', autoHide: true, hideDelay: 2 },
      });
      await result.current.controller.flush();
    });
    expect(result.current.status).toBe('error');
    expect(result.current.timerControl).toEqual({
      layout: 'CLASSIC',
      autoHide: true,
      hideDelay: 2,
    });
    spy.mockRestore();
    await act(async () => {
      await result.current.controller.retry();
    });
    expect(result.current.status).toBe('saved');
    expect(localStorage.getItem('guest-settings-timer-control-layout')).toBe(
      'CLASSIC',
    );
    expect(localStorage.getItem('guest-settings-timer-control-auto-hide')).toBe(
      'true',
    );
    expect(
      localStorage.getItem('guest-settings-timer-control-hide-delay'),
    ).toBe('2');
  });

  it('로그아웃 직전 호출 시 미저장 타이머 조작부 중첩 변경을 PATCH로 발행한다', async () => {
    setAccessToken('member-a');
    setMemberId(1);
    const bodies: unknown[] = [];
    server.use(
      http.get(`${ApiUrl.member}/settings`, () =>
        HttpResponse.json({
          language: 'ko',
          volume: 0.5,
          timerControl: { layout: 'DOCK', autoHide: false, hideDelay: 3 },
        }),
      ),
      http.patch(`${ApiUrl.member}/settings`, async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json({
          language: 'ko',
          volume: 0.5,
          timerControl: { layout: 'CLASSIC', autoHide: true, hideDelay: 3 },
        });
      }),
    );
    const { result } = renderHook(useGlobalSettings, {
      wrapper: createWrapper(),
    });
    await waitFor(() => expect(result.current.loadStatus).toBe('success'));
    act(() => {
      result.current.controller.change({
        timerControl: { layout: 'CLASSIC', autoHide: true },
      });
    });
    act(() => {
      result.current.controller.issueBeforeLogout();
    });
    await waitFor(() =>
      expect(bodies).toEqual([
        { timerControl: { layout: 'CLASSIC', autoHide: true } },
      ]),
    );
  });
});

it('설정이 미저장이거나 실패해도 페이지 종료를 막지 않는다', async () => {
  const { result } = renderHook(useGlobalSettings, {
    wrapper: createWrapper(),
  });
  act(() => result.current.controller.change({ volume: 0.8 }));
  const pending = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(pending);
  expect(pending.defaultPrevented).toBe(false);
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('blocked');
  });
  await act(async () => {
    await result.current.controller.flush();
  });
  const failed = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(failed);
  expect(failed.defaultPrevented).toBe(false);
});
