import {
  ChairmanNotice,
  NonTimerEventType,
  RecordingJoinPayload,
  ServerEventType,
  SocketEventType,
  TimerEventTypes,
  SocketMessage,
} from './type';

const TIMER_EVENT_TYPES: TimerEventTypes[] = [
  'NEXT',
  'STOP',
  'BEFORE',
  'PLAY',
  'RESET',
  'TEAM_SWITCH',
  'SYNC',
];

const NON_TIMER_EVENT_TYPES: NonTimerEventType[] = [
  'FINISHED',
  'ABORT',
  'ERROR',
];

const SERVER_EVENT_TYPES: ServerEventType[] = ['CHAIRMAN_ABSENT'];

export function isTimerEventType(
  event: SocketEventType,
): event is TimerEventTypes {
  return TIMER_EVENT_TYPES.includes(event as TimerEventTypes);
}

export function isNonTimerEventType(
  event: SocketEventType,
): event is NonTimerEventType {
  return NON_TIMER_EVENT_TYPES.includes(event as NonTimerEventType);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

// 서버는 값이 없는 선택 필드를 null로 채워 보내므로 undefined와 null 모두 허용
function isOptional<T>(
  value: unknown,
  guard: (value: unknown) => value is T,
): boolean {
  return value === undefined || value === null || guard(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

function isRecordingJoinPayload(value: unknown): value is RecordingJoinPayload {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const obj = value as Record<string, unknown>;
  return isNonEmptyString(obj.sessionKey) && isNonEmptyString(obj.joinCode);
}

function isBoolean(value: unknown): value is boolean {
  return typeof value === 'boolean';
}

export function isSocketMessage(value: unknown): value is SocketMessage {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const obj = value as Record<string, unknown>;
  const eventType = obj.eventType as SocketEventType;

  if (
    !isOptional(obj.version, isFiniteNumber) ||
    !isOptional(obj.serverTime, isFiniteNumber)
  ) {
    return false;
  }

  if (isTimerEventType(eventType)) {
    const data = obj.data as Record<string, unknown>;
    if (typeof data !== 'object' || data === null) {
      return false;
    }

    if (data.timerType !== 'NORMAL' && data.timerType !== 'TIME_BASED') {
      return false;
    }

    if (typeof data.sequence !== 'number' || !Number.isFinite(data.sequence)) {
      return false;
    }

    if (
      typeof data.remainingTime !== 'number' ||
      !Number.isFinite(data.remainingTime)
    ) {
      return false;
    }

    if (
      data.currentTeam !== undefined &&
      data.currentTeam !== null &&
      data.currentTeam !== 'PROS' &&
      data.currentTeam !== 'CONS'
    ) {
      return false;
    }

    if (data.timerType === 'TIME_BASED') {
      if (data.currentTeam !== 'PROS' && data.currentTeam !== 'CONS') {
        return false;
      }
    }

    if (
      !isOptional(data.isRunning, isBoolean) ||
      !isOptional(data.prosRemainingTime, isFiniteNumber) ||
      !isOptional(data.consRemainingTime, isFiniteNumber) ||
      !isOptional(data.time, isFiniteNumber) ||
      !isOptional(data.timePerTeam, isFiniteNumber) ||
      !isOptional(data.timePerSpeaking, isFiniteNumber)
    ) {
      return false;
    }

    if (eventType === 'SYNC') {
      if (!isBoolean(data.isRunning)) {
        return false;
      }

      if (
        data.timerType === 'TIME_BASED' &&
        (!isFiniteNumber(data.prosRemainingTime) ||
          !isFiniteNumber(data.consRemainingTime))
      ) {
        return false;
      }
    }

    return true;
  }

  if (eventType === 'RECORDING_OPENED' || eventType === 'RECORDING_CLOSED') {
    return obj.data === null && isRecordingJoinPayload(obj.recording);
  }

  if (
    isNonTimerEventType(eventType) ||
    SERVER_EVENT_TYPES.includes(eventType as ServerEventType)
  ) {
    return obj.data === null;
  }

  return false;
}

export function isChairmanNotice(value: unknown): value is ChairmanNotice {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const obj = value as Record<string, unknown>;
  if (obj.type !== 'SYNC_REQUEST' && obj.type !== 'REPLACED') {
    return false;
  }

  if (!isFiniteNumber(obj.roomId)) {
    return false;
  }

  return (
    obj.activeSessionId === undefined ||
    obj.activeSessionId === null ||
    typeof obj.activeSessionId === 'string'
  );
}
