import GlobalSettingsProvider from '../../components/GlobalSettingsProvider/GlobalSettingsProvider';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { GlobalPortal } from '../../util/GlobalPortal';
import { SAMPLE_TABLE_DATA } from '../../constants/sample_table';
import { setSessionCustomizeTableData } from '../../util/sessionStorage';
import TableOverviewPage from './TableOverviewPage';

const STORED_USAGE = JSON.stringify({
  PROS: { count: 2, seconds: 80 },
  CONS: { count: 1, seconds: 30 },
});

function renderOverview(id: string) {
  const router = createMemoryRouter(
    [
      { path: '/overview/:type/:id', element: <TableOverviewPage /> },
      { path: '/table/customize/:id', element: <div>TIMER</div> },
    ],
    { initialEntries: [`/overview/customize/${id}`] },
  );

  render(
    <QueryClientProvider client={new QueryClient()}>
      <GlobalSettingsProvider>
        <GlobalPortal.Provider>
          <RouterProvider router={router} />
        </GlobalPortal.Provider>
      </GlobalSettingsProvider>
    </QueryClientProvider>,
  );

  return router;
}

describe('시간표 개요에서 토론 시작', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
  });

  it('비회원 시간표로 토론하기를 누르면 그 시간표의 작전 시간 사용 기록만 초기화한다', async () => {
    const user = userEvent.setup();
    setSessionCustomizeTableData(SAMPLE_TABLE_DATA);
    localStorage.setItem('TimeoutUsage:guest', STORED_USAGE);
    localStorage.setItem('TimeoutUsage:5', STORED_USAGE);
    renderOverview('guest');

    await user.click(await screen.findByRole('button', { name: '토론하기' }));

    expect(await screen.findByText('TIMER')).toBeInTheDocument();
    expect(localStorage.getItem('TimeoutUsage:guest')).toBeNull();
    expect(localStorage.getItem('TimeoutUsage:5')).toBe(STORED_USAGE);
  });

  it('회원 시간표로 토론하기를 누르면 그 시간표의 작전 시간 사용 기록을 초기화한다', async () => {
    const user = userEvent.setup();
    localStorage.setItem('TimeoutUsage:1', STORED_USAGE);
    renderOverview('1');

    const startButton = await screen.findByRole('button', { name: '토론하기' });
    await user.click(startButton);

    expect(localStorage.getItem('TimeoutUsage:1')).toBeNull();
  });
});
