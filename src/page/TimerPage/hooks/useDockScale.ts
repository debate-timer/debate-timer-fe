import { type RefObject, useLayoutEffect, useRef, useState } from 'react';

/** 도크 배율의 기준 화면 크기 */
const BASE_WIDTH = 1440;
const BASE_HEIGHT = 900;
const MIN_SCALE = 0.75;
const MAX_SCALE = 1.6;
/** 화면 폭을 넘을 때 더 줄일 수 있는 최소 배율 */
const MIN_FIT_SCALE = 0.6;
/** 아이콘 전용 배치에서 줄일 수 있는 최소 배율 */
const MIN_COMPACT_SCALE = 0.5;
/** 도크 좌우에 남길 여백 합(px) */
const HORIZONTAL_GUTTER = 32;

interface DockScaleInput {
  /** 화면 너비·높이(px) */
  width: number;
  height: number;
  /** 배율을 적용하기 전 도크가 필요로 하는 가로 길이(px). 0이면 아직 측정 전 */
  neededWidth: number;
  /** 아이콘 전용 배치에서 잰 도크 가로 길이(px). 알면 이 폭에 맞춰 배율을 다시 정함 */
  compactWidth?: number;
}

export interface DockScaleResult {
  /** 도크에 적용할 배율 */
  scale: number;
  /** 최소 배율로도 넘쳐 보조 버튼 글자를 숨겨야 하는지 */
  isCompact: boolean;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

/**
 * 화면 크기에 맞춘 도크 배율을 계산함.
 * 1440×900에서 1배로 두고 `min(가로/1440, 세로/900)`을 0.75~1.6배로 제한함.
 * 그 배율로 화면 폭을 넘으면 0.6배까지 줄이고, 그래도 넘치면 아이콘 전용 배치(`isCompact`)를 요청함.
 * 아이콘 전용 배치의 폭을 알면 그 폭이 화면에 맞도록 0.5배~화면 기준 배율 안에서 다시 정함.
 */
export function computeDockScale(input: DockScaleInput): DockScaleResult {
  const { width, height, neededWidth, compactWidth = 0 } = input;
  const baseScale = clamp(
    Math.min(width / BASE_WIDTH, height / BASE_HEIGHT),
    MIN_SCALE,
    MAX_SCALE,
  );

  if (neededWidth <= 0) {
    return { scale: baseScale, isCompact: false };
  }

  const available = width - HORIZONTAL_GUTTER;

  if (neededWidth * baseScale <= available) {
    return { scale: baseScale, isCompact: false };
  }

  const fitScale = available / neededWidth;

  if (fitScale >= MIN_FIT_SCALE) {
    return { scale: fitScale, isCompact: false };
  }

  if (compactWidth <= 0) {
    return { scale: MIN_FIT_SCALE, isCompact: true };
  }

  return {
    scale: clamp(available / compactWidth, MIN_COMPACT_SCALE, baseScale),
    isCompact: true,
  };
}

/**
 * 도크 요소가 필요로 하는 가로 길이를 측정해 화면 크기 기준 배율과 아이콘 전용 여부를 반환하는 훅.
 * `measureRef`에는 도크 배치 요소(`TimerDockLayout`) 또는 그것을 감싼 요소를 연결함.
 * 안쪽 도크만 바뀌어 바깥 크기가 그대로인 경우를 위해 `measureKey`가 바뀌면 다시 잼.
 * 아이콘 전용 배치로 바뀐 뒤에도 같은 기준(글자 포함 폭)으로 판단해 두 상태가 번갈아 바뀌지 않게 함.
 */
export default function useDockScale(
  measureRef: RefObject<HTMLElement | null>,
  /** 안쪽 도크가 바뀌는 값(타이머 종류 등). 바뀌면 다시 잼 */
  measureKey?: string,
): DockScaleResult {
  const [result, setResult] = useState<DockScaleResult>({
    scale: 1,
    isCompact: false,
  });
  const isCompactRef = useRef(false);

  useLayoutEffect(() => {
    const element = measureRef.current;
    if (!element) {
      return;
    }

    let fullWidth = 0;
    // 아이콘 전용 배치 중에 안쪽 도크가 바뀌면 글자를 포함한 폭을 알 수 없으므로 글자 배치로 되돌려 다시 잼
    const shouldRestoreLabels = isCompactRef.current;
    if (shouldRestoreLabels) {
      isCompactRef.current = false;
      setResult((current) => ({ ...current, isCompact: false }));
    }

    const measure = () => {
      // 도크 배치(좌·주·우 세 칸) 요소. 감싼 요소를 넘겨도 안쪽 배치를 찾아 잼
      const layout = element.querySelector('[role="region"]') ?? element;
      const [left, primary, right] = Array.from(layout.children);
      const surfaceWidth = (slot: Element | undefined) =>
        (slot?.firstElementChild as HTMLElement | null)?.offsetWidth ?? 0;
      const primaryWidth =
        (primary as HTMLElement | undefined)?.offsetWidth ?? 0;
      const sideWidth = Math.max(surfaceWidth(left), surfaceWidth(right));
      // 1fr auto 1fr 배치에서 주 도크를 가운데 두려면 양쪽에 더 넓은 보조 도크만큼의 폭이 필요함
      const neededWidth = primaryWidth + sideWidth * 2 + 48;

      // 아이콘 전용 배치에서는 글자가 빠진 폭이 재지므로, 글자를 포함한 마지막 폭으로 계속 판단함
      if (!isCompactRef.current) {
        fullWidth = neededWidth;
      }

      const next = computeDockScale({
        width: window.innerWidth,
        height: window.innerHeight,
        neededWidth: fullWidth || neededWidth,
        // 아이콘 전용 배치에서 잰 폭으로 배율을 다시 맞춤
        compactWidth: isCompactRef.current ? neededWidth : 0,
      });
      // 렌더 전에 측정이 연달아 와도 다음 측정이 최신 판단을 쓰도록 즉시 갱신함
      isCompactRef.current = next.isCompact;
      setResult((current) =>
        current.scale === next.scale && current.isCompact === next.isCompact
          ? current
          : next,
      );
    };

    if (!shouldRestoreLabels) {
      measure();
    }
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    // 글자 표시가 바뀌면 바깥 크기는 그대로이고 주 도크 폭만 바뀌므로 주 도크도 관찰함
    const primarySurface = element.querySelector('[role="toolbar"]');
    if (primarySurface) {
      observer.observe(primarySurface);
    }
    window.addEventListener('resize', measure);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [measureRef, measureKey]);

  return result;
}
