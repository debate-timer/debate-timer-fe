export type TeamSelectionTableId = number | 'guest';

interface StoredTeamSelectionOrigin {
  tableId: TeamSelectionTableId;
  timestamp: number;
}

/** 팀 선정 완료 이력을 세션 스토리지에 저장할 때 사용하는 키다. */
const STORAGE_KEY = 'analytics_team_selection_origin';
/** 저장된 팀 선정 완료 이력을 유효하다고 보는 최대 유지 시간이다(30분). */
const EXPIRY_MS = 30 * 60 * 1000;
/** 기기 시계 보정이나 테스트 타이머 오차로 인한 짧은 미래 시각 허용 범위다(1분). */
const FUTURE_SKEW_TOLERANCE_MS = 60 * 1000;

function isValidTableId(value: unknown): value is TeamSelectionTableId {
  return (
    value === 'guest' || (typeof value === 'number' && Number.isFinite(value))
  );
}

function isStoredTeamSelectionOrigin(
  value: unknown,
): value is StoredTeamSelectionOrigin {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  if (!('tableId' in value) || !('timestamp' in value)) {
    return false;
  }
  return (
    isValidTableId(value.tableId) &&
    typeof value.timestamp === 'number' &&
    Number.isFinite(value.timestamp)
  );
}

function readStoredOrigin(): StoredTeamSelectionOrigin | null {
  let raw: string | null = null;

  try {
    raw = sessionStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }

  if (!raw) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isStoredTeamSelectionOrigin(parsed)) {
      removeStorageKey();
      return null;
    }

    const elapsedMs = Date.now() - parsed.timestamp;
    if (elapsedMs < -FUTURE_SKEW_TOLERANCE_MS || elapsedMs > EXPIRY_MS) {
      removeStorageKey();
      return null;
    }

    return parsed;
  } catch {
    removeStorageKey();
    return null;
  }
}

function removeStorageKey(): void {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // 저장소 차단 환경에서는 무시한다.
  }
}

/**
 * 팀 선정(동전 던지기) 완료 이력을 세션 스토리지에 저장한다.
 * 유효하지 않은 `tableId`는 저장하지 않으며, 저장소 접근이 차단된 환경에서는 예외를 전파하지 않는다.
 */
export function setTeamSelectionOrigin(tableId: TeamSelectionTableId): void {
  if (!isValidTableId(tableId)) {
    return;
  }

  const stored: StoredTeamSelectionOrigin = {
    tableId,
    timestamp: Date.now(),
  };

  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
  } catch {
    // 저장소 차단 환경에서는 메모리 ref 폴백만 사용한다.
  }
}

/**
 * 지정한 `tableId`에 유효한 팀 선정 완료 이력이 있는지 확인한다.
 * 만료·미래 시각·손상된 저장값은 정리한 뒤 `false`를 반환한다.
 */
export function hasTeamSelectionOrigin(tableId: TeamSelectionTableId): boolean {
  if (!isValidTableId(tableId)) {
    return false;
  }

  const stored = readStoredOrigin();
  if (!stored) {
    return false;
  }

  return stored.tableId === tableId;
}

/**
 * 세션 스토리지에 남아 있는 팀 선정 완료 이력을 삭제한다.
 * `expectedTableId`를 전달하면 해당 `tableId`와 일치할 때만 삭제해 다른 시간표의 이력을 보존한다.
 */
export function clearTeamSelectionOrigin(
  expectedTableId?: TeamSelectionTableId,
): void {
  if (expectedTableId === undefined) {
    removeStorageKey();
    return;
  }

  const stored = readStoredOrigin();
  if (stored && stored.tableId === expectedTableId) {
    removeStorageKey();
  }
}
