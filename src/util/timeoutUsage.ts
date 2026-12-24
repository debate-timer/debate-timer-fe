import { TimeBasedStance } from '../types/type';

// 팀별 작전 시간 사용 기록은 한 번의 토론 진행 동안 유지되어야 하므로
// 새로고침·차례 이동을 견디도록 시간표(라우트 ID)별 localStorage에 둔다.
// 시간표 개요에서 토론을 새로 시작하면 지운다.
const STORAGE_KEY_PREFIX = 'TimeoutUsage:';
const TIMEOUT_TEAMS: readonly TimeBasedStance[] = ['PROS', 'CONS'];

/** 한 팀의 작전 시간 사용 기록 */
export interface TimeoutTeamUsage {
  /** 사용 횟수 */
  count: number;
  /** 누적 사용 시간(초) */
  seconds: number;
}

/** 찬성·반대 팀별 작전 시간 사용 기록 */
export type TimeoutUsage = Record<TimeBasedStance, TimeoutTeamUsage>;

export function createEmptyTimeoutUsage(): TimeoutUsage {
  return {
    PROS: { count: 0, seconds: 0 },
    CONS: { count: 0, seconds: 0 },
  };
}

function storageKey(tableKey: string): string {
  return `${STORAGE_KEY_PREFIX}${tableKey}`;
}

function toNonNegativeInteger(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    return 0;
  }

  return Math.floor(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** 신뢰할 수 없는 저장값을 팀별 0 이상의 정수 기록으로 정규화함. 형태가 다르면 빈 기록을 반환함. */
export function parseTimeoutUsage(raw: unknown): TimeoutUsage {
  if (!isRecord(raw) || !TIMEOUT_TEAMS.every((team) => isRecord(raw[team]))) {
    return createEmptyTimeoutUsage();
  }

  const teamUsage = (team: TimeBasedStance): TimeoutTeamUsage => {
    const value = raw[team] as Record<string, unknown>;
    return {
      count: toNonNegativeInteger(value.count),
      seconds: toNonNegativeInteger(value.seconds),
    };
  };

  return { PROS: teamUsage('PROS'), CONS: teamUsage('CONS') };
}

/** 시간표의 작전 시간 사용 기록을 조회함. 저장값이 없거나 읽을 수 없으면 빈 기록을 반환함. */
export function getTimeoutUsage(tableKey: string): TimeoutUsage {
  try {
    const raw = localStorage.getItem(storageKey(tableKey));
    return raw === null
      ? createEmptyTimeoutUsage()
      : parseTimeoutUsage(JSON.parse(raw));
  } catch {
    return createEmptyTimeoutUsage();
  }
}

/** 시간표의 작전 시간 사용 기록을 저장함. 저장소 접근이 막혀 있으면 무시함. */
export function setTimeoutUsage(tableKey: string, usage: TimeoutUsage): void {
  try {
    localStorage.setItem(storageKey(tableKey), JSON.stringify(usage));
  } catch {
    // 저장에 실패해도 화면의 현재 기록은 유지한다.
  }
}

/** 시간표의 작전 시간 사용 기록을 지움. 저장소 접근이 막혀 있으면 무시함. */
export function clearTimeoutUsage(tableKey: string): void {
  try {
    localStorage.removeItem(storageKey(tableKey));
  } catch {
    // 지우지 못해도 다음 토론 화면은 저장값을 다시 정규화해 읽는다.
  }
}
