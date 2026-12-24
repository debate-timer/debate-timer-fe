import {
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Meta, StoryObj } from '@storybook/react-vite';
import clsx from 'clsx';
import { useMotionValue } from 'framer-motion';
import { createInstance } from 'i18next';
import { I18nextProvider, useTranslation } from 'react-i18next';
import { expect, fn, waitFor, within } from 'storybook/test';
import { Stance, TimeBasedStance } from '../../../types/type';
import { Formatting } from '../../../util/formatting';
import AnswerTimePopover from '../components/AnswerTimePopover';
import CircularTimer from '../components/CircularTimer';
import FeedbackTimerDock from '../components/FeedbackTimerDock';
import NormalTimerDock from '../components/NormalTimerDock';
import TimeBasedTimerDock from '../components/TimeBasedTimerDock';
import TimeoutTimerModal from '../components/TimeoutTimerModal';
import useTimeoutUsage from '../hooks/useTimeoutUsage';
import TimerTurnNavigateButtons from '../components/TimerTurnNavigateButtons';
import { TIME_BASED_DOCK_ROW_CLASS } from '../components/timerDockStyles';

type StoryLanguage = 'ko' | 'en';
type PreviewMode = 'normal' | 'time-based' | 'feedback';

interface NormalRoundSample {
  speechType: string;
  stance: Stance;
  team: string | null;
  speaker: string | null;
  duration: number;
  initialRemaining: number;
}

interface TimerDockLayoutPreviewProps {
  mode: PreviewMode;
  language: StoryLanguage;
  initialAnswerOpen?: boolean;
  onDebateEndAction?: () => void;
}

const STORY_I18N = createInstance();
void STORY_I18N.init({
  lng: 'ko',
  fallbackLng: 'ko',
  resources: {
    ko: { translation: {} },
    en: {
      translation: {
        '일반 타이머 조작부': 'Standard timer controls',
        '자유토론 타이머 조작부': 'Open Debate timer controls',
        '피드백 타이머 조작부': 'Feedback timer controls',
        '주 타이머 조작부': 'Primary timer controls',
        '찬성 타이머 조작부': 'Affirmative timer controls',
        '반대 타이머 조작부': 'Negative timer controls',
        '보조 조작부': 'Secondary controls',
        '작전 시간 조작부': 'Prep Time controls',
        '답변 시간 조작부': 'Answer time controls',
        '시간 조절 조작부': 'Time adjustment controls',
        '화면 이동 조작부': 'Navigation controls',
        '찬성 타이머 재생': 'Play Affirmative timer',
        '찬성 타이머 일시정지': 'Pause Affirmative timer',
        '찬성 타이머 초기화': 'Reset Affirmative timer',
        '반대 타이머 재생': 'Play Negative timer',
        '반대 타이머 일시정지': 'Pause Negative timer',
        '반대 타이머 초기화': 'Reset Negative timer',
        '답변 시간': 'Answer time',
        '작전 시간': 'Prep Time',
        '진영 전환': 'Switch side',
        재생: 'Play',
        일시정지: 'Pause',
        '타이머 초기화': 'Reset timer',
        '이전 차례': 'Previous',
        '다음 차례': 'Next',
        '토론 종료': 'End debate',
        '답변 시간 타이머': 'Answer time timer',
        '{{seconds}}초': '{{seconds}} sec',
        '보장 중': 'Within guarantee',
        보장됨: 'Guaranteed',
        정지: 'Stop',
        초기화: 'Reset',
        '답변 시간 정지': 'Stop answer timer',
        '답변 시간 초기화': 'Reset answer timer',
        '답변 시간 닫기': 'Close answer timer',
        '작전 시간 재생': 'Play Prep Time',
        '작전 시간 일시정지': 'Pause Prep Time',
        '작전 시간 초기화': 'Reset Prep Time',
        '작전 시간 닫기': 'Close Prep Time',
        '-5분': '-5 min',
        '-1분': '-1 min',
        '-30초': '-30 sec',
        '+30초': '+30 sec',
        '+1분': '+1 min',
        '+5분': '+5 min',
        '5분 줄이기': 'Decrease by 5 minutes',
        '1분 줄이기': 'Decrease by 1 minute',
        '30초 줄이기': 'Decrease by 30 seconds',
        '30초 늘리기': 'Increase by 30 seconds',
        '1분 늘리기': 'Increase by 1 minute',
        '5분 늘리기': 'Increase by 5 minutes',
        '토론 종료 화면으로 돌아가기': 'Back to debate end screen',
        대화상자: 'Dialog',
        '모달 닫기': 'Close modal',
        입론: 'Constructive',
        반론: 'Rebuttal',
        최종발언: 'Closing Statement',
        자유토론: 'Open Debate',
        찬성: 'Affirmative',
        반대: 'Negative',
        '{{team}} 팀': '{{team}} team',
        '{{speaker}} 토론자': '{{speaker}} Debater',
        '피드백 타이머': 'Feedback Timer',
        '심사평 및 Q&A용 타이머': 'Timer for feedback & Q&A',
        '남은 시간': 'Time Remaining',
        '발언 중': 'Speaking',
        '토론이 종료되었습니다.': 'The debate has ended.',
        '다시 시작': 'Restart',
        '토론 시간표 미리보기': 'Debate Timetable Preview',
        '인공지능 규제 찬반 토론': 'Debate on AI Regulation',
      },
    },
  },
});

const NORMAL_ROUNDS: readonly NormalRoundSample[] = [
  {
    speechType: '입론',
    stance: 'PROS',
    team: '찬성',
    speaker: '김민수',
    duration: 180,
    initialRemaining: 135,
  },
  {
    speechType: '입론',
    stance: 'CONS',
    team: '반대',
    speaker: '이서연',
    duration: 180,
    initialRemaining: 135,
  },
  {
    speechType: '반론',
    stance: 'PROS',
    team: '찬성',
    speaker: '박지훈',
    duration: 120,
    initialRemaining: 90,
  },
  {
    speechType: '최종발언',
    stance: 'CONS',
    team: '반대',
    speaker: '최유진',
    duration: 120,
    initialRemaining: 90,
  },
];

const PAGE_SHELL_CLASS =
  'flex h-dvh min-h-0 w-full flex-col overflow-hidden bg-neutral-100 text-neutral-900';
const HEADER_BAR_CLASS =
  'flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-neutral-200 bg-white px-4 py-3 md:px-6 short:py-1.5';
const HEADER_BADGE_CLASS =
  'shrink-0 rounded-full bg-neutral-100 px-3 py-1 text-ui-label text-neutral-700 tabular-nums';
const MAIN_CONTENT_CLASS =
  'flex h-full w-full items-center justify-center overflow-auto px-16 pt-4 pb-32 md:px-24 md:pt-6 md:pb-36 short:px-16 short:pt-2 short:pb-24';
const DOCK_FOOTER_CLASS =
  'pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center gap-3 px-3 pb-4 md:pb-6 short:gap-1.5 short:pb-2';
const NORMAL_BODY_CLASS =
  'flex flex-col items-center justify-center gap-4 md:flex-row md:gap-12 lg:gap-16 short:gap-8';
const NORMAL_INFO_CLASS =
  'flex w-full max-w-64 flex-col items-center gap-2 text-center md:w-64 md:gap-3 short:w-52 short:gap-1.5';
const NORMAL_SPEECH_TITLE_CLASS =
  'text-3xl font-bold text-neutral-900 md:text-4xl lg:text-5xl short:text-2xl';
const NORMAL_CIRCULAR_SIZE_CLASS =
  'size-44 md:size-64 lg:size-80 short:size-40';
const NORMAL_TIME_TEXT_CLASS =
  'text-4xl font-bold text-neutral-900 tabular-nums md:text-5xl lg:text-6xl short:text-3xl';
const TIME_BASED_CAMP_COLUMN_BASE_CLASS =
  'flex flex-col items-center gap-2 transition-opacity md:gap-3 short:gap-1.5';
const TIME_BASED_CAMP_INACTIVE_CLASS = 'opacity-50 grayscale';
const TIME_BASED_CIRCULAR_SIZE_CLASS =
  'size-36 md:size-60 lg:size-72 xl:size-88 short:size-40';
const TIME_BASED_TIME_TEXT_CLASS =
  'text-3xl font-bold text-neutral-900 tabular-nums md:text-5xl lg:text-6xl short:text-3xl';
const FEEDBACK_CIRCULAR_SIZE_CLASS =
  'size-48 md:size-68 lg:size-80 short:size-40';
const FEEDBACK_TIME_TEXT_CLASS =
  'text-4xl font-bold text-neutral-900 tabular-nums md:text-6xl short:text-3xl';
const ACTION_PILL_BUTTON_CLASS =
  'inline-flex min-h-11 items-center justify-center rounded-xl bg-brand px-4 py-2 text-ui-label text-neutral-900 transition-colors hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900';
const FINISHED_CARD_CLASS =
  'flex flex-col items-center gap-4 rounded-3xl border border-neutral-200 bg-white px-8 py-10 text-center shadow-sm';

function formatClock(totalSeconds: number) {
  const safeSeconds = Math.max(0, totalSeconds);
  const { minutes, seconds } = Formatting.formatSecondsToMinutes(safeSeconds);
  return `${Formatting.formatTwoDigits(minutes)}:${Formatting.formatTwoDigits(seconds)}`;
}

function getStanceBadgeClass(stance: Stance) {
  if (stance === 'PROS') {
    return 'bg-stance-blue/15 text-stance-blue';
  }
  if (stance === 'CONS') {
    return 'bg-stance-red/15 text-stance-red';
  }
  return 'bg-neutral-200 text-neutral-700';
}

interface PreviewHeaderProps {
  title: string;
  subtitle: string;
  badge?: string;
}

function PreviewHeader(props: PreviewHeaderProps) {
  const { title, subtitle, badge } = props;

  return (
    <header className={HEADER_BAR_CLASS}>
      <div className="flex min-w-0 items-center gap-3">
        <span className="truncate text-ui-label text-neutral-900">{title}</span>
        <span className="hidden text-ui-caption text-neutral-500 md:inline">
          |
        </span>
        <span className="hidden truncate text-ui-caption text-neutral-600 md:inline">
          {subtitle}
        </span>
      </div>
      {badge !== undefined && (
        <span className={HEADER_BADGE_CLASS}>{badge}</span>
      )}
    </header>
  );
}

interface PreviewShellProps {
  header: ReactNode;
  main: ReactNode;
  turnNav?: ReactNode;
  popover?: ReactNode;
  dock: ReactNode;
  modal?: ReactNode;
}

function PreviewShell(props: PreviewShellProps) {
  const { header, main, turnNav, popover, dock, modal } = props;

  return (
    <div className={PAGE_SHELL_CLASS}>
      {header}
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <main className={MAIN_CONTENT_CLASS}>{main}</main>
        <div
          data-testid="timer-controls-overlay-layer"
          className="pointer-events-none absolute inset-0"
        >
          {turnNav}
          <div className={DOCK_FOOTER_CLASS}>
            {popover !== undefined && (
              <div className="pointer-events-auto">{popover}</div>
            )}
            <div className="pointer-events-auto flex w-full justify-center">
              {dock}
            </div>
          </div>
        </div>
      </div>
      {modal}
    </div>
  );
}

interface NormalTimerLayoutProps {
  initialAnswerOpen?: boolean;
}

function NormalTimerLayout(props: NormalTimerLayoutProps) {
  const { initialAnswerOpen = false } = props;
  const { t } = useTranslation();

  const [roundIndex, setRoundIndex] = useState(1);
  const currentRound = NORMAL_ROUNDS[roundIndex];
  const [remainingSeconds, setRemainingSeconds] = useState(
    currentRound.initialRemaining,
  );
  const [isRunning, setIsRunning] = useState(true);
  const [isFinished, setIsFinished] = useState(false);

  const [isAnswerOpen, setIsAnswerOpen] = useState(initialAnswerOpen);
  const [answerStatus, setAnswerStatus] = useState<'running' | 'stopped'>(
    initialAnswerOpen ? 'running' : 'stopped',
  );
  const [answerElapsed, setAnswerElapsed] = useState(
    initialAnswerOpen ? 12.4 : 0,
  );
  const [isTimeoutOpen, setIsTimeoutOpen] = useState(false);
  const timeoutUsage = useTimeoutUsage('storybook-dock-preview');

  const computedProgress =
    currentRound.duration > 0
      ? ((currentRound.duration - remainingSeconds) / currentRound.duration) *
        100
      : 0;
  const progressMotionValue = useMotionValue(computedProgress);

  useEffect(() => {
    progressMotionValue.set(computedProgress);
  }, [computedProgress, progressMotionValue]);

  useEffect(() => {
    if (!isRunning || isFinished) {
      return;
    }

    const timerId = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      window.clearInterval(timerId);
    };
  }, [isRunning, isFinished]);

  useEffect(() => {
    if (!isAnswerOpen || answerStatus !== 'running') {
      return;
    }

    const answerTimerId = window.setInterval(() => {
      setAnswerElapsed((prev) => Number((prev + 0.1).toFixed(1)));
    }, 100);

    return () => {
      window.clearInterval(answerTimerId);
    };
  }, [isAnswerOpen, answerStatus]);

  const resetAnswerTimer = () => {
    setIsAnswerOpen(false);
    setAnswerStatus('stopped');
    setAnswerElapsed(0);
  };

  const handleGoToOtherItem = (isPrev: boolean) => {
    const nextIndex = isPrev ? roundIndex - 1 : roundIndex + 1;
    if (nextIndex < 0 || nextIndex >= NORMAL_ROUNDS.length) {
      return;
    }

    setRoundIndex(nextIndex);
    setRemainingSeconds(NORMAL_ROUNDS[nextIndex].initialRemaining);
    setIsRunning(false);
    setIsFinished(false);
    resetAnswerTimer();
  };

  const handleReset = () => {
    setIsRunning(false);
    setRemainingSeconds(currentRound.duration);
    resetAnswerTimer();
  };

  const handleToggleAnswerTimer = () => {
    if (isAnswerOpen) {
      resetAnswerTimer();
      return;
    }

    setIsAnswerOpen(true);
    setAnswerStatus('running');
    setAnswerElapsed(0);
  };

  const handleOpenTimeoutModal = () => {
    setIsRunning(false);
    setIsTimeoutOpen(true);
  };

  const handleRestartDebate = () => {
    setRoundIndex(0);
    setRemainingSeconds(NORMAL_ROUNDS[0].initialRemaining);
    setIsRunning(false);
    setIsFinished(false);
    resetAnswerTimer();
  };

  return (
    <PreviewShell
      header={
        <PreviewHeader
          title={t('토론 시간표 미리보기')}
          subtitle={t('인공지능 규제 찬반 토론')}
          badge={`${roundIndex + 1} / ${NORMAL_ROUNDS.length}`}
        />
      }
      main={
        isFinished ? (
          <div className={FINISHED_CARD_CLASS}>
            <p className="text-ui-title text-neutral-900">
              {t('토론이 종료되었습니다.')}
            </p>
            <button
              type="button"
              aria-label={t('다시 시작')}
              onClick={handleRestartDebate}
              className={ACTION_PILL_BUTTON_CLASS}
            >
              {t('다시 시작')}
            </button>
          </div>
        ) : (
          <div className={NORMAL_BODY_CLASS}>
            <div className={NORMAL_INFO_CLASS}>
              {currentRound.team !== null && (
                <span
                  className={clsx(
                    'rounded-full px-3 py-1 text-ui-label',
                    getStanceBadgeClass(currentRound.stance),
                  )}
                >
                  {t('{{team}} 팀', { team: t(currentRound.team) })}
                </span>
              )}
              <h1 className={NORMAL_SPEECH_TITLE_CLASS}>
                {t(currentRound.speechType)}
              </h1>
              {currentRound.speaker !== null && (
                <p className="text-ui-body text-neutral-600 md:text-ui-title short:text-ui-caption">
                  {t('{{speaker}} 토론자', { speaker: currentRound.speaker })}
                </p>
              )}
            </div>

            <CircularTimer
              progress={progressMotionValue}
              stance={currentRound.stance}
              strokeWidth={12}
              className={NORMAL_CIRCULAR_SIZE_CLASS}
            >
              <span className={NORMAL_TIME_TEXT_CLASS}>
                {formatClock(remainingSeconds)}
              </span>
            </CircularTimer>
          </div>
        )
      }
      turnNav={
        isFinished ? undefined : (
          <TimerTurnNavigateButtons
            index={roundIndex}
            totalRounds={NORMAL_ROUNDS.length}
            goToOtherItem={handleGoToOtherItem}
            openDoneModal={() => {
              setIsRunning(false);
              resetAnswerTimer();
              setIsFinished(true);
            }}
            onEvent={(invoke) => {
              invoke();
            }}
          />
        )
      }
      popover={
        <AnswerTimePopover
          isOpen={isAnswerOpen}
          elapsedTime={answerElapsed}
          answerTime={30}
          status={answerStatus}
          onStop={() => setAnswerStatus('stopped')}
          onReset={() => setAnswerElapsed(0)}
          onClose={resetAnswerTimer}
        />
      }
      dock={
        <NormalTimerDock
          stance={currentRound.stance}
          isRunning={isRunning}
          isAnswerTimeEnabled
          isAnswerTimerActive={isAnswerOpen}
          isAdditionalTimerAvailable
          isTimeoutOpen={isTimeoutOpen}
          onStart={() => setIsRunning(true)}
          onPause={() => setIsRunning(false)}
          onReset={handleReset}
          onToggleAnswerTimer={handleToggleAnswerTimer}
          onOpenTimeoutModal={handleOpenTimeoutModal}
        />
      }
      modal={
        <TimeoutTimerModal
          isOpen={isTimeoutOpen}
          onClose={() => setIsTimeoutOpen(false)}
          initialSeconds={90}
          usage={timeoutUsage.usage}
          teamNames={{ PROS: '찬성', CONS: '반대' }}
          onUsageStart={timeoutUsage.incrementCount}
          onUsageElapse={timeoutUsage.addSeconds}
          onUsageEdit={timeoutUsage.updateTeamUsage}
        />
      }
    />
  );
}

interface TimeBasedTimerLayoutProps {
  language: StoryLanguage;
}

function TimeBasedTimerLayout(props: TimeBasedTimerLayoutProps) {
  const { language } = props;
  const { t } = useTranslation();

  const TOTAL_SECONDS = 300;
  const [roundIndex, setRoundIndex] = useState(1);
  const [selectedStance, setSelectedStance] = useState<TimeBasedStance>('PROS');
  const [prosRemaining, setProsRemaining] = useState(225);
  const [consRemaining, setConsRemaining] = useState(240);
  const [prosRunning, setProsRunning] = useState(true);
  const [consRunning, setConsRunning] = useState(false);

  const [isAnswerOpen, setIsAnswerOpen] = useState(false);
  const [answerStatus, setAnswerStatus] = useState<'running' | 'stopped'>(
    'stopped',
  );
  const [answerElapsed, setAnswerElapsed] = useState(0);

  const dockWrapperRef = useRef<HTMLDivElement>(null);
  const [centerSubDockWidth, setCenterSubDockWidth] = useState(0);

  const prosProgressValue =
    ((TOTAL_SECONDS - prosRemaining) / TOTAL_SECONDS) * 100;
  const consProgressValue =
    ((TOTAL_SECONDS - consRemaining) / TOTAL_SECONDS) * 100;
  const prosProgress = useMotionValue(prosProgressValue);
  const consProgress = useMotionValue(consProgressValue);

  useEffect(() => {
    prosProgress.set(prosProgressValue);
  }, [prosProgress, prosProgressValue]);

  useEffect(() => {
    consProgress.set(consProgressValue);
  }, [consProgress, consProgressValue]);

  useLayoutEffect(() => {
    const wrapper = dockWrapperRef.current;
    if (!wrapper) {
      return;
    }

    const subDock = wrapper.querySelector<HTMLElement>(
      '[data-testid="center-sub-dock"]',
    );
    if (!subDock) {
      return;
    }

    const updateWidth = () => {
      setCenterSubDockWidth(subDock.getBoundingClientRect().width);
    };

    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(subDock);

    return () => {
      observer.disconnect();
    };
  }, [language]);

  useEffect(() => {
    if (!prosRunning) {
      return;
    }

    const timerId = window.setInterval(() => {
      setProsRemaining((prev) => {
        if (prev <= 1) {
          setProsRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      window.clearInterval(timerId);
    };
  }, [prosRunning]);

  useEffect(() => {
    if (!consRunning) {
      return;
    }

    const timerId = window.setInterval(() => {
      setConsRemaining((prev) => {
        if (prev <= 1) {
          setConsRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      window.clearInterval(timerId);
    };
  }, [consRunning]);

  useEffect(() => {
    if (!isAnswerOpen || answerStatus !== 'running') {
      return;
    }

    const answerTimerId = window.setInterval(() => {
      setAnswerElapsed((prev) => Number((prev + 0.1).toFixed(1)));
    }, 100);

    return () => {
      window.clearInterval(answerTimerId);
    };
  }, [isAnswerOpen, answerStatus]);

  const resetAnswerTimer = () => {
    setIsAnswerOpen(false);
    setAnswerStatus('stopped');
    setAnswerElapsed(0);
  };

  const handleSwitchCamp = () => {
    const nextStance: TimeBasedStance =
      selectedStance === 'PROS' ? 'CONS' : 'PROS';
    const wasRunning = selectedStance === 'PROS' ? prosRunning : consRunning;

    setSelectedStance(nextStance);
    setProsRunning(nextStance === 'PROS' && wasRunning);
    setConsRunning(nextStance === 'CONS' && wasRunning);
    resetAnswerTimer();
  };

  const handleToggleAnswerTimer = () => {
    if (isAnswerOpen) {
      resetAnswerTimer();
      return;
    }

    setIsAnswerOpen(true);
    setAnswerStatus('running');
    setAnswerElapsed(0);
  };

  return (
    <PreviewShell
      header={
        <PreviewHeader
          title={t('자유토론')}
          subtitle={t('인공지능 규제 찬반 토론')}
          badge={`${roundIndex + 1} / 3`}
        />
      }
      main={
        <div className={TIME_BASED_DOCK_ROW_CLASS}>
          <div
            className={clsx(
              TIME_BASED_CAMP_COLUMN_BASE_CLASS,
              selectedStance !== 'PROS' && TIME_BASED_CAMP_INACTIVE_CLASS,
            )}
          >
            <div className="flex items-center gap-2">
              <span className="text-xl font-bold text-neutral-900 short:text-base">
                {t('찬성')}
              </span>
              {selectedStance === 'PROS' && (
                <span className="rounded-full bg-stance-blue/15 px-2.5 py-0.5 text-sm font-semibold text-stance-blue">
                  {t('발언 중')}
                </span>
              )}
            </div>
            <div data-testid="pros-circular-timer">
              <CircularTimer
                progress={prosProgress}
                stance="PROS"
                strokeWidth={12}
                className={TIME_BASED_CIRCULAR_SIZE_CLASS}
              >
                <span className={TIME_BASED_TIME_TEXT_CLASS}>
                  {formatClock(prosRemaining)}
                </span>
              </CircularTimer>
            </div>
          </div>

          <div
            aria-hidden="true"
            className="hidden md:block"
            style={
              centerSubDockWidth > 0
                ? { width: `${centerSubDockWidth}px` }
                : undefined
            }
          />

          <div
            className={clsx(
              TIME_BASED_CAMP_COLUMN_BASE_CLASS,
              selectedStance !== 'CONS' && TIME_BASED_CAMP_INACTIVE_CLASS,
            )}
          >
            <div className="flex items-center gap-2">
              <span className="text-xl font-bold text-neutral-900 short:text-base">
                {t('반대')}
              </span>
              {selectedStance === 'CONS' && (
                <span className="rounded-full bg-stance-red/15 px-2.5 py-0.5 text-sm font-semibold text-stance-red">
                  {t('발언 중')}
                </span>
              )}
            </div>
            <div data-testid="cons-circular-timer">
              <CircularTimer
                progress={consProgress}
                stance="CONS"
                strokeWidth={12}
                className={TIME_BASED_CIRCULAR_SIZE_CLASS}
              >
                <span className={TIME_BASED_TIME_TEXT_CLASS}>
                  {formatClock(consRemaining)}
                </span>
              </CircularTimer>
            </div>
          </div>
        </div>
      }
      turnNav={
        <TimerTurnNavigateButtons
          index={roundIndex}
          totalRounds={3}
          goToOtherItem={(isPrev) => {
            const nextIndex = isPrev ? roundIndex - 1 : roundIndex + 1;
            if (nextIndex >= 0 && nextIndex < 3) {
              setRoundIndex(nextIndex);
            }
          }}
          openDoneModal={() => {
            setProsRunning(false);
            setConsRunning(false);
          }}
          onEvent={(invoke) => {
            invoke();
          }}
        />
      }
      popover={
        <AnswerTimePopover
          isOpen={isAnswerOpen}
          elapsedTime={answerElapsed}
          answerTime={30}
          status={answerStatus}
          onStop={() => setAnswerStatus('stopped')}
          onReset={() => setAnswerElapsed(0)}
          onClose={resetAnswerTimer}
        />
      }
      dock={
        <div
          ref={dockWrapperRef}
          className="flex w-full items-center justify-center"
        >
          <TimeBasedTimerDock
            selectedStance={selectedStance}
            prosControl={{
              isRunning: prosRunning,
              onStart: () => {
                if (selectedStance === 'PROS') {
                  setProsRunning(true);
                }
              },
              onPause: () => setProsRunning(false),
              onReset: () => {
                setProsRunning(false);
                setProsRemaining(TOTAL_SECONDS);
              },
            }}
            consControl={{
              isRunning: consRunning,
              onStart: () => {
                if (selectedStance === 'CONS') {
                  setConsRunning(true);
                }
              },
              onPause: () => setConsRunning(false),
              onReset: () => {
                setConsRunning(false);
                setConsRemaining(TOTAL_SECONDS);
              },
            }}
            canSwitchCamp
            isAnswerTimeEnabled
            isAnswerTimerActive={isAnswerOpen}
            onSwitchCamp={handleSwitchCamp}
            onToggleAnswerTimer={handleToggleAnswerTimer}
          />
        </div>
      }
    />
  );
}

interface FeedbackTimerLayoutProps {
  onGoToDebateEnd: () => void;
}

function FeedbackTimerLayout(props: FeedbackTimerLayoutProps) {
  const { onGoToDebateEnd } = props;
  const { t } = useTranslation();

  const [configuredSeconds, setConfiguredSeconds] = useState(300);
  const [remainingSeconds, setRemainingSeconds] = useState(225);
  const [isRunning, setIsRunning] = useState(false);

  const computedProgress =
    configuredSeconds > 0
      ? ((configuredSeconds - remainingSeconds) / configuredSeconds) * 100
      : 100;
  const progressMotionValue = useMotionValue(computedProgress);

  useEffect(() => {
    progressMotionValue.set(computedProgress);
  }, [computedProgress, progressMotionValue]);

  useEffect(() => {
    if (!isRunning) {
      return;
    }

    const timerId = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      window.clearInterval(timerId);
    };
  }, [isRunning]);

  const handleAdjustTime = (deltaSeconds: number) => {
    if (isRunning) {
      return;
    }

    const nextRemaining = Math.max(0, remainingSeconds + deltaSeconds);
    setRemainingSeconds(nextRemaining);
    setConfiguredSeconds(Math.max(nextRemaining, 60));
  };

  return (
    <PreviewShell
      header={
        <PreviewHeader
          title={t('피드백 타이머')}
          subtitle={t('심사평 및 Q&A용 타이머')}
        />
      }
      main={
        <div className={NORMAL_BODY_CLASS}>
          <div className={NORMAL_INFO_CLASS}>
            <span className="rounded-full bg-brand/25 px-3 py-1 text-ui-label text-neutral-900">
              {t('남은 시간')}
            </span>
            <h1 className={NORMAL_SPEECH_TITLE_CLASS}>{t('피드백 타이머')}</h1>
            <p className="text-ui-body text-neutral-600 short:text-ui-caption">
              {t('심사평 및 Q&A용 타이머')}
            </p>
          </div>

          <CircularTimer
            progress={progressMotionValue}
            stance="NEUTRAL"
            boxType="FEEDBACK"
            strokeWidth={12}
            className={FEEDBACK_CIRCULAR_SIZE_CLASS}
          >
            <span className={FEEDBACK_TIME_TEXT_CLASS}>
              {formatClock(remainingSeconds)}
            </span>
          </CircularTimer>
        </div>
      }
      dock={
        <FeedbackTimerDock
          isRunning={isRunning}
          canStart={remainingSeconds > 0}
          onAdjustTime={handleAdjustTime}
          onStart={() => {
            if (remainingSeconds > 0) {
              setIsRunning(true);
            }
          }}
          onPause={() => setIsRunning(false)}
          onReset={() => {
            setIsRunning(false);
            setRemainingSeconds(configuredSeconds);
          }}
          onGoToDebateEnd={onGoToDebateEnd}
        />
      }
    />
  );
}

function TimerDockLayoutPreview(props: TimerDockLayoutPreviewProps) {
  const { mode, language, initialAnswerOpen, onDebateEndAction } = props;
  const storyI18n = useMemo(
    () => STORY_I18N.cloneInstance({ lng: language }),
    [language],
  );

  return (
    <I18nextProvider i18n={storyI18n}>
      {mode === 'normal' && (
        <NormalTimerLayout initialAnswerOpen={initialAnswerOpen} />
      )}
      {mode === 'time-based' && <TimeBasedTimerLayout language={language} />}
      {mode === 'feedback' && (
        <FeedbackTimerLayout
          onGoToDebateEnd={() => {
            onDebateEndAction?.();
          }}
        />
      )}
    </I18nextProvider>
  );
}

function createViewportConfig(
  width: number,
  height: number,
  language: StoryLanguage = 'ko',
): Pick<Story, 'parameters' | 'globals'> {
  return {
    parameters: {
      language,
      layout: 'fullscreen',
      docs: { story: { inline: false, iframeHeight: height } },
      viewport: {
        options: {
          dockLayoutViewport: {
            name: `${width} × ${height}`,
            styles: { width: `${width}px`, height: `${height}px` },
            type: width < 768 ? 'mobile' : 'desktop',
          },
        },
      },
    },
    globals: { viewport: { value: 'dockLayoutViewport', isRotated: false } },
  };
}

const meta: Meta<typeof TimerDockLayoutPreview> = {
  title: 'page/TimerPage/TimerDockLayoutPreview',
  component: TimerDockLayoutPreview,
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
    language: 'ko',
  },
  args: {
    mode: 'normal',
    language: 'ko',
    initialAnswerOpen: false,
    onDebateEndAction: fn(),
  },
  render: function Render(args, context) {
    const language: StoryLanguage =
      context.parameters.language === 'en' ? 'en' : 'ko';

    return <TimerDockLayoutPreview {...args} language={language} />;
  },
};

export default meta;

type Story = StoryObj<typeof TimerDockLayoutPreview>;

function assertOverlayLayer(canvas: ReturnType<typeof within>) {
  const overlayLayer = canvas.getByTestId('timer-controls-overlay-layer');
  const overlayStyle = window.getComputedStyle(overlayLayer);

  expect(overlayStyle.zIndex).toBe('auto');
  expect(overlayStyle.pointerEvents).toBe('none');
}

export const NormalTimerFullLayout: Story = {
  args: {
    mode: 'normal',
    initialAnswerOpen: false,
  },
  ...createViewportConfig(1280, 800, 'ko'),
  play: async ({ canvasElement }) => {
    if (window.innerWidth < 768) {
      return;
    }

    const canvas = within(canvasElement);

    await waitFor(() => {
      assertOverlayLayer(canvas);

      const primaryDock = canvasElement.querySelector(
        '[data-dock-tier="primary"]',
      );
      const timeoutSubDock = canvas.getByTestId('timeout-sub-dock');
      const answerSubDock = canvas.getByTestId('answer-sub-dock');
      const dockRegion = canvas.getByRole('region', {
        name: /일반 타이머 조작부|Standard timer controls/,
      });
      const rightSlot = canvas.getByTestId('turn-nav-right-slot');

      expect(primaryDock).not.toBeNull();
      expect(timeoutSubDock).toBeInTheDocument();
      expect(answerSubDock).toBeInTheDocument();

      const primaryRect = primaryDock!.getBoundingClientRect();
      const timeoutRect = timeoutSubDock.getBoundingClientRect();
      const answerRect = answerSubDock.getBoundingClientRect();
      const dockRect = dockRegion.getBoundingClientRect();
      const rightSlotRect = rightSlot.getBoundingClientRect();
      const rightSlotCenterY = rightSlotRect.top + rightSlotRect.height / 2;
      const primaryCenterX = primaryRect.left + primaryRect.width / 2;

      expect(primaryRect.height).toBeGreaterThan(timeoutRect.height);
      expect(primaryRect.height).toBeGreaterThan(answerRect.height);
      expect(timeoutRect.right).toBeLessThanOrEqual(primaryRect.left);
      expect(primaryRect.right).toBeLessThanOrEqual(answerRect.left);
      expect(
        Math.abs(primaryCenterX - window.innerWidth / 2),
      ).toBeLessThanOrEqual(2);
      expect(rightSlotCenterY).toBeLessThan(dockRect.top);
    });

    expect(
      canvas.getByRole('region', {
        name: /일반 타이머 조작부|Standard timer controls/,
      }),
    ).toBeInTheDocument();
  },
};

async function assertTimeBasedDockLayout(canvasElement: HTMLElement) {
  if (window.innerWidth < 768) {
    return;
  }

  const canvas = within(canvasElement);

  await waitFor(() => {
    assertOverlayLayer(canvas);

    const prosTimer = canvas.getByTestId('pros-circular-timer');
    const consTimer = canvas.getByTestId('cons-circular-timer');
    const prosDock = canvas.getByTestId('pros-primary-dock');
    const consDock = canvas.getByTestId('cons-primary-dock');
    const centerSubDock = canvas.getByTestId('center-sub-dock');

    const prosTimerRect = prosTimer.getBoundingClientRect();
    const prosDockRect = prosDock.getBoundingClientRect();
    const consTimerRect = consTimer.getBoundingClientRect();
    const consDockRect = consDock.getBoundingClientRect();
    const subDockRect = centerSubDock.getBoundingClientRect();

    const prosTimerCenterX = prosTimerRect.left + prosTimerRect.width / 2;
    const prosDockCenterX = prosDockRect.left + prosDockRect.width / 2;
    const consTimerCenterX = consTimerRect.left + consTimerRect.width / 2;
    const consDockCenterX = consDockRect.left + consDockRect.width / 2;

    expect(prosDockRect.right).toBeLessThanOrEqual(subDockRect.left);
    expect(subDockRect.right).toBeLessThanOrEqual(consDockRect.left);
    expect(Math.abs(prosTimerCenterX - prosDockCenterX)).toBeLessThanOrEqual(2);
    expect(Math.abs(consTimerCenterX - consDockCenterX)).toBeLessThanOrEqual(2);
    expect(prosDockRect.height).toBeGreaterThan(subDockRect.height);
    expect(consDockRect.height).toBeGreaterThan(subDockRect.height);
  });
}

export const TimeBasedTimerFullLayout: Story = {
  args: {
    mode: 'time-based',
  },
  ...createViewportConfig(1280, 800, 'ko'),
  play: async ({ canvasElement }) => {
    await assertTimeBasedDockLayout(canvasElement);
  },
};

export const TimeBasedTabletBoundary: Story = {
  args: {
    mode: 'time-based',
  },
  ...createViewportConfig(768, 900, 'ko'),
  play: async ({ canvasElement }) => {
    await assertTimeBasedDockLayout(canvasElement);
  },
};

export const FeedbackTimerFullLayout: Story = {
  args: {
    mode: 'feedback',
  },
  ...createViewportConfig(1280, 800, 'ko'),
};

export const ShortViewportComparison: Story = {
  args: {
    mode: 'normal',
    initialAnswerOpen: false,
  },
  ...createViewportConfig(1024, 480, 'ko'),
};

export const NarrowMobileComparison: Story = {
  args: {
    mode: 'normal',
    initialAnswerOpen: false,
  },
  ...createViewportConfig(375, 667, 'ko'),
};

export const EnglishFullLayout: Story = {
  args: {
    mode: 'normal',
    language: 'en',
    initialAnswerOpen: true,
  },
  ...createViewportConfig(1280, 800, 'en'),
};
