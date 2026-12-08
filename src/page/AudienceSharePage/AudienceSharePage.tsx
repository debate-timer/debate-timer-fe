import { parsePositiveId } from '../../util/headerNavigation';
import AudienceHeaderContainer from '../../layout/components/header/AudienceHeaderContainer';
import { type ReactNode, useEffect, useMemo } from 'react';
import clsx from 'clsx';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { MdErrorOutline } from 'react-icons/md';
import { useAudienceShareState } from './hooks/useAudienceShareState';
import { useAudienceCountdown } from './hooks/useAudienceCountdown';
import { useAudienceTimeBasedCountdown } from './hooks/useAudienceTimeBasedCountdown';
import AudienceNormalTimer from './components/AudienceNormalTimer';
import AudienceTimeBasedTimer from './components/AudienceTimeBasedTimer';
import ChairmanStatusNotice from './components/ChairmanStatusNotice';
import ConnectionLostNotice from './components/ConnectionLostNotice';
import DebateWaitingNotice from './components/DebateWaitingNotice';
import AudienceRecordingControl from './components/AudienceRecordingControl';
import useAudienceTurnRecorder from './hooks/useAudienceTurnRecorder';
import { parseRecordingJoin } from '../../util/recordingJoinLink';
import DefaultLayout from '../../layout/defaultLayout/DefaultLayout';
import LoadingSpinner from '../../components/LoadingSpinner/LoadingSpinner';
import { useGetDebateTableDataForShare } from '../../hooks/query/useGetDebateTableDataForShare';
import useScreenWakeLock from '../../hooks/useScreenWakeLock';
import { resolveAudienceScreenState } from './hooks/AudienceScreenState';
import { bgColorMap, type TimerBGState } from '../../types/type';
import { getTimerStatusByTime } from '../../util/timerBackground';
import {
  buildLangPath,
  DEFAULT_LANG,
  isSupportedLang,
} from '../../util/languageRouting';

interface ErrorContentProps {
  message: string;
  onReload: () => void;
}

function LoadingContent() {
  return (
    <div className="flex h-full w-full items-center justify-center">
      <LoadingSpinner size="h-12 w-12" color="text-gray-500" />
    </div>
  );
}

function ErrorContent({ message, onReload }: ErrorContentProps) {
  const { t } = useTranslation();

  return (
    <div
      className="flex h-full w-full flex-col items-center justify-center gap-6 text-center"
      role="alert"
    >
      <MdErrorOutline
        className="h-20 w-20 text-red-500"
        data-testid="audience-share-error-icon"
        aria-hidden="true"
      />
      <p className="px-4 text-center text-xl font-semibold break-keep whitespace-pre-line text-gray-800 xl:text-2xl">
        {message}
      </p>
      <button
        type="button"
        className="rounded-lg bg-gray-800 px-6 py-3 text-lg font-semibold text-white hover:bg-gray-700 focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 focus:outline-hidden"
        onClick={onReload}
      >
        {t('새로고침')}
      </button>
    </div>
  );
}

export default function AudienceSharePage() {
  const { id } = useParams();
  return <AudienceShareSession key={id} />;
}

function AudienceShareSession() {
  useScreenWakeLock();
  const { id } = useParams();
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { hash } = useLocation();
  const currentLang = i18n.resolvedLanguage ?? i18n.language;
  const lang = isSupportedLang(currentLang) ? currentLang : DEFAULT_LANG;

  const tableId = Number(id);
  const isValidTableId = parsePositiveId(id) !== undefined;
  const debateTableQuery = useGetDebateTableDataForShare(
    isValidTableId ? tableId : undefined,
  );
  // 테이블 정보를 한 번이라도 받았으면 소켓을 유지한다.
  // 재조회에 실패했다고 소켓까지 내리면, 서버가 내려갔을 때 재연결과 연결 끊김 안내가 사라진다.
  const state = useAudienceShareState(tableId, {
    enabled: isValidTableId && !!debateTableQuery.data,
    table: debateTableQuery.data?.table,
    handleAbort: true,
  });

  // 사회자가 공유 채널로 보낸 참가 정보(RECORDING_OPENED)가 가장 최신이므로 먼저 쓴다.
  // 아직 받지 못했으면 공유 링크 hash의 녹음 세션·참가 코드를 쓰되, 사회자가 끝낸(RECORDING_CLOSED) 세션이면 쓰지 않는다.
  const linkRecordingJoin = useMemo(() => parseRecordingJoin(hash), [hash]);
  const { closedRecordingSessionKeys } = state;
  const recordingJoin =
    state.recordingJoin ??
    (linkRecordingJoin &&
    !closedRecordingSessionKeys.has(linkRecordingJoin.sessionKey)
      ? linkRecordingJoin
      : null);
  const recorder = useAudienceTurnRecorder({
    join: recordingJoin,
    latestMessage: state.latestMessage,
    latestMessageReceivedAt: state.latestMessageReceivedAt,
    isConnected: state.isSocketConnected,
  });

  // 사회자가 SYNC로 알려 준 시간 설정을 덮어쓴 시간표로 화면을 그린다
  const debateTableData =
    debateTableQuery.data && state.table
      ? { ...debateTableQuery.data, table: state.table }
      : debateTableQuery.data;
  const viewState = resolveAudienceScreenState(
    state,
    {
      data: debateTableData,
      isLoading: debateTableQuery.isLoading,
      isError: debateTableQuery.isError,
    },
    t,
  );

  // 서버와의 연결이 끊겨 스스로 복구할 수 없는 상태 (새로고침이 필요)
  const isConnectionLost = state.connectionStatus === 'lost';

  // 사회자 연결이 끊기거나 서버 연결이 끊기면 마지막으로 보던 시간에서 카운트다운을 멈춘다
  const isChairmanAbsent =
    state.chairmanPresence === 'absent' || isConnectionLost;

  // 네트워크 지연 보정 기준 시각
  const syncedAt = state.status === 'displaying' ? state.syncedAt : null;
  const isNormalTimerRunning =
    viewState.type === 'NORMAL_TIMER' &&
    viewState.displayData.isRunning &&
    !isChairmanAbsent;

  const normalCountdown = useAudienceCountdown({
    receivedTime:
      viewState.type === 'NORMAL_TIMER'
        ? viewState.displayData.singleTime
        : null,
    isRunning: isNormalTimerRunning,
    // 끊김으로 멈출 때는 마지막 수신 시간으로 되돌리지 않고 현재 값을 유지
    shouldResetOnRunStateChange: !isChairmanAbsent,
    syncedAt,
  });
  const timeBasedCountdown = useAudienceTimeBasedCountdown({
    displayData:
      viewState.type === 'TIME_BASED_TIMER'
        ? isChairmanAbsent
          ? { ...viewState.displayData, isRunning: false }
          : viewState.displayData
        : null,
    timePerTeam:
      viewState.type === 'TIME_BASED_TIMER'
        ? viewState.timeBox.timePerTeam
        : null,
    timePerSpeaking:
      viewState.type === 'TIME_BASED_TIMER'
        ? viewState.timeBox.timePerSpeaking
        : null,
    syncedAt,
  });

  // 토론이 종료되면 종료 안내 페이지로 이동 (뒤로 가기로 돌아오지 않도록 replace)
  const isFinished = viewState.type === 'FINISHED';
  const terminationReason =
    state.status === 'finished' ? state.terminationReason : undefined;
  useEffect(() => {
    if (!isFinished) {
      return;
    }

    navigate(buildLangPath(`/live/${tableId}/end`, lang), {
      replace: true,
      state: terminationReason
        ? { audienceTermination: { tableId, reason: terminationReason } }
        : undefined,
    });
  }, [isFinished, lang, navigate, tableId, terminationReason]);

  if (!isValidTableId) {
    throw new Error(t('유효하지 않은 토론방 ID입니다.'));
  }

  const handleReload = () => {
    window.location.reload();
  };

  const renderContent = (): { content: ReactNode; bg: TimerBGState } => {
    switch (viewState.type) {
      case 'LOADING':
      case 'FINISHED':
        return { content: <LoadingContent />, bg: 'default' };

      case 'WAITING':
        return {
          content: <DebateWaitingNotice message={viewState.message} />,
          bg: 'default',
        };

      case 'NORMAL_TIMER': {
        const remainingTime =
          normalCountdown.currentSeconds ?? viewState.displayData.singleTime;
        const bg = getTimerStatusByTime(remainingTime, isNormalTimerRunning);
        return {
          content: (
            <div className="flex w-full flex-1 flex-col [align-items:safe_center] items-center justify-center">
              <AudienceNormalTimer
                remainingTime={remainingTime}
                totalTime={viewState.timeBox.time}
                speechType={viewState.timeBox.speechType}
                stance={viewState.timeBox.stance}
                teamName={viewState.teamName}
                speaker={viewState.timeBox.speaker}
                isRunning={isNormalTimerRunning}
                hasExpiredBackground={bg === 'expired'}
              />
            </div>
          ),
          bg,
        };
      }

      case 'TIME_BASED_TIMER': {
        const prosTotalRemainingTime =
          timeBasedCountdown.pros.totalRemainingTime ??
          viewState.timeBox.timePerTeam;
        const consTotalRemainingTime =
          timeBasedCountdown.cons.totalRemainingTime ??
          viewState.timeBox.timePerTeam;
        const prosCurrentSpeakingRemainingTime =
          viewState.timeBox.timePerSpeaking === null
            ? null
            : (timeBasedCountdown.pros.currentSpeakingRemainingTime ??
              viewState.timeBox.timePerSpeaking);
        const consCurrentSpeakingRemainingTime =
          viewState.timeBox.timePerSpeaking === null
            ? null
            : (timeBasedCountdown.cons.currentSpeakingRemainingTime ??
              viewState.timeBox.timePerSpeaking);

        const { currentTeam } = viewState.displayData;
        const isRunning =
          currentTeam === 'PROS'
            ? timeBasedCountdown.pros.isRunning
            : timeBasedCountdown.cons.isRunning;
        const remainingTime =
          currentTeam === 'PROS'
            ? (prosCurrentSpeakingRemainingTime ?? prosTotalRemainingTime)
            : (consCurrentSpeakingRemainingTime ?? consTotalRemainingTime);

        return {
          content: (
            <div className="flex w-full flex-1 flex-col [align-items:safe_center] items-center justify-center md:px-4 xl:px-12">
              <AudienceTimeBasedTimer
                prosTeamName={viewState.prosTeamName}
                consTeamName={viewState.consTeamName}
                timePerTeam={viewState.timeBox.timePerTeam}
                timePerSpeaking={viewState.timeBox.timePerSpeaking}
                prosTotalRemainingTime={prosTotalRemainingTime}
                consTotalRemainingTime={consTotalRemainingTime}
                prosCurrentSpeakingRemainingTime={
                  prosCurrentSpeakingRemainingTime
                }
                consCurrentSpeakingRemainingTime={
                  consCurrentSpeakingRemainingTime
                }
                currentTeam={currentTeam}
                isRunning={isRunning}
              />
            </div>
          ),
          bg: getTimerStatusByTime(remainingTime, isRunning),
        };
      }

      case 'ERROR':
      case 'CONFIG_ERROR':
        return {
          content: (
            <ErrorContent message={viewState.message} onReload={handleReload} />
          ),
          bg: 'default',
        };
    }
  };

  const isTimerVisible =
    viewState.type === 'NORMAL_TIMER' || viewState.type === 'TIME_BASED_TIMER';
  const shouldShowWaitingNotice =
    isTimerVisible && state.chairmanPresence === 'waiting' && !isConnectionLost;
  const shouldShowConnectionLostNotice = isTimerVisible && isConnectionLost;
  const shouldShowAbsentNotice =
    isTimerVisible && isChairmanAbsent && !isConnectionLost;

  const { content, bg } = renderContent();
  const tableInfo = debateTableQuery.data?.info;
  return (
    <DefaultLayout
      header={
        <AudienceHeaderContainer
          name={tableInfo?.name}
          agenda={tableInfo?.agenda}
        />
      }
    >
      <DefaultLayout.ContentContainer noPadding>
        <div
          className={clsx(
            'relative flex min-h-full w-full shrink-0 grow flex-col px-4 py-4 md:px-8',
            bgColorMap[bg],
          )}
          data-testid="audience-timer-background"
        >
          {shouldShowWaitingNotice ? (
            <div className="shrink-0 pb-2">
              <ChairmanStatusNotice variant="waiting" />
            </div>
          ) : null}
          <div className="relative flex w-full flex-1 flex-col">
            {content}
            {shouldShowAbsentNotice ? (
              <ChairmanStatusNotice variant="absent" />
            ) : null}
            {shouldShowConnectionLostNotice ? (
              <ConnectionLostNotice onReload={handleReload} />
            ) : null}
          </div>
          {!isFinished ? (
            <div
              className={clsx(
                'shrink-0',
                bg !== 'default' && recorder.isAvailable
                  ? 'mt-2 max-w-full self-center rounded-xl bg-white p-2 text-neutral-900'
                  : 'pt-2',
              )}
            >
              <AudienceRecordingControl
                isAvailable={recorder.isAvailable}
                sessionKey={recordingJoin?.sessionKey ?? null}
                isSupported={recorder.isSupported}
                status={recorder.status}
                isListening={recorder.isListening}
                error={recorder.error}
                failedCount={recorder.failedCount}
                onStart={() => void recorder.start()}
                onStop={recorder.stop}
              />
            </div>
          ) : null}
        </div>
      </DefaultLayout.ContentContainer>
    </DefaultLayout>
  );
}
