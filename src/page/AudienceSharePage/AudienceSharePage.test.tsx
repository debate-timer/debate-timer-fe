import GlobalSettingsProvider from '../../components/GlobalSettingsProvider/GlobalSettingsProvider';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Component, ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse, delay } from 'msw';
import { server } from '../../mocks/server';
import { ApiUrl } from '../../apis/endpoints';
import AudienceSharePage from './AudienceSharePage';
import { useAudienceShareState } from './hooks/useAudienceShareState';
import { AudienceShareError } from './error';
import { GetDebateTableDataForShareResponseType } from '../../apis/responses/live';
import { bgColorMap } from '../../types/type';
import { GlobalPortal } from '../../util/GlobalPortal';

// 모의 (Mock)
vi.mock('./hooks/useAudienceShareState');
vi.mock('../../hooks/mutations/useLogout', () => ({
  default: () => ({ mutate: vi.fn() }),
}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, values?: Record<string, string>) =>
      Object.entries(values ?? {}).reduce(
        (translated, [name, value]) => translated.replace(`{{${name}}}`, value),
        key,
      ),
    i18n: {
      language: 'ko',
      resolvedLanguage: 'ko',
    },
  }),
}));

const mockUseAudienceShareState = vi.mocked(useAudienceShareState);

function getTimerBackgroundColors() {
  const background = screen.queryByTestId('audience-timer-background');
  return background
    ? [bgColorMap.warning, bgColorMap.danger, bgColorMap.expired].filter(
        (color) => background.classList.contains(color),
      )
    : null;
}

const mockDebateTableData: GetDebateTableDataForShareResponseType = {
  id: 123,
  info: {
    name: '공유 토론 테이블',
    agenda: '공유 토론 주제',
    prosTeamName: '찬성',
    consTeamName: '반대',
  },
  table: [
    {
      stance: 'PROS',
      speechType: '입론',
      bell: null,
      boxType: 'NORMAL',
      time: 180,
      timePerTeam: null,
      timePerSpeaking: null,
      speaker: null,
    },
    {
      stance: 'CONS',
      speechType: '반론',
      bell: null,
      boxType: 'NORMAL',
      time: 90,
      timePerTeam: null,
      timePerSpeaking: null,
      speaker: '이토론',
    },
    {
      stance: 'NEUTRAL',
      speechType: '자유토론',
      bell: null,
      boxType: 'TIME_BASED',
      time: null,
      timePerTeam: 180,
      timePerSpeaking: 30,
      speaker: null,
    },
  ],
};

class TestErrorBoundary extends Component<
  { children: ReactNode; onError: (error: Error) => void },
  { hasError: boolean }
> {
  constructor(props: { children: ReactNode; onError: (error: Error) => void }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    this.props.onError(error);
  }

  render() {
    if (this.state.hasError) {
      return <div>Error Caught</div>;
    }
    return this.props.children;
  }
}

describe('AudienceSharePage', () => {
  const renderPage = (
    initialRoute: string,
    onError: (error: Error) => void = () => {},
  ) => {
    const queryClient = new QueryClient({
      defaultOptions: {
        queries: {
          retry: false,
        },
      },
    });

    const createPage = () => (
      <QueryClientProvider client={queryClient}>
        <GlobalSettingsProvider>
          <GlobalPortal.Provider>
            <MemoryRouter initialEntries={[initialRoute]}>
              <TestErrorBoundary onError={onError}>
                <Routes>
                  <Route path="/live/:id" element={<AudienceSharePage />} />
                  <Route
                    path="/live/:id/end"
                    element={<div>종료 안내 페이지</div>}
                  />
                </Routes>
              </TestErrorBoundary>
            </MemoryRouter>
          </GlobalPortal.Provider>
        </GlobalSettingsProvider>
      </QueryClientProvider>
    );
    const result = render(createPage());

    return {
      ...result,
      rerenderPage: () => result.rerender(createPage()),
    };
  };

  beforeEach(() => {
    vi.clearAllMocks();
    server.use(
      http.get(`${ApiUrl.live}/table/customize/:tableId`, () => {
        return HttpResponse.json(mockDebateTableData);
      }),
    );
    mockUseAudienceShareState.mockReturnValue({
      chairmanPresence: 'present',
      connectionStatus: 'connected',
      latestMessage: null,
      latestMessageReceivedAt: null,
      isSocketConnected: true,
      recordingJoin: null,
      closedRecordingSessionKeys: new Set<string>(),
      status: 'connecting',
      error: null,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('청중 화면의 자동 꺼짐 방지', () => {
    afterEach(() => {
      Reflect.deleteProperty(navigator, 'wakeLock');
    });

    it('토론 시작을 기다리는 동안 화면을 켜 두고 종료 안내로 이동하면 해제한다', async () => {
      const release = vi.fn().mockResolvedValue(undefined);
      const request = vi.fn().mockResolvedValue({ released: false, release });
      Object.defineProperty(navigator, 'wakeLock', {
        configurable: true,
        value: { request },
      });
      const waitingState = {
        chairmanPresence: 'present',
        connectionStatus: 'connected',
        latestMessage: null,
        latestMessageReceivedAt: null,
        isSocketConnected: true,
        recordingJoin: null,
        closedRecordingSessionKeys: new Set<string>(),
        status: 'waiting',
        error: null,
      } as const;
      mockUseAudienceShareState.mockReturnValue(waitingState);
      const { rerenderPage } = renderPage('/live/123');

      expect(
        await screen.findByText('토론 시작을 대기 중입니다.'),
      ).toBeInTheDocument();
      expect(request).toHaveBeenCalledExactlyOnceWith('screen');
      expect(release).not.toHaveBeenCalled();

      mockUseAudienceShareState.mockReturnValue({
        ...waitingState,
        status: 'finished',
      });
      rerenderPage();

      expect(await screen.findByText('종료 안내 페이지')).toBeInTheDocument();
      expect(release).toHaveBeenCalledOnce();
    });
  });

  describe('ID Validation', () => {
    it.each([
      ['/live/abc', 'abc'],
      ['/live/-1', '-1'],
      ['/live/0', '0'],
      ['/live/1.5', '1.5'],
    ])('유효하지 않은 ID(%s)는 번역된 Error를 throw한다', (route) => {
      let caughtError: Error | null = null;

      const consoleErrorSpy = vi
        .spyOn(console, 'error')
        .mockImplementation(() => {}); // Error boundary logging 숨김

      renderPage(route, (err) => {
        caughtError = err;
      });

      expect(caughtError).toBeInstanceOf(Error);
      expect(caughtError!.message).toBe('유효하지 않은 토론방 ID입니다.');

      consoleErrorSpy.mockRestore();
    });
  });

  describe('상태별 화면 렌더링', () => {
    it('API 조회 중에는 소켓 연결을 비활성화하고 회색 스피너만 표시한다', () => {
      server.use(
        http.get(`${ApiUrl.live}/table/customize/:tableId`, async () => {
          await delay('infinite');
          return HttpResponse.json(mockDebateTableData);
        }),
      );

      renderPage('/live/123');

      expect(mockUseAudienceShareState).toHaveBeenCalledWith(123, {
        enabled: false,
        table: undefined,
        handleAbort: true,
      });
      expect(
        screen.getByRole('status', { name: '데이터를 불러오고 있습니다...' }),
      ).toHaveClass('text-gray-500');
      expect(screen.queryByText('공유 토론 테이블')).not.toBeInTheDocument();
      expect(getTimerBackgroundColors()).toEqual([]);
    });

    it('connecting 상태에서는 LoadingSpinner만 표시되고 타이머 조작 요소가 없다', async () => {
      mockUseAudienceShareState.mockReturnValue({
        chairmanPresence: 'present',
        connectionStatus: 'connected',
        latestMessage: null,
        latestMessageReceivedAt: null,
        isSocketConnected: true,
        recordingJoin: null,
        closedRecordingSessionKeys: new Set<string>(),
        status: 'connecting',
        error: null,
      });
      renderPage('/live/123');

      await waitFor(() => {
        expect(mockUseAudienceShareState).toHaveBeenCalledWith(123, {
          enabled: true,
          table: mockDebateTableData.table,
          handleAbort: true,
        });
      });
      expect(
        screen.getByRole('status', { name: '데이터를 불러오고 있습니다...' }),
      ).toBeInTheDocument();
      expect(screen.getByText('공유 토론 테이블')).toBeInTheDocument();
      expect(screen.queryByText('남은 시간')).not.toBeInTheDocument();
      expect(screen.queryByText('찬성')).not.toBeInTheDocument();
      expect(getTimerBackgroundColors()).toEqual([]);
    });

    it('waiting 상태에서는 서버 데이터 대기 번역 문구가 표시된다', async () => {
      mockUseAudienceShareState.mockReturnValue({
        chairmanPresence: 'present',
        connectionStatus: 'connected',
        latestMessage: null,
        latestMessageReceivedAt: null,
        isSocketConnected: true,
        recordingJoin: null,
        closedRecordingSessionKeys: new Set<string>(),
        status: 'waiting',
        error: null,
      });
      renderPage('/live/123');

      expect(
        await screen.findByText('토론 시작을 대기 중입니다.'),
      ).toBeInTheDocument();
      expect(screen.getByText('공유 토론 테이블')).toBeInTheDocument();
      expect(screen.getByText('공유 토론 주제')).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: '언어 선택' }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('link', { name: '서비스 소개' }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: '로그인' }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('button', { name: '도움말' }),
      ).not.toBeInTheDocument();
      expect(getTimerBackgroundColors()).toEqual([]);
    });

    describe('다기기 녹음 참여', () => {
      const mockWaiting = () =>
        mockUseAudienceShareState.mockReturnValue({
          chairmanPresence: 'present',
          connectionStatus: 'connected',
          latestMessage: null,
          latestMessageReceivedAt: null,
          isSocketConnected: true,
          recordingJoin: null,
          closedRecordingSessionKeys: new Set<string>(),
          status: 'waiting',
          error: null,
        });

      beforeEach(() => {
        vi.stubGlobal(
          'MediaRecorder',
          Object.assign(class {}, { isTypeSupported: () => true }),
        );
        vi.stubGlobal('navigator', {
          ...navigator,
          mediaDevices: { getUserMedia: vi.fn() },
        });
      });

      afterEach(() => {
        vi.unstubAllGlobals();
      });

      it('공유 링크에 녹음 참여 정보가 있으면 녹음 동의 안내창을 바로 띄운다', async () => {
        mockWaiting();
        renderPage('/live/123#rec=session-1&code=join');

        expect(
          await screen.findByRole('dialog', {
            name: '토론 녹음에 참여할까요?',
          }),
        ).toBeInTheDocument();
      });

      it('사회자가 끝낸 녹음 세션의 공유 링크로는 녹음 참여를 표시하지 않는다', async () => {
        mockUseAudienceShareState.mockReturnValue({
          chairmanPresence: 'present',
          connectionStatus: 'connected',
          latestMessage: null,
          latestMessageReceivedAt: null,
          isSocketConnected: true,
          recordingJoin: null,
          closedRecordingSessionKeys: new Set(['session-1']),
          status: 'waiting',
          error: null,
        });
        renderPage('/live/123#rec=session-1&code=join');

        await screen.findByText('토론 시작을 대기 중입니다.');
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        expect(
          screen.queryByRole('button', { name: '녹음 참여' }),
        ).not.toBeInTheDocument();
      });

      it('공유 링크에 참가 정보가 없어도 사회자가 보낸 참가 정보를 받으면 녹음 동의 안내창을 띄운다', async () => {
        mockUseAudienceShareState.mockReturnValue({
          chairmanPresence: 'present',
          connectionStatus: 'connected',
          latestMessage: null,
          latestMessageReceivedAt: null,
          isSocketConnected: true,
          recordingJoin: { sessionKey: 'session-1', joinCode: 'join' },
          closedRecordingSessionKeys: new Set<string>(),
          status: 'waiting',
          error: null,
        });
        renderPage('/live/123');

        expect(
          await screen.findByRole('dialog', {
            name: '토론 녹음에 참여할까요?',
          }),
        ).toBeInTheDocument();
      });

      it('녹음 참여 정보가 없는 공유 링크에서는 녹음 참여를 표시하지 않는다', async () => {
        mockWaiting();
        renderPage('/live/123');

        await screen.findByText('토론 시작을 대기 중입니다.');
        expect(
          screen.queryByRole('button', { name: '녹음 참여' }),
        ).not.toBeInTheDocument();
      });
    });

    it('waiting 상태에서는 대기 중임을 알리는 아이콘을 함께 표시한다', async () => {
      mockUseAudienceShareState.mockReturnValue({
        chairmanPresence: 'waiting',
        connectionStatus: 'connected',
        latestMessage: null,
        latestMessageReceivedAt: null,
        isSocketConnected: true,
        recordingJoin: null,
        closedRecordingSessionKeys: new Set<string>(),
        status: 'waiting',
        error: null,
      });
      renderPage('/live/123');

      expect(
        await screen.findByTestId('audience-waiting-icon'),
      ).toBeInTheDocument();
      expect(screen.getByRole('status')).toHaveTextContent(
        '토론 시작을 대기 중입니다.',
      );
    });

    it('사회자 메시지 전에 사회자 부재 알림을 받아도 끊김 안내 대신 대기 화면을 표시한다', async () => {
      mockUseAudienceShareState.mockReturnValue({
        chairmanPresence: 'absent',
        connectionStatus: 'connected',
        latestMessage: null,
        latestMessageReceivedAt: null,
        isSocketConnected: true,
        recordingJoin: null,
        closedRecordingSessionKeys: new Set<string>(),
        status: 'waiting',
        error: null,
      });
      renderPage('/live/123');

      expect(
        await screen.findByText('토론 시작을 대기 중입니다.'),
      ).toBeInTheDocument();
      expect(screen.getByTestId('audience-waiting-icon')).toBeInTheDocument();
      expect(
        screen.queryByText(
          '사회자 연결이 끊겼어요. 재접속을 기다리는 중이에요.',
        ),
      ).not.toBeInTheDocument();
    });

    it('테이블 이름과 주제가 공백이면 TimerPage와 같은 대체 문구를 표시한다', async () => {
      server.use(
        http.get(`${ApiUrl.live}/table/customize/:tableId`, () => {
          return HttpResponse.json({
            ...mockDebateTableData,
            info: {
              ...mockDebateTableData.info,
              name: '   ',
              agenda: '',
            },
          });
        }),
      );
      mockUseAudienceShareState.mockReturnValue({
        chairmanPresence: 'present',
        connectionStatus: 'connected',
        latestMessage: null,
        latestMessageReceivedAt: null,
        isSocketConnected: true,
        recordingJoin: null,
        closedRecordingSessionKeys: new Set<string>(),
        status: 'waiting',
        error: null,
      });

      renderPage('/live/123');

      expect(await screen.findByText('시간표 이름 없음')).toBeInTheDocument();
      expect(screen.getByText('주제 없음')).toBeInTheDocument();
    });

    it('모바일도 헤더 안에서 주제를 한 번 표시하고 펼칠 수 있다', async () => {
      mockUseAudienceShareState.mockReturnValue({
        chairmanPresence: 'present',
        connectionStatus: 'connected',
        latestMessage: null,
        latestMessageReceivedAt: null,
        isSocketConnected: true,
        recordingJoin: null,
        closedRecordingSessionKeys: new Set<string>(),
        status: 'waiting',
        error: null,
      });
      renderPage('/live/123');

      expect(await screen.findByText('공유 토론 주제')).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: '토론 정보 펼치기' }),
      ).toHaveAttribute('aria-expanded', 'false');
      expect(screen.queryByTestId('mobile-agenda')).not.toBeInTheDocument();
    });

    it('displaying 상태 (NORMAL)에서는 AudienceNormalTimer에 올바른 props가 전달된다', async () => {
      mockUseAudienceShareState.mockReturnValue({
        chairmanPresence: 'present',
        connectionStatus: 'connected',
        latestMessage: null,
        latestMessageReceivedAt: null,
        isSocketConnected: true,
        recordingJoin: null,
        closedRecordingSessionKeys: new Set<string>(),
        status: 'displaying',
        syncedAt: null,
        error: null,
        displayData: {
          timerType: 'NORMAL',
          currentTeam: null,
          isRunning: true,
          singleTime: 120,
          sequence: 0,
        },
      });
      renderPage('/live/123');

      expect(await screen.findByText('입론')).toBeInTheDocument();
      expect(screen.getByText('찬성 팀')).toBeInTheDocument();
      expect(screen.queryByText('토론자 없음')).not.toBeInTheDocument();
      expect(screen.getByTestId('timer-value')).toHaveAttribute(
        'aria-label',
        '02 : 00',
      );
      expect(screen.getByRole('progressbar')).toHaveAttribute(
        'aria-valuenow',
        '33.33333333333333',
      );
    });

    it('NORMAL sequence의 CONS 항목에 반대 팀 정보를 연결한다', async () => {
      mockUseAudienceShareState.mockReturnValue({
        chairmanPresence: 'present',
        connectionStatus: 'connected',
        latestMessage: null,
        latestMessageReceivedAt: null,
        isSocketConnected: true,
        recordingJoin: null,
        closedRecordingSessionKeys: new Set<string>(),
        status: 'displaying',
        syncedAt: null,
        error: null,
        displayData: {
          timerType: 'NORMAL',
          currentTeam: null,
          isRunning: false,
          singleTime: 45,
          sequence: 1,
        },
      });

      renderPage('/live/123');

      expect(await screen.findByText('반론')).toBeInTheDocument();
      expect(screen.getByText('반대 팀')).toBeInTheDocument();
      expect(screen.getByText('이토론 토론자')).toBeInTheDocument();
      expect(screen.getByTestId('timer-progress-fill')).toHaveClass(
        'bg-stance-red',
      );
    });

    it('PLAY 상태의 NORMAL 타이머는 화면에서 로컬 카운트다운을 진행한다', async () => {
      vi.useFakeTimers();
      mockUseAudienceShareState.mockReturnValue({
        chairmanPresence: 'present',
        connectionStatus: 'connected',
        latestMessage: null,
        latestMessageReceivedAt: null,
        isSocketConnected: true,
        recordingJoin: null,
        closedRecordingSessionKeys: new Set<string>(),
        status: 'displaying',
        syncedAt: null,
        error: null,
        displayData: {
          timerType: 'NORMAL',
          currentTeam: null,
          isRunning: true,
          singleTime: 10,
          sequence: 0,
        },
      });
      renderPage('/live/123');

      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });

      expect(screen.getByTestId('timer-value')).toHaveAttribute(
        'aria-label',
        '00 : 10',
      );

      await act(async () => {
        await vi.advanceTimersByTimeAsync(2000);
      });

      expect(screen.getByTestId('timer-value')).toHaveAttribute(
        'aria-label',
        '00 : 08',
      );
    });

    it('정지 상태의 NORMAL 타이머는 수신된 시간을 유지한다', async () => {
      vi.useFakeTimers();
      mockUseAudienceShareState.mockReturnValue({
        chairmanPresence: 'present',
        connectionStatus: 'connected',
        latestMessage: null,
        latestMessageReceivedAt: null,
        isSocketConnected: true,
        recordingJoin: null,
        closedRecordingSessionKeys: new Set<string>(),
        status: 'displaying',
        syncedAt: null,
        error: null,
        displayData: {
          timerType: 'NORMAL',
          currentTeam: null,
          isRunning: false,
          singleTime: 10,
          sequence: 0,
        },
      });
      renderPage('/live/123');

      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });

      expect(screen.getByTestId('timer-value')).toHaveAttribute(
        'aria-label',
        '00 : 10',
      );

      await act(async () => {
        await vi.advanceTimersByTimeAsync(2000);
      });

      expect(screen.getByTestId('timer-value')).toHaveAttribute(
        'aria-label',
        '00 : 10',
      );
    });

    it('displaying 상태 (TIME_BASED)에서는 AudienceTimeBasedTimer에 올바른 props가 전달된다', async () => {
      mockUseAudienceShareState.mockReturnValue({
        chairmanPresence: 'present',
        connectionStatus: 'connected',
        latestMessage: null,
        latestMessageReceivedAt: null,
        isSocketConnected: true,
        recordingJoin: null,
        closedRecordingSessionKeys: new Set<string>(),
        status: 'displaying',
        syncedAt: null,
        error: null,
        displayData: {
          timerType: 'TIME_BASED',
          currentTeam: 'PROS',
          isRunning: true,
          prosTime: 20,
          consTime: null,
          sequence: 2,
          eventType: 'PLAY',
          revision: 1,
        },
      });
      renderPage('/live/123');

      expect(await screen.findByText('찬성 팀')).toBeInTheDocument();
      expect(screen.getByText('반대 팀')).toBeInTheDocument();
      expect(screen.getByTestId('pros-total-timer')).toHaveAttribute(
        'aria-label',
        '03 : 00',
      );
      await waitFor(() => {
        expect(screen.getByTestId('pros-current-timer')).toHaveAttribute(
          'aria-label',
          '00 : 20',
        );
      });
    });

    it('PLAY 상태의 TIME_BASED 타이머는 현재 발언 팀만 로컬 카운트다운을 진행한다', async () => {
      vi.useFakeTimers();
      mockUseAudienceShareState.mockReturnValue({
        chairmanPresence: 'present',
        connectionStatus: 'connected',
        latestMessage: null,
        latestMessageReceivedAt: null,
        isSocketConnected: true,
        recordingJoin: null,
        closedRecordingSessionKeys: new Set<string>(),
        status: 'displaying',
        syncedAt: null,
        error: null,
        displayData: {
          timerType: 'TIME_BASED',
          currentTeam: 'PROS',
          isRunning: true,
          prosTime: 10,
          consTime: 20,
          sequence: 2,
          eventType: 'PLAY',
          revision: 1,
        },
      });
      renderPage('/live/123');

      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });

      expect(screen.getByTestId('pros-current-timer')).toHaveAttribute(
        'aria-label',
        '00 : 10',
      );
      expect(screen.getByTestId('cons-current-timer')).toHaveAttribute(
        'aria-label',
        '00 : 30',
      );

      await act(async () => {
        await vi.advanceTimersByTimeAsync(2000);
      });

      expect(screen.getByTestId('pros-current-timer')).toHaveAttribute(
        'aria-label',
        '00 : 08',
      );
      expect(screen.getByTestId('cons-current-timer')).toHaveAttribute(
        'aria-label',
        '00 : 30',
      );
    });

    it('finished 상태가 되면 종료 안내 페이지로 이동한다', async () => {
      mockUseAudienceShareState.mockReturnValue({
        chairmanPresence: 'present',
        connectionStatus: 'connected',
        latestMessage: null,
        latestMessageReceivedAt: null,
        isSocketConnected: true,
        recordingJoin: null,
        closedRecordingSessionKeys: new Set<string>(),
        status: 'finished',
        error: null,
      });

      renderPage('/live/123');

      expect(await screen.findByText('종료 안내 페이지')).toBeInTheDocument();
      expect(
        screen.queryByText('토론이 종료되었습니다.'),
      ).not.toBeInTheDocument();
    });

    it.each([
      {
        name: '배열 범위를 벗어난 sequence',
        sequence: 10,
        table: mockDebateTableData.table,
        handleAbort: true,
      },
      {
        name: 'TIME_BASED API 항목',
        sequence: 0,
        table: [
          {
            ...mockDebateTableData.table[0],
            boxType: 'TIME_BASED' as const,
            time: null,
            timePerTeam: 60,
          },
        ],
      },
      {
        name: '0초 NORMAL API 항목',
        sequence: 0,
        table: [{ ...mockDebateTableData.table[0], time: 0 }],
      },
    ])(
      '$name이면 시간표 설정 오류 UI를 표시한다',
      async ({ sequence, table }) => {
        server.use(
          http.get(`${ApiUrl.live}/table/customize/:tableId`, () => {
            return HttpResponse.json({ ...mockDebateTableData, table });
          }),
        );
        mockUseAudienceShareState.mockReturnValue({
          chairmanPresence: 'present',
          connectionStatus: 'connected',
          latestMessage: null,
          latestMessageReceivedAt: null,
          isSocketConnected: true,
          recordingJoin: null,
          closedRecordingSessionKeys: new Set<string>(),
          status: 'displaying',
          syncedAt: null,
          error: null,
          displayData: {
            timerType: 'NORMAL',
            currentTeam: null,
            isRunning: false,
            singleTime: 30,
            sequence,
          },
        });

        renderPage('/live/123');

        expect(
          await screen.findByText('시간표 설정에 오류가 발생했어요.'),
        ).toBeInTheDocument();
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
      },
    );

    it('NEUTRAL NORMAL 항목은 중립 진행 바로 타이머를 표시한다', async () => {
      server.use(
        http.get(`${ApiUrl.live}/table/customize/:tableId`, () => {
          return HttpResponse.json({
            ...mockDebateTableData,
            table: [
              {
                ...mockDebateTableData.table[0],
                stance: 'NEUTRAL',
                time: 60,
              },
            ],
          });
        }),
      );
      mockUseAudienceShareState.mockReturnValue({
        chairmanPresence: 'present',
        connectionStatus: 'connected',
        latestMessage: null,
        latestMessageReceivedAt: null,
        isSocketConnected: true,
        recordingJoin: null,
        closedRecordingSessionKeys: new Set<string>(),
        status: 'displaying',
        syncedAt: null,
        error: null,
        displayData: {
          timerType: 'NORMAL',
          currentTeam: null,
          isRunning: false,
          singleTime: 30,
          sequence: 0,
        },
      });

      renderPage('/live/123');

      expect(await screen.findByTestId('timer-progress-fill')).toHaveClass(
        'bg-default-neutral',
      );
      expect(screen.queryByTestId('participant-row')).not.toBeInTheDocument();
    });
  });

  describe('자유토론 배경', () => {
    const runningTimeBasedState = {
      chairmanPresence: 'present',
      connectionStatus: 'connected',
      latestMessage: null,
      latestMessageReceivedAt: null,
      isSocketConnected: true,
      recordingJoin: null,
      closedRecordingSessionKeys: new Set<string>(),
      status: 'displaying',
      syncedAt: null,
      error: null,
      displayData: {
        timerType: 'TIME_BASED',
        currentTeam: 'PROS',
        isRunning: true,
        prosTime: 8,
        consTime: null,
        sequence: 2,
        eventType: 'SYNC',
        revision: 1,
        teamTotalTimes: { pros: 60, cons: 60 },
      },
    } as const;

    const advance = async (milliseconds: number) => {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(milliseconds);
      });
    };

    it('발언 시간으로 위험색을 표시하고 발언 시간이 0초에서 자동 정지하면 기본색으로 돌아온다', async () => {
      vi.useFakeTimers();
      mockUseAudienceShareState.mockReturnValue(runningTimeBasedState);
      renderPage('/live/123');
      await advance(0);

      expect(screen.getByTestId('pros-total-timer')).toHaveAttribute(
        'aria-label',
        '01 : 00',
      );
      expect(screen.getByTestId('pros-current-timer')).toHaveAttribute(
        'aria-label',
        '00 : 08',
      );
      const speakingBackground = getTimerBackgroundColors();

      await advance(8000);

      expect(screen.getByTestId('pros-current-timer')).toHaveAttribute(
        'aria-label',
        '00 : 00',
      );
      expect(screen.getByTestId('pros-total-timer')).toHaveAttribute(
        'aria-label',
        '00 : 52',
      );
      expect([speakingBackground, getTimerBackgroundColors()]).toEqual([
        [bgColorMap.danger],
        [],
      ]);
    });

    it('발언 제한 없이 팀을 전환하면 새 발언 팀의 전체 시간으로 배경을 바꾼다', async () => {
      vi.useFakeTimers();
      server.use(
        http.get(`${ApiUrl.live}/table/customize/:tableId`, () =>
          HttpResponse.json({
            ...mockDebateTableData,
            table: mockDebateTableData.table.map((timeBox) =>
              timeBox.boxType === 'TIME_BASED'
                ? { ...timeBox, timePerSpeaking: null }
                : timeBox,
            ),
          }),
        ),
      );
      const teamTotals = { pros: 25, cons: 7 };
      const runningDisplay = {
        ...runningTimeBasedState.displayData,
        prosTime: teamTotals.pros,
        teamTotalTimes: teamTotals,
      };
      mockUseAudienceShareState.mockReturnValue({
        ...runningTimeBasedState,
        displayData: runningDisplay,
      });
      const { rerenderPage } = renderPage('/live/123');
      await advance(0);

      expect(screen.getByTestId('pros-total-timer')).toHaveAttribute(
        'aria-label',
        '00 : 25',
      );
      expect(
        screen.queryByTestId('pros-current-timer'),
      ).not.toBeInTheDocument();
      const prosBackground = getTimerBackgroundColors();

      const switchedDisplay = {
        ...runningDisplay,
        currentTeam: 'CONS',
        consTime: teamTotals.cons,
        eventType: 'TEAM_SWITCH',
        revision: 2,
      } as const;
      mockUseAudienceShareState.mockReturnValue({
        ...runningTimeBasedState,
        displayData: switchedDisplay,
      });
      rerenderPage();
      await advance(1000);

      expect(screen.getByTestId('cons-timer-display')).toHaveAttribute(
        'aria-current',
        'step',
      );
      expect(screen.getByTestId('cons-total-timer')).toHaveAttribute(
        'aria-label',
        '00 : 06',
      );
      const consBackground = getTimerBackgroundColors();

      mockUseAudienceShareState.mockReturnValue({
        ...runningTimeBasedState,
        displayData: {
          ...switchedDisplay,
          consTime: 6,
          isRunning: false,
          eventType: 'STOP',
          revision: 3,
        },
      });
      rerenderPage();

      expect([
        prosBackground,
        consBackground,
        getTimerBackgroundColors(),
      ]).toEqual([[bgColorMap.warning], [bgColorMap.danger], []]);
    });

    it('서버 연결이 끊기면 기본색으로 돌아오고 재동기화하면 새 발언 시간의 색을 표시한다', async () => {
      vi.useFakeTimers();
      mockUseAudienceShareState.mockReturnValue(runningTimeBasedState);
      const { rerenderPage } = renderPage('/live/123');
      await advance(0);
      const connectedBackground = getTimerBackgroundColors();

      mockUseAudienceShareState.mockReturnValue({
        ...runningTimeBasedState,
        connectionStatus: 'lost',
        isSocketConnected: false,
      });
      rerenderPage();
      await advance(2000);

      expect(
        screen.getByText('서버 연결이 끊겼어요. 새로고침 해주세요.'),
      ).toBeInTheDocument();
      expect(screen.getByTestId('pros-current-timer')).toHaveAttribute(
        'aria-label',
        '00 : 08',
      );
      const lostBackground = getTimerBackgroundColors();

      mockUseAudienceShareState.mockReturnValue({
        ...runningTimeBasedState,
        displayData: {
          ...runningTimeBasedState.displayData,
          prosTime: 20,
          revision: 2,
        },
      });
      rerenderPage();

      expect(screen.getByTestId('pros-current-timer')).toHaveAttribute(
        'aria-label',
        '00 : 20',
      );
      expect([
        connectedBackground,
        lostBackground,
        getTimerBackgroundColors(),
      ]).toEqual([[bgColorMap.danger], [], [bgColorMap.warning]]);
    });

    it('배경 컨테이너는 스크롤 시 배경이 끊기지 않도록 min-h-full을 사용하고 경고·위험·초과 배경에서 녹음 참여 래퍼의 가독성을 확보한다', async () => {
      vi.useFakeTimers();
      vi.stubGlobal(
        'MediaRecorder',
        Object.assign(class {}, { isTypeSupported: () => true }),
      );
      vi.stubGlobal('navigator', {
        ...navigator,
        mediaDevices: { getUserMedia: vi.fn() },
      });
      try {
        mockUseAudienceShareState.mockReturnValue({
          ...runningTimeBasedState,
          recordingJoin: { sessionKey: 'session-1', joinCode: 'join' },
        });
        const { rerenderPage } = renderPage('/live/123');
        await advance(0);

        const background = screen.getByTestId('audience-timer-background');
        expect(background).toHaveClass('min-h-full');
        expect(background).not.toHaveClass('h-full');
        expect(getTimerBackgroundColors()).toEqual([bgColorMap.danger]);

        const recordingWrapper = screen
          .getByText('녹음 참여')
          .closest('.shrink-0');
        expect(recordingWrapper).toHaveClass('bg-white', 'text-neutral-900');

        mockUseAudienceShareState.mockReturnValue({
          ...runningTimeBasedState,
          recordingJoin: null,
        });
        rerenderPage();
        await advance(0);

        expect(screen.queryByText('녹음 참여')).not.toBeInTheDocument();
        expect(
          background.querySelector('.bg-white.text-neutral-900'),
        ).toBeNull();
      } finally {
        vi.unstubAllGlobals();
      }
    });
  });

  describe('사회자 연결 상태 안내', () => {
    const WAITING_MESSAGE = '사회자 연결을 기다리는 중이에요.';
    const ABSENT_MESSAGE =
      '사회자 연결이 끊겼어요. 재접속을 기다리는 중이에요.';

    const normalDisplayData = {
      timerType: 'NORMAL' as const,
      currentTeam: null,
      isRunning: true,
      singleTime: 10,
      sequence: 0,
    };

    const timeBasedDisplayData = {
      timerType: 'TIME_BASED' as const,
      currentTeam: 'PROS' as const,
      isRunning: true,
      prosTime: 10,
      consTime: 20,
      sequence: 2,
      eventType: 'PLAY' as const,
      revision: 1,
    };

    afterEach(() => {
      vi.useRealTimers();
    });

    it('사회자 메시지를 기다리는 중이면 타이머와 함께 대기 안내를 표시한다', async () => {
      mockUseAudienceShareState.mockReturnValue({
        chairmanPresence: 'waiting',
        connectionStatus: 'connected',
        latestMessage: null,
        latestMessageReceivedAt: null,
        isSocketConnected: true,
        recordingJoin: null,
        closedRecordingSessionKeys: new Set<string>(),
        status: 'displaying',
        syncedAt: null,
        error: null,
        displayData: { ...normalDisplayData, isRunning: false },
      });
      renderPage('/live/123');

      expect(await screen.findByText(WAITING_MESSAGE)).toBeInTheDocument();
      expect(screen.getByRole('status')).toHaveTextContent(WAITING_MESSAGE);
      expect(screen.getByTestId('timer-value')).toBeInTheDocument();
    });

    it('사회자가 연결되어 있으면 안내를 표시하지 않는다', async () => {
      mockUseAudienceShareState.mockReturnValue({
        chairmanPresence: 'present',
        connectionStatus: 'connected',
        latestMessage: null,
        latestMessageReceivedAt: null,
        isSocketConnected: true,
        recordingJoin: null,
        closedRecordingSessionKeys: new Set<string>(),
        status: 'displaying',
        syncedAt: null,
        error: null,
        displayData: normalDisplayData,
      });
      renderPage('/live/123');

      expect(await screen.findByTestId('timer-value')).toBeInTheDocument();
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
    });

    it('사회자 연결이 끊기면 끊김 안내를 표시하고 NORMAL 카운트다운을 현재 값에서 멈춘다', async () => {
      vi.useFakeTimers();
      mockUseAudienceShareState.mockReturnValue({
        chairmanPresence: 'present',
        connectionStatus: 'connected',
        latestMessage: null,
        latestMessageReceivedAt: null,
        isSocketConnected: true,
        recordingJoin: null,
        closedRecordingSessionKeys: new Set<string>(),
        status: 'displaying',
        syncedAt: null,
        error: null,
        displayData: normalDisplayData,
      });
      const { rerenderPage } = renderPage('/live/123');

      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(2000);
      });
      expect(screen.getByTestId('timer-value')).toHaveAttribute(
        'aria-label',
        '00 : 08',
      );

      const connectedBackground = getTimerBackgroundColors();

      mockUseAudienceShareState.mockReturnValue({
        chairmanPresence: 'absent',
        connectionStatus: 'connected',
        latestMessage: null,
        latestMessageReceivedAt: null,
        isSocketConnected: true,
        recordingJoin: null,
        closedRecordingSessionKeys: new Set<string>(),
        status: 'displaying',
        syncedAt: null,
        error: null,
        displayData: normalDisplayData,
      });
      rerenderPage();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(3000);
      });

      expect(screen.getByRole('status')).toHaveTextContent(ABSENT_MESSAGE);
      expect(screen.getByTestId('timer-value')).toHaveAttribute(
        'aria-label',
        '00 : 08',
      );
      expect([connectedBackground, getTimerBackgroundColors()]).toEqual([
        [bgColorMap.danger],
        [],
      ]);
    });

    it('사회자 연결이 끊기면 TIME_BASED 카운트다운을 멈춘다', async () => {
      vi.useFakeTimers();
      mockUseAudienceShareState.mockReturnValue({
        chairmanPresence: 'absent',
        connectionStatus: 'connected',
        latestMessage: null,
        latestMessageReceivedAt: null,
        isSocketConnected: true,
        recordingJoin: null,
        closedRecordingSessionKeys: new Set<string>(),
        status: 'displaying',
        syncedAt: null,
        error: null,
        displayData: timeBasedDisplayData,
      });
      renderPage('/live/123');

      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(screen.getByTestId('pros-current-timer')).toHaveAttribute(
        'aria-label',
        '00 : 10',
      );

      await act(async () => {
        await vi.advanceTimersByTimeAsync(3000);
      });

      expect(screen.getByRole('status')).toHaveTextContent(ABSENT_MESSAGE);
      expect(screen.getByTestId('pros-current-timer')).toHaveAttribute(
        'aria-label',
        '00 : 10',
      );
    });

    it('TIME_BASED 진행 중 사회자 연결이 끊기면 카운트다운을 멈추고 기본 배경으로 돌아온다', async () => {
      vi.useFakeTimers();
      mockUseAudienceShareState.mockReturnValue({
        chairmanPresence: 'present',
        connectionStatus: 'connected',
        latestMessage: null,
        latestMessageReceivedAt: null,
        isSocketConnected: true,
        recordingJoin: null,
        closedRecordingSessionKeys: new Set<string>(),
        status: 'displaying',
        syncedAt: null,
        error: null,
        displayData: timeBasedDisplayData,
      });
      const { rerenderPage } = renderPage('/live/123');

      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(2000);
      });
      expect(screen.getByTestId('pros-current-timer')).toHaveAttribute(
        'aria-label',
        '00 : 08',
      );
      const connectedBackground = getTimerBackgroundColors();

      mockUseAudienceShareState.mockReturnValue({
        chairmanPresence: 'absent',
        connectionStatus: 'connected',
        latestMessage: null,
        latestMessageReceivedAt: null,
        isSocketConnected: true,
        recordingJoin: null,
        closedRecordingSessionKeys: new Set<string>(),
        status: 'displaying',
        syncedAt: null,
        error: null,
        displayData: timeBasedDisplayData,
      });
      rerenderPage();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(3000);
      });

      expect(screen.getByRole('status')).toHaveTextContent(ABSENT_MESSAGE);
      expect(screen.getByTestId('pros-current-timer')).toHaveAttribute(
        'aria-label',
        '00 : 08',
      );
      expect([connectedBackground, getTimerBackgroundColors()]).toEqual([
        [bgColorMap.danger],
        [],
      ]);
    });

    it('NORMAL 초과 배경 상태에서 사회자 연결이 끊기면 기본 배경과 기본 글자·아이콘 색으로 돌아온다', async () => {
      vi.useFakeTimers();
      const expiredNormalDisplayData = {
        ...normalDisplayData,
        singleTime: -1,
      };
      mockUseAudienceShareState.mockReturnValue({
        chairmanPresence: 'present',
        connectionStatus: 'connected',
        latestMessage: null,
        latestMessageReceivedAt: null,
        isSocketConnected: true,
        recordingJoin: null,
        closedRecordingSessionKeys: new Set<string>(),
        status: 'displaying',
        syncedAt: null,
        error: null,
        displayData: expiredNormalDisplayData,
      });
      const { rerenderPage } = renderPage('/live/123');

      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(screen.getByTestId('timer-value')).toHaveAttribute(
        'aria-label',
        '- 00 : 01',
      );
      expect(getTimerBackgroundColors()).toEqual([bgColorMap.expired]);
      expect(screen.getByTestId('timer-value').parentElement).toHaveClass(
        'text-white',
      );

      mockUseAudienceShareState.mockReturnValue({
        chairmanPresence: 'absent',
        connectionStatus: 'connected',
        latestMessage: null,
        latestMessageReceivedAt: null,
        isSocketConnected: true,
        recordingJoin: null,
        closedRecordingSessionKeys: new Set<string>(),
        status: 'displaying',
        syncedAt: null,
        error: null,
        displayData: expiredNormalDisplayData,
      });
      rerenderPage();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });

      expect(screen.getByRole('status')).toHaveTextContent(ABSENT_MESSAGE);
      expect(getTimerBackgroundColors()).toEqual([]);
      expect(screen.getByTestId('timer-value').parentElement).not.toHaveClass(
        'text-white',
      );
      expect(screen.getByTestId('debate-icon')).toHaveClass('text-stance-blue');
    });
  });

  describe('오류 처리', () => {
    it('API 조회에 실패하면 페이지 중앙에 데이터 오류와 새로고침 버튼을 표시한다', async () => {
      server.use(
        http.get(`${ApiUrl.live}/table/customize/:tableId`, () => {
          return new HttpResponse(null, { status: 500 });
        }),
      );

      renderPage('/live/123');

      expect(
        await screen.findByText(
          '필요한 데이터를 불러오지 못했어요. 다시 시도해보세요.',
        ),
      ).toBeInTheDocument();
      expect(
        screen.getByTestId('audience-share-error-icon'),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: '새로고침' }),
      ).toBeInTheDocument();
      expect(screen.queryByText('공유 토론 테이블')).not.toBeInTheDocument();
      expect(getTimerBackgroundColors()).toEqual([]);
    });

    it('소켓 연결에 실패하면 페이지 중앙에 서버 연결 오류를 표시한다', async () => {
      mockUseAudienceShareState.mockReturnValue({
        chairmanPresence: 'present',
        connectionStatus: 'connected',
        latestMessage: null,
        latestMessageReceivedAt: null,
        isSocketConnected: true,
        recordingJoin: null,
        closedRecordingSessionKeys: new Set<string>(),
        status: 'connecting',
        error: new AudienceShareError('SOCKET_STOMP_ERROR'),
      });

      renderPage('/live/123');

      expect(
        await screen.findByText('서버 연결에 실패했어요.'),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: '새로고침' }),
      ).toBeInTheDocument();
      expect(getTimerBackgroundColors()).toEqual([]);
    });

    it('API와 소켓 오류가 함께 있으면 소켓 오류를 우선 표시한다', async () => {
      server.use(
        http.get(`${ApiUrl.live}/table/customize/:tableId`, () => {
          return new HttpResponse(null, { status: 500 });
        }),
      );
      mockUseAudienceShareState.mockReturnValue({
        chairmanPresence: 'present',
        connectionStatus: 'connected',
        latestMessage: null,
        latestMessageReceivedAt: null,
        isSocketConnected: true,
        recordingJoin: null,
        closedRecordingSessionKeys: new Set<string>(),
        status: 'connecting',
        error: new AudienceShareError('SOCKET_STOMP_ERROR'),
      });

      renderPage('/live/123');

      expect(
        await screen.findByText('서버 연결에 실패했어요.'),
      ).toBeInTheDocument();
      expect(
        screen.queryByText(
          '필요한 데이터를 불러오지 못했어요. 다시 시도해보세요.',
        ),
      ).not.toBeInTheDocument();
    });
  });

  describe('서버 연결 끊김 안내', () => {
    const CONNECTION_LOST_MESSAGE = '서버 연결이 끊겼어요. 새로고침 해주세요.';

    const normalDisplayData = {
      timerType: 'NORMAL' as const,
      currentTeam: null,
      isRunning: true,
      singleTime: 10,
      sequence: 0,
    };

    it('연결이 끊기면 타이머를 남긴 채 새로고침 안내를 표시한다', async () => {
      mockUseAudienceShareState.mockReturnValue({
        chairmanPresence: 'present',
        connectionStatus: 'lost',
        latestMessage: null,
        latestMessageReceivedAt: null,
        isSocketConnected: true,
        recordingJoin: null,
        closedRecordingSessionKeys: new Set<string>(),
        status: 'displaying',
        syncedAt: null,
        error: null,
        displayData: normalDisplayData,
      });

      renderPage('/live/123');

      expect(
        await screen.findByText(CONNECTION_LOST_MESSAGE),
      ).toBeInTheDocument();
      expect(screen.getByTestId('timer-value')).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: '새로고침' }),
      ).toBeInTheDocument();
    });

    it('새로고침 버튼을 누르면 페이지를 다시 불러온다', async () => {
      const reload = vi.fn();
      Object.defineProperty(window, 'location', {
        configurable: true,
        value: { ...window.location, reload },
      });
      mockUseAudienceShareState.mockReturnValue({
        chairmanPresence: 'present',
        connectionStatus: 'lost',
        latestMessage: null,
        latestMessageReceivedAt: null,
        isSocketConnected: true,
        recordingJoin: null,
        closedRecordingSessionKeys: new Set<string>(),
        status: 'displaying',
        syncedAt: null,
        error: null,
        displayData: normalDisplayData,
      });

      renderPage('/live/123');
      const reloadButton = await screen.findByRole('button', {
        name: '새로고침',
      });
      await userEvent.click(reloadButton);

      expect(reload).toHaveBeenCalledTimes(1);
    });

    it('연결이 끊기면 사회자 부재 안내는 표시하지 않는다', async () => {
      mockUseAudienceShareState.mockReturnValue({
        chairmanPresence: 'absent',
        connectionStatus: 'lost',
        latestMessage: null,
        latestMessageReceivedAt: null,
        isSocketConnected: true,
        recordingJoin: null,
        closedRecordingSessionKeys: new Set<string>(),
        status: 'displaying',
        syncedAt: null,
        error: null,
        displayData: normalDisplayData,
      });

      renderPage('/live/123');

      expect(
        await screen.findByText(CONNECTION_LOST_MESSAGE),
      ).toBeInTheDocument();
      expect(
        screen.queryByText(
          '사회자 연결이 끊겼어요. 재접속을 기다리는 중이에요.',
        ),
      ).not.toBeInTheDocument();
    });
  });

  describe('테이블 재조회 실패', () => {
    it('이미 받아둔 테이블 정보가 있으면 소켓을 계속 유지한다', async () => {
      let shouldFail = false;
      server.use(
        http.get(`${ApiUrl.live}/table/customize/:tableId`, () => {
          if (shouldFail) {
            return new HttpResponse(null, { status: 500 });
          }
          return HttpResponse.json(mockDebateTableData);
        }),
      );
      mockUseAudienceShareState.mockReturnValue({
        chairmanPresence: 'present',
        connectionStatus: 'connected',
        latestMessage: null,
        latestMessageReceivedAt: null,
        isSocketConnected: true,
        recordingJoin: null,
        closedRecordingSessionKeys: new Set<string>(),
        status: 'displaying',
        syncedAt: null,
        error: null,
        displayData: {
          timerType: 'NORMAL',
          currentTeam: null,
          isRunning: false,
          singleTime: 30,
          sequence: 0,
        },
      });

      const { rerenderPage } = renderPage('/live/123');
      await waitFor(() => {
        expect(mockUseAudienceShareState).toHaveBeenCalledWith(123, {
          enabled: true,
          table: mockDebateTableData.table,
          handleAbort: true,
        });
      });

      shouldFail = true;
      mockUseAudienceShareState.mockClear();
      rerenderPage();

      await waitFor(() => {
        expect(mockUseAudienceShareState).toHaveBeenCalledWith(123, {
          enabled: true,
          table: mockDebateTableData.table,
          handleAbort: true,
        });
      });
      expect(await screen.findByTestId('timer-value')).toBeInTheDocument();
    });
  });
});
