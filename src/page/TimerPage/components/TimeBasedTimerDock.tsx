import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { IoAlarmSharp } from 'react-icons/io5';
import DTExchange from '../../../components/icons/Exchange';
import { TimeBasedStance } from '../../../types/type';
import TimerPrimaryDock from './TimerPrimaryDock';
import TimerSubDock, { TimerSubDockButton } from './TimerSubDock';
import { TIME_BASED_DOCK_ROW_CLASS } from './timerDockStyles';

/** 자유토론 각 진영 타이머의 실행 상태 및 조작 콜백 */
export interface TimeBasedCampDockControl {
  isRunning: boolean;
  onStart: () => void;
  onPause: () => void;
  onReset: () => void;
}

/** 자유토론 타이머 도크(`TimeBasedTimerDock`) 컴포넌트 Props */
export interface TimeBasedTimerDockProps {
  /** 현재 발언권이 선택된 진영 ('PROS' | 'CONS') */
  selectedStance: TimeBasedStance;
  /** 찬성 타이머 상태 및 조작 콜백 */
  prosControl: TimeBasedCampDockControl;
  /** 반대 타이머 상태 및 조작 콜백 */
  consControl: TimeBasedCampDockControl;
  /** 상대 진영 완료 여부 등을 반영한 진영 전환 가능 여부 (!canSwitchCamp 시 전환 버튼 disabled) */
  canSwitchCamp: boolean;
  /** 토론 메뉴에서 답변 시간 기능이 켜져 있는지 여부 */
  isAnswerTimeEnabled: boolean;
  /** 현재 답변 시간 팝오버가 열려 있는지 여부 */
  isAnswerTimerActive: boolean;
  onSwitchCamp: () => void;
  onToggleAnswerTimer: () => void;
  className?: string;
}

/**
 * 자유토론 타이머 하단에서 양쪽 진영의 주 도크(`TimerPrimaryDock`) 2개와
 * 중앙 보조 조작부(`TimerSubDock`) 1개를 3열로 조합해 제공하는 컴포넌트.
 * 비발언 진영 주 도크도 숨기지 않고 `disabled` 상태로 상시 노출해 레이아웃을 고정하며,
 * 중앙 서브 도크에는 `[답변 시간, 진영 전환]` 순서의 보조 버튼을 배치함.
 */
export default function TimeBasedTimerDock(props: TimeBasedTimerDockProps) {
  const {
    selectedStance,
    prosControl,
    consControl,
    canSwitchCamp,
    isAnswerTimeEnabled,
    isAnswerTimerActive,
    onSwitchCamp,
    onToggleAnswerTimer,
    className,
  } = props;

  const { t } = useTranslation();

  const isSelectedRunning =
    selectedStance === 'PROS' ? prosControl.isRunning : consControl.isRunning;
  const isAnswerButtonDisabled =
    !isAnswerTimeEnabled || (!isSelectedRunning && !isAnswerTimerActive);

  return (
    <div
      role="region"
      aria-label={t('자유토론 타이머 조작부')}
      className={clsx(TIME_BASED_DOCK_ROW_CLASS, className)}
    >
      <TimerPrimaryDock
        data-testid="pros-primary-dock"
        aria-label={t('찬성 타이머 조작부')}
        tone="PROS"
        isRunning={prosControl.isRunning}
        isDisabled={selectedStance !== 'PROS'}
        onStart={prosControl.onStart}
        onPause={prosControl.onPause}
        onReset={prosControl.onReset}
        playLabel={t('찬성 타이머 재생')}
        pauseLabel={t('찬성 타이머 일시정지')}
        resetLabel={t('찬성 타이머 초기화')}
        playPauseShortcut="Space"
        resetShortcut="R"
      />

      <TimerSubDock data-testid="center-sub-dock" aria-label={t('보조 조작부')}>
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
        <TimerSubDockButton
          aria-label={t('진영 전환')}
          tooltipContent={t('진영 전환')}
          shortcut="Enter"
          disabled={!canSwitchCamp}
          onClick={onSwitchCamp}
        >
          <DTExchange className="size-5" aria-hidden="true" />
          <span>{t('진영 전환')}</span>
        </TimerSubDockButton>
      </TimerSubDock>

      <TimerPrimaryDock
        data-testid="cons-primary-dock"
        aria-label={t('반대 타이머 조작부')}
        tone="CONS"
        isRunning={consControl.isRunning}
        isDisabled={selectedStance !== 'CONS'}
        onStart={consControl.onStart}
        onPause={consControl.onPause}
        onReset={consControl.onReset}
        playLabel={t('반대 타이머 재생')}
        pauseLabel={t('반대 타이머 일시정지')}
        resetLabel={t('반대 타이머 초기화')}
        playPauseShortcut="Space"
        resetShortcut="R"
      />
    </div>
  );
}
