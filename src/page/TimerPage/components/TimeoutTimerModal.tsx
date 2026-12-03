import {
  type MouseEvent,
  useEffect,
  useEffectEvent,
  useId,
  useRef,
} from 'react';
import { useTranslation } from 'react-i18next';
import { GiPauseButton } from 'react-icons/gi';
import ModalFrame from '../../../components/ModalFrame/ModalFrame';
import Tooltip from '../../../components/Tooltip/Tooltip';
import DTClose from '../../../components/icons/Close';
import DTPlay from '../../../components/icons/Play';
import { Formatting } from '../../../util/formatting';
import { GlobalPortal } from '../../../util/GlobalPortal';
import useTimeoutTimer from '../hooks/useTimeoutTimer';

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
}

interface TimeoutTimerModalBodyProps {
  onClose: () => void;
  pauseRevision?: number;
  initialSeconds: number;
}

interface TimeAdjustOption {
  deltaSeconds: number;
  labelKey: string;
  tooltipKey: string;
}

const DECREASE_TIME_OPTIONS: readonly TimeAdjustOption[] = [
  { deltaSeconds: -60, labelKey: '-1분', tooltipKey: '1분 줄이기' },
  { deltaSeconds: -30, labelKey: '-30초', tooltipKey: '30초 줄이기' },
];

const INCREASE_TIME_OPTIONS: readonly TimeAdjustOption[] = [
  { deltaSeconds: 30, labelKey: '+30초', tooltipKey: '30초 늘리기' },
  { deltaSeconds: 60, labelKey: '+1분', tooltipKey: '1분 늘리기' },
];

const MODAL_BODY_CLASS =
  'flex w-[min(520px,calc(100vw-32px))] flex-col gap-6 p-6 text-neutral-900 outline-none short:gap-3 short:p-4';

const CLOSE_BUTTON_CLASS =
  'flex size-11 items-center justify-center rounded-full text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 motion-reduce:transition-none';

const DIGITAL_DISPLAY_CLASS =
  'flex items-center justify-center gap-2 rounded-2xl bg-neutral-50 py-6 text-[64px] leading-none font-bold text-neutral-900 tabular-nums md:text-[80px] short:py-3 short:text-[48px]';

const ADJUST_BUTTON_CLASS =
  'h-12 min-w-16 rounded-xl border border-neutral-300 bg-neutral-100 px-3 text-ui-label text-neutral-900 tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 enabled:hover:bg-neutral-200 enabled:active:bg-neutral-300 disabled:cursor-not-allowed disabled:opacity-45 short:h-11';

const PLAY_PAUSE_BUTTON_CLASS =
  'flex size-16 shrink-0 items-center justify-center rounded-full bg-brand text-neutral-900 shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 enabled:hover:bg-brand-hover disabled:cursor-not-allowed disabled:bg-neutral-200 disabled:text-neutral-400 short:size-13';

function TimeoutTimerModalBody(props: TimeoutTimerModalBodyProps) {
  const { onClose, pauseRevision, initialSeconds } = props;
  const { t } = useTranslation();
  const titleId = useId();
  const bodyRef = useRef<HTMLDivElement | null>(null);

  const { timer, isRunning, startTimer, pauseTimer, resetTimer, adjustTime } =
    useTimeoutTimer({ initialSeconds, pauseRevision });

  const { minutes, seconds } = Formatting.formatSecondsToMinutes(timer);
  const minute = Formatting.formatTwoDigits(minutes);
  const second = Formatting.formatTwoDigits(seconds);

  const playPauseLabel = isRunning
    ? t('작전 시간 일시정지')
    : t('작전 시간 재생');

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
      return;
    }

    if (event.target instanceof HTMLElement && event.target.closest('button')) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    if (isRunning) {
      pauseTimer();
    } else if (timer > 0) {
      startTimer();
    }
  });

  useEffect(() => {
    window.addEventListener('keydown', handleModalKeyDown);

    return () => {
      window.removeEventListener('keydown', handleModalKeyDown);
    };
  }, []);

  const handlePlayPauseClick = () => {
    if (isRunning) {
      pauseTimer();
    } else {
      startTimer();
    }
  };

  const handleAdjustTimeClick = (
    event: MouseEvent<HTMLButtonElement>,
    deltaSeconds: number,
  ) => {
    adjustTime(deltaSeconds);

    // 마우스 클릭 후 직후 Space가 시간 조절 버튼을 재클릭하지 않도록 모달 본문으로 포커스 이동
    if (event.detail > 0) {
      bodyRef.current?.focus();
    }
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

  return (
    <ModalFrame
      onClose={onClose}
      closeOnOverlayClick
      showCloseButton={false}
      aria-labelledby={titleId}
    >
      <div ref={bodyRef} tabIndex={-1} className={MODAL_BODY_CLASS}>
        <div className="flex items-center justify-between gap-2">
          <h2 id={titleId} className="text-ui-title text-neutral-900">
            {t('작전 시간')}
          </h2>
          <Tooltip content={t('작전 시간 닫기')} shortcut="Esc" placement="top">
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

        <div
          data-testid="timeout-digital-display"
          aria-live="off"
          className={DIGITAL_DISPLAY_CLASS}
        >
          <span>{minute}</span>
          <span>:</span>
          <span>{second}</span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2 md:gap-3 short:gap-2">
          {DECREASE_TIME_OPTIONS.map(renderAdjustButton)}

          <Tooltip content={playPauseLabel} shortcut="Space" placement="top">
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
                <DTPlay className="size-6 translate-x-0.5" aria-hidden="true" />
              )}
            </button>
          </Tooltip>

          {INCREASE_TIME_OPTIONS.map(renderAdjustButton)}
        </div>
      </div>
    </ModalFrame>
  );
}

/**
 * `DOCK` 레이아웃 전용 작전 시간 모달 컴포넌트.
 * 숫자 타이머 전용 UI를 제공하며, 0초 도달 시 자동 닫힘 없이 타이머만 정지함.
 * 닫힐 때 내부 `TimeoutTimerModalBody`를 언마운트해 인터벌과 시간을 초기 상태로 되돌림.
 */
export default function TimeoutTimerModal(props: TimeoutTimerModalProps) {
  const { isOpen, onClose, pauseRevision, initialSeconds = 0 } = props;

  if (!isOpen) {
    return null;
  }

  return (
    <GlobalPortal.Consumer>
      <TimeoutTimerModalBody
        onClose={onClose}
        pauseRevision={pauseRevision}
        initialSeconds={initialSeconds}
      />
    </GlobalPortal.Consumer>
  );
}
