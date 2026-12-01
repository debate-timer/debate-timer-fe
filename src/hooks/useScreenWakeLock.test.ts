import { renderHook, waitFor } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import useScreenWakeLock from './useScreenWakeLock';

function createLock() {
  return Object.assign(new EventTarget(), {
    type: 'screen' as const,
    released: false,
    onrelease: null,
    release: vi.fn().mockResolvedValue(undefined),
  });
}

function deferRequest() {
  let resolve!: (lock: WakeLockSentinel) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<WakeLockSentinel>(
    (resolvePromise, rejectPromise) => {
      resolve = resolvePromise;
      reject = rejectPromise;
    },
  );
  return { promise, resolve, reject };
}

function fireVisibilityChange(state: DocumentVisibilityState) {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state);
  document.dispatchEvent(new Event('visibilitychange'));
}

describe('화면 자동 꺼짐 방지', () => {
  const request = vi.fn<WakeLock['request']>();

  beforeEach(() => {
    request.mockReset();
    vi.stubGlobal('navigator', { wakeLock: { request } });
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('보이는 화면에 진입하면 잠금을 요청하고 이탈 시 해제한다', async () => {
    const lock = createLock();
    request.mockResolvedValue(lock);
    const { unmount } = renderHook(useScreenWakeLock);

    expect(request).toHaveBeenCalledExactlyOnceWith('screen');
    await Promise.resolve();
    unmount();

    expect(lock.release).toHaveBeenCalledOnce();
    fireVisibilityChange('visible');
    expect(request).toHaveBeenCalledOnce();
  });

  it('숨겨진 탭에서 진입하면 탭이 처음 보일 때 요청한다', () => {
    fireVisibilityChange('hidden');
    request.mockResolvedValue(createLock());
    renderHook(useScreenWakeLock);

    expect(request).not.toHaveBeenCalled();
    fireVisibilityChange('visible');
    expect(request).toHaveBeenCalledExactlyOnceWith('screen');
  });

  it('시스템이 잠금을 해제한 뒤 빠르게 탭에 복귀해도 다시 요청한다', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(1000);
    const firstLock = createLock();
    const secondLock = createLock();
    request.mockResolvedValueOnce(firstLock).mockResolvedValueOnce(secondLock);
    fireVisibilityChange('hidden');
    renderHook(useScreenWakeLock);
    fireVisibilityChange('visible');
    await Promise.resolve();

    fireVisibilityChange('hidden');
    firstLock.released = true;
    firstLock.dispatchEvent(new Event('release'));
    expect(request).toHaveBeenCalledOnce();

    fireVisibilityChange('visible');
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('요청 중이거나 잠금이 유효한 동안에는 중복 요청하지 않는다', async () => {
    const pending = deferRequest();
    request.mockReturnValue(pending.promise);
    renderHook(useScreenWakeLock);

    fireVisibilityChange('visible');
    expect(request).toHaveBeenCalledOnce();

    pending.resolve(createLock());
    await pending.promise;
    fireVisibilityChange('visible');
    expect(request).toHaveBeenCalledOnce();
  });

  it('복귀 직후 이전 요청이 거부되면 복귀에 대한 요청을 한 번 처리한다', async () => {
    const pending = deferRequest();
    request
      .mockReturnValueOnce(pending.promise)
      .mockResolvedValueOnce(createLock());
    renderHook(useScreenWakeLock);

    fireVisibilityChange('hidden');
    fireVisibilityChange('visible');
    expect(request).toHaveBeenCalledOnce();
    pending.reject(new DOMException('숨겨진 문서', 'NotAllowedError'));

    await waitFor(() => expect(request).toHaveBeenCalledTimes(2));
  });

  it('요청이 완료되기 전에 이탈하면 늦게 받은 잠금을 해제한다', async () => {
    const pending = deferRequest();
    const lock = createLock();
    request.mockReturnValue(pending.promise);
    const { unmount } = renderHook(useScreenWakeLock);

    unmount();
    pending.resolve(lock);
    await pending.promise;

    expect(lock.release).toHaveBeenCalledOnce();
  });

  it('Strict Mode에서 이전 요청이 늦게 완료되어도 현재 잠금을 유지한다', async () => {
    const pending = deferRequest();
    const previousLock = createLock();
    const currentLock = createLock();
    request
      .mockReturnValueOnce(pending.promise)
      .mockResolvedValueOnce(currentLock);
    const { unmount } = renderHook(useScreenWakeLock, { wrapper: StrictMode });
    expect(request).toHaveBeenCalledTimes(2);

    pending.resolve(previousLock);
    await pending.promise;

    expect(previousLock.release).toHaveBeenCalledOnce();
    expect(currentLock.release).not.toHaveBeenCalled();
    fireVisibilityChange('visible');
    expect(request).toHaveBeenCalledTimes(2);
    unmount();
    expect(currentLock.release).toHaveBeenCalledOnce();
  });

  it('브라우저가 잠금이나 해제를 거부해도 화면 수명을 유지한다', async () => {
    const lock = createLock();
    lock.release.mockRejectedValue(new DOMException('해제 거부'));
    request.mockRejectedValueOnce(
      new DOMException('절전 모드', 'NotAllowedError'),
    );
    request.mockResolvedValueOnce(lock);
    const { unmount } = renderHook(useScreenWakeLock);

    await Promise.resolve();
    expect(request).toHaveBeenCalledOnce();
    fireVisibilityChange('visible');
    await Promise.resolve();
    expect(request).toHaveBeenCalledTimes(2);

    unmount();
    expect(lock.release).toHaveBeenCalledOnce();
  });

  it('브라우저가 화면 잠금을 지원하지 않아도 진입과 복귀를 처리한다', () => {
    vi.stubGlobal('navigator', {});
    const { unmount } = renderHook(useScreenWakeLock);

    fireVisibilityChange('visible');
    unmount();
    expect(request).not.toHaveBeenCalled();
  });
});
