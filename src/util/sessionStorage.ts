import {
  GetDebateTableResponseType,
  PostDebateTableResponseType,
} from '../apis/responses/debateTable';
import { DebateTableData } from '../types/type';
import { clearTeamSelectionOrigin } from './analytics/teamSelectionOrigin';

const STORAGE_KEY_PREFIX = 'DebateTableData';

export const getSessionCustomizeTableData = () => {
  const data = sessionStorage.getItem(STORAGE_KEY_PREFIX);
  if (!data) throw new Error('No table data in sessionStorage');
  return JSON.parse(data) as GetDebateTableResponseType;
};

/** 새 게스트 시간표를 저장하면 이전 팀 선정 이력을 지우고, 편집 저장에서는 유지함. */
export function setSessionCustomizeTableData(
  data: DebateTableData | PostDebateTableResponseType,
  mode: 'create' | 'edit' = 'create',
) {
  const storedTable = { id: -1, ...data };
  sessionStorage.setItem(STORAGE_KEY_PREFIX, JSON.stringify(storedTable));
  if (mode === 'create') {
    clearTeamSelectionOrigin('guest');
  }
  return storedTable;
}

export function deleteSessionCustomizeTableData() {
  sessionStorage.removeItem(STORAGE_KEY_PREFIX);
  clearTeamSelectionOrigin('guest');
}

export function isGuestFlow(): boolean {
  return !!sessionStorage.getItem(STORAGE_KEY_PREFIX);
}
