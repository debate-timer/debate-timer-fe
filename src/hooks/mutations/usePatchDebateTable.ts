import { patchDebateTableData } from '../../apis/apis/debateTable';
import { PatchDebateTableResponseType } from '../../apis/responses/debateTable';
import { usePreventDuplicateMutation } from './usePreventDuplicateMutation';

interface PatchDebateTableParams {
  tableId: number;
}

export default function usePatchDebateTable<
  TVariables extends PatchDebateTableParams,
>(onSuccess: (tableId: number, variables: TVariables) => void) {
  return usePreventDuplicateMutation<
    PatchDebateTableResponseType,
    Error,
    TVariables
  >({
    mutationFn: async ({ tableId }) => patchDebateTableData(tableId),
    onSuccess: (response, variables) => {
      onSuccess(response.id, variables);
    },
    onError: (error) => {
      console.error('Error starting customize debate:', error);
    },
  });
}
