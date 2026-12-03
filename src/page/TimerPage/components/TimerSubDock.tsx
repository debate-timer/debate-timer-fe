import { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from 'react';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import Tooltip from '../../../components/Tooltip/Tooltip';
import {
  TIMER_DOCK_SURFACE_CLASS,
  TIMER_SUB_DOCK_SIZE_CLASS,
} from './timerDockStyles';

/**
 * `TimerSubDock` 컨테이너 Props.
 * 일반·자유토론·피드백 타이머 하단의 보조 조작부(`toolbar`)를 구성할 때 사용함.
 */
export interface TimerSubDockProps extends HTMLAttributes<HTMLDivElement> {
  /** 서브 도크 toolbar의 접근 가능한 이름 (생략 시 t('보조 조작부')) */
  'aria-label'?: string;
  children: ReactNode;
}

/**
 * `TimerSubDockButton` 버튼 Props.
 * 서브 도크 내부에서 보조 기능 토글, 단축키 안내 툴팁, 아이콘 전용 이동 버튼을 표현할 때 사용함.
 */
export interface TimerSubDockButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** 모든 버튼 필수 번역 접근성 이름 */
  'aria-label': string;
  /** 마우스 호버·터치 롱프레스·키보드 포커스 시 공용 Tooltip에 표시할 안내 문구 */
  tooltipContent: ReactNode;
  /** 선택적 단축키 병기 (예: 'Shift', 'Enter') */
  shortcut?: string;
  /** 토글형 보조 기능(답변 시간 팝오버 열림, 작전 시간 모달 열림 등)의 활성 상태 */
  isActive?: boolean;
  /** 우측 종료 화면 복귀 버튼 등 아이콘만 표시하는 정사각형 변형 여부 */
  iconOnly?: boolean;
}

const SUB_DOCK_BUTTON_BASE_CLASS =
  'inline-flex items-center justify-center rounded-2xl border text-ui-label transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 motion-reduce:transition-none';
const SUB_DOCK_BUTTON_ICON_SIZE_CLASS = 'size-11 shrink-0 p-0';
const SUB_DOCK_BUTTON_TEXT_SIZE_CLASS = 'h-11 shrink-0 gap-1.5 px-3.5 md:px-4';
const SUB_DOCK_BUTTON_DEFAULT_CLASS =
  'border-neutral-200 bg-neutral-100 text-neutral-800 enabled:hover:bg-neutral-200 enabled:active:bg-neutral-300';
const SUB_DOCK_BUTTON_ACTIVE_CLASS =
  'border-brand-hover bg-brand/25 text-neutral-900 enabled:hover:bg-brand/35';
const SUB_DOCK_BUTTON_DISABLED_CLASS =
  'disabled:cursor-not-allowed disabled:border-neutral-200 disabled:bg-neutral-50 disabled:text-neutral-400';

/**
 * 일반·자유토론·피드백 타이머가 공통으로 사용하는 보조 조작 영역(`data-dock-tier="sub"`) 도크 컴포넌트.
 * 주 도크(`TimerPrimaryDock`)와 동일한 외곽 표면(`TIMER_DOCK_SURFACE_CLASS`)을 공유하면서
 * 한 단계 낮은 높이(`TIMER_SUB_DOCK_SIZE_CLASS`)로 보조 조작부의 시각적 위계를 구분함.
 */
export default function TimerSubDock(props: TimerSubDockProps) {
  const { 'aria-label': ariaLabel, className, children, ...rest } = props;
  const { t } = useTranslation();

  return (
    <div
      role="toolbar"
      aria-label={ariaLabel ?? t('보조 조작부')}
      data-dock-tier="sub"
      className={clsx(
        TIMER_DOCK_SURFACE_CLASS,
        TIMER_SUB_DOCK_SIZE_CLASS,
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  );
}

/**
 * 서브 도크(`TimerSubDock`) 내부에서 보조 기능·화면 이동 버튼을 렌더링하는 공용 버튼 컴포넌트.
 * 공용 `Tooltip`을 직접 감싸 마우스 호버·터치 롱프레스(450ms)·키보드 포커스 안내와
 * `isActive` 토글 상태(`aria-pressed`), `iconOnly` 정사각형 변형, `disabled` 상태를 일관되게 제공함.
 */
export function TimerSubDockButton(props: TimerSubDockButtonProps) {
  const {
    'aria-label': ariaLabel,
    tooltipContent,
    shortcut,
    isActive,
    iconOnly = false,
    type,
    className,
    children,
    ...rest
  } = props;

  return (
    <Tooltip content={tooltipContent} shortcut={shortcut} placement="top">
      <button
        type={type ?? 'button'}
        aria-label={ariaLabel}
        aria-pressed={typeof isActive === 'boolean' ? isActive : undefined}
        className={clsx(
          SUB_DOCK_BUTTON_BASE_CLASS,
          iconOnly
            ? SUB_DOCK_BUTTON_ICON_SIZE_CLASS
            : SUB_DOCK_BUTTON_TEXT_SIZE_CLASS,
          isActive
            ? SUB_DOCK_BUTTON_ACTIVE_CLASS
            : SUB_DOCK_BUTTON_DEFAULT_CLASS,
          SUB_DOCK_BUTTON_DISABLED_CLASS,
          className,
        )}
        {...rest}
      >
        {children}
      </button>
    </Tooltip>
  );
}
