import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createInstance } from 'i18next';
import { I18nextProvider } from 'react-i18next';
import ko from '../../../../public/locales/ko/translation.json';
import { GlobalPortal } from '../../../util/GlobalPortal';
import useDebateControls from '../hooks/useDebateControls';
import useTranscriptRecorder from '../hooks/useTranscriptRecorder';
import DebateMenu from './DebateMenu';

vi.mock('../../../hooks/sockets/useChairmanSocket', () => ({
  default: () => ({
    connect: vi.fn(),
    disconnect: vi.fn(),
    sendDebateEvent: vi.fn(),
    isConnected: false,
    isReplaced: false,
    error: null,
  }),
}));
vi.mock('../hooks/useTranscriptRecorder');

const mockRecorder = (
  state: Partial<ReturnType<typeof useTranscriptRecorder>> = {},
) => {
  vi.mocked(useTranscriptRecorder).mockReturnValue({
    isSupported: true,
    multiDeviceSession: null,
    isEnabled: false,
    isListening: false,
    isPending: false,
    pendingCount: 0,
    failedCount: 0,
    error: null,
    enable: vi.fn(),
    disable: vi.fn(),
    ...state,
  } as unknown as ReturnType<typeof useTranscriptRecorder>);
};

function Harness(props: {
  running?: boolean;
  shareFailed?: boolean;
  hasTranscript?: boolean;
}) {
  const controls = useDebateControls({
    tableId: 5,
    timeBoxIndex: 0,
    team: null,
    lang: 'ko-KR',
    isRunning: props.running ?? false,
    canShare: true,
    canTranscribe: true,
    stopTimers: () => {},
  });
  const share = props.shareFailed
    ? { ...controls.share, isError: true }
    : controls.share;
  return (
    <DebateMenu
      controls={{
        ...controls,
        share,
        menuIssues: { ...controls.menuIssues, hasShareError: share.isError },
      }}
      hasTranscriptFlag={props.hasTranscript ?? true}
    />
  );
}

function renderMenu(props: Parameters<typeof Harness>[0] = {}) {
  const client = new QueryClient();
  const i18n = createInstance();
  void i18n.init({
    lng: 'ko',
    initAsync: false,
    resources: { ko: { translation: ko } },
  });
  const tree = (next: Parameters<typeof Harness>[0]) => (
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={client}>
        <GlobalPortal.Provider>
          <Harness {...next} />
        </GlobalPortal.Provider>
      </QueryClientProvider>
    </I18nextProvider>
  );
  const view = render(tree(props));
  return { update: (next = props) => view.rerender(tree(next)) };
}

it('확인할 기능만 세고 확인 후 도착한 구간 실패를 다시 알린다', async () => {
  const user = userEvent.setup();
  mockRecorder();
  const { update } = renderMenu();
  const trigger = screen.getByRole('button', { name: '토론 메뉴' });
  expect(trigger).not.toHaveAccessibleDescription();
  mockRecorder({ failedCount: 3 });
  update();
  expect(trigger).toHaveAccessibleDescription('확인할 기능 1개');
  update({ shareFailed: true });
  expect(trigger).toHaveAccessibleDescription('확인할 기능 2개');
  await user.click(trigger);
  await user.keyboard('{Escape}');
  expect(trigger).toHaveAccessibleDescription('확인할 기능 2개');
  await user.click(trigger);
  await user.click(screen.getByRole('button', { name: '구간 실패 확인' }));
  expect(
    screen.getByText('사회자 기기에서 3개 구간 업로드 실패'),
  ).toBeInTheDocument();
  expect(trigger).toHaveAccessibleDescription('확인할 기능 1개');
  update();
  expect(trigger).not.toHaveAccessibleDescription();
  mockRecorder({ failedCount: 4 });
  update();
  expect(trigger).toHaveAccessibleDescription('확인할 기능 1개');
  update({ hasTranscript: false });
  expect(trigger).not.toHaveAccessibleDescription();
});

it('다기기 업로드 실패와 공유 안내를 각각 확인하고 새 세션에서 다시 알린다', async () => {
  const recordSession = (sessionKey: string) =>
    mockRecorder({
      isEnabled: true,
      failedCount: 2,
      multiDeviceSession: { sessionKey, joinCode: 'code' },
    });
  recordSession('first');
  const user = userEvent.setup();
  const { update } = renderMenu();
  const trigger = screen.getByRole('button', { name: '토론 메뉴' });
  const advice = '청중 기기도 녹음에 참여하려면 실시간 공유를 켜 주세요.';
  expect(trigger).toHaveAccessibleDescription('확인할 기능 1개');
  await user.click(trigger);
  expect(
    screen.getByText('사회자 기기에서 2개 구간 업로드 실패'),
  ).toBeInTheDocument();
  expect(screen.getByText(advice)).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: '구간 실패 확인' }));
  expect(trigger).toHaveAccessibleDescription('확인할 기능 1개');
  await user.click(
    screen.getByRole('button', { name: '실시간 공유 안내 확인' }),
  );
  expect(trigger).not.toHaveAccessibleDescription();
  recordSession('second');
  update();
  expect(trigger).toHaveAccessibleDescription('확인할 기능 1개');
  expect(
    screen.getByRole('button', { name: '구간 실패 확인' }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: '실시간 공유 안내 확인' }),
  ).toBeInTheDocument();
});

async function openTranscriptConsent() {
  const user = userEvent.setup();
  renderMenu();
  await user.click(screen.getByRole('button', { name: '토론 메뉴' }));
  await user.click(screen.getByRole('button', { name: '속기록' }));
}

describe('토론 메뉴 녹음 동의', () => {
  it('방식 선택지 없이 청중 참여 안내를 보여준다', async () => {
    mockRecorder();

    await openTranscriptConsent();

    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
    expect(
      screen.getByText(
        '실시간 공유 링크로 들어온 청중의 기기도 녹음에 참여하고, 가장 깨끗한 녹음으로 속기록을 만들어요.',
      ),
    ).toBeInTheDocument();
  });

  it('녹음을 지원하지 않는 브라우저에서는 켤 수 없고 이유를 보여준다', async () => {
    mockRecorder({ isSupported: false });
    renderMenu();

    await userEvent.click(screen.getByRole('button', { name: '토론 메뉴' }));

    expect(
      screen.getByText('이 브라우저에서는 음성 기록을 지원하지 않습니다.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '속기록' })).toBeDisabled();
  });
});

describe('토론 기능의 상태 안내', () => {
  it.each([
    [false, false, '비활성화'],
    [true, false, '녹음 대기 중'],
    [true, true, '녹음 중...'],
  ] as const)(
    '속기 활성 %s, 주 타이머 실행 %s이면 %s로 표시한다',
    async (enabled, running, label) => {
      mockRecorder({ isEnabled: enabled, isListening: !running });
      renderMenu({ running });
      await userEvent.click(screen.getByRole('button', { name: '토론 메뉴' }));
      const section = within(screen.getByRole('region', { name: '속기록' }));
      expect(section.getByText(label)).toBeInTheDocument();
    },
  );
  it('공유 실패와 일부 구간 업로드 실패를 각각 알리고 녹음 상태와 진행 수치를 유지한다', async () => {
    mockRecorder({ isEnabled: true, pendingCount: 2, failedCount: 1 });
    renderMenu({ running: true, shareFailed: true });
    await userEvent.click(screen.getByRole('button', { name: '토론 메뉴' }));
    expect(screen.getByText('공유 오류')).toBeInTheDocument();
    expect(screen.getByText('녹음 중...')).toBeInTheDocument();
    expect(screen.getByText('2개 구간 전사 중')).toBeInTheDocument();
    expect(
      screen.getByText('사회자 기기에서 1개 구간 업로드 실패'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '속기록', pressed: true }),
    ).toBeEnabled();
    expect(
      screen.getByRole('button', { name: '속기 다시 시도' }),
    ).toBeEnabled();
    expect(
      screen.getByRole('button', { name: '공유 다시 시도' }),
    ).toBeEnabled();
  });
  it('업로드 중인 구간이 있으면 그 수를 표시한다', async () => {
    mockRecorder({ pendingCount: 2 });
    renderMenu();
    await userEvent.click(screen.getByRole('button', { name: '토론 메뉴' }));
    expect(screen.getByText('2개 구간 전사 중')).toBeInTheDocument();
  });
  it('속기 기능이 제공되지 않으면 메뉴에서 생략한다', async () => {
    mockRecorder();
    renderMenu({ hasTranscript: false });
    await userEvent.click(screen.getByRole('button', { name: '토론 메뉴' }));
    expect(
      screen.queryByRole('region', { name: '속기록' }),
    ).not.toBeInTheDocument();
  });
});
