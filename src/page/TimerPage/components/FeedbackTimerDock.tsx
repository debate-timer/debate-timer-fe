import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { IoReturnUpBack } from 'react-icons/io5';
import TimerPrimaryDock from './TimerPrimaryDock';
import TimerSubDock, { TimerSubDockButton } from './TimerSubDock';
import { CENTERED_PRIMARY_DOCK_ROW_CLASS } from './timerDockStyles';

/** 피드백 타이머 도크(`FeedbackTimerDock`) 컴포넌트 Props */
export interface FeedbackTimerDockProps {
  /** 피드백 타이머 실행 여부 (실행 중 좌측 시간 조절 4개 버튼 disabled) */
  isRunning: boolean;
  /** 0초 상태에서 재생 버튼을 막을지 여부 (선택적 제어, 기본값 true = 재생 가능) */
  canStart?: boolean;
  onAdjustTime: (deltaSeconds: number) => void;
  onStart: () => void;
  onPause: () => void;
  onReset: () => void;
  /** 우측 '토론 종료 화면으로 돌아가기' 아이콘 버튼 클릭 콜백 */
  onGoToDebateEnd: () => void;
  className?: string;
}

const TIME_ADJUSTMENT_OPTIONS: ReadonlyArray<
  readonly [deltaSeconds: number, labelKey: string, tooltipKey: string]
> = [
  [-300, '-5분', '5분 줄이기'],
  [-60, '-1분', '1분 줄이기'],
  [60, '+1분', '1분 늘리기'],
  [300, '+5분', '5분 늘리기'],
];

/**
 * 피드백 타이머 하단 조작 도크 합성 컴포넌트.
 * 좌측 시간 조절 서브 도크(`TimerSubDock`), 중앙 브랜드 강조 주 도크(`TimerPrimaryDock`),
 * 우측 토론 종료 화면 이동 아이콘 서브 도크(`TimerSubDock`)를 반응형 3열 그리드로 배치함.
 * 실행 중에는 좌측 시간 조절 버튼만 비활성화하고 우측 화면 이동 버튼은 활성 상태를 유지하며,
 * 단축키는 연결하지 않아 주 도크 툴팁에도 단축키를 표기하지 않음.
 */
export default function FeedbackTimerDock(props: FeedbackTimerDockProps) {
  const {
    isRunning,
    canStart = true,
    onAdjustTime,
    onStart,
    onPause,
    onReset,
    onGoToDebateEnd,
    className,
  } = props;

  const { t } = useTranslation();

  return (
    <div
      role="region"
      aria-label={t('피드백 타이머 조작부')}
      className={clsx(CENTERED_PRIMARY_DOCK_ROW_CLASS, className)}
    >
      <TimerSubDock
        aria-label={t('시간 조절 조작부')}
        className="md:justify-self-end"
      >
        {TIME_ADJUSTMENT_OPTIONS.map(([deltaSeconds, labelKey, tooltipKey]) => {
          const label = t(labelKey);

          return (
            <TimerSubDockButton
              key={deltaSeconds}
              aria-label={label}
              tooltipContent={t(tooltipKey)}
              disabled={isRunning}
              onClick={() => onAdjustTime(deltaSeconds)}
              className="tabular-nums"
            >
              {label}
            </TimerSubDockButton>
          );
        })}
      </TimerSubDock>

      <TimerPrimaryDock
        aria-label={t('주 타이머 조작부')}
        tone="BRAND"
        isRunning={isRunning}
        isPlayDisabled={canStart === false}
        onStart={onStart}
        onPause={onPause}
        onReset={onReset}
        className="md:justify-self-center"
      />

      <TimerSubDock
        aria-label={t('화면 이동 조작부')}
        className="md:justify-self-start"
      >
        <TimerSubDockButton
          iconOnly
          aria-label={t('토론 종료 화면으로 돌아가기')}
          tooltipContent={t('토론 종료 화면으로 돌아가기')}
          onClick={onGoToDebateEnd}
        >
          <IoReturnUpBack className="size-5" aria-hidden="true" />
        </TimerSubDockButton>
      </TimerSubDock>
    </div>
  );
}
