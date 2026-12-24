import GlobalSettingsProvider from '../../components/GlobalSettingsProvider/GlobalSettingsProvider';
import { afterEach, describe, it, expect, beforeEach, vi } from 'vitest';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import userEvent from '@testing-library/user-event';
import TimerPage from './TimerPage';
import { GlobalPortal } from '../../util/GlobalPortal';
import { http, HttpResponse } from 'msw';
import { server } from '../../mocks/server';
import { ApiUrl } from '../../apis/endpoints';
import { setTimerControlLayoutForTest } from './testing/timerControlLayout';

function renderTimerPage(id = '5') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  // 타이머 화면은 useBlocker를 쓰므로 data router로 감싼다.
  const router = createMemoryRouter(
    [{ path: '/table/customize/:id', element: <TimerPage /> }],
    { initialEntries: [`/table/customize/${id}`] },
  );
  const view = render(
    <QueryClientProvider client={queryClient}>
      <GlobalSettingsProvider>
        <GlobalPortal.Provider>
          <RouterProvider router={router} />
        </GlobalPortal.Provider>
      </GlobalSettingsProvider>
    </QueryClientProvider>,
  );
  return { ...view, queryClient };
}

describe('사회자 화면의 자동 꺼짐 방지', () => {
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'wakeLock');
  });

  it.each(['5', 'guest'])(
    '타이머를 시작하기 전에도 화면을 켜 두고 이탈 시 해제한다 (%s)',
    async (id) => {
      const release = vi.fn().mockResolvedValue(undefined);
      const request = vi.fn().mockResolvedValue({ released: false, release });
      Object.defineProperty(navigator, 'wakeLock', {
        configurable: true,
        value: { request },
      });

      const { unmount } = renderTimerPage(id);

      expect(request).toHaveBeenCalledExactlyOnceWith('screen');
      await Promise.resolve();
      unmount();
      expect(release).toHaveBeenCalledOnce();
    },
  );
});

describe('TimerPage - 헤더 음소거 아이콘', () => {
  it('슬라이더로 0이 된 뒤 마지막 양수 볼륨을 복원하고 다시 음소거한다', async () => {
    const user = userEvent.setup();
    localStorage.setItem('timer-volume', '0.8');
    renderTimerPage();
    await user.click(screen.getByRole('button', { name: '볼륨 조절' }));
    expect(screen.getByRole('heading', { name: '음량' })).toBeInTheDocument();
    const slider = screen.getByRole('slider', { name: '음량' });
    fireEvent.change(slider, { target: { value: '7' } });
    fireEvent.change(slider, { target: { value: '0' } });
    await user.click(screen.getByRole('button', { name: '음소거 해제' }));
    expect(slider).toHaveValue('7');
    await user.click(screen.getByRole('button', { name: '음소거' }));
    expect(slider).toHaveValue('0');
  });

  it('처음부터 음소거이면 기본 볼륨 5로 복원한다', async () => {
    const user = userEvent.setup();
    localStorage.setItem('timer-volume', '0');
    renderTimerPage();
    await user.click(screen.getByRole('button', { name: '볼륨 조절' }));
    await user.click(screen.getByRole('button', { name: '음소거 해제' }));
    expect(screen.getByRole('slider', { name: '음량' })).toHaveValue('5');
  });

  it.each([
    [0, 'mute'],
    [1, 'low'],
    [3, 'low'],
    [4, 'medium'],
    [6, 'medium'],
    [7, 'high'],
    [10, 'high'],
  ])('볼륨 %s에 맞는 %s 아이콘을 표시한다', async (level, icon) => {
    const user = userEvent.setup();
    renderTimerPage();
    await user.click(screen.getByRole('button', { name: '볼륨 조절' }));
    fireEvent.change(screen.getByRole('slider', { name: '음량' }), {
      target: { value: String(level) },
    });
    expect(
      screen.getByTestId(`volume-control-icon-${icon}`),
    ).toBeInTheDocument();
  });
  it('속기록을 켜지 않아도 문서 이탈을 경고하고 언마운트 시 해제한다', () => {
    const { unmount } = renderTimerPage();
    const event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    unmount();
    const afterLeave = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(afterLeave);
    expect(afterLeave.defaultPrevented).toBe(false);
  });
  beforeEach(() => {
    localStorage.clear();
    // 첫 방문 모달이 테스트를 방해하지 않도록 방문 기록 설정
    localStorage.setItem('isVisited', 'true');
  });

  it('볼륨이 0보다 클 때 일반 볼륨 아이콘이 표시된다', () => {
    localStorage.setItem('timer-volume', '0.5');
    renderTimerPage();

    expect(screen.queryByTestId('volume-icon-muted')).not.toBeInTheDocument();
    expect(screen.getByTestId('volume-icon-normal')).toBeInTheDocument();
  });

  it('볼륨이 0일 때 음소거 아이콘이 표시된다', () => {
    localStorage.setItem('timer-volume', '0');
    renderTimerPage();

    expect(screen.getByTestId('volume-icon-muted')).toBeInTheDocument();
  });

  it('VolumeBar 음소거 버튼 클릭 시 헤더 아이콘이 즉시 음소거로 변경된다', async () => {
    localStorage.setItem('timer-volume', '0.5');
    renderTimerPage();

    // VolumeBar 열기
    const volumeButton = screen.getByRole('button', { name: '볼륨 조절' });
    await userEvent.click(volumeButton);

    // VolumeBar 음소거 버튼 클릭 (볼륨 > 0이면 title='음소거')
    const muteButton = await screen.findByTitle('음소거');
    await userEvent.click(muteButton);

    await waitFor(() => {
      expect(screen.getByTestId('volume-icon-muted')).toBeInTheDocument();
    });
  });

  it('VolumeBar 슬라이더를 0으로 내리면 헤더 아이콘이 즉시 음소거로 변경된다', async () => {
    localStorage.setItem('timer-volume', '0.5');
    renderTimerPage();

    const volumeButton = screen.getByRole('button', { name: '볼륨 조절' });
    await userEvent.click(volumeButton);

    const slider = await screen.findByRole('slider');
    fireEvent.change(slider, { target: { value: '0' } });

    await waitFor(() => {
      expect(screen.getByTestId('volume-icon-muted')).toBeInTheDocument();
    });
  });

  it('음소거 상태에서 음소거 해제 시 헤더 아이콘이 일반 볼륨으로 복원된다', async () => {
    localStorage.setItem('timer-volume', '0');
    renderTimerPage();

    // VolumeBar 열기
    const volumeButton = screen.getByRole('button', { name: '볼륨 조절' });
    await userEvent.click(volumeButton);

    // 음소거 해제 버튼 클릭 (볼륨 = 0이면 title='음소거 해제')
    const unmuteButton = await screen.findByTitle('음소거 해제');
    await userEvent.click(unmuteButton);

    await waitFor(() => {
      expect(screen.queryByTestId('volume-icon-muted')).not.toBeInTheDocument();
      expect(screen.getByTestId('volume-icon-normal')).toBeInTheDocument();
    });
  });
});

describe('기본 타이머의 토론 메뉴 연결', () => {
  beforeEach(() => {
    localStorage.clear();
    setTimerControlLayoutForTest('CLASSIC');
    sessionStorage.clear();
    localStorage.setItem('isVisited', 'true');
    localStorage.setItem('accessToken', 'test-access-token');
    localStorage.setItem('memberId', '1');
  });
  it('자동 녹음 동의 없이 메뉴와 세 기능 상태를 표시한다', async () => {
    const user = userEvent.setup();
    renderTimerPage();
    await screen.findByRole('button', { name: '토론 메뉴' });
    expect(
      screen.getByRole('list', { name: '토론 기능 상태' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText('토론 음성 기록에 동의하시나요?'),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '토론 메뉴' }));
    expect(
      screen.getByRole('dialog', { name: '토론 메뉴' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '답변 시간' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await user.click(screen.getByRole('button', { name: '답변 시간' }));
    expect(screen.getByRole('button', { name: '답변 시간' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    await user.keyboard('{Escape}');
    expect(screen.getByRole('button', { name: '토론 메뉴' })).toHaveFocus();
  });
  it('속기록 피쳐 플래그가 없는 회원에게 메뉴 항목을 숨긴다', async () => {
    server.use(
      http.get(`${ApiUrl.member}/feature-flags`, () =>
        HttpResponse.json({ featureFlags: [] }),
      ),
    );
    const user = userEvent.setup();
    renderTimerPage();
    await user.click(await screen.findByRole('button', { name: '토론 메뉴' }));
    expect(
      screen.queryByRole('listitem', { name: /속기록/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: '속기록' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('region', { name: '속기록' }),
    ).not.toBeInTheDocument();
  });
});

describe('타이머 종료·로그아웃 화면 연결', () => {
  beforeEach(() => {
    localStorage.clear();
    setTimerControlLayoutForTest('CLASSIC');
    sessionStorage.clear();
    localStorage.setItem('isVisited', 'true');
  });
  it('게스트 종료 안내를 취소해도 주 타이머는 정지를 유지한다', async () => {
    sessionStorage.setItem(
      'DebateTableData',
      JSON.stringify({
        id: -1,
        info: {
          name: '게스트',
          agenda: '주제',
          prosTeamName: '찬성',
          consTeamName: '반대',
        },
        table: [
          {
            boxType: 'NORMAL',
            stance: 'PROS',
            speechType: '입론',
            speaker: null,
            bell: null,
            time: 60,
            timePerTeam: null,
            timePerSpeaking: null,
          },
        ],
      }),
    );
    const user = userEvent.setup();
    renderTimerPage('guest');
    await user.click(await screen.findByRole('button', { name: '재생' }));
    expect(
      screen.getByRole('button', { name: '일시정지' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '토론 종료' }));
    await screen.findByRole('dialog');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '재생' })).toBeInTheDocument();
  });
  it('로그아웃 취소는 실행을 유지하고 실패 확인 후에는 인증과 중단 상태를 유지한다', async () => {
    localStorage.setItem('accessToken', 'member');
    localStorage.setItem('memberId', '1');
    let logoutRequests = 0;
    server.use(
      http.post(`${ApiUrl.member}/logout`, () => {
        logoutRequests += 1;
        return new HttpResponse(null, { status: 500 });
      }),
    );
    const user = userEvent.setup();
    renderTimerPage();
    await screen.findAllByRole('button', { name: '재생' });
    fireEvent.keyDown(window, { code: 'Space' });
    await screen.findByRole('button', { name: '일시정지' });
    await user.click(screen.getByRole('button', { name: '설정' }));
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: '로그아웃',
      }),
    );
    await user.click(
      within(screen.getByRole('alertdialog')).getByRole('button', {
        name: '취소',
      }),
    );
    expect(
      screen.getByRole('button', { name: '일시정지' }),
    ).toBeInTheDocument();
    expect(logoutRequests).toBe(0);
    await user.click(screen.getByRole('button', { name: '설정' }));
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: '로그아웃',
      }),
    );
    await user.click(
      within(screen.getByRole('alertdialog')).getByRole('button', {
        name: '로그아웃',
      }),
    );
    await screen.findByRole('alert');
    expect(logoutRequests).toBe(1);
    expect(localStorage.getItem('accessToken')).toBe('member');
    expect(
      screen.queryByRole('button', { name: '일시정지' }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '토론 메뉴' })).toBeDisabled();
  });
});

describe('작전 시간 모달 연결', () => {
  const GUEST_TABLE = {
    id: -1,
    info: {
      name: '게스트',
      agenda: '주제',
      prosTeamName: '찬성',
      consTeamName: '반대',
    },
    table: [
      {
        boxType: 'NORMAL',
        stance: 'PROS',
        speechType: '입론',
        speaker: null,
        bell: null,
        time: 60,
        timePerTeam: null,
        timePerSpeaking: null,
      },
    ],
  };

  beforeEach(() => {
    localStorage.clear();
    setTimerControlLayoutForTest('CLASSIC');
    sessionStorage.clear();
    localStorage.setItem('isVisited', 'true');
    sessionStorage.setItem('DebateTableData', JSON.stringify(GUEST_TABLE));
  });

  it('작전 시간 사용 버튼으로 모달을 열면 주 타이머를 멈추고 팀 기록을 시간표별로 저장한다', async () => {
    const user = userEvent.setup();
    renderTimerPage('guest');

    await user.click(await screen.findByRole('button', { name: '재생' }));
    await user.click(screen.getByRole('button', { name: '작전 시간 사용' }));

    const dialog = await screen.findByRole('dialog', { name: '작전 시간' });
    expect(screen.getByRole('button', { name: '재생' })).toBeInTheDocument();

    await user.click(
      within(dialog).getByRole('button', { name: '찬성 팀 작전 시간 선택' }),
    );
    await user.click(within(dialog).getByRole('button', { name: '+30초' }));
    await user.click(
      within(dialog).getByRole('button', { name: '작전 시간 재생' }),
    );

    expect(
      within(dialog).getByRole('button', {
        name: '찬성 팀 사용 횟수 1회 수정',
      }),
    ).toBeInTheDocument();
    expect(
      JSON.parse(localStorage.getItem('TimeoutUsage:guest') ?? '{}'),
    ).toEqual({
      PROS: { count: 1, seconds: 0 },
      CONS: { count: 0, seconds: 0 },
    });

    await user.click(
      within(dialog).getByRole('button', { name: '작전 시간 닫기' }),
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    // 모달을 닫으면 연 버튼으로 포커스를 돌려줌
    expect(
      screen.getByRole('button', { name: '작전 시간 사용' }),
    ).toHaveFocus();
  });

  it('답변 시간을 시작하면 원형 타이머 우상단 게이지로 표시하고 같은 자리 버튼으로 정지한다', async () => {
    const user = userEvent.setup();
    renderTimerPage('guest');

    await user.click(await screen.findByRole('button', { name: '재생' }));
    await user.click(
      screen.getByRole('button', { name: '답변시간 타이머 시작' }),
    );

    expect(
      screen.getByRole('button', { name: /^답변 시간 \d+초$/ }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '답변 시간 정지' }));
    expect(
      screen.getByRole('button', { name: /^답변 시간 \d+초 정지됨$/ }),
    ).toBeInTheDocument();
  });

  it('새로고침처럼 화면을 다시 열어도 저장된 팀 기록을 이어서 보여준다', async () => {
    localStorage.setItem(
      'TimeoutUsage:guest',
      JSON.stringify({
        PROS: { count: 0, seconds: 0 },
        CONS: { count: 3, seconds: 125 },
      }),
    );
    const user = userEvent.setup();
    renderTimerPage('guest');

    await user.click(
      await screen.findByRole('button', { name: '작전 시간 사용' }),
    );

    expect(
      await screen.findByRole('button', { name: '반대 팀 사용 횟수 3회 수정' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', {
        name: '반대 팀 누적 사용 시간 2분 5초 수정',
      }),
    ).toBeInTheDocument();
  });
});

describe('DOCK 레이아웃 연결', () => {
  const DOCK_TABLE = {
    id: -1,
    info: {
      name: '게스트',
      agenda: '주제',
      prosTeamName: '찬성',
      consTeamName: '반대',
    },
    table: [
      {
        boxType: 'NORMAL',
        stance: 'PROS',
        speechType: '입론',
        speaker: null,
        bell: null,
        time: 60,
        timePerTeam: null,
        timePerSpeaking: null,
      },
      {
        boxType: 'TIME_BASED',
        stance: 'NEUTRAL',
        speechType: '자유토론',
        speaker: null,
        bell: null,
        time: null,
        timePerTeam: 120,
        timePerSpeaking: 60,
      },
    ],
  };

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    setTimerControlLayoutForTest('DOCK');
    localStorage.setItem('isVisited', 'true');
    sessionStorage.setItem('DebateTableData', JSON.stringify(DOCK_TABLE));
  });

  it('본문 조작부 대신 하단 도크로 재생·작전 시간·답변 시간·차례 이동을 조작한다', async () => {
    const user = userEvent.setup();
    renderTimerPage('guest');

    const dock = await screen.findByRole('region', {
      name: '일반 타이머 조작부',
    });
    expect(
      screen.queryByRole('button', { name: '답변시간 타이머 시작' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: '작전 시간 사용' }),
    ).not.toBeInTheDocument();

    await user.click(within(dock).getByRole('button', { name: '재생' }));
    await user.click(
      within(dock).getByRole('button', { name: '답변 시간 타이머' }),
    );
    expect(
      screen.getByRole('button', { name: /^답변 시간 \d+초$/ }),
    ).toBeInTheDocument();

    await user.click(within(dock).getByRole('button', { name: '작전 시간' }));
    expect(
      await screen.findByRole('dialog', { name: '작전 시간' }),
    ).toBeInTheDocument();
    expect(
      within(dock).getByRole('button', { name: '재생' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '작전 시간 닫기' }));

    await user.click(within(dock).getByRole('button', { name: '다음 차례' }));
    expect(
      await screen.findByRole('region', { name: '자유토론 타이머 조작부' }),
    ).toBeInTheDocument();
  });

  it('도크 버튼이나 답변 시간 게이지를 마우스로 누른 뒤 Space를 누르면 누른 버튼이 아니라 주 타이머를 멈춘다', async () => {
    const user = userEvent.setup();
    renderTimerPage('guest');

    const dock = await screen.findByRole('region', {
      name: '일반 타이머 조작부',
    });
    await user.click(within(dock).getByRole('button', { name: '재생' }));
    await user.click(
      within(dock).getByRole('button', { name: '답변 시간 타이머' }),
    );
    await user.keyboard(' ');
    expect(
      within(dock).getByRole('button', { name: '재생' }),
    ).toBeInTheDocument();

    await user.click(within(dock).getByRole('button', { name: '재생' }));
    await user.click(
      within(dock).getByRole('button', { name: '답변 시간 타이머' }),
    );
    await user.click(screen.getByRole('button', { name: /^답변 시간 \d+초$/ }));
    await user.keyboard(' ');
    expect(
      within(dock).getByRole('button', { name: '재생' }),
    ).toBeInTheDocument();
  });

  it('자동 숨김으로 도크가 숨으면 도크 버튼을 키보드로도 조작할 수 없게 하고 안에 있던 포커스를 뺀다', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    localStorage.setItem('guest-settings-timer-control-auto-hide', 'true');
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderTimerPage('guest');

    const dock = await screen.findByRole('region', {
      name: '일반 타이머 조작부',
    });
    const playButton = within(dock).getByRole('button', { name: '재생' });
    await user.click(playButton);
    await user.unhover(playButton);
    within(dock).getByRole('button', { name: '다음 차례' }).focus();

    act(() => {
      vi.advanceTimersByTime(5100);
    });

    const dockWrapper = screen.getByTestId('timer-dock');
    expect(dockWrapper).toHaveAttribute('data-hidden', 'true');
    expect(dockWrapper).toHaveAttribute('inert');
    expect(dockWrapper).not.toContainElement(
      document.activeElement as HTMLElement,
    );
    vi.useRealTimers();
  });

  it('자유토론은 본문 ENTER 버튼 없이 도크의 진영 전환으로 발언권을 넘기고 마지막 차례에 토론 종료를 둔다', async () => {
    const user = userEvent.setup();
    renderTimerPage('guest');

    const normalDock = await screen.findByRole('region', {
      name: '일반 타이머 조작부',
    });
    await user.click(
      within(normalDock).getByRole('button', { name: '다음 차례' }),
    );
    const dock = await screen.findByRole('region', {
      name: '자유토론 타이머 조작부',
    });
    expect(screen.queryByText('ENTER')).not.toBeInTheDocument();
    expect(
      within(dock).getByRole('button', { name: '반대 타이머 재생' }),
    ).toBeDisabled();

    await user.click(within(dock).getByRole('button', { name: '진영 전환' }));
    expect(
      within(dock).getByRole('button', { name: '반대 타이머 재생' }),
    ).toBeEnabled();
    expect(
      within(dock).getByRole('button', { name: '토론 종료' }),
    ).toBeInTheDocument();
  });
});
