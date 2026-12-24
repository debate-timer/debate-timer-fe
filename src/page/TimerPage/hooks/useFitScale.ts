import { type RefObject, useLayoutEffect, useState } from 'react';

/** 본문 좌우에 남길 여백 합(px) */
const HORIZONTAL_GUTTER = 48;
/** 본문 위아래에 남길 여백 합(px) */
const VERTICAL_GUTTER = 32;
/** 남은 공간을 꽉 채우면 부담스러우므로 최대 배율의 이 비율까지만 키움 */
const FIT_RATIO = 0.85;
/** 아무리 좁아도 이 배율 아래로는 줄이지 않음 */
const MIN_FIT_SCALE = 0.4;

interface FitScaleInput {
  /** 본문이 차지할 수 있는 영역의 크기(px) */
  availableWidth: number;
  availableHeight: number;
  /** 하단에 비워 둘 높이(px, 도크 영역) */
  reservedBottom: number;
  /** 배율 적용 전 본문 크기(px). 0이면 아직 측정 전 */
  contentWidth: number;
  contentHeight: number;
}

/**
 * 타이머 본문을 남은 공간에 맞춰 비율 유지로 확대·축소할 배율을 계산함.
 * 하단 비움 영역과 위아래·좌우 여백을 뺀 공간에서 가로·세로 중 먼저 닿는 쪽에 맞춘 최대 배율의 85%를 쓰고, 최소 0.4배로 제한함.
 */
export function computeFitScale(input: FitScaleInput): number {
  const {
    availableWidth,
    availableHeight,
    reservedBottom,
    contentWidth,
    contentHeight,
  } = input;

  if (contentWidth <= 0 || contentHeight <= 0) {
    return 1;
  }

  const width = availableWidth - HORIZONTAL_GUTTER;
  const height = availableHeight - reservedBottom - VERTICAL_GUTTER;

  return Math.max(
    MIN_FIT_SCALE,
    Math.min(width / contentWidth, height / contentHeight) * FIT_RATIO,
  );
}

interface UseFitScaleOptions {
  /** 본문을 감싼 요소. 이 요소의 부모(스크롤 영역) 크기를 가용 공간으로 씀 */
  areaRef: RefObject<HTMLElement | null>;
  /** 배율을 적용할 본문 (`width: max-content`로 원래 크기를 잴 수 있어야 함) */
  contentRef: RefObject<HTMLElement | null>;
  /** 하단에 비워 둘 높이(px) */
  reservedBottom: number;
  /** 꺼져 있으면 1배를 반환함 */
  isEnabled: boolean;
  /** 본문 요소가 새로 그려질 때(데이터 로딩, 차례 이동) 바뀌는 값. 바뀌면 다시 연결해 잼 */
  measureKey?: string;
}

/**
 * `DOCK` 레이아웃에서 타이머 본문을 헤더와 도크 사이 남은 공간에 최대한 채우는 배율과 원래 크기를 반환하는 훅.
 * 영역·본문 크기가 바뀌면(화면 크기 변경, 차례·타이머 종류 전환) 다시 계산함.
 */
export default function useFitScale(options: UseFitScaleOptions) {
  const { areaRef, contentRef, reservedBottom, isEnabled, measureKey } =
    options;
  const [fit, setFit] = useState({ scale: 1, width: 0, height: 0 });

  useLayoutEffect(() => {
    // 감싼 요소는 본문 크기에 따라 늘어날 수 있으므로 부모(스크롤 영역)의 크기를 기준으로 함
    const area = areaRef.current?.parentElement ?? areaRef.current;
    const content = contentRef.current;
    if (!isEnabled || !area || !content) {
      setFit((current) =>
        current.scale === 1 && current.width === 0
          ? current
          : { scale: 1, width: 0, height: 0 },
      );
      return;
    }

    const measure = () => {
      const width = content.offsetWidth;
      const height = content.offsetHeight;
      const scale = computeFitScale({
        availableWidth: area.clientWidth,
        availableHeight: area.clientHeight,
        reservedBottom,
        contentWidth: width,
        contentHeight: height,
      });
      setFit((current) =>
        current.scale === scale &&
        current.width === width &&
        current.height === height
          ? current
          : { scale, width, height },
      );
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(area);
    observer.observe(content);

    return () => observer.disconnect();
  }, [areaRef, contentRef, reservedBottom, isEnabled, measureKey]);

  return fit;
}
