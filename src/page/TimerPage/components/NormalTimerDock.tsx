import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { IoAlarmSharp, IoTimerOutline } from 'react-icons/io5';
import { Stance } from '../../../types/type';
import TimerPrimaryDock from './TimerPrimaryDock';
import TimerSubDock, { TimerSubDockButton } from './TimerSubDock';
import { CENTERED_PRIMARY_DOCK_ROW_CLASS } from './timerDockStyles';

/** 일반 타이머 도크(`NormalTimerDock`) 컴포넌트 Props */
export interface NormalTimerDockProps {
  /** 현재 타임박스의 진영 ('PROS' | 'CONS' | 'NEUTRAL') — 중앙 주 도크 강조색 결정 */
  stance: Stance;
  /** 주 타이머 실행 여부 */
  isRunning: boolean;
  /** 토론 메뉴에서 답변 시간 기능이 켜져 있는지 여부 */
  isAnswerTimeEnabled: boolean;
  /** 현재 답변 시간 팝오버가 열려(활성화되어) 있는지 여부 */
  isAnswerTimerActive: boolean;
  /** 테이블에 '작전 시간' 순서가 없어 보조 작전 시간을 사용할 수 있는지 여부 */
  isAdditionalTimerAvailable: boolean;
  /** 현재 작전 시간 모달이 열려 있는지 여부 */
  isTimeoutOpen?: boolean;
  onStart: () => void;
  onPause: () => void;
  onReset: () => void;
  onToggleAnswerTimer: () => void;
  onOpenTimeoutModal: () => void;
  className?: string;
}

/**
 * 일반 타이머(`NORMAL`)의 DOCK 레이아웃 하단 조작부를 조합하는 컴포넌트.
 * 좌측 `TimerSubDock`(작전 시간), 중앙 `TimerPrimaryDock`(초기화·재생/일시정지),
 * 우측 `TimerSubDock`(답변 시간)을 3블록 대칭 구조로 배치하며,
 * 답변 시간·보조 작전 시간은 비활성·정지 상태에서도 숨기지 않고 `disabled`로 유지함.
 */
export default function NormalTimerDock(props: NormalTimerDockProps) {
  const {
    stance,
    isRunning,
    isAnswerTimeEnabled,
    isAnswerTimerActive,
    isAdditionalTimerAvailable,
    isTimeoutOpen = false,
    onStart,
    onPause,
    onReset,
    onToggleAnswerTimer,
    onOpenTimeoutModal,
    className,
  } = props;
  const { t } = useTranslation();

  const isAnswerButtonDisabled =
    !isAnswerTimeEnabled || (!isRunning && !isAnswerTimerActive);

  return (
    <div
      role="region"
      aria-label={t('일반 타이머 조작부')}
      className={clsx(CENTERED_PRIMARY_DOCK_ROW_CLASS, className)}
    >
      <TimerSubDock
        data-testid="timeout-sub-dock"
        aria-label={t('작전 시간 조작부')}
        className="md:justify-self-end"
      >
        <TimerSubDockButton
          aria-label={t('작전 시간')}
          tooltipContent={t('작전 시간')}
          isActive={isTimeoutOpen}
          disabled={!isAdditionalTimerAvailable}
          onClick={onOpenTimeoutModal}
        >
          <IoTimerOutline className="size-5" aria-hidden="true" />
          <span>{t('작전 시간')}</span>
        </TimerSubDockButton>
      </TimerSubDock>

      <TimerPrimaryDock
        tone={stance}
        isRunning={isRunning}
        onStart={onStart}
        onPause={onPause}
        onReset={onReset}
        playPauseShortcut="Space"
        resetShortcut="R"
        className="md:justify-self-center"
      />

      <TimerSubDock
        data-testid="answer-sub-dock"
        aria-label={t('답변 시간 조작부')}
        className="md:justify-self-start"
      >
        <TimerSubDockButton
          aria-label={t('답변 시간')}
          tooltipContent={t('답변 시간')}
          shortcut="Shift"
          isActive={isAnswerTimerActive}
          disabled={isAnswerButtonDisabled}
          onClick={onToggleAnswerTimer}
        >
          <IoAlarmSharp className="size-5" aria-hidden="true" />
          <span>{t('답변 시간')}</span>
        </TimerSubDockButton>
      </TimerSubDock>
    </div>
  );
}
