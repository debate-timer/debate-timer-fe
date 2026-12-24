import GlobalSettingsProvider from '../../components/GlobalSettingsProvider/GlobalSettingsProvider';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { GlobalPortal } from '../../util/GlobalPortal';
import TableCompositionPage from './TableCompositionPage';

// ------------------
// 테스트 래퍼 (TestWrapper)
// ------------------
function TestWrapper({
  children,
  initialEntries = ['/composition?mode=add'],
}: {
  children: React.ReactNode;
  initialEntries?: string[];
}) {
  const queryClient = new QueryClient();
  return (
    <QueryClientProvider client={queryClient}>
      <GlobalSettingsProvider>
        <GlobalPortal.Provider>
          <MemoryRouter initialEntries={initialEntries}>
            <Routes>
              {/* TableComposition 테스트 경로 */}
              <Route path="/composition" element={children} />

              {/* 실제로 이동하고 싶은 /overview 경로 - 테스트용 컴포넌트 */}
              <Route
                path="/:lang/overview/customize/1"
                element={<h1 data-testid="overview-page">Overview Page</h1>}
              />
              <Route
                path="/overview/customize/1"
                element={<h1 data-testid="overview-page">Overview Page</h1>}
              />
            </Routes>
          </MemoryRouter>
        </GlobalPortal.Provider>
      </GlobalSettingsProvider>
    </QueryClientProvider>
  );
}

vi.mock('../../components/TimeBox/TimeBox', () => {
  const DebatePanel = ({ children }: { children: React.ReactNode }) => (
    <div data-testid="timebox">{children}</div>
  );

  return {
    default: DebatePanel,
  };
});

/**
 * # Test list
 * - (add) Cration flow
 * - (edit) Modification flow
 */

describe('TableComposition', () => {
  it('작성 화면의 문서 이탈을 경고하고 언마운트 시 해제한다', () => {
    const { unmount } = render(
      <TestWrapper>
        <TableCompositionPage />
      </TestWrapper>,
    );
    const event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    unmount();
    const afterLeave = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(afterLeave);
    expect(afterLeave.defaultPrevented).toBe(false);
  });
  beforeEach(() => {
    // 세션스토리지 초기화 등 필요한 작업
    sessionStorage.clear();
  });

  it('Creation flow and timebox functionality test', async () => {
    render(
      <TestWrapper initialEntries={['/composition?mode=add']}>
        <TableCompositionPage />
      </TestWrapper>,
    );

    // Check header title is exist to verify whether TablenameAndType is correctly rendered
    expect(
      await screen.findByRole('heading', { name: '토론 정보를 설정해주세요' }),
    ).toBeInTheDocument();

    // Go to next step - TimeBoxStep
    expect(screen.getAllByRole('banner')).toHaveLength(1);
    await userEvent.click(await screen.findByRole('button', { name: '다음' }));
    expect(
      await screen.findByRole('heading', { name: '주제 없음' }),
    ).toBeInTheDocument();

    // Check whether finish button is disabled
    expect(screen.getAllByRole('banner')).toHaveLength(1);
    const finishButton = await screen.findByRole('button', {
      name: '추가하기',
    });
    expect(finishButton).toBeDisabled();

    // Add a new timebox
    await userEvent.click(
      await screen.findByRole('button', { name: '타이머 추가' }),
    );
    await userEvent.click(
      await screen.findByRole('button', { name: '설정 완료' }),
    );
    expect(await screen.findByTestId('timebox')).toBeInTheDocument();

    // Finish creation flow
    const enabledFinishButton = await screen.findByRole('button', {
      name: '추가하기',
    });
    await waitFor(() => expect(enabledFinishButton).toBeEnabled());
    await userEvent.click(enabledFinishButton);
    expect(await screen.findByTestId('overview-page')).toBeInTheDocument();
  });

  it('Modification flow test', async () => {
    render(
      <TestWrapper
        initialEntries={['/composition?mode=edit&tableId=1&mode=CUSTOMIZE']}
      >
        <TableCompositionPage />
      </TestWrapper>,
    );

    // Check whether user sees TimeBoxStep not TableNameAndType
    expect(
      await screen.findByRole('button', { name: '토론 정보 수정하기' }),
    ).toBeInTheDocument();

    // Check whether timeboxes are correctly displayed
    const timeboxItems = await screen.findAllByTestId('timebox');
    expect(timeboxItems.length).toBeGreaterThan(0);

    // Check whether table info change button works well
    await userEvent.click(
      await screen.findByRole('button', { name: '토론 정보 수정하기' }),
    );
    expect(
      await screen.findByRole('heading', {
        name: '토론 정보를 수정해주세요',
      }),
    ).toBeInTheDocument();
  });

  it('게스트 세션 없이 조회할 수 없는 ID로 수정 화면에 들어오면 오류 화면을 보여준다', async () => {
    render(
      <TestWrapper
        initialEntries={['/composition?mode=edit&tableId=0&type=CUSTOMIZE']}
      >
        <TableCompositionPage />
      </TestWrapper>,
    );

    expect(
      await screen.findByRole('button', { name: '다시 시도하기' }),
    ).toBeInTheDocument();
  });
});
