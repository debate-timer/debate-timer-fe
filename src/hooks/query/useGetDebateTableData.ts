import { useQuery } from '@tanstack/react-query';
import { getRepository } from '../../repositories/DebateTableRepository';
import { GetDebateTableResponseType } from '../../apis/responses/debateTable';
import { isGuestFlow } from '../../util/sessionStorage';

function isValidTableId(tableId: number) {
  return Number.isInteger(tableId) && tableId > 0;
}

/** 게스트 흐름이거나 회원 테이블의 유효한 ID일 때만 테이블을 조회할 수 있음 */
export function canFetchDebateTable(tableId: number) {
  return isGuestFlow() || isValidTableId(tableId);
}

export function useGetDebateTableData(tableId: number, enabled?: boolean) {
  return useQuery<GetDebateTableResponseType>({
    queryKey: ['DebateTableData', tableId],
    queryFn: async () => {
      // 렌더 이후 게스트 세션이 비어도 잘못된 ID로 서버를 조회하지 않음
      if (!canFetchDebateTable(tableId)) {
        throw new Error('INVALID_TABLE_ID');
      }
      return getRepository().getTable(tableId);
    },
    enabled: (enabled ?? true) && canFetchDebateTable(tableId),
    throwOnError: false,
  });
}
