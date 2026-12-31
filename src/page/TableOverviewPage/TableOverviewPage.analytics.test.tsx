import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiUrl } from '../../apis/endpoints';
import GlobalSettingsProvider from '../../components/GlobalSettingsProvider/GlobalSettingsProvider';
import { SAMPLE_TABLE_DATA } from '../../constants/sample_table';
import { server } from '../../mocks/server';
import sessionDebateTableRepository from '../../repositories/SessionDebateTableRepository';
import { analyticsManager } from '../../util/analytics';
import {
  hasTeamSelectionOrigin,
  setTeamSelectionOrigin,
} from '../../util/analytics/teamSelectionOrigin';
import { GlobalPortal } from '../../util/GlobalPortal';
import TableOverviewPage from './TableOverviewPage';

function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
}

function renderWithRouter(initialEntry: string) {
  const router = createMemoryRouter(
    [
      { path: '/overview/:type/:id', element: <TableOverviewPage /> },
      { path: '/table/customize/:id', element: <div>TIMER_PAGE</div> },
      { path: '/composition', element: <div>COMPOSITION_PAGE</div> },
    ],
    { initialEntries: [initialEntry] },
  );

  render(
    <QueryClientProvider client={createQueryClient()}>
      <GlobalSettingsProvider>
        <GlobalPortal.Provider>
          <RouterProvider router={router} />
        </GlobalPortal.Provider>
      </GlobalSettingsProvider>
    </QueryClientProvider>,
  );

  return router;
}

async function completeCoinToss() {
  const tossButton = await screen.findByRole('button', { name: '동전 던지기' });
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const fakeUser = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

  await fakeUser.click(tossButton);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(2100);
  });
  vi.useRealTimers();

  await screen.findByRole('button', { name: '토론 바로 시작하기' });
}

describe('TableOverviewPage 분석 이벤트 추적', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
    vi.spyOn(Math, 'random').mockReturnValue(0.2);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('비회원이 하단 토론하기 버튼으로 즉시 시작하면 direct 경로로 기록하고 타이머로 이동한다', async () => {
    const trackEventSpy = vi.spyOn(analyticsManager, 'trackEvent');
    const user = userEvent.setup();
    const router = renderWithRouter('/overview/customize/guest');

    await screen.findByText(SAMPLE_TABLE_DATA.info.name);
    await user.click(screen.getByRole('button', { name: '토론하기' }));

    expect(trackEventSpy).toHaveBeenCalledWith('overview_debate_started', {
      table_id: 'guest',
      start_source: 'direct',
      has_completed_team_selection: false,
    });
    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/table/customize/guest'),
    );
  });

  it('비회원이 팀 선정 모달에서 동전 던지기 후 바로 시작하면 관련 이벤트를 기록하고 이력을 정리한다', async () => {
    const trackEventSpy = vi.spyOn(analyticsManager, 'trackEvent');
    const user = userEvent.setup();
    const router = renderWithRouter('/overview/customize/guest');

    await screen.findByText(SAMPLE_TABLE_DATA.info.name);
    await user.click(screen.getByRole('button', { name: /팀 선정하기/ }));

    expect(trackEventSpy).toHaveBeenCalledWith('team_selection_opened', {
      table_id: 'guest',
    });

    await completeCoinToss();

    expect(trackEventSpy).toHaveBeenCalledWith('team_selection_completed', {
      table_id: 'guest',
      coin_result: 'front',
    });
    expect(hasTeamSelectionOrigin('guest')).toBe(true);

    await user.click(
      screen.getByRole('button', { name: '토론 바로 시작하기' }),
    );

    expect(trackEventSpy).toHaveBeenCalledWith('overview_debate_started', {
      table_id: 'guest',
      start_source: 'team_selection_modal',
      has_completed_team_selection: true,
    });
    expect(hasTeamSelectionOrigin('guest')).toBe(false);
    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/table/customize/guest'),
    );
  });

  it('동전 던지기 완료 후 모달을 닫고 하단 토론하기 버튼으로 시작하면 direct_after_team_selection으로 기록한다', async () => {
    const trackEventSpy = vi.spyOn(analyticsManager, 'trackEvent');
    const user = userEvent.setup();
    const router = renderWithRouter('/overview/customize/guest');

    await screen.findByText(SAMPLE_TABLE_DATA.info.name);
    await user.click(screen.getByRole('button', { name: /팀 선정하기/ }));
    await completeCoinToss();

    await user.click(screen.getByRole('button', { name: '모달 닫기' }));
    await user.click(screen.getByRole('button', { name: '토론하기' }));

    expect(trackEventSpy).toHaveBeenCalledWith('overview_debate_started', {
      table_id: 'guest',
      start_source: 'direct_after_team_selection',
      has_completed_team_selection: true,
    });
    expect(hasTeamSelectionOrigin('guest')).toBe(false);
    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/table/customize/guest'),
    );
  });

  it('동전 던지기 후 토론 정보 수정하기로 이동했다가 복귀해 하단 토론하기로 시작해도 팀 선정 사용으로 기록하고 소비한다', async () => {
    const trackEventSpy = vi.spyOn(analyticsManager, 'trackEvent');
    const user = userEvent.setup();
    const router = renderWithRouter('/overview/customize/guest');

    await screen.findByText(SAMPLE_TABLE_DATA.info.name);
    await user.click(screen.getByRole('button', { name: /팀 선정하기/ }));
    await completeCoinToss();

    const dialog = screen.getByRole('dialog');
    await user.click(
      within(dialog).getByRole('button', { name: '토론 정보 수정하기' }),
    );

    expect(trackEventSpy).toHaveBeenCalledWith('team_selection_edit_clicked', {
      table_id: 'guest',
    });
    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/composition'),
    );

    const guestTable = await sessionDebateTableRepository.getTable();
    const editedName = '수정한 게스트 시간표';
    await sessionDebateTableRepository.editTable({
      ...guestTable,
      info: { ...guestTable.info, name: editedName },
    });
    await act(async () => {
      await router.navigate('/overview/customize/guest');
    });
    await screen.findByText(editedName);
    trackEventSpy.mockClear();

    await user.click(screen.getByRole('button', { name: '토론하기' }));

    expect(trackEventSpy).toHaveBeenCalledWith('overview_debate_started', {
      table_id: 'guest',
      start_source: 'direct_after_team_selection',
      has_completed_team_selection: true,
    });
    expect(hasTeamSelectionOrigin('guest')).toBe(false);

    // 이후 같은 시간표를 다시 열어 동전 던지기 없이 시작하면 direct로 초기화되어야 한다.
    await act(async () => {
      await router.navigate('/overview/customize/guest');
    });
    await screen.findByText(editedName);
    trackEventSpy.mockClear();

    await user.click(screen.getByRole('button', { name: '토론하기' }));

    expect(trackEventSpy).toHaveBeenCalledWith('overview_debate_started', {
      table_id: 'guest',
      start_source: 'direct',
      has_completed_team_selection: false,
    });
  });

  it('모달을 열기만 하고 동전을 던지지 않은 채 닫고 하단 토론하기를 누르면 direct로 기록한다', async () => {
    const trackEventSpy = vi.spyOn(analyticsManager, 'trackEvent');
    const user = userEvent.setup();
    renderWithRouter('/overview/customize/guest');

    await screen.findByText(SAMPLE_TABLE_DATA.info.name);
    await user.click(screen.getByRole('button', { name: /팀 선정하기/ }));
    await user.click(screen.getByRole('button', { name: '모달 닫기' }));
    await user.click(screen.getByRole('button', { name: '토론하기' }));

    expect(trackEventSpy).toHaveBeenCalledWith('team_selection_opened', {
      table_id: 'guest',
    });
    expect(trackEventSpy).not.toHaveBeenCalledWith(
      'team_selection_completed',
      expect.anything(),
    );
    expect(trackEventSpy).toHaveBeenCalledWith('overview_debate_started', {
      table_id: 'guest',
      start_source: 'direct',
      has_completed_team_selection: false,
    });
  });

  it('회원은 PATCH 성공 직후 이동 전에 overview_debate_started를 기록한다', async () => {
    let capturedPathAtTrack: string | null = null;
    server.use(
      http.patch(ApiUrl.customize + '/:tableId/debate', ({ params }) => {
        return HttpResponse.json({
          id: Number(params.tableId),
          ...SAMPLE_TABLE_DATA,
        });
      }),
    );

    const router = renderWithRouter('/overview/customize/1');
    const trackEventSpy = vi
      .spyOn(analyticsManager, 'trackEvent')
      .mockImplementation((eventName) => {
        if (eventName === 'overview_debate_started') {
          capturedPathAtTrack = router.state.location.pathname;
        }
      });
    const user = userEvent.setup();

    await screen.findByText('나의 자유토론 테이블');
    await user.click(screen.getByRole('button', { name: '토론하기' }));

    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/table/customize/1'),
    );
    expect(trackEventSpy).toHaveBeenCalledWith('overview_debate_started', {
      table_id: 1,
      start_source: 'direct',
      has_completed_team_selection: false,
    });
    expect(capturedPathAtTrack).toBe('/overview/customize/1');
  });

  it('회원이 팀 선정 모달에서 뒷면 결과를 확인하고 바로 시작하면 coin_result back과 team_selection_modal을 기록한다', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.8);
    server.use(
      http.patch(ApiUrl.customize + '/:tableId/debate', ({ params }) => {
        return HttpResponse.json({
          id: Number(params.tableId),
          ...SAMPLE_TABLE_DATA,
        });
      }),
    );

    const trackEventSpy = vi.spyOn(analyticsManager, 'trackEvent');
    const user = userEvent.setup();
    const router = renderWithRouter('/overview/customize/1');

    await screen.findByText('나의 자유토론 테이블');
    await user.click(screen.getByRole('button', { name: /팀 선정하기/ }));
    await completeCoinToss();

    expect(trackEventSpy).toHaveBeenCalledWith('team_selection_completed', {
      table_id: 1,
      coin_result: 'back',
    });

    await user.click(
      screen.getByRole('button', { name: '토론 바로 시작하기' }),
    );

    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/table/customize/1'),
    );
    expect(trackEventSpy).toHaveBeenCalledWith('overview_debate_started', {
      table_id: 1,
      start_source: 'team_selection_modal',
      has_completed_team_selection: true,
    });
    expect(hasTeamSelectionOrigin(1)).toBe(false);
  });

  it('회원이 동전 던지기 후 수정 화면을 거쳐 돌아와 하단 토론하기를 누르면 direct_after_team_selection으로 기록한다', async () => {
    server.use(
      http.patch(ApiUrl.customize + '/:tableId/debate', ({ params }) => {
        return HttpResponse.json({
          id: Number(params.tableId),
          ...SAMPLE_TABLE_DATA,
        });
      }),
    );

    const trackEventSpy = vi.spyOn(analyticsManager, 'trackEvent');
    const user = userEvent.setup();
    const router = renderWithRouter('/overview/customize/1');

    await screen.findByText('나의 자유토론 테이블');
    await user.click(screen.getByRole('button', { name: /팀 선정하기/ }));
    await completeCoinToss();

    const dialog = screen.getByRole('dialog');
    await user.click(
      within(dialog).getByRole('button', { name: '토론 정보 수정하기' }),
    );
    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/composition'),
    );

    await act(async () => {
      await router.navigate('/overview/customize/1');
    });
    await screen.findByText('나의 자유토론 테이블');
    trackEventSpy.mockClear();

    await user.click(screen.getByRole('button', { name: '토론하기' }));

    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/table/customize/1'),
    );
    expect(trackEventSpy).toHaveBeenCalledWith('overview_debate_started', {
      table_id: 1,
      start_source: 'direct_after_team_selection',
      has_completed_team_selection: true,
    });
    expect(hasTeamSelectionOrigin(1)).toBe(false);
  });

  it('회원이 팀 선정 완료 후 동일 틱에 토론하기 버튼을 두 번 클릭해도 PATCH와 이벤트가 한 번만 발송된다', async () => {
    let patchCount = 0;
    server.use(
      http.patch(ApiUrl.customize + '/:tableId/debate', async ({ params }) => {
        patchCount += 1;
        await new Promise((resolve) => setTimeout(resolve, 30));
        return HttpResponse.json({
          id: Number(params.tableId),
          ...SAMPLE_TABLE_DATA,
        });
      }),
    );

    const trackEventSpy = vi.spyOn(analyticsManager, 'trackEvent');
    const user = userEvent.setup();
    const router = renderWithRouter('/overview/customize/1');

    await screen.findByText('나의 자유토론 테이블');
    await user.click(screen.getByRole('button', { name: /팀 선정하기/ }));
    await completeCoinToss();
    await user.click(screen.getByRole('button', { name: '모달 닫기' }));

    const startButton = screen.getByRole('button', { name: '토론하기' });
    fireEvent.click(startButton);
    fireEvent.click(startButton);

    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/table/customize/1'),
    );

    const startedCalls = trackEventSpy.mock.calls.filter(
      ([eventName]) => eventName === 'overview_debate_started',
    );
    expect(patchCount).toBe(1);
    expect(startedCalls).toHaveLength(1);
    expect(startedCalls[0][1]).toEqual({
      table_id: 1,
      start_source: 'direct_after_team_selection',
      has_completed_team_selection: true,
    });
  });

  it('회원의 PATCH 요청이 실패하면 overview_debate_started를 기록하지 않고 팀 선정 이력을 유지한다', async () => {
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});
    server.use(
      http.patch(ApiUrl.customize + '/:tableId/debate', () => {
        return HttpResponse.json({ message: 'server error' }, { status: 500 });
      }),
    );
    setTeamSelectionOrigin(1);

    const trackEventSpy = vi.spyOn(analyticsManager, 'trackEvent');
    const user = userEvent.setup();
    renderWithRouter('/overview/customize/1');

    await screen.findByText('나의 자유토론 테이블');
    await user.click(screen.getByRole('button', { name: '토론하기' }));

    await waitFor(() => expect(consoleErrorSpy).toHaveBeenCalled());
    expect(trackEventSpy).not.toHaveBeenCalledWith(
      'overview_debate_started',
      expect.anything(),
    );
    expect(hasTeamSelectionOrigin(1)).toBe(true);
  });

  it('모달에서 시작한 PATCH 응답 전에 시간표를 바꿔도 요청 당시 시작 경로를 기록한다', async () => {
    const onPatchReceived = vi.fn();
    let releaseResponse = () => {};
    const responseReady = new Promise<void>((resolve) => {
      releaseResponse = resolve;
    });
    server.use(
      http.patch(ApiUrl.customize + '/:tableId/debate', async ({ params }) => {
        onPatchReceived();
        await responseReady;
        return HttpResponse.json({
          id: Number(params.tableId),
          ...SAMPLE_TABLE_DATA,
        });
      }),
    );
    const trackEventSpy = vi.spyOn(analyticsManager, 'trackEvent');
    const user = userEvent.setup();
    const router = renderWithRouter('/overview/customize/1');

    await screen.findByText('나의 자유토론 테이블');
    await user.click(screen.getByRole('button', { name: /팀 선정하기/ }));
    await completeCoinToss();

    try {
      await user.click(
        screen.getByRole('button', { name: '토론 바로 시작하기' }),
      );
      await waitFor(() => expect(onPatchReceived).toHaveBeenCalledOnce());
      await act(async () => {
        await router.navigate('/overview/customize/2');
      });
      expect(router.state.location.pathname).toBe('/overview/customize/2');
    } finally {
      releaseResponse();
    }

    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/table/customize/1'),
    );
    expect(trackEventSpy).toHaveBeenCalledWith('overview_debate_started', {
      table_id: 1,
      start_source: 'team_selection_modal',
      has_completed_team_selection: true,
    });
  });

  it('다른 시간표로 이동하면 열려 있던 모달을 닫고 이전 시간표의 팀 선정 완료 상태가 누수되지 않는다', async () => {
    const trackEventSpy = vi.spyOn(analyticsManager, 'trackEvent');
    server.use(
      http.patch(ApiUrl.customize + '/:tableId/debate', ({ params }) => {
        return HttpResponse.json({
          id: Number(params.tableId),
          ...SAMPLE_TABLE_DATA,
        });
      }),
    );
    const user = userEvent.setup();
    const router = renderWithRouter('/overview/customize/1');

    await screen.findByText('나의 자유토론 테이블');
    await user.click(screen.getByRole('button', { name: /팀 선정하기/ }));
    await completeCoinToss();

    await act(async () => {
      await router.navigate('/overview/customize/2');
    });
    await screen.findByText('나의 자유토론 테이블');
    expect(screen.queryByRole('dialog')).toBeNull();
    trackEventSpy.mockClear();

    await user.click(screen.getByRole('button', { name: '토론하기' }));

    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/table/customize/2'),
    );
    expect(trackEventSpy).toHaveBeenCalledWith('overview_debate_started', {
      table_id: 2,
      start_source: 'direct',
      has_completed_team_selection: false,
    });
  });

  it('동전 던지는 도중 다른 시간표로 이동하면 모달이 닫혀 새 시간표 ID로 완료 이벤트가 오발송되지 않는다', async () => {
    const trackEventSpy = vi.spyOn(analyticsManager, 'trackEvent');
    const user = userEvent.setup();
    const router = renderWithRouter('/overview/customize/1');

    await screen.findByText('나의 자유토론 테이블');
    await user.click(screen.getByRole('button', { name: /팀 선정하기/ }));

    const tossButton = await screen.findByRole('button', {
      name: '동전 던지기',
    });
    vi.useFakeTimers();
    fireEvent.click(tossButton);

    await act(async () => {
      await router.navigate('/overview/customize/2');
    });
    expect(screen.queryByRole('dialog')).toBeNull();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2100);
    });
    vi.useRealTimers();

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(trackEventSpy).not.toHaveBeenCalledWith(
      'team_selection_completed',
      expect.anything(),
    );
    expect(hasTeamSelectionOrigin(2)).toBe(false);
  });
});
