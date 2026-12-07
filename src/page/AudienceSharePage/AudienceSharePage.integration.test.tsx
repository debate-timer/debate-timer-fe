import GlobalSettingsProvider from '../../components/GlobalSettingsProvider/GlobalSettingsProvider';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '../../mocks/server';
import { ApiUrl } from '../../apis/endpoints';
import AudienceSharePage from './AudienceSharePage';
import * as useAudienceSocketModule from '../../hooks/sockets/useAudienceSocket';
import { CHAIRMAN_ABSENT_TIMEOUT_MS } from './hooks/useAudienceShareState';
import { GetDebateTableDataForShareResponseType } from '../../apis/responses/live';
import { bgColorMap, TimerBGState } from '../../types/type';

// 소켓 연결만 대체하고, 청중 상태 훅과 화면 판단 로직은 실제 코드로 검증한다
vi.mock('../../hooks/sockets/useAudienceSocket');
vi.mock('../../hooks/mutations/useLogout', () => ({
  default: () => ({ mutate: vi.fn() }),
}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: {
      language: 'ko',
      resolvedLanguage: 'ko',
    },
  }),
}));

type AudienceSocketState = ReturnType<typeof useAudienceSocketModule.default>;

const WAITING_MESSAGE = '토론 시작을 대기 중입니다.';
const ABSENT_MESSAGE = '사회자 연결이 끊겼어요. 재접속을 기다리는 중이에요.';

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
  ],
};

describe('청중 공유 화면 통합', () => {
  let socketState: AudienceSocketState;

  const setSocketState = (state: Partial<AudienceSocketState>) => {
    socketState = { ...socketState, ...state };
  };

  const renderPage = () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const createPage = () => (
      <QueryClientProvider client={queryClient}>
        <GlobalSettingsProvider>
          <MemoryRouter initialEntries={['/live/123']}>
            <Routes>
              <Route path="/live/:id" element={<AudienceSharePage />} />
            </Routes>
          </MemoryRouter>
        </GlobalSettingsProvider>
      </QueryClientProvider>
    );
    const result = render(createPage());

    return { rerenderPage: () => result.rerender(createPage()) };
  };

  const advance = async (ms: number) => {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(ms);
    });
  };

  const receiveNormalTimerEvent = async (
    rerenderPage: () => void,
    eventType: 'SYNC' | 'STOP' | 'PLAY',
    remainingTime: number,
    version: number,
    isRunning?: boolean,
  ) => {
    const receivedAt = Date.now();
    setSocketState({
      latestMessage: {
        eventType,
        data: { timerType: 'NORMAL', sequence: 0, remainingTime, isRunning },
        version,
      },
      latestMessageReceivedAt: receivedAt,
      lastReceivedAt: receivedAt,
    });
    rerenderPage();
    await advance(0);
  };

  const expectTimer = (displayedTime: string, status: TimerBGState) => {
    expect(screen.getByTestId('timer-value')).toHaveAttribute(
      'aria-label',
      displayedTime,
    );
    const background = screen.getByTestId('audience-timer-background');
    const colorClasses = Object.values(bgColorMap).filter(
      (className) => className && background.classList.contains(className),
    );
    expect(colorClasses).toEqual(
      status === 'default' ? [] : [bgColorMap[status]],
    );
  };

  beforeEach(() => {
    vi.useFakeTimers();
    server.use(
      http.get(`${ApiUrl.live}/table/customize/:tableId`, () => {
        return HttpResponse.json(mockDebateTableData);
      }),
    );
    socketState = {
      connect: vi.fn(),
      disconnect: vi.fn(),
      latestMessage: null,
      latestMessageReceivedAt: null,
      recordingJoin: null,
      closedRecordingSessionKeys: new Set<string>(),
      lastReceivedAt: null,
      chairmanAbsentAt: null,
      isConnected: true,
      error: null,
    };
    vi.spyOn(useAudienceSocketModule, 'default').mockImplementation(
      () => socketState,
    );
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('사회자 부재 알림을 받아도 대기 화면을 유지하다가 사회자가 연결되면 타이머를 표시한다', async () => {
    const { rerenderPage } = renderPage();
    // 테이블 조회(MSW) 응답을 기다린다
    await advance(100);

    // 입장 직후: 토론 대기 화면
    expect(screen.getByText(WAITING_MESSAGE)).toBeInTheDocument();
    expect(screen.getByTestId('audience-waiting-icon')).toBeInTheDocument();

    // 서버가 사회자 부재를 알리고, 부재 판단 시간이 지나도 대기 화면 유지
    setSocketState({ chairmanAbsentAt: Date.now() });
    rerenderPage();
    await advance(CHAIRMAN_ABSENT_TIMEOUT_MS + 5000);

    expect(screen.getByText(WAITING_MESSAGE)).toBeInTheDocument();
    expect(screen.queryByText(ABSENT_MESSAGE)).not.toBeInTheDocument();
    expect(screen.queryByTestId('timer-value')).not.toBeInTheDocument();

    // 사회자가 연결되어 SYNC를 보내면 타이머 화면으로 전환
    const receivedAt = Date.now();
    setSocketState({
      latestMessage: {
        eventType: 'SYNC',
        data: {
          timerType: 'NORMAL',
          sequence: 0,
          remainingTime: 120,
          isRunning: false,
        },
        version: 1,
      },
      latestMessageReceivedAt: receivedAt,
      lastReceivedAt: receivedAt,
    });
    rerenderPage();
    await advance(0);

    expect(screen.queryByText(WAITING_MESSAGE)).not.toBeInTheDocument();
    expect(screen.getByTestId('timer-value')).toHaveAttribute(
      'aria-label',
      '02 : 00',
    );
    expect(screen.queryByText(ABSENT_MESSAGE)).not.toBeInTheDocument();
  });

  it('사회자가 한 번 연결된 뒤 부재 알림을 받으면 끊김 안내를 표시한다', async () => {
    const { rerenderPage } = renderPage();
    // 테이블 조회(MSW) 응답을 기다린다
    await advance(100);
    expect(screen.getByText(WAITING_MESSAGE)).toBeInTheDocument();

    const receivedAt = Date.now();
    setSocketState({
      latestMessage: {
        eventType: 'SYNC',
        data: {
          timerType: 'NORMAL',
          sequence: 0,
          remainingTime: 120,
          isRunning: false,
        },
        version: 1,
      },
      latestMessageReceivedAt: receivedAt,
      lastReceivedAt: receivedAt,
    });
    rerenderPage();
    await advance(0);
    expect(screen.getByTestId('timer-value')).toBeInTheDocument();

    await advance(1000);
    setSocketState({ chairmanAbsentAt: Date.now() });
    rerenderPage();
    await advance(0);

    expect(screen.getByText(ABSENT_MESSAGE)).toBeInTheDocument();
    expect(screen.getByTestId('timer-value')).toBeInTheDocument();
  });

  it('사회자가 SYNC로 알려 준 수정된 발언 시간으로 진행률을 표시한다', async () => {
    const { rerenderPage } = renderPage();
    // 테이블 조회(MSW) 응답을 기다린다
    await advance(100);

    // 청중이 불러온 시간표는 180초지만, 사회자가 60초로 수정한 뒤 다시 들어온 상황
    const receivedAt = Date.now();
    setSocketState({
      latestMessage: {
        eventType: 'SYNC',
        data: {
          timerType: 'NORMAL',
          sequence: 0,
          remainingTime: 30,
          isRunning: false,
          time: 60,
        },
        version: 1,
      },
      latestMessageReceivedAt: receivedAt,
      lastReceivedAt: receivedAt,
    });
    rerenderPage();
    await advance(0);

    expect(screen.getByTestId('timer-value')).toHaveAttribute(
      'aria-label',
      '00 : 30',
    );
    expect(screen.getByRole('progressbar')).toHaveAttribute(
      'aria-valuenow',
      '50',
    );
  });

  it('일반 타이머의 로컬 시간이 30초에 도달하면 경고 배경을 표시하고 일시정지하면 기본 배경으로 돌아간다', async () => {
    const { rerenderPage } = renderPage();
    await advance(100);

    await receiveNormalTimerEvent(rerenderPage, 'SYNC', 31, 1, true);
    expectTimer('00 : 31', 'default');

    await advance(1000);
    expectTimer('00 : 30', 'warning');

    await receiveNormalTimerEvent(rerenderPage, 'STOP', 30, 2);
    expectTimer('00 : 30', 'default');
  });

  it('일반 타이머를 10초에서 재개하면 위험 배경을 표시하고 시간이 초과되면 배경을 바꾼다', async () => {
    const { rerenderPage } = renderPage();
    await advance(100);

    await receiveNormalTimerEvent(rerenderPage, 'SYNC', 10, 1, false);
    expectTimer('00 : 10', 'default');

    await receiveNormalTimerEvent(rerenderPage, 'PLAY', 10, 2);
    expectTimer('00 : 10', 'danger');

    await advance(10000);
    expectTimer('00 : 00', 'danger');

    await advance(1000);
    expectTimer('- 00 : 01', 'expired');
  });
});
