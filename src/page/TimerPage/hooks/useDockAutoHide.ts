import { useCallback, useEffect, useRef, useState } from 'react';

/** 마우스·터치 입력이 없을 때 도크를 숨기기까지의 시간(ms) */
export const DOCK_AUTO_HIDE_DELAY_MS = 5000;

interface UseDockAutoHideOptions {
  /** 전역 설정의 도크 자동 숨김 사용 여부 */
  isEnabled: boolean;
  /** 주 타이머(일반 또는 선택 진영)가 흐르는 중인지 */
  isMainRunning: boolean;
  /** 작전 시간 모달처럼 도크를 숨기면 안 되는 상태인지 */
  isBlocked?: boolean;
}

export interface DockAutoHideControls {
  /** 도크를 숨긴 상태인지 */
  isHidden: boolean;
  /** 도크 요소에 연결하는 포인터 핸들러 (도크 위에 있는 동안 숨기지 않음) */
  dockHandlers: {
    onPointerEnter: () => void;
    onPointerLeave: () => void;
  };
}

/**
 * `DOCK` 레이아웃의 도크 자동 숨김 훅.
 * 주 타이머가 흐르는 동안 마우스·터치 입력이 5초 없으면 숨기고, 포인터를 움직이거나 누르면 다시 보여줌.
 * 키보드 단축키 조작으로는 숨은 도크를 다시 보여주지 않으며, 숨은 상태에서 타이머를 멈춰도 숨김을 유지함.
 * 도크 위에 포인터가 있거나 `isBlocked`이거나 타이머가 멈춰 있으면 새로 숨기지 않음.
 */
export default function useDockAutoHide(
  options: UseDockAutoHideOptions,
): DockAutoHideControls {
  const { isEnabled, isMainRunning, isBlocked = false } = options;
  const [isHidden, setIsHidden] = useState(false);
  const [isPointerOverDock, setIsPointerOverDock] = useState(false);
  // 마지막 포인터 입력을 기준으로 숨김 예약을 다시 시작하기 위한 리비전
  const [activityRevision, setActivityRevision] = useState(0);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const canHide =
    isEnabled && isMainRunning && !isBlocked && !isPointerOverDock;

  useEffect(() => {
    if (!isEnabled) {
      setIsHidden(false);
      return;
    }

    const handlePointerActivity = () => {
      setIsHidden(false);
      setActivityRevision((revision) => revision + 1);
    };

    window.addEventListener('pointermove', handlePointerActivity);
    window.addEventListener('pointerdown', handlePointerActivity);

    return () => {
      window.removeEventListener('pointermove', handlePointerActivity);
      window.removeEventListener('pointerdown', handlePointerActivity);
    };
  }, [isEnabled]);

  useEffect(() => {
    if (!canHide || isHidden) {
      return;
    }

    timeoutRef.current = setTimeout(() => {
      setIsHidden(true);
    }, DOCK_AUTO_HIDE_DELAY_MS);

    return () => {
      if (timeoutRef.current !== null) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
    };
  }, [canHide, isHidden, activityRevision]);

  // 작전 시간 모달 등으로 막히면 바로 다시 보여줌
  useEffect(() => {
    if (isBlocked) {
      setIsHidden(false);
    }
  }, [isBlocked]);

  const onPointerEnter = useCallback(() => {
    setIsPointerOverDock(true);
    setIsHidden(false);
  }, []);
  const onPointerLeave = useCallback(() => {
    setIsPointerOverDock(false);
  }, []);

  return {
    isHidden: isEnabled && isHidden,
    dockHandlers: { onPointerEnter, onPointerLeave },
  };
}
