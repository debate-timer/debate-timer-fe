import clsx from 'clsx';
import { type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { GiPauseButton } from 'react-icons/gi';
import Tooltip from '../../../components/Tooltip/Tooltip';
import DTLeftArrow from '../../../components/icons/LeftArrow';
import DTPlay from '../../../components/icons/Play';
import DTReset from '../../../components/icons/Reset';
import DTRightArrow from '../../../components/icons/RightArrow';
import releasePointerFocus from '../util/releasePointerFocus';

/** 주 타이머 재생 버튼의 강조 색상 톤 */
export type DockPlaybackTone = 'PROS' | 'CONS' | 'NEUTRAL';

/** 도크의 이전·다음 차례 이동과 마지막 차례 토론 종료 입력 */
export interface TimerDockTurnProps {
  /** 첫 차례 여부 (이전 차례 비활성화) */
  isFirstRound: boolean;
  /** 마지막 차례 여부 (다음 차례 자리에 토론 종료 표시) */
  isLastRound: boolean;
  onPrev: () => void;
  onNext: () => void;
  onFinish: () => void;
}

const LAYOUT_CLASS =
  'grid w-full grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-x-6';

const PRIMARY_SURFACE_CLASS =
  'pointer-events-auto inline-flex min-h-20 items-center gap-4 rounded-3xl border border-neutral-200 bg-white/95 px-5 py-2.5 shadow-lg backdrop-blur-xs';

const SUB_SURFACE_CLASS =
  'pointer-events-auto inline-flex min-h-14 items-center gap-2 rounded-[18px] bg-neutral-100/92 px-2 py-1.5 shadow-[0_4px_10px_-4px_rgb(0_0_0/0.12)] backdrop-blur-xs';

const BUTTON_BASE_CLASS =
  'inline-flex h-11 shrink-0 items-center justify-center gap-1.5 border px-4 text-ui-label whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 disabled:cursor-not-allowed motion-reduce:transition-none';

const BUTTON_COMPACT_CLASS = 'px-3';

type DockButtonVariant = 'primary' | 'sub' | 'switch' | 'finish';

const BUTTON_VARIANT_CLASS: Record<DockButtonVariant, string> = {
  primary:
    'border-neutral-200 bg-white text-neutral-800 enabled:hover:bg-neutral-100 enabled:active:bg-neutral-200 disabled:bg-neutral-50 disabled:text-neutral-400',
  sub: 'border-transparent bg-white text-neutral-800 enabled:hover:bg-neutral-200 enabled:hover:text-neutral-900 enabled:active:bg-neutral-300 disabled:bg-transparent disabled:text-neutral-400',
  switch:
    'border-[1.5px] border-neutral-900 bg-white text-neutral-900 enabled:hover:bg-neutral-100 enabled:active:bg-neutral-200 disabled:border-neutral-300 disabled:text-neutral-400',
  finish:
    'border-brand-hover bg-brand text-neutral-900 enabled:hover:bg-brand-hover',
};

/** 보조 도크 버튼은 보조 도크 표면에 맞춰 모서리를 조금 더 작게 둠 */
const BUTTON_RADIUS_CLASS: Record<DockButtonVariant, string> = {
  primary: 'rounded-2xl',
  sub: 'rounded-[13px]',
  switch: 'rounded-2xl',
  finish: 'rounded-2xl',
};

const BUTTON_PRESSED_CLASS =
  'border-brand-hover bg-brand/25 text-neutral-900 enabled:hover:bg-brand/45';

const RESET_BUTTON_CLASS =
  'inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-neutral-800 text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 enabled:hover:bg-neutral-700 enabled:active:bg-neutral-900 disabled:cursor-not-allowed motion-reduce:transition-none';

const PLAY_BUTTON_CLASS =
  'inline-flex size-16 shrink-0 items-center justify-center rounded-full text-white shadow-xs transition-[background-color,filter] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 enabled:hover:brightness-95 disabled:cursor-not-allowed motion-reduce:transition-none';

const PLAY_TONE_CLASS: Record<DockPlaybackTone, string> = {
  PROS: 'bg-stance-blue',
  CONS: 'bg-stance-red',
  NEUTRAL: 'bg-neutral-900',
};

const KEYCAP_CLASS =
  'min-w-5.5 rounded-md border-b-2 border-neutral-400 bg-white px-1.5 py-0.5 text-center font-mono text-xs font-bold text-neutral-900';

/** 툴팁에 단축키만 키캡으로 보여주는 내용 */
function ShortcutKeys(props: { shortcut: string }) {
  const { shortcut } = props;

  return (
    <span className="inline-flex items-center gap-1">
      {shortcut.split('+').map((key) => (
        <kbd key={key} className={KEYCAP_CLASS}>
          {key}
        </kbd>
      ))}
    </span>
  );
}

/** 단축키가 있으면 호버·포커스 시 단축키만 보여주고, 없으면 툴팁 없이 그대로 렌더링함 */
function WithShortcut(props: {
  shortcut?: string;
  children: Parameters<typeof Tooltip>[0]['children'];
}) {
  const { shortcut, children } = props;

  if (!shortcut) {
    return children;
  }

  return (
    <Tooltip content={<ShortcutKeys shortcut={shortcut} />} placement="top">
      {children}
    </Tooltip>
  );
}

interface TimerDockLayoutProps {
  /** 도크 영역의 접근 가능한 이름 */
  'aria-label': string;
  /** 왼쪽 보조 도크 내용 (없으면 빈 칸) */
  left?: ReactNode;
  /** 가운데 주 도크 내용 */
  primary: ReactNode;
  /** 오른쪽 보조 도크 내용 (없으면 빈 칸) */
  right?: ReactNode;
  className?: string;
}

/**
 * 타이머 도크의 3칸 배치. `1fr auto 1fr` 그리드로 주 도크를 항상 가로 정중앙에 고정하고,
 * 보조 도크는 주 도크의 가로 중심선에 맞춰 좌우에 붙임. 보조 도크가 비어도 주 도크 위치는 바뀌지 않음.
 */
export function TimerDockLayout(props: TimerDockLayoutProps) {
  const { 'aria-label': ariaLabel, left, primary, right, className } = props;
  const { t } = useTranslation();

  return (
    <div
      role="region"
      aria-label={ariaLabel}
      className={clsx(LAYOUT_CLASS, className)}
    >
      <div className="flex min-w-0 justify-end">
        {left && <div className={SUB_SURFACE_CLASS}>{left}</div>}
      </div>
      <div
        role="toolbar"
        aria-label={t('주 타이머 조작부')}
        className={PRIMARY_SURFACE_CLASS}
      >
        {primary}
      </div>
      <div className="flex min-w-0 justify-start">
        {right && <div className={SUB_SURFACE_CLASS}>{right}</div>}
      </div>
    </div>
  );
}

/** 주 도크 안 버튼 묶음 사이의 구분선 */
export function DockSeparator() {
  return (
    <span
      aria-hidden="true"
      className="mx-0.5 h-6 w-px shrink-0 bg-neutral-200"
    />
  );
}

interface DockButtonProps {
  label: string;
  /** 화면 글자와 다른 접근 가능한 이름이 필요할 때 (생략 시 `label`) */
  ariaLabel?: string;
  icon: ReactNode;
  variant: DockButtonVariant;
  onClick: () => void;
  disabled?: boolean;
  /** 토글 상태 (`aria-pressed`) */
  isPressed?: boolean;
  /** 아이콘을 글자 뒤에 둘지 여부 (다음 차례) */
  isIconAfter?: boolean;
  /** 좁은 화면에서 글자를 숨기고 아이콘만 보일지 여부 */
  isCompact?: boolean;
  shortcut?: string;
}

/** 도크의 글자+아이콘 버튼. 좁은 화면(`isCompact`)에서는 글자를 시각적으로만 숨기고 접근성 이름은 유지함 */
export function DockButton(props: DockButtonProps) {
  const {
    label,
    ariaLabel,
    icon,
    variant,
    onClick,
    disabled = false,
    isPressed,
    isIconAfter = false,
    isCompact = false,
    shortcut,
  } = props;

  return (
    <WithShortcut shortcut={shortcut}>
      <button
        type="button"
        aria-label={ariaLabel ?? label}
        aria-pressed={isPressed}
        aria-keyshortcuts={shortcut}
        disabled={disabled}
        onClick={(event) => {
          releasePointerFocus(event);
          onClick();
        }}
        className={clsx(
          BUTTON_BASE_CLASS,
          BUTTON_RADIUS_CLASS[variant],
          isPressed ? BUTTON_PRESSED_CLASS : BUTTON_VARIANT_CLASS[variant],
          isCompact && BUTTON_COMPACT_CLASS,
        )}
      >
        {!isIconAfter && icon}
        <span className={clsx(isCompact && 'sr-only')}>{label}</span>
        {isIconAfter && icon}
      </button>
    </WithShortcut>
  );
}

interface DockTurnButtonsProps {
  turn: TimerDockTurnProps;
  isCompact?: boolean;
}

/** 주 도크 양 끝의 이전 차례 / 다음 차례(마지막 차례는 토론 종료) 버튼 */
export function DockPrevButton(props: DockTurnButtonsProps) {
  const { turn, isCompact } = props;
  const { t } = useTranslation();

  return (
    <DockButton
      label={t('이전')}
      ariaLabel={t('이전 차례')}
      icon={<DTLeftArrow className="size-5" aria-hidden="true" />}
      variant="primary"
      disabled={turn.isFirstRound}
      onClick={turn.onPrev}
      isCompact={isCompact}
    />
  );
}

export function DockNextButton(props: DockTurnButtonsProps) {
  const { turn, isCompact } = props;
  const { t } = useTranslation();

  if (turn.isLastRound) {
    return (
      <DockButton
        label={t('종료')}
        ariaLabel={t('토론 종료')}
        icon={<DTRightArrow className="size-5" aria-hidden="true" />}
        variant="finish"
        isIconAfter
        onClick={turn.onFinish}
        isCompact={isCompact}
      />
    );
  }

  return (
    <DockButton
      label={t('다음')}
      ariaLabel={t('다음 차례')}
      icon={<DTRightArrow className="size-5" aria-hidden="true" />}
      variant="primary"
      isIconAfter
      onClick={turn.onNext}
      isCompact={isCompact}
    />
  );
}

interface DockPlaybackProps {
  tone: DockPlaybackTone;
  isRunning: boolean;
  onStart: () => void;
  onPause: () => void;
  onReset: () => void;
  /** 발언하지 않는 진영처럼 조작할 수 없는 상태 (숨기지 않고 흐리게 비활성화) */
  isDisabled?: boolean;
  /** 진영별 접근 가능한 이름 (생략 시 '타이머 초기화'·'재생'·'일시정지') */
  labels?: { reset: string; play: string; pause: string };
}

/** 초기화·재생/일시정지 버튼 묶음. 재생 버튼은 진영색으로 강조하고 단축키(R·Space)를 툴팁으로 안내함 */
export function DockPlayback(props: DockPlaybackProps) {
  const {
    tone,
    isRunning,
    onStart,
    onPause,
    onReset,
    isDisabled = false,
    labels,
  } = props;
  const { t } = useTranslation();

  const resetLabel = labels?.reset ?? t('타이머 초기화');
  const playLabel = labels?.play ?? t('재생');
  const pauseLabel = labels?.pause ?? t('일시정지');

  return (
    <div
      role="group"
      className={clsx(
        'inline-flex shrink-0 items-center gap-3.5',
        isDisabled && 'opacity-45 grayscale-[30%]',
      )}
    >
      <WithShortcut shortcut={isDisabled ? undefined : 'R'}>
        <button
          type="button"
          aria-label={resetLabel}
          aria-keyshortcuts="R"
          disabled={isDisabled}
          onClick={(event) => {
            releasePointerFocus(event);
            onReset();
          }}
          className={RESET_BUTTON_CLASS}
        >
          <DTReset className="size-5" aria-hidden="true" />
        </button>
      </WithShortcut>
      <WithShortcut shortcut={isDisabled ? undefined : 'Space'}>
        <button
          type="button"
          aria-label={isRunning ? pauseLabel : playLabel}
          aria-pressed={isRunning}
          aria-keyshortcuts="Space"
          disabled={isDisabled}
          onClick={(event) => {
            releasePointerFocus(event);
            if (isRunning) {
              onPause();
            } else {
              onStart();
            }
          }}
          className={clsx(PLAY_BUTTON_CLASS, PLAY_TONE_CLASS[tone])}
        >
          {isRunning ? (
            <GiPauseButton className="size-8" aria-hidden="true" />
          ) : (
            <DTPlay className="size-7 translate-x-0.5" aria-hidden="true" />
          )}
        </button>
      </WithShortcut>
    </div>
  );
}
