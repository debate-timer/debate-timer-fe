import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { ReactNode } from 'react';
import { http, HttpResponse } from 'msw';
import { server } from '../../mocks/server';
import { ApiUrl } from '../../apis/endpoints';
import { GetDebateTableResponseType } from '../../apis/responses/debateTable';
import {
  deleteSessionCustomizeTableData,
  getSessionCustomizeTableData,
  setSessionCustomizeTableData,
} from '../../util/sessionStorage';
import { useGetDebateTableData } from './useGetDebateTableData';

const mockDebateTable: GetDebateTableResponseType = {
  id: 302,
  info: {
    name: '회원 토론 테이블',
    agenda: '토론 주제',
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

function createWrapper(queryClient: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
  };
}

function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });
}

function trackTableRequests() {
  const requestedIds: string[] = [];
  server.use(
    http.get(`${ApiUrl.customize}/:tableId`, ({ params }) => {
      requestedIds.push(String(params.tableId));
      return HttpResponse.json(mockDebateTable);
    }),
  );
  return requestedIds;
}

describe('useGetDebateTableData', () => {
  afterEach(() => {
    sessionStorage.clear();
  });

  test('게스트 세션이 없고 tableId가 NaN이면 서버에 조회하지 않는다', async () => {
    const requestedIds = trackTableRequests();

    const { result } = renderHook(() => useGetDebateTableData(NaN), {
      wrapper: createWrapper(createQueryClient()),
    });

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });

    expect(requestedIds).toEqual([]);
    expect(result.current.fetchStatus).toBe('idle');
  });

  test('게스트 세션이 있으면 tableId가 NaN이어도 세션 데이터를 반환한다', async () => {
    const requestedIds = trackTableRequests();
    setSessionCustomizeTableData(mockDebateTable);

    const { result } = renderHook(() => useGetDebateTableData(NaN), {
      wrapper: createWrapper(createQueryClient()),
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(result.current.data).toEqual(getSessionCustomizeTableData());
    expect(requestedIds).toEqual([]);
  });

  test('렌더 뒤 게스트 세션이 비면 다시 조회할 때 서버에 요청하지 않고 실패한다', async () => {
    const requestedIds = trackTableRequests();
    setSessionCustomizeTableData(mockDebateTable);

    const { result } = renderHook(() => useGetDebateTableData(NaN), {
      wrapper: createWrapper(createQueryClient()),
    });
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    deleteSessionCustomizeTableData();
    await act(async () => {
      await result.current.refetch();
    });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });
    expect(result.current.error).toEqual(new Error('INVALID_TABLE_ID'));
    expect(requestedIds).toEqual([]);
  });

  test('유효한 숫자 ID는 서버에서 조회한다', async () => {
    const requestedIds = trackTableRequests();

    const { result } = renderHook(() => useGetDebateTableData(302), {
      wrapper: createWrapper(createQueryClient()),
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(result.current.data).toEqual(mockDebateTable);
    expect(requestedIds).toEqual(['302']);
  });
});
