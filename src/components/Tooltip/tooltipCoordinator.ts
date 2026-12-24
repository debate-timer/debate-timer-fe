import type { ReactNode } from 'react';

interface ActiveTooltipEntry {
  id: string;
  close: () => void;
}

type InputModality = 'keyboard' | 'pointer';

/**
 * 접근성 중복 낭독 방지 판별 입력 파라미터
 */
export interface ResolveShouldDescribeParams {
  content: ReactNode;
  shortcut?: string;
  triggerAriaLabel?: string;
  describeTrigger?: boolean;
}

let activeTooltip: ActiveTooltipEntry | null = null;
let lastInputModality: InputModality = 'pointer';
let isTrackingModality = false;

function handleGlobalKeyDown(event: KeyboardEvent): void {
  if (event.metaKey || event.ctrlKey || event.altKey) {
    return;
  }

  lastInputModality = 'keyboard';
}

function handleGlobalPointerDown(): void {
  lastInputModality = 'pointer';
}

/**
 * 현재 화면에서 활성화된 툴팁을 등록함.
 * 다른 ID의 툴팁이 이미 열려 있으면 기존 툴팁을 먼저 닫아 겹침을 방지함.
 */
export function registerActiveTooltip(id: string, close: () => void): void {
  if (activeTooltip && activeTooltip.id !== id) {
    const previousClose = activeTooltip.close;
    activeTooltip = { id, close };
    previousClose();
    return;
  }

  activeTooltip = { id, close };
}

/**
 * 지정한 ID의 툴팁이 현재 활성 툴팁과 일치하면 등록을 해제함.
 */
export function unregisterActiveTooltip(id: string): void {
  if (activeTooltip?.id === id) {
    activeTooltip = null;
  }
}

/**
 * 전역 키보드·포인터 입력 모달리티 추적 리스너가 한 번만 등록되도록 보장함.
 */
export function ensureInputModalityTracking(): void {
  if (isTrackingModality || typeof document === 'undefined') {
    return;
  }

  isTrackingModality = true;
  document.addEventListener('keydown', handleGlobalKeyDown, true);
  document.addEventListener('pointerdown', handleGlobalPointerDown, true);
}

/**
 * 최근 입력 모달리티를 기준으로 트리거 요소의 focus-visible 상태를 판별함.
 * 실브라우저와 jsdom 모두에서 일관된 판별 결과를 제공함.
 */
export function isTriggerFocusVisible(element: HTMLElement): boolean {
  if (lastInputModality === 'keyboard') {
    return true;
  }

  if (lastInputModality === 'pointer') {
    return false;
  }

  try {
    return element.matches(':focus-visible');
  } catch {
    return false;
  }
}

/**
 * 툴팁 내용을 `aria-describedby`로 연결할지 판별함.
 * 트리거의 `aria-label`과 동일 문구이고 단축키가 없으면 중복 낭독 방지를 위해 `false`를 반환함.
 */
export function resolveShouldDescribeTrigger(
  params: ResolveShouldDescribeParams,
): boolean {
  const { content, shortcut, triggerAriaLabel, describeTrigger } = params;

  if (typeof describeTrigger === 'boolean') {
    return describeTrigger;
  }

  if (typeof shortcut === 'string' && shortcut.trim().length > 0) {
    return true;
  }

  if (
    typeof content === 'string' &&
    typeof triggerAriaLabel === 'string' &&
    content.trim() === triggerAriaLabel.trim()
  ) {
    return false;
  }

  return true;
}

/**
 * 테스트 격리를 위해 조율기의 활성 툴팁 및 입력 모달리티 상태를 초기화함.
 */
export function resetTooltipCoordinator(): void {
  activeTooltip = null;
  lastInputModality = 'pointer';
}
