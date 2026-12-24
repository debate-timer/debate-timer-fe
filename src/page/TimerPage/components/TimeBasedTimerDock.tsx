import { useTranslation } from 'react-i18next';
import { IoAlarmSharp, IoTimerOutline } from 'react-icons/io5';
import DTExchange from '../../../components/icons/Exchange';
import { TimeBasedStance } from '../../../types/type';
import {
  DockButton,
  DockNextButton,
  DockPlayback,
  DockPrevButton,
  DockSeparator,
  TimerDockLayout,
  type TimerDockTurnProps,
} from './TimerDockParts';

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
  prosControl: TimeBasedCampDockControl;
  consControl: TimeBasedCampDockControl;
  /** 상대 진영 완료 여부 등을 반영한 진영 전환 가능 여부 */
  canSwitchCamp: boolean;
  /** 차례 이동·토론 종료 입력 */
  turn: TimerDockTurnProps;
  /** 토론 메뉴에서 답변 시간 기능이 켜져 있는지 여부 (꺼져 있으면 답변 시간 보조 도크를 숨김) */
  isAnswerTimeEnabled: boolean;
  /** 답변 시간 타이머가 진행 중이거나 정지된 채 표시 중인지 여부 */
  isAnswerTimerActive: boolean;
  /** 작전 시간 모달이 열려 있는지 여부 */
  isTimeoutOpen?: boolean;
  /** 좁은 화면에서 보조 버튼 글자를 숨기고 아이콘만 표시할지 여부 */
  isCompact?: boolean;
  onSwitchCamp: () => void;
  onToggleAnswerTimer: () => void;
  onOpenTimeoutModal: () => void;
  className?: string;
}

/**
 * 자유토론 타이머(`TIME_BASED`)의 `DOCK` 조작부.
 * 가운데 주 도크에 `[이전 차례 | 찬성 초기화·재생 · 진영 전환 · 반대 초기화·재생 | 다음 차례]`를 두고,
 * 양옆 보조 도크에 작전 시간(왼쪽)·답변 시간(오른쪽)을 둠. 답변 시간을 진영 전환과 떼어 놓아 잘못 누르지 않게 함.
 * 발언하지 않는 진영의 조작은 숨기지 않고 흐리게 비활성화하며, 진영 전환은 진한 테두리로 구분함.
 */
export default function TimeBasedTimerDock(props: TimeBasedTimerDockProps) {
  const {
    selectedStance,
    prosControl,
    consControl,
    canSwitchCamp,
    turn,
    isAnswerTimeEnabled,
    isAnswerTimerActive,
    isTimeoutOpen = false,
    isCompact = false,
    onSwitchCamp,
    onToggleAnswerTimer,
    onOpenTimeoutModal,
    className,
  } = props;
  const { t } = useTranslation();

  const isSelectedRunning =
    selectedStance === 'PROS' ? prosControl.isRunning : consControl.isRunning;

  return (
    <TimerDockLayout
      aria-label={t('자유토론 타이머 조작부')}
      className={className}
      left={
        <DockButton
          label={t('작전 시간')}
          icon={<IoTimerOutline className="size-5" aria-hidden="true" />}
          variant="sub"
          isPressed={isTimeoutOpen}
          onClick={onOpenTimeoutModal}
          isCompact={isCompact}
        />
      }
      primary={
        <>
          <DockPrevButton turn={turn} isCompact={isCompact} />
          <DockSeparator />
          <DockPlayback
            tone="PROS"
            isRunning={prosControl.isRunning}
            isDisabled={selectedStance !== 'PROS'}
            onStart={prosControl.onStart}
            onPause={prosControl.onPause}
            onReset={prosControl.onReset}
            labels={{
              reset: t('찬성 타이머 초기화'),
              play: t('찬성 타이머 재생'),
              pause: t('찬성 타이머 일시정지'),
            }}
          />
          <DockButton
            label={t('진영 전환')}
            icon={<DTExchange className="size-5" aria-hidden="true" />}
            variant="switch"
            shortcut="Enter"
            disabled={!canSwitchCamp}
            onClick={onSwitchCamp}
            isCompact={isCompact}
          />
          <DockPlayback
            tone="CONS"
            isRunning={consControl.isRunning}
            isDisabled={selectedStance !== 'CONS'}
            onStart={consControl.onStart}
            onPause={consControl.onPause}
            onReset={consControl.onReset}
            labels={{
              reset: t('반대 타이머 초기화'),
              play: t('반대 타이머 재생'),
              pause: t('반대 타이머 일시정지'),
            }}
          />
          <DockSeparator />
          <DockNextButton turn={turn} isCompact={isCompact} />
        </>
      }
      right={
        isAnswerTimeEnabled && (
          <DockButton
            label={t('답변 시간')}
            // 토론 메뉴의 답변 시간 기능 켜기/끄기와 구분되는 이름
            ariaLabel={t('답변 시간 타이머')}
            icon={<IoAlarmSharp className="size-5" aria-hidden="true" />}
            variant="sub"
            shortcut="Shift"
            isPressed={isAnswerTimerActive}
            disabled={!isSelectedRunning && !isAnswerTimerActive}
            onClick={onToggleAnswerTimer}
            isCompact={isCompact}
          />
        )
      }
    />
  );
}
