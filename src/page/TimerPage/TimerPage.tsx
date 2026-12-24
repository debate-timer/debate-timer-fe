import { parsePositiveId } from '../../util/headerNavigation';
import useBeforeUnloadGuard from '../../hooks/useBeforeUnloadGuard';
import useScreenWakeLock from '../../hooks/useScreenWakeLock';
import TimerHeader from '../../layout/components/header/TimerHeader';
import IconButton from '../../components/IconButton/IconButton';
import { HEADER_ICON_BUTTON_CLASS } from '../../layout/components/header/headerActionStyles';
import TimerHeaderTools from '../../layout/components/header/TimerHeaderTools';
import DebateMenu from './components/DebateMenu';
import DebateFeatureIndicators from './components/DebateFeatureIndicators';
import DebateLogoutDialog from './components/DebateLogoutDialog';
import useDebateControls from './hooks/useDebateControls';
import useDebateLogout from './hooks/useDebateLogout';
import useGlobalSettings from '../../hooks/useGlobalSettings';
import useLoginPrompt from '../../hooks/useLoginPrompt';
import LoginPrompt from '../../components/LoginPrompt/LoginPrompt';
import { buildLangPath, isSupportedLang } from '../../util/languageRouting';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams, useNavigate } from 'react-router-dom';
import DefaultLayout from '../../layout/defaultLayout/DefaultLayout';
import { useTimerPageState } from './hooks/useTimerPageState';
import { useTimerHotkey } from './hooks/useTimerHotkey';
import useTimeoutUsage from './hooks/useTimeoutUsage';
import useDebateTracking from './hooks/useDebateTracking';
import RoundControlRow from './components/RoundControlRow';
import TimerView from './components/TimerView';
import TimerDockControls from './components/TimerDockControls';
import TimeoutTimerModal from './components/TimeoutTimerModal';
import { useAnswerTimer } from './hooks/useAnswerTimer';
import useFitScale from './hooks/useFitScale';
import { FirstUseToolTipModal } from './components/FirstUseToolTipModal';
import { LoginAndStoreModal } from './components/LoginAndStoreModal';
import { useTimerPageModal } from './hooks/useTimerPageModal';
import { bgColorMap } from '../../types/type';
import clsx from 'clsx';
import ErrorIndicator from '../../components/ErrorIndicator/ErrorIndicator';
import LoadingIndicator from '../../components/LoadingIndicator/LoadingIndicator';
import { isGuestFlow } from '../../util/sessionStorage';
import { useEnsureGuestTable } from '../../hooks/useEnsureGuestTable';
import useAnalytics from '../../hooks/useAnalytics';
import { consumeTemplateOrigin } from '../../util/analytics/templateOrigin';
import { isLoggedIn } from '../../util/accessToken';
import { SocketEventType, TimerEventTypes } from '../../apis/sockets/type';
import { isTimerEventType } from '../../apis/sockets/util';
import AnswerTimeGuideModal from './components/AnswerTimeGuideModal';
import { getRemainingTimeForShare } from './getRemainingTimeForShare';
import { buildTimerPayloadForShare } from './buildTimerPayloadForShare';
import TranscriptLeaveModal from './components/TranscriptLeaveModal';
import useTranscriptLeaveGuard from './hooks/useTranscriptLeaveGuard';
import useFeatureFlag from '../../hooks/useFeatureFlag';
import { toRecognitionLang } from '../../util/speechRecognition';
import { IoHelpCircleSharp } from 'react-icons/io5';

// 피처 플래그
const IS_LIVE_SHARE_ENABLED = true;

// 토론 타이머 실행, 라운드 이동, 종료 흐름을 관리하는 메인 페이지다.
interface SharedTimes {
  remainingTime: number | null;
  prosTotalTime: number | null;
  consTotalTime: number | null;
}

export default function TimerPage() {
  const { id } = useParams();
  const { t } = useTranslation();
  if (id !== 'guest' && parsePositiveId(id) === undefined) {
    return (
      <DefaultLayout>
        <DefaultLayout.ContentContainer>
          <ErrorIndicator>{t('테이블 ID가 올바르지 않습니다.')}</ErrorIndicator>
        </DefaultLayout.ContentContainer>
      </DefaultLayout>
    );
  }
  return <TimerPageSession key={id} />;
}

function TimerPageSession() {
  useBeforeUnloadGuard();
  useScreenWakeLock();
  const { t, i18n } = useTranslation();
  const pathParams = useParams();
  useEnsureGuestTable(pathParams.id);
  const tableId = Number(pathParams.id);
  const {
    openUseTooltipModal,
    UseToolTipWrapper,
    isAnswerTimeGuideOpen,
    isUseTooltipOpen,
    isLoginAndStoreOpen,
    closeUseTooltipModal,
    closeAnswerTimeGuideModal,
    LoginAndStoreModalWrapper,
    closeLoginAndStoreModal,
    openLoginAndStoreModalOrGoToDebateEndPage,
  } = useTimerPageModal(tableId);

  const state = useTimerPageState(tableId);
  // 팀별 작전 시간 사용 기록은 라우트 ID(회원 시간표 ID 또는 guest)별로 토론 동안 유지함
  const timeoutUsage = useTimeoutUsage(pathParams.id ?? '');
  // timer_started, debate_completed, debate_abandoned 관련 추적 상태를 관리한다.
  const { trackTimerStarted, trackDebateCompleted, updateProgress } =
    useDebateTracking();
  const { trackEvent } = useAnalytics();

  const timerStartedRef = useRef(false);
  const {
    data,
    bg,
    index,
    goToOtherItem,
    isLoading,
    isError,
    refetch,
    isFullscreen,
    setFullscreen,
    prosConsSelected,
    timer1,
    timer2,
    normalTimer,
  } = state;
  const timerType = data && data.table[index].boxType;

  // 토론 기록: 타이머가 실행되는 동안 사회자·청중 기기가 현재 타임박스(자유토론은 현재 팀) 구간을 녹음한다(다기기 녹음).
  // 피쳐 플래그(TRANSCRIPT)를 부여받은 회원에게만 보여준다.
  const isMemberFlow = isLoggedIn() && !isGuestFlow();
  const { isEnabled: hasTranscriptFlag } = useFeatureFlag('TRANSCRIPT', {
    enabled: isMemberFlow,
  });
  const isTranscribeAvailable = isMemberFlow && hasTranscriptFlag;
  const [pauseAdditionalRevision, setPauseAdditionalRevision] = useState(0);
  const { pauseTimer: pauseNormalTimer } = normalTimer;
  const { pauseTimer: pauseProsTimer } = timer1;
  const { pauseTimer: pauseConsTimer } = timer2;
  const stopTimers = useCallback(() => {
    pauseNormalTimer();
    pauseProsTimer();
    pauseConsTimer();
    setPauseAdditionalRevision((current) => current + 1);
  }, [pauseNormalTimer, pauseProsTimer, pauseConsTimer]);
  const login = useLoginPrompt();
  const { controller: settingsController, timerControl } = useGlobalSettings();
  const isDockLayout = timerControl.layout === 'DOCK';
  // DOCK에서 타이머 본문이 도크 높이만큼 비워 둘 하단 여백(px)
  const [dockReservedHeight, setDockReservedHeight] = useState(0);
  // DOCK에서 타이머 본문을 헤더와 도크 사이 남은 공간에 최대한 채움
  const timerAreaRef = useRef<HTMLDivElement | null>(null);
  const timerContentRef = useRef<HTMLDivElement | null>(null);
  const timerFit = useFitScale({
    areaRef: timerAreaRef,
    contentRef: timerContentRef,
    reservedBottom: dockReservedHeight,
    isEnabled: isDockLayout,
    // 재조회 중 본문이 사라졌다 다시 생기면 새 본문을 다시 연결해 잼
    measureKey: `${!isLoading && !isError && Boolean(data)}-${index}`,
  });
  const navigate = useNavigate();
  const syncRequestHandlerRef = useRef<() => void>(() => {});
  const controls = useDebateControls({
    tableId,
    timeBoxIndex: index,
    team: timerType === 'TIME_BASED' ? prosConsSelected : null,
    isRunning: normalTimer.isRunning || timer1.isRunning || timer2.isRunning,
    lang: toRecognitionLang(i18n.resolvedLanguage ?? i18n.language),
    canShare: IS_LIVE_SHARE_ENABLED && isMemberFlow && !!data,
    canTranscribe: isTranscribeAvailable && !!data,
    stopTimers,
    isInputBlocked: isUseTooltipOpen || isLoginAndStoreOpen || login.isOpen,
    onSyncRequest: () => syncRequestHandlerRef.current(),
  });
  const logout = useDebateLogout({
    interrupt: controls.interrupt,
    stopSharing: controls.share.stopSharing,
    exitFullscreen: async () => {
      await setFullscreen(false);
    },
    issueSettings: () => settingsController.issueBeforeLogout(),
    onSuccess: () => {
      const lang = isSupportedLang(i18n.language) ? i18n.language : 'ko';
      navigate(buildLangPath('/', lang), { replace: true });
    },
  });
  const isInputBlocked = controls.isInputBlocked || logout.isConfirmOpen;
  // 원형 타이머 게이지와 도크 버튼이 같은 답변 시간 상태를 쓰도록 페이지가 소유함
  const { answerTimerState, handleClickAnswerTimer } = useAnswerTimer({
    isEnabled: controls.isAnswerTimeEnabled,
    isInputBlocked,
    data,
    index,
    normalTimer,
    prosConsSelected,
    timer1,
    timer2,
  });
  const transcriptLeaveGuard = useTranscriptLeaveGuard({
    tableId,
    isRecording:
      isTranscribeAvailable &&
      controls.transcript.isEnabled &&
      !controls.isInterrupted,
  });
  const remainingTime = getRemainingTimeForShare({
    timerType,
    normalTimer: normalTimer.timer,
    currentTeam: prosConsSelected,
    prosTimer: timer1,
    consTimer: timer2,
  });

  // 토론 종료 이벤트를 발행했는지 여부 (이후 상태 공유 요청에는 FINISHED로 응답)
  const isDebateFinishedRef = useRef(false);

  const { issueEvent, isSocketConnected } = controls.share;
  // 현재 타이머 상태로 청중 공유용 페이로드 생성
  const isNormalTimerRunning = normalTimer.isRunning;
  const isProsTimerRunning = timer1.isRunning;
  const isConsTimerRunning = timer2.isRunning;
  const prosTotalTime = timer1.totalTimer;
  const consTotalTime = timer2.totalTimer;
  const buildTimerPayload = useCallback(
    (eventType: TimerEventTypes, sharedTimes?: SharedTimes) => {
      const isTimeBasedTimerRunning =
        prosConsSelected === 'PROS' ? isProsTimerRunning : isConsTimerRunning;

      return buildTimerPayloadForShare({
        eventType,
        timerType,
        sequence: index,
        currentTeam: prosConsSelected,
        remainingTime: sharedTimes ? sharedTimes.remainingTime : remainingTime,
        isCurrentTimerRunning:
          timerType === 'NORMAL'
            ? isNormalTimerRunning
            : isTimeBasedTimerRunning,
        prosTotalTime: sharedTimes ? sharedTimes.prosTotalTime : prosTotalTime,
        consTotalTime: sharedTimes ? sharedTimes.consTotalTime : consTotalTime,
      });
    },
    [
      consTotalTime,
      index,
      isConsTimerRunning,
      isNormalTimerRunning,
      isProsTimerRunning,
      prosConsSelected,
      prosTotalTime,
      remainingTime,
      timerType,
    ],
  );

  // 자유토론 초기화 직후 공유할 시간을 만든다.
  // 이벤트 발행 시점에는 React 상태가 아직 초기화 전 값이므로, 현재 팀은 턴 시작 시간을 직접 읽는다.
  const getResetSharedTimes = (): SharedTimes | undefined => {
    if (timerType !== 'TIME_BASED') {
      return undefined;
    }

    const prosTimes =
      prosConsSelected === 'PROS' ? timer1.getTurnStartTimes() : timer1;
    const consTimes =
      prosConsSelected === 'CONS' ? timer2.getTurnStartTimes() : timer2;

    return {
      remainingTime: getRemainingTimeForShare({
        timerType,
        normalTimer: normalTimer.timer,
        currentTeam: prosConsSelected,
        prosTimer: {
          totalTimer: prosTimes.totalTimer,
          speakingTimer: prosTimes.speakingTimer,
          isSpeakingTimerAvailable: timer1.isSpeakingTimerAvailable,
        },
        consTimer: {
          totalTimer: consTimes.totalTimer,
          speakingTimer: consTimes.speakingTimer,
          isSpeakingTimerAvailable: timer2.isSpeakingTimerAvailable,
        },
      }),
      prosTotalTime: prosTimes.totalTimer,
      consTotalTime: consTimes.totalTimer,
    };
  };

  // 타이머 이벤트를 핸들링하는 래퍼 함수 선언
  const handleTimerEvent = (invoke: () => void, eventType: SocketEventType) => {
    if (isInputBlocked) {
      return;
    }
    // 이벤트 실행
    invoke();

    // 종료 후 다른 이벤트를 발행하면 토론이 다시 진행 중인 것으로 본다
    isDebateFinishedRef.current = eventType === 'FINISHED';

    // 만약 소켓 열려 있으면, 발송
    if (!isSocketConnected) {
      return;
    }

    if (!isTimerEventType(eventType)) {
      issueEvent(eventType, null);
      return;
    }

    const payload = buildTimerPayload(
      eventType,
      eventType === 'RESET' ? getResetSharedTimes() : undefined,
    );
    if (payload === null) {
      return;
    }

    // 이벤트 발행
    issueEvent(eventType, payload);
  };

  // 상태 공유용 남은 시간을 실제 시각 기준으로 보정해 만든다.
  // 사회자 탭이 백그라운드에 있는 동안 브라우저가 인터벌을 억제하면 화면의 남은 시간이
  // 밀려 있으므로, 그대로 공유하면 청중이 지난 시간을 다시 보게 된다.
  const buildSyncPayload = useCallback(() => {
    const caughtUpNormalTime = normalTimer.catchUpToClock();
    const caughtUpProsTimes = timer1.catchUpToClock();
    const caughtUpConsTimes = timer2.catchUpToClock();

    const caughtUpRemainingTime = getRemainingTimeForShare({
      timerType,
      normalTimer: caughtUpNormalTime,
      currentTeam: prosConsSelected,
      prosTimer: {
        ...caughtUpProsTimes,
        isSpeakingTimerAvailable: timer1.isSpeakingTimerAvailable,
      },
      consTimer: {
        ...caughtUpConsTimes,
        isSpeakingTimerAvailable: timer2.isSpeakingTimerAvailable,
      },
    });

    return buildTimerPayloadForShare({
      eventType: 'SYNC',
      timerType,
      sequence: index,
      currentTeam: prosConsSelected,
      remainingTime: caughtUpRemainingTime,
      isCurrentTimerRunning:
        timerType === 'NORMAL'
          ? isNormalTimerRunning
          : prosConsSelected === 'PROS'
            ? isProsTimerRunning
            : isConsTimerRunning,
      prosTotalTime: caughtUpProsTimes.totalTimer,
      consTotalTime: caughtUpConsTimes.totalTimer,
      timeBox: data?.table[index],
    });
  }, [
    data,
    index,
    isConsTimerRunning,
    isNormalTimerRunning,
    isProsTimerRunning,
    normalTimer,
    prosConsSelected,
    timer1,
    timer2,
    timerType,
  ]);

  // 서버의 상태 공유 요청 시 현재 상태를 SYNC로 발행 (이미 종료했다면 FINISHED)
  // 폐기된 렌더의 상태를 캡처하지 않도록 커밋 이후에 핸들러를 갱신
  useEffect(() => {
    syncRequestHandlerRef.current = () => {
      if (isDebateFinishedRef.current) {
        issueEvent('FINISHED', null);
        return;
      }

      const payload = buildSyncPayload();
      if (payload === null) {
        return;
      }

      issueEvent('SYNC', payload);
    };
  }, [buildSyncPayload, issueEvent]);

  useTimerHotkey(state, handleTimerEvent, { isEnabled: !isInputBlocked });

  // timer_started 이벤트 발화 (데이터 로드 후 1회)
  useEffect(() => {
    if (data && !timerStartedRef.current) {
      timerStartedRef.current = true;
      trackTimerStarted({
        table_id: isGuestFlow() ? 'guest' : tableId,
        total_rounds: data.table.length,
      });

      // 템플릿 진입인 경우 template_used 이벤트 발화
      const origin = consumeTemplateOrigin();
      if (origin) {
        trackEvent('template_used', {
          organization_name: origin.organization_name,
          template_name: origin.template_name,
          template_label: `${origin.organization_name} - ${origin.template_name}`,
          table_id: isGuestFlow() ? 'guest' : tableId,
        });
      }
    }
  }, [data, tableId, trackTimerStarted, trackEvent]);

  // 라운드 진행 상황 업데이트
  useEffect(() => {
    if (data) {
      updateProgress(index + 1, data.table.length);
    }
  }, [index, data, updateProgress]);

  const header = (
    <TimerHeader
      name={data?.info.name}
      agenda={data?.info.agenda}
      isGuest={isGuestFlow()}
      actions={
        <TimerHeaderTools
          onLogin={() => login.requestLogin()}
          onLogout={logout.requestLogout}
        >
          <DebateFeatureIndicators
            statuses={controls.statuses}
            hasTranscriptFlag={hasTranscriptFlag}
          />
          <span
            className="h-6 w-px shrink-0 bg-neutral-300"
            aria-hidden="true"
          />
          <DebateMenu
            controls={controls}
            hasTranscriptFlag={hasTranscriptFlag}
            shareUnavailableReason={
              !isMemberFlow ? t('회원만 사용할 수 있는 기능입니다.') : undefined
            }
            transcriptUnavailableReason={
              !isMemberFlow
                ? t('회원만 사용할 수 있는 기능입니다.')
                : !hasTranscriptFlag
                  ? t('사용 권한이 필요한 기능입니다.')
                  : undefined
            }
            onLogin={
              !isMemberFlow
                ? () => {
                    controls.closeOverlay();
                    login.requestLogin();
                  }
                : undefined
            }
          />
          <IconButton
            className={HEADER_ICON_BUTTON_CLASS}
            variant="secondary"
            shape="rounded"
            aria-label={t('도움말')}
            title={t('도움말')}
            onClick={openUseTooltipModal}
            icon={<IoHelpCircleSharp aria-hidden="true" />}
          />
        </TimerHeaderTools>
      }
    />
  );

  // 마지막 차례의 토론 종료: 타이머를 멈추고 전체 화면을 끈 뒤 종료 흐름으로 이동한다.
  const handleFinishDebate = () => {
    if (!data) {
      return;
    }
    stopTimers();
    // 전체 화면 상태에서 토론을 끝낼 경우, 전체 화면을 비활성화
    if (isFullscreen) {
      setFullscreen(false);
    }

    // debate_completed 이벤트를 먼저 기록해 cleanup의 debate_abandoned를 막는다.
    trackDebateCompleted({
      table_id: isGuestFlow() ? 'guest' : tableId,
      total_rounds: data.table.length,
    });

    openLoginAndStoreModalOrGoToDebateEndPage();
  };

  // DOCK의 작전 시간: 흐르는 주 타이머를 청중 화면에도 정지로 알린 뒤 모달을 연다.
  const handleOpenDockTimeout = () => {
    if (normalTimer.isAdditionalTimerOn) {
      return;
    }
    if (timerType === 'TIME_BASED') {
      const selected = prosConsSelected === 'PROS' ? timer1 : timer2;
      if (selected.isRunning) {
        handleTimerEvent(selected.pauseTimer, 'STOP');
      }
    } else if (normalTimer.isRunning) {
      handleTimerEvent(normalTimer.pauseTimer, 'STOP');
    }
    normalTimer.handleChangeAdditionalTimer();
  };

  // 로딩 또는 정상 상태에 맞는 타이머 화면을 렌더링한다.
  return (
    <>
      <DefaultLayout header={header}>
        {/* Containers */}
        <DefaultLayout.ContentContainer noPadding={true}>
          {isError && <ErrorIndicator onClickRetry={() => refetch()} />}
          {isLoading && <LoadingIndicator />}
          {!isLoading && !isError && data && (
            <div
              ref={timerAreaRef}
              inert={isInputBlocked}
              aria-disabled={isInputBlocked}
              className={clsx(
                'relative flex min-h-full w-full flex-col items-center justify-center',
                // DOCK은 본문을 남은 공간에 맞춰 채우므로 하단 조작부와의 간격(space-y)을 두지 않음
                !isDockLayout && 'space-y-[32px] pb-[66px] xl:space-y-[60px]',
                bgColorMap[bg],
              )}
              style={
                isDockLayout ? { paddingBottom: dockReservedHeight } : undefined
              }
            >
              {/* 타이머 두 개 + ENTER 버튼 */}
              <div
                style={
                  isDockLayout && timerFit.width > 0
                    ? {
                        width: timerFit.width * timerFit.scale,
                        height: timerFit.height * timerFit.scale,
                      }
                    : undefined
                }
              >
                <div
                  ref={timerContentRef}
                  className={clsx(isDockLayout && 'w-max origin-top-left')}
                  style={
                    isDockLayout
                      ? { transform: `scale(${timerFit.scale})` }
                      : undefined
                  }
                >
                  <TimerView
                    state={state}
                    onEvent={handleTimerEvent}
                    answerTime={controls.answerTime}
                    isAnswerTimeEnabled={controls.isAnswerTimeEnabled}
                    answerTimerState={answerTimerState}
                    onClickAnswerTimer={handleClickAnswerTimer}
                    layout={timerControl.layout}
                  />
                </div>
              </div>
              {isDockLayout && (
                <TimerDockControls
                  state={state}
                  onEvent={handleTimerEvent}
                  isAnswerTimeEnabled={controls.isAnswerTimeEnabled}
                  answerTimerState={answerTimerState}
                  onClickAnswerTimer={handleClickAnswerTimer}
                  isAutoHideEnabled={timerControl.autoHide}
                  onOpenTimeout={handleOpenDockTimeout}
                  onFinish={handleFinishDebate}
                  onReservedHeightChange={setDockReservedHeight}
                />
              )}
              {/* Round control buttons on the bottom side */}
              {!isDockLayout && (
                <RoundControlRow
                  table={data.table}
                  index={index}
                  goToOtherItem={goToOtherItem}
                  onEvent={handleTimerEvent}
                  openDoneModal={handleFinishDebate}
                  className="absolute bottom-[66px] left-1/2 -translate-x-1/2"
                />
              )}
            </div>
          )}
          {data && (
            <TimeoutTimerModal
              isOpen={normalTimer.isAdditionalTimerOn}
              onClose={normalTimer.handleCloseAdditionalTimer}
              pauseRevision={pauseAdditionalRevision}
              usage={timeoutUsage.usage}
              teamNames={{
                PROS: t(data.info.prosTeamName),
                CONS: t(data.info.consTeamName),
              }}
              onUsageStart={timeoutUsage.incrementCount}
              onUsageElapse={timeoutUsage.addSeconds}
              onUsageEdit={timeoutUsage.updateTeamUsage}
            />
          )}
        </DefaultLayout.ContentContainer>
      </DefaultLayout>

      <LoginPrompt login={login} />
      <DebateLogoutDialog logout={logout} />

      {/* 첫 사용자를 위한 타이머 사용 안내 모달이다. */}
      <FirstUseToolTipModal
        Wrapper={UseToolTipWrapper}
        onClose={closeUseTooltipModal}
      />

      {/* 토론 세션당 한 번 답변시간 타이머 사용법을 안내한다. */}
      {isAnswerTimeGuideOpen && (
        <AnswerTimeGuideModal onClose={closeAnswerTimeGuideModal} />
      )}

      {/* 토론 기록 중 화면 이탈 시 속기록 유실을 안내하는 모달이다. */}
      <TranscriptLeaveModal
        isOpen={transcriptLeaveGuard.isLeaveModalOpen}
        onConfirm={transcriptLeaveGuard.confirmLeave}
        onCancel={transcriptLeaveGuard.cancelLeave}
      />

      {/* 토론 종료 후 로그인 저장 여부를 묻는 모달이다. */}
      <LoginAndStoreModal
        Wrapper={LoginAndStoreModalWrapper}
        onClose={closeLoginAndStoreModal}
      />
    </>
  );
}
