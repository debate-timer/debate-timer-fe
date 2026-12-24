import { useTranslation } from 'react-i18next';
import { IoAlarmSharp, IoTimerOutline } from 'react-icons/io5';
import { Stance } from '../../../types/type';
import {
  DockButton,
  DockNextButton,
  DockPlayback,
  DockPrevButton,
  DockSeparator,
  TimerDockLayout,
  type TimerDockTurnProps,
} from './TimerDockParts';

/** 일반 타이머 도크(`NormalTimerDock`) 컴포넌트 Props */
export interface NormalTimerDockProps {
  /** 현재 타임박스의 진영 ('PROS' | 'CONS' | 'NEUTRAL') — 재생 버튼 강조색 결정 */
  stance: Stance;
  /** 주 타이머 실행 여부 */
  isRunning: boolean;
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
  onStart: () => void;
  onPause: () => void;
  onReset: () => void;
  onToggleAnswerTimer: () => void;
  onOpenTimeoutModal: () => void;
  className?: string;
}

/**
 * 일반 타이머(`NORMAL`)의 `DOCK` 조작부.
 * 가운데 주 도크에 `[이전 차례 | 초기화·재생/일시정지 | 다음 차례]`를 두고,
 * 왼쪽 보조 도크에 작전 시간(상시 노출), 오른쪽 보조 도크에 답변 시간을 둠.
 * 답변 시간 기능이 꺼져 있으면 오른쪽 보조 도크만 숨기며 주 도크 위치는 유지함.
 */
export default function NormalTimerDock(props: NormalTimerDockProps) {
  const {
    stance,
    isRunning,
    turn,
    isAnswerTimeEnabled,
    isAnswerTimerActive,
    isTimeoutOpen = false,
    isCompact = false,
    onStart,
    onPause,
    onReset,
    onToggleAnswerTimer,
    onOpenTimeoutModal,
    className,
  } = props;
  const { t } = useTranslation();

  return (
    <TimerDockLayout
      aria-label={t('일반 타이머 조작부')}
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
            tone={stance}
            isRunning={isRunning}
            onStart={onStart}
            onPause={onPause}
            onReset={onReset}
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
            disabled={!isRunning && !isAnswerTimerActive}
            onClick={onToggleAnswerTimer}
            isCompact={isCompact}
          />
        )
      }
    />
  );
}
