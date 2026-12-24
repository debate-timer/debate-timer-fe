import { http, HttpResponse } from 'msw';
import { server } from '../../mocks/server';
import { ApiUrl } from '../../apis/endpoints';
import { setAccessToken, setMemberId } from '../../util/accessToken';
import {
  render,
  screen,
  cleanup,
  fireEvent,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import SettingsModal from './SettingsModal';
import GlobalSettingsProvider from '../GlobalSettingsProvider/GlobalSettingsProvider';
import { GlobalPortal } from '../../util/GlobalPortal';

const { mockInquiryLinks } = vi.hoisted(() => ({
  mockInquiryLinks: [
    { label: '문의하기', url: 'https://example.com/inquiry' },
    { label: '서비스 개선 의견', url: 'https://example.com/feedback' },
  ] as Array<{ label: string; url: string }>,
}));

vi.mock('../../constants/urls', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../constants/urls')>();
  return {
    ...actual,
    get INQUIRY_LINKS() {
      return mockInquiryLinks;
    },
  };
});
function renderSettings(path = '/home', onLogout?: () => Promise<void>) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <GlobalSettingsProvider>
        <GlobalPortal.Provider>
          <MemoryRouter initialEntries={[path]}>
            <SettingsModal onLogout={onLogout} />
          </MemoryRouter>
        </GlobalPortal.Provider>
      </GlobalSettingsProvider>
    </QueryClientProvider>,
  );
}
afterEach(() => {
  cleanup();
  localStorage.clear();
});
describe('설정 모달', () => {
  it('닫으면 초점을 진입점에 돌려준다', async () => {
    const user = userEvent.setup();
    renderSettings();
    const trigger = screen.getByRole('button', { name: '설정' });
    await user.click(trigger);
    expect(screen.getByRole('dialog')).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });
  it('드롭다운 메뉴로 언어를 변경할 수 있고 열린 상태에서 Escape는 드롭다운만 닫는다', async () => {
    const user = userEvent.setup();
    renderSettings();
    await user.click(screen.getByRole('button', { name: '설정' }));

    const languageTrigger = screen.getByRole('button', {
      name: /언어 선택/,
    });
    await user.click(languageTrigger);

    const listbox = screen.getByRole('listbox');
    expect(listbox).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(languageTrigger).toHaveFocus();

    await user.click(languageTrigger);
    await user.click(screen.getByRole('option', { name: 'English' }));
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(languageTrigger).toHaveAttribute(
      'aria-label',
      expect.stringContaining('English'),
    );
  });
  it('닫기 버튼은 텍스트 기호 대신 아이콘과 충분한 조작 영역을 사용한다', async () => {
    const user = userEvent.setup();
    renderSettings();
    await user.click(screen.getByRole('button', { name: '설정' }));
    const closeButton = screen.getByRole('button', { name: '모달 닫기' });
    expect(closeButton).toHaveAttribute('type', 'button');
    expect(closeButton).not.toHaveTextContent('×');
    expect(closeButton.querySelector('svg')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
  });
  it('문의 링크는 밑줄 대신 외부 링크 아이콘을 함께 표시한다', async () => {
    const user = userEvent.setup();
    renderSettings();
    await user.click(screen.getByRole('button', { name: '설정' }));
    const links = screen.getAllByRole('link');
    expect(links.length).toBeGreaterThan(0);
    links.forEach((link) => {
      expect(link).not.toHaveClass('underline');
      expect(link).toHaveAttribute('target', '_blank');
      expect(link.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    });
  });
  it('음량 변경을 닫을 때 저장하고 다시 열어 유지한다', async () => {
    const user = userEvent.setup();
    renderSettings();
    await user.click(screen.getByRole('button', { name: '설정' }));
    const range = screen.getByRole('slider');
    fireEvent.change(range, { target: { value: '8' } });
    await user.click(screen.getByRole('button', { name: '모달 닫기' }));
    await user.click(screen.getByRole('button', { name: '설정' }));
    expect(screen.getByRole('slider')).toHaveValue('8');
  });
  it.each([
    '/table/customize/1',
    '/table/customize/1/end/feedback',
    '/table/customize/1/end/vote/2',
  ])('타이머 화면 %s에도 설정 진입점을 연결한다', (path) => {
    renderSettings(path);
    expect(screen.getByRole('button', { name: '설정' })).toBeInTheDocument();
  });
  it('타이머 조작부를 도크와 기존 배치 중에서 고르고, 도크일 때만 자동 숨기기를 켜고 끌 수 있다', async () => {
    const user = userEvent.setup();
    renderSettings();
    await user.click(screen.getByRole('button', { name: '설정' }));

    const autoHide = screen.getByRole('button', { name: '도크 자동 숨기기' });
    expect(autoHide).toHaveAttribute('aria-pressed', 'false');
    await user.click(autoHide);
    expect(autoHide).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByRole('button', { name: /타이머 조작부/ }));
    await user.click(screen.getByRole('option', { name: '기존 배치' }));
    expect(
      screen.queryByRole('button', { name: '도크 자동 숨기기' }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '모달 닫기' }));
    await user.click(screen.getByRole('button', { name: '설정' }));
    expect(
      screen.getByRole('button', { name: /타이머 조작부/ }),
    ).toHaveTextContent('기존 배치');
  });
});

it('조회·저장 실패에도 설정 상태와 재시도 버튼을 표시하지 않는다', async () => {
  setAccessToken('a');
  setMemberId(1);
  server.use(
    http.get(
      `${ApiUrl.member}/settings`,
      () => new HttpResponse(null, { status: 500 }),
    ),
    http.patch(
      `${ApiUrl.member}/settings`,
      () => new HttpResponse(null, { status: 500 }),
    ),
  );
  const user = userEvent.setup();
  renderSettings();
  await user.click(screen.getByRole('button', { name: '설정' }));
  fireEvent.change(screen.getByRole('slider'), { target: { value: '8' } });
  fireEvent.pointerUp(screen.getByRole('slider'));
  await waitFor(() => expect(screen.getByRole('slider')).toHaveValue('8'));
  expect(
    screen.queryByText(
      /설정을 불러오|설정.*저장.*(실패|중|되었습니다)|현재 탭에만/,
    ),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: /재시도/ }),
  ).not.toBeInTheDocument();
});
it.each([false, true])(
  '로그아웃 저장 책임은 일반 흐름과 위임 콜백으로 구분한다 (위임: %s)',
  async (isDelegated) => {
    setAccessToken('a');
    setMemberId(1);
    let release!: () => void;
    const blocked = new Promise<void>((resolve) => {
      release = resolve;
    });
    const bodies: unknown[] = [];
    server.use(
      http.patch(`${ApiUrl.member}/settings`, async ({ request }) => {
        bodies.push(await request.json());
        await blocked;
        return HttpResponse.json({
          language: null,
          volume: 0.9,
          timerControl: { layout: 'DOCK', autoHide: false, hideDelay: 3 },
        });
      }),
    );
    const onLogout = isDelegated
      ? vi.fn().mockResolvedValue(undefined)
      : undefined;
    server.use(
      http.post(
        `${ApiUrl.member}/logout`,
        () => new HttpResponse(null, { status: 204 }),
      ),
    );
    const user = userEvent.setup();
    renderSettings('/home', onLogout);
    try {
      await user.click(screen.getByRole('button', { name: '설정' }));
      fireEvent.change(screen.getByRole('slider'), { target: { value: '7' } });
      fireEvent.pointerUp(screen.getByRole('slider'));
      await waitFor(() => expect(bodies).toHaveLength(1));
      fireEvent.change(screen.getByRole('slider'), { target: { value: '9' } });
      await user.click(screen.getByRole('button', { name: '로그아웃' }));
      if (onLogout) {
        expect(onLogout).toHaveBeenCalledTimes(1);
        expect(bodies).toHaveLength(1);
      } else {
        await waitFor(() => expect(bodies).toHaveLength(2));
        expect(bodies[1]).toEqual({ volume: 0.9 });
      }
      expect(
        screen.queryByText('저장하지 않은 변경을 버리고 로그아웃할까요?'),
      ).not.toBeInTheDocument();
    } finally {
      release();
    }
  },
);
