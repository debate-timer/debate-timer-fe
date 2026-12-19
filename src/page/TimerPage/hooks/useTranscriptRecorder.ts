import { useCallback, useEffect, useRef, useState } from 'react';
import { getAuthRevision } from '../../../util/accessToken';
import useMultiDeviceTranscriber, {
  UseMultiDeviceTranscriberParams,
} from './useMultiDeviceTranscriber';
import { RecordingJoin } from '../../../util/recordingJoinLink';

export interface UseTranscriptRecorderParams extends Omit<
  UseMultiDeviceTranscriberParams,
  'getSegmentVersion'
> {
  // 청중에게 보낸 마지막 타이머 전환 이벤트의 version. 다기기 녹음의 턴 키로 쓴다.
  getSegmentVersion?: () => number | null;
}

const noSegmentVersion = () => null;

/**
 * 토론 기록을 다기기 녹음으로 켜고 끄며, 녹음 상태를 토론 메뉴에 보여줄 형태로 묶는다.
 * 처음 켤 때의 인식 언어를 고정하고, 테이블이 바뀌거나 다른 계정으로 바뀌면 녹음을 버린다.
 */
export default function useTranscriptRecorder(
  params: UseTranscriptRecorderParams,
) {
  const { getSegmentVersion = noSegmentVersion, ...transcriberParams } = params;
  const recognitionLangRef = useRef<string | null>(null);
  const multiDevice = useMultiDeviceTranscriber({
    ...transcriberParams,
    lang: recognitionLangRef.current ?? params.lang,
    getSegmentVersion,
  });

  const {
    enable: enableMultiDevice,
    disable: disableMultiDevice,
    discard: discardMultiDevice,
  } = multiDevice;
  const [isPending, setIsPending] = useState(false);
  const isPendingRef = useRef(false);
  // 켜기 시도 번호. 끄거나 버린 뒤 늦게 끝난 이전 시도가 새 시도의 대기 상태를 지우지 않게 한다.
  const attemptRef = useRef(0);

  const releasePending = useCallback(() => {
    attemptRef.current += 1;
    isPendingRef.current = false;
    setIsPending(false);
  }, []);

  const enable = useCallback(async () => {
    if (isPendingRef.current) {
      return;
    }
    recognitionLangRef.current ??= params.lang;
    const attempt = ++attemptRef.current;
    isPendingRef.current = true;
    setIsPending(true);
    try {
      await enableMultiDevice(recognitionLangRef.current);
    } finally {
      if (attempt === attemptRef.current) {
        isPendingRef.current = false;
        setIsPending(false);
      }
    }
  }, [enableMultiDevice, params.lang]);

  // 끄면 녹음 세션을 취소하므로, 청중에게 알릴 취소한 세션의 참가 정보를 돌려준다.
  // 켜는 중에 끄면 그 시작을 버리고 대기 상태도 바로 푼다.
  const disable = useCallback((): RecordingJoin | null => {
    releasePending();
    return disableMultiDevice();
  }, [disableMultiDevice, releasePending]);

  const discard = useCallback(() => {
    discardMultiDevice();
    releasePending();
  }, [discardMultiDevice, releasePending]);

  const identityRef = useRef({
    tableId: params.tableId,
    revision: getAuthRevision(),
  });
  useEffect(() => {
    if (identityRef.current.tableId !== params.tableId) {
      discard();
      recognitionLangRef.current = null;
      identityRef.current = {
        tableId: params.tableId,
        revision: getAuthRevision(),
      };
    }
    const handleIdentity = () => {
      if (identityRef.current.revision !== getAuthRevision()) {
        discard();
      }
    };
    window.addEventListener('auth-changed', handleIdentity);
    window.addEventListener('storage', handleIdentity);
    return () => {
      window.removeEventListener('auth-changed', handleIdentity);
      window.removeEventListener('storage', handleIdentity);
    };
  }, [discard, params.tableId]);

  return {
    isSupported: multiDevice.isSupported,
    isEnabled: multiDevice.isEnabled,
    isListening: multiDevice.isListening,
    pendingCount: multiDevice.pendingCount,
    failedCount: multiDevice.failedCount,
    error: multiDevice.error,
    isPending,
    discard,
    // 켜져 있는 다기기 녹음 세션. 청중 공유 링크에 참가 코드를 붙이고 청중에게 참가 정보를 보낼 때 쓴다.
    multiDeviceSession: multiDevice.session,
    enable,
    disable,
  };
}
