import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import DTClose from '../../../components/icons/Close';
import Overlay from '../../../components/Overlay/Overlay';
import Tooltip from '../../../components/Tooltip/Tooltip';

const POPOVER_CONTAINER_CLASS = 'w-[min(560px,calc(100vw-32px))] rounded-2xl';
const POPOVER_CONTENT_CLASS =
  'flex flex-wrap items-center justify-between gap-3 px-4 py-3 short:py-2';
const BADGE_BASE_CLASS = 'shrink-0 rounded-md px-2 py-0.5 text-ui-caption';
const PROGRESS_TRACK_CLASS =
  'h-3 min-w-28 flex-1 overflow-hidden rounded-full bg-neutral-200';
const PROGRESS_FILL_BASE_CLASS =
  'h-full rounded-full transition-[width] duration-150 motion-reduce:transition-none';
const ACTION_BUTTON_CLASS =
  'inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl border border-neutral-200 bg-neutral-100 px-3 py-1.5 text-ui-label text-neutral-900 transition-colors enabled:hover:bg-neutral-200 enabled:active:bg-neutral-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 disabled:cursor-not-allowed disabled:opacity-45 motion-reduce:transition-none';
const CLOSE_BUTTON_CLASS =
  'inline-flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded-xl border border-neutral-200 bg-white text-neutral-700 transition-colors hover:bg-neutral-100 active:bg-neutral-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 motion-reduce:transition-none';

/** `AnswerTimePopover` 컴포넌트 Props */
export interface AnswerTimePopoverProps {
  /** 팝오버 표시 여부 (false일 때 Overlay 퇴장 애니메이션 후 제거됨) */
  isOpen: boolean;
  /** 현재 경과한 답변 시간(초, 소수 첫째 자리까지 표시) */
  elapsedTime: number;
  /** 설정된 최소 답변 보장 시간(초, 예: 15 | 30 | 45 | 60) */
  answerTime: number;
  /** 답변 시간 타이머 진행 상태 */
  status: 'running' | 'stopped';
  /** 팝오버 내부 '정지' 버튼 클릭 콜백 (팝오버는 유지한 채 카운트만 정지) */
  onStop: () => void;
  /** 팝오버 내부 '초기화' 버튼 클릭 콜백 (경과 시간을 0초로 초기화) */
  onReset: () => void;
  /** 팝오버 내부 '닫기' 버튼 클릭 콜백 (팝오버 닫기 및 초기화) */
  onClose: () => void;
  /** 팝오버 바깥 컨테이너에 추가할 클래스 */
  className?: string;
}

/**
 * `DOCK` 모드에서 도크 위쪽에 별도 팝오버로 떠서 답변 시간 경과·진행 상태와
 * 내부 정지·초기화·닫기 버튼을 제공하는 보조 타이머 팝오버 컴포넌트.
 *
 * - 주 타이머 실행 중에도 전역 단축키(`Space`·`R`·`Enter`·`Shift`)가 차단되지 않도록
 *   `data-timer-overlay`나 `role="dialog"` 대신 비모달 영역 역할인 `role="region"`을 사용함.
 * - 공용 `Overlay`의 위쪽 등장 애니메이션(`direction="up"`)과 뷰포트 여백 보정을 재사용함.
 * - 정지·초기화·닫기 버튼은 공용 `Tooltip`으로 보조 안내를 제공하며 최소 높이 40px을 확보함.
 */
export default function AnswerTimePopover(props: AnswerTimePopoverProps) {
  const {
    isOpen,
    elapsedTime,
    answerTime,
    status,
    onStop,
    onReset,
    onClose,
    className,
  } = props;
  const { t } = useTranslation();

  const safeElapsed = Math.max(0, elapsedTime);
  const safeAnswerTime = Math.max(0, answerTime);
  const isGuaranteed = safeAnswerTime > 0 && safeElapsed >= safeAnswerTime;
  const progress =
    safeAnswerTime > 0
      ? Math.min(100, (safeElapsed / safeAnswerTime) * 100)
      : 0;
  const progressValueNow = Number(
    Math.min(safeElapsed, safeAnswerTime).toFixed(1),
  );

  return (
    <Overlay
      isOpen={isOpen}
      direction="up"
      role="region"
      aria-label={t('답변 시간 타이머')}
      className={clsx(POPOVER_CONTAINER_CLASS, className)}
      contentClassName={POPOVER_CONTENT_CLASS}
    >
      <div className="flex shrink-0 items-center gap-2">
        <span
          className={clsx(
            BADGE_BASE_CLASS,
            isGuaranteed
              ? 'bg-neutral-800 text-white'
              : 'bg-emerald-50 text-emerald-700',
          )}
        >
          {isGuaranteed ? t('보장됨') : t('보장 중')}
        </span>
        <span className="text-ui-title text-neutral-900 tabular-nums">
          {t('{{seconds}}초', { seconds: safeElapsed.toFixed(1) })}
        </span>
        <span className="text-ui-caption text-neutral-500 tabular-nums">
          / {t('{{seconds}}초', { seconds: safeAnswerTime })}
        </span>
      </div>

      <div
        role="progressbar"
        aria-label={t('답변 시간 타이머')}
        aria-valuenow={progressValueNow}
        aria-valuemin={0}
        aria-valuemax={safeAnswerTime}
        className={PROGRESS_TRACK_CLASS}
      >
        <div
          className={clsx(
            PROGRESS_FILL_BASE_CLASS,
            isGuaranteed ? 'bg-neutral-800' : 'bg-emerald-500',
          )}
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <Tooltip placement="top" content={t('답변 시간 정지')}>
          <button
            type="button"
            aria-label={t('답변 시간 정지')}
            disabled={status !== 'running'}
            onClick={onStop}
            className={ACTION_BUTTON_CLASS}
          >
            {t('정지')}
          </button>
        </Tooltip>

        <Tooltip placement="top" content={t('답변 시간 초기화')}>
          <button
            type="button"
            aria-label={t('답변 시간 초기화')}
            disabled={status === 'stopped' && safeElapsed === 0}
            onClick={onReset}
            className={ACTION_BUTTON_CLASS}
          >
            {t('초기화')}
          </button>
        </Tooltip>

        <Tooltip placement="top" content={t('답변 시간 닫기')}>
          <button
            type="button"
            aria-label={t('답변 시간 닫기')}
            onClick={onClose}
            className={CLOSE_BUTTON_CLASS}
          >
            <DTClose className="size-4" aria-hidden="true" />
          </button>
        </Tooltip>
      </div>
    </Overlay>
  );
}
