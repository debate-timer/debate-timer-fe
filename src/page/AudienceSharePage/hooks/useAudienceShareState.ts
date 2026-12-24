import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import useAudienceSocket from '../../../hooks/sockets/useAudienceSocket';
import {
  RecordingJoinPayload,
  SocketMessage,
} from '../../../apis/sockets/type';
import { AudienceShareError, AudienceShareErrorCode } from '../error';
import { TimeBoxInfo } from '../../../types/type';
import { isSocketError } from '../../../apis/sockets/error';
import { getDisplayDataByEvent, AudienceDisplayData } from './EventInterpreter';
import { getNetworkDelayMs } from './getNetworkDelayMs';
import {
  applySyncedTimeBoxes,
  getSyncedTimeBox,
  SyncedTimeBoxes,
} from './syncedTimeBox';

/**
 * 서버 연결 상태
 * - `connected`: 연결되어 있거나 자동 재연결을 시도하는 중
 * - `lost`: 재연결 시도를 모두 소진해 스스로 복구할 수 없음 (새로고침이 필요)
 */
export type AudienceConnectionStatus = 'connected' | 'lost';

export type AudienceShareState =
  | { status: 'connecting'; error: AudienceShareError | null }
  | { status: 'waiting'; error: AudienceShareError | null }
  | {
      status: 'displaying';
      error: AudienceShareError | null;
      displayData: AudienceDisplayData;
      /**
       * 표시 중인 남은 시간이 유효했던 시각(기기 시계 기준, epoch ms)
       * - 수신 시각에서 서버 중계 이후 흐른 네트워크 지연을 뺀 값
       * - 수신 시각을 알 수 없으면 `null`
       */
      syncedAt: number | null;
    }
  | {
      status: 'finished';
      error: AudienceShareError | null;
      terminationReason?: 'FINISHED' | 'ABORT';
    };

/**
 * 사회자 연결 상태
 * - `waiting`: 연결 후 `CHAIRMAN_ABSENT_TIMEOUT_MS`가 지나기 전이며 사회자 메시지를 아직 받지 못함
 * - `present`: 최근 `CHAIRMAN_ABSENT_TIMEOUT_MS` 안에 사회자 메시지를 받음
 * - `absent`: 다음 중 하나
 *   - 서버가 활성 사회자가 없다고 알린 뒤 사회자 메시지를 받지 못함
 *   - 연결 후 `CHAIRMAN_ABSENT_TIMEOUT_MS` 동안 사회자 메시지를 한 번도 받지 못함
 *   - 마지막 사회자 메시지 이후 `CHAIRMAN_ABSENT_TIMEOUT_MS` 동안 수신이 없음
 */
export type ChairmanPresence = 'waiting' | 'present' | 'absent';

// 사회자 heartbeat(5초) 3회를 놓치면 사회자 연결이 끊긴 것으로 판단
export const CHAIRMAN_ABSENT_TIMEOUT_MS = 15 * 1000;

interface UseAudienceShareStateOptions {
  enabled?: boolean;
  /** 새 종료 안내 연결 시 활성화함. 기존 페이지 전환은 MP-04에서 수행함. */
  handleAbort?: boolean;
  table?: TimeBoxInfo[];
}

export function useAudienceShareState(
  roomId: number,
  options: UseAudienceShareStateOptions = {},
): AudienceShareState & {
  chairmanPresence: ChairmanPresence;
  connectionStatus: AudienceConnectionStatus;
  // 다기기 녹음이 구간을 나눌 때 쓰는 검증된 최근 메시지와 수신 시각
  latestMessage: SocketMessage | null;
  latestMessageReceivedAt: number | null;
  // 소켓 연결 여부. 다기기 녹음이 재연결 뒤 동기화로 진행 중인 구간을 잇지 않도록 쓴다.
  isSocketConnected: boolean;
  // 사회자가 공유 채널로 보낸 다기기 녹음 참가 정보
  recordingJoin: RecordingJoinPayload | null;
  // 사회자가 공유 채널로 끝났다고 알린 녹음 세션 키
  closedRecordingSessionKeys: ReadonlySet<string>;
  // 불러온 시간표에 사회자가 SYNC로 알려 준 시간 설정을 덮어쓴 시간표
  table?: TimeBoxInfo[];
} {
  const { enabled = true, table, handleAbort = false } = options;
  const {
    connect,
    disconnect,
    latestMessage,
    latestMessageReceivedAt,
    recordingJoin,
    closedRecordingSessionKeys,
    lastReceivedAt,
    chairmanAbsentAt,
    isConnected,
    error: socketError,
  } = useAudienceSocket(roomId, { enabled });

  // 재연결 시도를 모두 소진하면 자동으로 복구되지 않는다
  const isRetryExhausted =
    isSocketError(socketError) && socketError.code === 'SOCKET_RETRY_EXHAUSTED';

  const [error, setError] = useState<AudienceShareError | null>(null);
  const [terminationReason, setTerminationReason] = useState<
    'FINISHED' | 'ABORT'
  >('FINISHED');
  const [isFinished, setIsFinished] = useState<boolean>(false);

  const [displayData, setDisplayData] = useState<AudienceDisplayData | null>(
    null,
  );
  const [syncedAt, setSyncedAt] = useState<number | null>(null);

  // 청중은 시간표를 처음 한 번만 불러오므로, 사회자가 그 뒤에 수정한 시간 설정은 SYNC로 받아 덮어쓴다.
  // 메시지 처리 중에 바로 쓰도록 ref에도 담아, 덮어쓴 시간표가 바뀌어도 같은 메시지를 다시 처리하지 않게 한다.
  const syncedTimeBoxesRef = useRef<SyncedTimeBoxes>({});
  const [syncedTimeBoxes, setSyncedTimeBoxes] = useState<SyncedTimeBoxes>({});
  const syncedTable = useMemo(
    () => applySyncedTimeBoxes(table, syncedTimeBoxes),
    [table, syncedTimeBoxes],
  );

  // 보여주던 화면이 있는 상태에서 재연결이 소진되면, 화면을 지우는 대신 새로고침을 안내한다
  const isConnectionLost = isRetryExhausted && displayData !== null;

  const [isChairmanAbsent, setIsChairmanAbsent] = useState<boolean>(false);
  const [isFirstMessageTimedOut, setIsFirstMessageTimedOut] =
    useState<boolean>(false);

  const cleanup = useCallback(() => {
    disconnect();
  }, [disconnect]);

  // Mount/Unmount
  useEffect(() => {
    if (!enabled) {
      return;
    }

    connect();
    return () => {
      cleanup();
    };
  }, [connect, cleanup, enabled]);

  // Handle Socket Error
  // 재연결 소진은 이미 보여주던 화면이 있으면 오류로 넘기지 않고, 그 화면을 유지한 채 새로고침을 안내한다
  useEffect(() => {
    if (enabled && socketError && !isConnectionLost) {
      cleanup();
      let code: AudienceShareErrorCode = 'UNKNOWN';
      if (isSocketError(socketError)) {
        code = socketError.code;
      }
      setError(
        new AudienceShareError(
          code,
          socketError instanceof Error
            ? socketError
            : new Error(String(socketError)),
        ),
      );
    }
  }, [enabled, socketError, isConnectionLost, cleanup]);

  // Handle Messages and Disconnects
  useEffect(() => {
    if (!enabled || error || isFinished) return; // Ignore if inactive, already failed or finished

    // 연결이 끊긴 채로 남은 화면은 마지막 상태 그대로 둔다
    if (isConnectionLost) return;

    // 연결이 끊기거나 재연결로 메시지 기준이 초기화돼도 마지막으로 받은 화면은 지우지 않는다.
    // 재연결에 성공하면 곧 도착할 SYNC가 덮어쓰고, 끝내 실패하면 이 화면 위에 새로고침을 안내한다.
    if (!isConnected || !latestMessage) {
      return;
    }

    if (latestMessage.eventType === 'ERROR') {
      cleanup();
      setError(new AudienceShareError('SERVER_ERROR'));
      return;
    }

    if (
      latestMessage.eventType === 'FINISHED' ||
      (handleAbort && latestMessage.eventType === 'ABORT')
    ) {
      setTerminationReason(latestMessage.eventType);
      cleanup();
      setIsFinished(true);
      return;
    }

    const { eventType, data } = latestMessage;
    if (!data) return;

    const syncedTimeBox = eventType === 'SYNC' ? getSyncedTimeBox(data) : null;
    if (syncedTimeBox) {
      syncedTimeBoxesRef.current = {
        ...syncedTimeBoxesRef.current,
        [data.sequence]: syncedTimeBox,
      };
      setSyncedTimeBoxes(syncedTimeBoxesRef.current);
    }
    const currentTable = applySyncedTimeBoxes(
      table,
      syncedTimeBoxesRef.current,
    );

    setDisplayData((previousDisplayData) =>
      getDisplayDataByEvent(eventType, data, previousDisplayData, currentTable),
    );
    setSyncedAt(
      latestMessageReceivedAt === null
        ? null
        : latestMessageReceivedAt -
            getNetworkDelayMs(
              latestMessage.serverTime,
              latestMessageReceivedAt,
            ),
    );
  }, [
    enabled,
    isConnected,
    isConnectionLost,
    latestMessage,
    latestMessageReceivedAt,
    error,
    isFinished,
    handleAbort,
    cleanup,
    table,
  ]);

  // 마지막 수신 후 일정 시간 동안 메시지가 없으면 사회자 연결이 끊긴 것으로 판단
  useEffect(() => {
    setIsChairmanAbsent(false);

    if (lastReceivedAt === null) {
      return;
    }

    const elapsed = Date.now() - lastReceivedAt;
    const absentTimeout = setTimeout(
      () => {
        setIsChairmanAbsent(true);
      },
      Math.max(CHAIRMAN_ABSENT_TIMEOUT_MS - elapsed, 0),
    );

    return () => {
      clearTimeout(absentTimeout);
    };
  }, [lastReceivedAt]);

  // 연결 후 일정 시간 동안 사회자 메시지를 한 번도 받지 못하면 사회자가 없는 것으로 판단
  // (서버의 상태 공유 요청에 사회자가 응답하지 않는 경우)
  useEffect(() => {
    setIsFirstMessageTimedOut(false);

    if (!enabled || !isConnected || lastReceivedAt !== null) {
      return;
    }

    const firstMessageTimeout = setTimeout(() => {
      setIsFirstMessageTimedOut(true);
    }, CHAIRMAN_ABSENT_TIMEOUT_MS);

    return () => {
      clearTimeout(firstMessageTimeout);
    };
  }, [enabled, isConnected, lastReceivedAt]);

  // 서버의 사회자 부재 알림 이후 사회자 메시지를 받지 못했다면 사회자가 없는 것으로 판단
  const isChairmanAbsentNotified =
    chairmanAbsentAt !== null &&
    (lastReceivedAt === null || chairmanAbsentAt >= lastReceivedAt);

  let chairmanPresence: ChairmanPresence = 'present';
  if (isChairmanAbsentNotified) {
    chairmanPresence = 'absent';
  } else if (lastReceivedAt === null) {
    chairmanPresence = isFirstMessageTimedOut ? 'absent' : 'waiting';
  } else if (isChairmanAbsent) {
    chairmanPresence = 'absent';
  }

  const connectionStatus: AudienceConnectionStatus = isConnectionLost
    ? 'lost'
    : 'connected';

  let status: AudienceShareState['status'] = 'connecting';
  if (!enabled) {
    status = 'connecting';
  } else if (isFinished) {
    status = 'finished';
  } else if (!isConnected && !isConnectionLost && !displayData) {
    // 한 번이라도 화면을 띄운 뒤라면, 재연결하는 동안에도 마지막 화면을 계속 보여준다
    status = 'connecting';
  } else if (!displayData) {
    // 사회자 메시지를 한 번도 받지 못했다면 사회자 부재 알림을 받아도 토론 시작을 기다린다
    status = 'waiting';
  } else {
    status = 'displaying';
  }

  if (status === 'displaying') {
    return {
      status,
      error,
      displayData: displayData!,
      syncedAt,
      chairmanPresence,
      connectionStatus,
      latestMessage,
      latestMessageReceivedAt,
      isSocketConnected: isConnected,
      recordingJoin,
      closedRecordingSessionKeys,
      table: syncedTable,
    };
  }

  return {
    status,
    ...(handleAbort && status === 'finished' ? { terminationReason } : {}),
    error,
    chairmanPresence,
    connectionStatus,
    latestMessage,
    latestMessageReceivedAt,
    isSocketConnected: isConnected,
    recordingJoin,
    closedRecordingSessionKeys,
    table: syncedTable,
  };
}
