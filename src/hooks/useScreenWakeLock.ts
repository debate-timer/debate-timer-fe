import { useEffect, useRef } from 'react';
import useDocumentVisibility from './useDocumentVisibility';

async function releaseScreenLock(lock: WakeLockSentinel) {
  try {
    if (!lock.released) {
      await lock.release();
    }
  } catch {
    // 화면을 떠나는 흐름은 잠금 해제 실패와 관계없이 계속 진행함.
  }
}

/**
 * 화면을 켜 둘 페이지에서 한 번 호출함. 보이는 동안 화면 잠금을 요청하고 이탈 시 해제함.
 * 브라우저가 잠금을 해제하거나 요청을 거부하면 다음 탭 복귀 시 다시 시도함.
 */
export default function useScreenWakeLock() {
  const requestLockRef = useRef<(() => Promise<void>) | null>(null);

  useEffect(() => {
    const wakeLock = navigator.wakeLock;
    if (!wakeLock) {
      return;
    }

    let isActive = true;
    let isRequestPending = false;
    let shouldRetryOnVisible = false;
    let lock: WakeLockSentinel | null = null;

    const requestLock = async () => {
      if (
        !isActive ||
        document.visibilityState !== 'visible' ||
        lock?.released === false
      ) {
        return;
      }

      if (isRequestPending) {
        // 앞선 요청이 탭이 숨겨진 동안 거부되더라도 복귀 시도를 놓치지 않음.
        shouldRetryOnVisible = true;
        return;
      }

      isRequestPending = true;
      try {
        const nextLock = await wakeLock.request('screen');
        if (!isActive || document.visibilityState !== 'visible') {
          await releaseScreenLock(nextLock);
          return;
        }

        lock = nextLock;
      } catch {
        // 브라우저가 잠금을 허용하지 않아도 페이지는 계속 동작함.
      } finally {
        isRequestPending = false;
        if (shouldRetryOnVisible) {
          shouldRetryOnVisible = false;
          void requestLock();
        }
      }
    };

    requestLockRef.current = requestLock;
    void requestLock();

    return () => {
      isActive = false;
      requestLockRef.current = null;
      if (lock) {
        void releaseScreenLock(lock);
      }
    };
  }, []);

  useDocumentVisibility(() => void requestLockRef.current?.(), {
    throttleMs: 0,
  });
}
