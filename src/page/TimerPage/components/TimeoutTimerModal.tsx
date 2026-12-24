import clsx from 'clsx';
import {
  type FocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent,
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';
import { GiPauseButton } from 'react-icons/gi';
import ModalFrame from '../../../components/ModalFrame/ModalFrame';
import Tooltip from '../../../components/Tooltip/Tooltip';
import DTClose from '../../../components/icons/Close';
import DTEdit from '../../../components/icons/Edit';
import DTPlay from '../../../components/icons/Play';
import { TimeBasedStance } from '../../../types/type';
import { Formatting } from '../../../util/formatting';
import { GlobalPortal } from '../../../util/GlobalPortal';
import { TimeoutTeamUsage, TimeoutUsage } from '../../../util/timeoutUsage';
import useCircularTimerAnimation from '../hooks/useCircularTimerAnimation';
import useTimeoutTimer from '../hooks/useTimeoutTimer';
import CircularTimer from './CircularTimer';

/** 작전 시간 모달(`TimeoutTimerModal`) 컴포넌트 Props */
export interface TimeoutTimerModalProps {
  /** 모달 열림 여부 */
  isOpen: boolean;
  /** 모달 닫기 콜백 (배경 클릭·Escape·닫기 버튼 모두 이 콜백으로 수렴하며 닫힐 때 내부 타이머가 초기화됨) */
  onClose: () => void;
  /** 상위 페이지에서 강제 일시정지 신호를 보낼 때 증가하는 카운터 (선택적) */
  pauseRevision?: number;
  /** 테스트·Story용 초기 시간(초, 기본값 0) */
  initialSeconds?: number;
  /** 찬성·반대 팀별 사용 횟수와 누적 사용 시간 */
  usage: TimeoutUsage;
  /** 팀 카드에 표시할 팀 이름 */
  teamNames: Record<TimeBasedStance, string>;
  /** 팀을 고른 채 재생할 때 호출 (모달을 연 동안 팀별 한 번만) */
  onUsageStart: (team: TimeBasedStance) => void;
  /** 선택한 팀의 작전 시간이 실제로 흐른 시간을 정수 초 단위로 알림 (1초 미만은 모아 두었다가 알림) */
  onUsageElapse: (team: TimeBasedStance, seconds: number) => void;
  /** 사용자가 사용 횟수·누적 사용 시간을 직접 수정했을 때 호출 */
  onUsageEdit: (
    team: TimeBasedStance,
    changes: Partial<TimeoutTeamUsage>,
  ) => void;
}

type TimeoutTimerModalBodyProps = Omit<TimeoutTimerModalProps, 'isOpen'> & {
  initialSeconds: number;
};

type UsageField = 'count' | 'seconds';

interface UsageEditTarget {
  team: TimeBasedStance;
  field: UsageField;
}

interface TimeAdjustOption {
  deltaSeconds: number;
  labelKey: string;
  tooltipKey: string;
}

const TIMEOUT_TEAMS: readonly TimeBasedStance[] = ['PROS', 'CONS'];

const DECREASE_TIME_OPTIONS: readonly TimeAdjustOption[] = [
  { deltaSeconds: -60, labelKey: '-1분', tooltipKey: '1분 줄이기' },
  { deltaSeconds: -30, labelKey: '-30초', tooltipKey: '30초 줄이기' },
];

const INCREASE_TIME_OPTIONS: readonly TimeAdjustOption[] = [
  { deltaSeconds: 30, labelKey: '+30초', tooltipKey: '30초 늘리기' },
  { deltaSeconds: 60, labelKey: '+1분', tooltipKey: '1분 늘리기' },
];

// 세로 여유가 부족한 넓은 화면(가로 928px 이상·세로 769px 이하)은 팀 기록을 오른쪽으로 보내는 2열 배치를 사용함
const MODAL_BODY_CLASS =
  'flex w-[min(720px,calc(100vw-48px))] flex-col gap-5 px-5 pt-6 pb-7 md:px-8 text-neutral-900 outline-none [@media(min-width:928px)_and_(max-height:769px)]:w-auto short:gap-3 short:px-5 short:pt-4 short:pb-4';

const MODAL_CONTENT_CLASS =
  'flex flex-col items-center gap-5 [@media(min-width:928px)_and_(max-height:769px)]:flex-row [@media(min-width:928px)_and_(max-height:769px)]:gap-8 short:gap-3';

// 좁은 화면에서는 시간 조절 버튼이 잘리지 않도록 가용 너비 안에서 줄바꿈함
const TIME_CONTROLS_CLASS =
  'flex max-w-full flex-wrap items-center justify-center gap-2 md:gap-3 short:gap-2';

const PLAY_PAUSE_SLOT_CLASS =
  'flex basis-full justify-center max-md:order-first md:basis-auto';

const TIMER_COLUMN_CLASS = 'flex flex-col items-center gap-5 short:gap-3';

const USAGE_COLUMN_CLASS =
  'flex w-full flex-col gap-2.5 [@media(min-width:928px)_and_(max-height:769px)]:w-[300px] [@media(min-width:928px)_and_(max-height:769px)]:shrink-0';

const TEAM_GRID_CLASS =
  'grid w-full grid-cols-1 gap-3 md:grid-cols-2 [@media(min-width:928px)_and_(max-height:769px)]:grid-cols-1';

// 원형 타이머 지름: 1열은 제목·버튼·팀 기록 높이(약 450px)를, 2열은 제목·버튼 높이(약 280px)를 뺀 화면 높이에 맞춤
const CIRCLE_WRAPPER_CLASS =
  '@container aspect-square size-[clamp(200px,calc(100dvh-450px),min(520px,45vw))] [@media(min-width:928px)_and_(max-height:769px)]:size-[clamp(200px,calc(100dvh-280px),460px)] short:size-[clamp(150px,calc(100dvh-210px),300px)]';

const DIGITS_CLASS =
  'flex w-full items-center justify-center gap-[3cqw] text-[19cqw] leading-none font-bold text-default-black tabular-nums';

const CLOSE_BUTTON_CLASS =
  'flex size-11 items-center justify-center rounded-xl text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 motion-reduce:transition-none';

const ADJUST_BUTTON_CLASS =
  'h-11 min-w-14 rounded-2xl border border-neutral-300 bg-white px-2.5 text-ui-label md:h-13 md:min-w-22 md:px-4 text-neutral-800 tabular-nums shadow-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 enabled:hover:border-neutral-400 enabled:hover:bg-neutral-50 enabled:active:bg-neutral-100 disabled:cursor-not-allowed disabled:border-neutral-200 disabled:bg-neutral-50 disabled:text-neutral-300 disabled:shadow-none motion-reduce:transition-none short:h-11 short:min-w-16 short:px-2.5';

const PLAY_PAUSE_BUTTON_CLASS =
  'mx-1.5 flex size-14 shrink-0 md:mx-3 md:size-18 items-center justify-center rounded-full bg-neutral-900 text-white shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 enabled:hover:bg-neutral-700 disabled:cursor-not-allowed disabled:bg-neutral-300 short:mx-1.5 short:size-14';

const TEAM_CARD_BASE_CLASS =
  'group relative flex flex-col gap-1.5 rounded-2xl border-[1.5px] px-3.5 pt-2.5 pb-3 transition-colors motion-reduce:transition-none';

// 카드 전체를 덮는 선택 버튼. 값 편집 버튼은 DOM 순서상 뒤에 두어 이 버튼 위에 그려짐
const TEAM_SELECT_BUTTON_CLASS =
  'absolute inset-0 rounded-[14px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 enabled:cursor-pointer disabled:cursor-not-allowed';

// 카드에 호버·키보드 포커스가 있을 때만 보이는 선택/해제 안내
const TEAM_SELECT_HINT_CLASS =
  'ms-auto rounded-full px-2 py-0.5 text-xs font-bold opacity-0 transition-opacity group-has-[[data-team-select]:enabled:hover]:opacity-100 group-has-[[data-team-select]:focus-visible]:opacity-100 motion-reduce:transition-none';

const USAGE_VALUE_BUTTON_CLASS =
  'relative -mr-1.5 inline-flex items-center gap-1.5 rounded-lg border border-transparent px-1.5 py-0.5 tabular-nums transition-colors hover:border-neutral-300 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-neutral-900 motion-reduce:transition-none';

const USAGE_INPUT_CLASS =
  'h-7 w-12 rounded-lg border border-neutral-300 bg-white px-1.5 text-right text-ui-caption font-semibold text-neutral-900 tabular-nums focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-neutral-900';

interface TeamToneClass {
  selected: string;
  hover: string;
  radio: string;
  radioHover: string;
  badge: string;
}

const TEAM_TONE_CLASS: Record<TimeBasedStance, TeamToneClass> = {
  PROS: {
    selected: 'border-stance-blue bg-stance-blue/6',
    hover:
      'has-[[data-team-select]:enabled:hover]:border-stance-blue/55 has-[[data-team-select]:enabled:hover]:bg-stance-blue/7',
    radio: 'border-[5px] border-stance-blue',
    radioHover:
      'group-has-[[data-team-select]:enabled:hover]:border-stance-blue',
    badge: 'bg-stance-blue/10 text-stance-blue',
  },
  CONS: {
    selected: 'border-stance-red bg-stance-red/6',
    hover:
      'has-[[data-team-select]:enabled:hover]:border-stance-red/55 has-[[data-team-select]:enabled:hover]:bg-stance-red/7',
    radio: 'border-[5px] border-stance-red',
    radioHover:
      'group-has-[[data-team-select]:enabled:hover]:border-stance-red',
    badge: 'bg-stance-red/10 text-stance-red',
  },
};

const STANCE_CHIP_CLASS =
  'shrink-0 rounded-md px-1.5 py-0.5 text-xs font-semibold';

const STANCE_CHIP_TONE: Record<TimeBasedStance, string> = {
  PROS: 'bg-stance-blue/10 text-stance-blue',
  CONS: 'bg-stance-red/10 text-stance-red',
};

const LIVE_BADGE_CLASS: Record<TimeBasedStance, string> = {
  PROS: 'bg-stance-blue text-white',
  CONS: 'bg-stance-red text-white',
};

function toNonNegativeInteger(value: string): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0;
}

function TimeoutTimerModalBody(props: TimeoutTimerModalBodyProps) {
  const {
    onClose,
    pauseRevision,
    initialSeconds,
    usage,
    teamNames,
    onUsageStart,
    onUsageElapse,
    onUsageEdit,
  } = props;
  const { t } = useTranslation();
  const titleId = useId();
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const editRef = useRef<HTMLSpanElement | null>(null);
  // 모달을 연 동안 이미 사용 횟수를 올린 팀 (닫으면 Body가 언마운트되어 초기화됨)
  const countedTeamsRef = useRef(new Set<TimeBasedStance>());
  // 팀별로 아직 1초가 차지 않은 실제 사용 시간(초). 정수 초가 모일 때마다 누적 사용 시간에 더함
  const pendingSecondsRef = useRef<Record<TimeBasedStance, number>>({
    PROS: 0,
    CONS: 0,
  });

  const [selectedTeam, setSelectedTeam] = useState<TimeBasedStance | null>(
    null,
  );
  const [editTarget, setEditTarget] = useState<UsageEditTarget | null>(null);
  // 원형 타이머 진행률의 기준 시간(초). 재생 시작·정지 중 조정 시 현재 시간으로 맞춤
  const [durationSeconds, setDurationSeconds] = useState(initialSeconds);

  const { timer, isRunning, startTimer, pauseTimer, resetTimer, adjustTime } =
    useTimeoutTimer({
      initialSeconds,
      pauseRevision,
      onElapse: (seconds) => {
        if (!selectedTeam) {
          return;
        }

        const pending = pendingSecondsRef.current[selectedTeam] + seconds;
        // 부동소수 오차로 1초가 0.9999…초로 남지 않도록 보정해 정수 초만 넘김
        const wholeSeconds = Math.floor(pending + 1e-6);
        pendingSecondsRef.current[selectedTeam] = pending - wholeSeconds;

        if (wholeSeconds > 0) {
          onUsageElapse(selectedTeam, wholeSeconds);
        }
      },
    });

  const { minutes, seconds } = Formatting.formatSecondsToMinutes(timer);
  const minute = Formatting.formatTwoDigits(minutes);
  const second = Formatting.formatTwoDigits(seconds);
  const rawProgress =
    durationSeconds > 0
      ? ((durationSeconds - timer) / durationSeconds) * 100
      : 0;
  const progress = useCircularTimerAnimation(rawProgress, isRunning);

  const playPauseLabel = isRunning
    ? t('작전 시간 일시정지')
    : t('작전 시간 재생');

  const startTimeout = () => {
    if (timer <= 0) {
      return;
    }

    if (selectedTeam && !countedTeamsRef.current.has(selectedTeam)) {
      countedTeamsRef.current.add(selectedTeam);
      onUsageStart(selectedTeam);
    }

    setDurationSeconds((current) => Math.max(current, timer));
    startTimer();
  };

  const handleModalKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (
      event.defaultPrevented ||
      event.repeat ||
      event.isComposing ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey
    ) {
      return;
    }

    if (event.code !== 'KeyR' && event.code !== 'Space') {
      return;
    }

    if (
      event.target instanceof HTMLElement &&
      event.target.closest(
        'input, textarea, select, [contenteditable="true"]',
      ) !== null
    ) {
      return;
    }

    const dialogs = document.querySelectorAll(
      '[role="dialog"], [role="alertdialog"]',
    );
    const currentDialog = bodyRef.current?.closest('[role="dialog"]');
    if (!currentDialog || dialogs[dialogs.length - 1] !== currentDialog) {
      return;
    }

    if (event.code === 'KeyR') {
      event.preventDefault();
      event.stopPropagation();
      resetTimer(0);
      setDurationSeconds(0);
      return;
    }

    if (event.target instanceof HTMLElement && event.target.closest('button')) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    if (isRunning) {
      pauseTimer();
    } else {
      startTimeout();
    }
  });

  useEffect(() => {
    window.addEventListener('keydown', handleModalKeyDown);

    return () => {
      window.removeEventListener('keydown', handleModalKeyDown);
    };
  }, []);

  useEffect(() => {
    if (!editTarget) {
      return;
    }

    const firstInput = editRef.current?.querySelector('input');
    firstInput?.focus();
    firstInput?.select();
  }, [editTarget]);

  const handlePlayPauseClick = () => {
    if (isRunning) {
      pauseTimer();
    } else {
      startTimeout();
    }
  };

  const handleAdjustTimeClick = (
    event: MouseEvent<HTMLButtonElement>,
    deltaSeconds: number,
  ) => {
    const nextTimer = Math.max(0, timer + deltaSeconds);
    adjustTime(deltaSeconds);
    // 실행 중 가감은 진행률 기준에 반영하고, 정지 중 가감은 새 기준으로 다시 시작함
    setDurationSeconds((current) =>
      isRunning ? Math.max(current + deltaSeconds, nextTimer) : nextTimer,
    );

    // 마우스 클릭 후 직후 Space가 시간 조절 버튼을 재클릭하지 않도록 모달 본문으로 포커스 이동
    if (event.detail > 0) {
      bodyRef.current?.focus();
    }
  };

  const handleTeamSelect = (team: TimeBasedStance) => {
    if (isRunning) {
      return;
    }

    setSelectedTeam((current) => (current === team ? null : team));
  };

  const commitEdit = () => {
    if (!editTarget || !editRef.current) {
      return;
    }

    const readInput = (name: string) =>
      toNonNegativeInteger(
        editRef.current?.querySelector<HTMLInputElement>(
          `input[data-usage-input="${name}"]`,
        )?.value ?? '0',
      );

    if (editTarget.field === 'count') {
      onUsageEdit(editTarget.team, { count: readInput('count') });
    } else {
      onUsageEdit(editTarget.team, {
        seconds: readInput('minutes') * 60 + Math.min(59, readInput('seconds')),
      });
    }

    setEditTarget(null);
  };

  const handleEditKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      commitEdit();
    } else if (event.key === 'Escape') {
      // 모달 닫기(ModalFrame의 Escape 처리) 대신 수정만 취소함
      event.preventDefault();
      event.stopPropagation();
      setEditTarget(null);
    }
  };

  const handleEditBlur = (event: FocusEvent<HTMLSpanElement>) => {
    // 분 → 초 칸처럼 같은 편집 영역 안에서 포커스가 옮겨 가면 저장하지 않음
    if (
      event.relatedTarget instanceof Node &&
      event.currentTarget.contains(event.relatedTarget)
    ) {
      return;
    }

    commitEdit();
  };

  const renderAdjustButton = (option: TimeAdjustOption) => {
    const isDecrease = option.deltaSeconds < 0;
    const label = t(option.labelKey);

    return (
      <Tooltip
        key={option.deltaSeconds}
        content={t(option.tooltipKey)}
        placement="top"
      >
        <button
          type="button"
          aria-label={label}
          disabled={isDecrease && timer <= 0}
          onClick={(event) => handleAdjustTimeClick(event, option.deltaSeconds)}
          className={ADJUST_BUTTON_CLASS}
        >
          {label}
        </button>
      </Tooltip>
    );
  };

  const renderUsageValue = (team: TimeBasedStance, field: UsageField) => {
    const teamName = teamNames[team];
    const teamUsage = usage[team];
    const isEditing = editTarget?.team === team && editTarget.field === field;
    const used = Formatting.formatSecondsToMinutes(teamUsage.seconds);

    if (isEditing) {
      return (
        <span
          ref={editRef}
          onBlur={handleEditBlur}
          className="relative inline-flex items-center gap-1 text-ui-caption text-neutral-600"
        >
          {field === 'count' ? (
            <>
              <input
                type="number"
                min={0}
                data-usage-input="count"
                defaultValue={teamUsage.count}
                aria-label={t('{{team}} 팀 사용 횟수', { team: teamName })}
                onKeyDown={handleEditKeyDown}
                className={USAGE_INPUT_CLASS}
              />
              {t('회')}
            </>
          ) : (
            <>
              <input
                type="number"
                min={0}
                data-usage-input="minutes"
                defaultValue={used.minutes}
                aria-label={t('{{team}} 팀 누적 사용 시간 분', {
                  team: teamName,
                })}
                onKeyDown={handleEditKeyDown}
                className={USAGE_INPUT_CLASS}
              />
              {t('분')}
              <input
                type="number"
                min={0}
                max={59}
                data-usage-input="seconds"
                defaultValue={used.seconds}
                aria-label={t('{{team}} 팀 누적 사용 시간 초', {
                  team: teamName,
                })}
                onKeyDown={handleEditKeyDown}
                className={USAGE_INPUT_CLASS}
              />
              {t('초')}
            </>
          )}
        </span>
      );
    }

    const text =
      field === 'count'
        ? t('{{value}}회', { value: teamUsage.count })
        : t('{{minutes}}분 {{seconds}}초', {
            minutes: used.minutes,
            seconds: used.seconds,
          });
    const label =
      field === 'count'
        ? t('{{team}} 팀 사용 횟수 {{value}}회 수정', {
            team: teamName,
            value: teamUsage.count,
          })
        : t('{{team}} 팀 누적 사용 시간 {{minutes}}분 {{seconds}}초 수정', {
            team: teamName,
            minutes: used.minutes,
            seconds: used.seconds,
          });

    return (
      <button
        type="button"
        aria-label={label}
        onClick={() => setEditTarget({ team, field })}
        className={clsx(
          USAGE_VALUE_BUTTON_CLASS,
          field === 'count'
            ? 'text-ui-label text-neutral-900'
            : 'text-ui-caption font-semibold text-neutral-600',
        )}
      >
        <span>{text}</span>
        <DTEdit
          className="size-3.5 text-neutral-400 group-hover:text-neutral-500"
          aria-hidden="true"
        />
      </button>
    );
  };

  const renderTeamCard = (team: TimeBasedStance) => {
    const teamName = teamNames[team];
    const stanceLabel = team === 'PROS' ? t('찬성') : t('반대');
    const tone = TEAM_TONE_CLASS[team];
    const isSelected = selectedTeam === team;
    const isLocked = isRunning;

    return (
      <div
        key={team}
        className={clsx(
          TEAM_CARD_BASE_CLASS,
          isSelected ? tone.selected : 'border-neutral-200 bg-white',
          !isSelected && !isLocked && tone.hover,
          isLocked && !isSelected && 'opacity-55',
        )}
      >
        <button
          type="button"
          data-team-select
          aria-pressed={isSelected}
          aria-label={t('{{team}} 팀 작전 시간 선택', { team: teamName })}
          disabled={isLocked}
          onClick={() => handleTeamSelect(team)}
          className={TEAM_SELECT_BUTTON_CLASS}
        />
        <div className="pointer-events-none relative flex items-center gap-2 py-1">
          <span
            aria-hidden="true"
            className={clsx(
              'size-4.5 shrink-0 rounded-full bg-white',
              isSelected
                ? tone.radio
                : clsx(
                    'border-2 border-neutral-300',
                    !isLocked && tone.radioHover,
                  ),
            )}
          />
          <span className="truncate text-ui-label text-neutral-900">
            {t('{{team}} 팀', { team: teamName })}
          </span>
          {/* 팀 이름만으로 진영을 알 수 없을 때 진영을 함께 표시 */}
          {teamName !== stanceLabel && (
            <span className={clsx(STANCE_CHIP_CLASS, STANCE_CHIP_TONE[team])}>
              {stanceLabel}
            </span>
          )}
          {isSelected && isRunning ? (
            <span
              className={clsx(
                'ms-auto rounded-full px-2 py-0.5 text-xs font-bold',
                LIVE_BADGE_CLASS[team],
              )}
            >
              {t('사용 중')}
            </span>
          ) : (
            !isLocked && (
              <span
                aria-hidden="true"
                className={clsx(TEAM_SELECT_HINT_CLASS, tone.badge)}
              >
                {isSelected ? t('선택 해제') : t('선택')}
              </span>
            )
          )}
        </div>
        <div className="pointer-events-none relative flex min-h-7 items-center justify-between gap-2 *:pointer-events-auto">
          <span className="pointer-events-none! text-ui-caption text-neutral-500">
            {t('사용 횟수')}
          </span>
          {renderUsageValue(team, 'count')}
        </div>
        <div className="pointer-events-none relative flex min-h-7 items-center justify-between gap-2 *:pointer-events-auto">
          <span className="pointer-events-none! text-ui-caption text-neutral-500">
            {t('누적 사용 시간')}
          </span>
          {renderUsageValue(team, 'seconds')}
        </div>
      </div>
    );
  };

  return (
    <ModalFrame
      onClose={onClose}
      closeOnOverlayClick
      showCloseButton={false}
      aria-labelledby={titleId}
    >
      <div ref={bodyRef} tabIndex={-1} className={MODAL_BODY_CLASS}>
        <div className="relative flex items-center justify-center">
          <h2
            id={titleId}
            className="text-ui-headline text-neutral-900 short:text-ui-title"
          >
            {t('작전 시간')}
          </h2>
          <div className="absolute -end-2">
            <Tooltip
              content={t('작전 시간 닫기')}
              shortcut="Esc"
              placement="top"
            >
              <button
                type="button"
                aria-label={t('작전 시간 닫기')}
                onClick={onClose}
                className={CLOSE_BUTTON_CLASS}
              >
                <DTClose className="size-5" aria-hidden="true" />
              </button>
            </Tooltip>
          </div>
        </div>

        <div className={MODAL_CONTENT_CLASS}>
          <div className={TIMER_COLUMN_CLASS}>
            <div
              data-testid="timeout-circular-timer"
              className={CIRCLE_WRAPPER_CLASS}
            >
              <CircularTimer
                progress={progress}
                stance={selectedTeam ?? 'NEUTRAL'}
                strokeWidth={14}
                className="size-full"
              >
                <div
                  data-testid="timeout-digital-display"
                  aria-live="off"
                  className={DIGITS_CLASS}
                >
                  <span>{minute}</span>
                  <span>:</span>
                  <span>{second}</span>
                </div>
              </CircularTimer>
            </div>

            <div className={TIME_CONTROLS_CLASS}>
              {DECREASE_TIME_OPTIONS.map(renderAdjustButton)}

              {/* 768px 미만은 재생 버튼을 윗줄 가운데에, 시간 조절 버튼 네 개를 아랫줄에 둠 */}
              <div className={PLAY_PAUSE_SLOT_CLASS}>
                <Tooltip
                  content={playPauseLabel}
                  shortcut="Space"
                  placement="top"
                >
                  <button
                    type="button"
                    aria-label={playPauseLabel}
                    aria-pressed={isRunning}
                    disabled={!isRunning && timer <= 0}
                    onClick={handlePlayPauseClick}
                    className={PLAY_PAUSE_BUTTON_CLASS}
                  >
                    {isRunning ? (
                      <GiPauseButton className="size-7" aria-hidden="true" />
                    ) : (
                      <DTPlay
                        className="size-6 translate-x-0.5"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                </Tooltip>
              </div>

              {INCREASE_TIME_OPTIONS.map(renderAdjustButton)}
            </div>
          </div>

          <div className={USAGE_COLUMN_CLASS}>
            <div className={TEAM_GRID_CLASS}>
              {TIMEOUT_TEAMS.map(renderTeamCard)}
            </div>
            <p className="text-center text-ui-caption text-neutral-500">
              {t(
                '팀을 선택하면 사용 횟수와 누적 사용 시간이 기록됩니다 · 선택 없이도 사용할 수 있습니다',
              )}
            </p>
          </div>
        </div>
      </div>
    </ModalFrame>
  );
}

/**
 * 작전 시간 모달 컴포넌트.
 * 메인 타이머와 같은 원형 타이머로 남은 시간을 표시하고, 0초 도달 시 자동 닫힘 없이 타이머만 정지함.
 * 찬성·반대 팀 카드에서 작전 시간을 쓰는 팀을 고르면 그 팀의 사용 횟수(재생 시 모달당 팀별 1회)와
 * 누적 사용 시간(실제로 흐른 초)을 상위로 알리며, 기록 값은 카드에서 직접 수정할 수 있음.
 * 세로 여유가 부족한 넓은 화면은 팀 기록을 오른쪽으로 보내는 2열 배치를 사용함.
 * 닫힐 때 내부 `TimeoutTimerModalBody`를 언마운트해 인터벌·시간·팀 선택을 초기 상태로 되돌림.
 */
export default function TimeoutTimerModal(props: TimeoutTimerModalProps) {
  const { isOpen, initialSeconds = 0, ...bodyProps } = props;

  if (!isOpen) {
    return null;
  }

  return (
    <GlobalPortal.Consumer>
      <TimeoutTimerModalBody {...bodyProps} initialSeconds={initialSeconds} />
    </GlobalPortal.Consumer>
  );
}
