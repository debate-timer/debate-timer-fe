import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { GiPauseButton } from 'react-icons/gi';
import DTPlay from '../../../components/icons/Play';
import DTReset from '../../../components/icons/Reset';
import Tooltip from '../../../components/Tooltip/Tooltip';
import {
  TIMER_DOCK_SURFACE_CLASS,
  TIMER_PRIMARY_DOCK_SIZE_CLASS,
} from './timerDockStyles';

/** 주 타이머 도크의 재생·일시정지 버튼 강조 색상 톤 */
export type TimerPrimaryDockTone = 'PROS' | 'CONS' | 'NEUTRAL' | 'BRAND';

/** 주 타이머 도크(`TimerPrimaryDock`) 컴포넌트 Props */
export interface TimerPrimaryDockProps {
  /** 현재 타이머 실행 여부 */
  isRunning: boolean;
  /** 재생/일시정지 버튼 강조 색상 톤 (찬성·반대·중립·피드백 브랜드) */
  tone: TimerPrimaryDockTone;
  onStart: () => void;
  onPause: () => void;
  onReset: () => void;
  /** 비발언 진영 등 전체 주 도크 비활성화 여부 (상시 표시하되 클릭 차단·시각 구분) */
  isDisabled?: boolean;
  /** 재생 상태 접근성 이름 및 툴팁 문구 (생략 시 t('재생')) */
  playLabel?: string;
  /** 일시정지 상태 접근성 이름 및 툴팁 문구 (생략 시 t('일시정지')) */
  pauseLabel?: string;
  /** 초기화 버튼 접근성 이름 및 툴팁 문구 (생략 시 t('타이머 초기화')) */
  resetLabel?: string;
  /** 재생/일시정지 단축키 표기 (예: 'Space'; 생략 시 단축키 미표시) */
  playPauseShortcut?: string;
  /** 초기화 단축키 표기 (예: 'R'; 생략 시 단축키 미표시) */
  resetShortcut?: string;
  /** 재생 버튼만 별도로 비활성화할지 여부 (피드백 0초 대기 등 선택적 제어) */
  isPlayDisabled?: boolean;
  /** 도크 toolbar의 접근 가능한 이름 (생략 시 t('주 타이머 조작부')) */
  'aria-label'?: string;
  'data-testid'?: string;
  className?: string;
}

const DISABLED_DOCK_CLASS = 'opacity-45 grayscale-[30%]';

const RESET_BUTTON_CLASS =
  'inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-neutral-800 text-white transition-[background-color,opacity] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 enabled:hover:bg-neutral-700 enabled:active:bg-neutral-900 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none md:size-12 short:size-11';

const PLAY_PAUSE_BUTTON_BASE_CLASS =
  'inline-flex size-15 shrink-0 items-center justify-center rounded-full shadow-xs transition-[background-color,filter,opacity] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none md:size-16 short:size-13';

const TONE_BUTTON_CLASS: Record<TimerPrimaryDockTone, string> = {
  PROS: 'bg-stance-blue text-white enabled:hover:brightness-95 enabled:active:brightness-90',
  CONS: 'bg-stance-red text-white enabled:hover:brightness-95 enabled:active:brightness-90',
  NEUTRAL:
    'bg-neutral-900 text-white enabled:hover:bg-neutral-700 enabled:active:bg-neutral-800',
  BRAND:
    'bg-brand text-neutral-900 enabled:hover:bg-brand-hover enabled:active:brightness-95',
};

/**
 * 일반·자유토론·피드백 타이머가 공통으로 사용하는 주 조작 도크 컴포넌트.
 * 초기화 버튼과 재생/일시정지 버튼을 고정 순서로 배치하고, 공용 `Tooltip`을 통해
 * 마우스 호버·터치 롱프레스·키보드 포커스 안내와 선택적 단축키 표기를 제공함.
 */
export default function TimerPrimaryDock(props: TimerPrimaryDockProps) {
  const {
    isRunning,
    tone,
    onStart,
    onPause,
    onReset,
    isDisabled = false,
    playLabel,
    pauseLabel,
    resetLabel,
    playPauseShortcut,
    resetShortcut,
    isPlayDisabled = false,
    'aria-label': ariaLabel,
    'data-testid': testId,
    className,
  } = props;

  const { t } = useTranslation();

  const resolvedPlayLabel = playLabel ?? t('재생');
  const resolvedPauseLabel = pauseLabel ?? t('일시정지');
  const resolvedResetLabel = resetLabel ?? t('타이머 초기화');
  const currentPlayPauseLabel = isRunning
    ? resolvedPauseLabel
    : resolvedPlayLabel;
  const isPlayButtonDisabled = isDisabled || (!isRunning && isPlayDisabled);

  const handlePlayPauseClick = () => {
    if (isRunning) {
      onPause();
      return;
    }

    onStart();
  };

  return (
    <div
      role="toolbar"
      aria-label={ariaLabel ?? t('주 타이머 조작부')}
      data-dock-tier="primary"
      data-testid={testId}
      className={clsx(
        TIMER_DOCK_SURFACE_CLASS,
        TIMER_PRIMARY_DOCK_SIZE_CLASS,
        isDisabled && DISABLED_DOCK_CLASS,
        className,
      )}
    >
      <Tooltip
        content={resolvedResetLabel}
        shortcut={resetShortcut}
        placement="top"
      >
        <button
          type="button"
          aria-label={resolvedResetLabel}
          disabled={isDisabled}
          onClick={onReset}
          className={RESET_BUTTON_CLASS}
        >
          <DTReset className="size-4.5 md:size-5" aria-hidden="true" />
        </button>
      </Tooltip>

      <Tooltip
        content={currentPlayPauseLabel}
        shortcut={playPauseShortcut}
        placement="top"
      >
        <button
          type="button"
          aria-label={currentPlayPauseLabel}
          aria-pressed={isRunning}
          disabled={isPlayButtonDisabled}
          onClick={handlePlayPauseClick}
          className={clsx(
            PLAY_PAUSE_BUTTON_BASE_CLASS,
            TONE_BUTTON_CLASS[tone],
          )}
        >
          {isRunning ? (
            <GiPauseButton className="size-7 md:size-8" aria-hidden="true" />
          ) : (
            <DTPlay
              className="size-6 translate-x-0.5 md:size-7"
              aria-hidden="true"
            />
          )}
        </button>
      </Tooltip>
    </div>
  );
}
