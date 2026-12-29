import { TimerDataPayload } from '../../../apis/sockets/type';
import { TimeBoxInfo } from '../../../types/type';

/** 사회자가 `SYNC`로 알려 준 타임박스의 시간 설정 */
export type SyncedTimeBox = Pick<
  TimeBoxInfo,
  'boxType' | 'time' | 'timePerTeam' | 'timePerSpeaking'
>;

/** 타임박스 순서별로 사회자가 알려 준 시간 설정 */
export type SyncedTimeBoxes = Readonly<Record<number, SyncedTimeBox>>;

function isPositiveNumber(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

/**
 * `SYNC` 페이로드에서 현재 타임박스의 시간 설정을 꺼냅니다.
 * 시간 설정을 보내지 않는 이전 버전 사회자이거나 값이 유효하지 않으면 `null`을 반환합니다.
 */
export function getSyncedTimeBox(data: TimerDataPayload): SyncedTimeBox | null {
  if (data.timerType === 'NORMAL') {
    return isPositiveNumber(data.time)
      ? {
          boxType: 'NORMAL',
          time: data.time,
          timePerTeam: null,
          timePerSpeaking: null,
        }
      : null;
  }

  if (!isPositiveNumber(data.timePerTeam)) {
    return null;
  }

  const timePerSpeaking = data.timePerSpeaking ?? null;
  if (timePerSpeaking !== null && !isPositiveNumber(timePerSpeaking)) {
    return null;
  }

  return {
    boxType: 'TIME_BASED',
    time: null,
    timePerTeam: data.timePerTeam,
    timePerSpeaking,
  };
}

/**
 * 청중이 처음 불러온 시간표에 사회자가 알려 준 시간 설정을 덮어씁니다.
 * 청중 시간표에 없는 순서는 발언 정보를 알 수 없으므로 덮어쓰지 않습니다.
 */
export function applySyncedTimeBoxes(
  table: TimeBoxInfo[] | undefined,
  syncedTimeBoxes: SyncedTimeBoxes,
): TimeBoxInfo[] | undefined {
  if (!table || Object.keys(syncedTimeBoxes).length === 0) {
    return table;
  }

  return table.map((timeBox, sequence) => {
    const syncedTimeBox = syncedTimeBoxes[sequence];
    return syncedTimeBox ? { ...timeBox, ...syncedTimeBox } : timeBox;
  });
}
