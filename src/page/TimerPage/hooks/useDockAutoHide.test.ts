import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import useDockAutoHide, { DOCK_AUTO_HIDE_DELAY_MS } from './useDockAutoHide';

interface Options {
  isEnabled: boolean;
  isMainRunning: boolean;
  isBlocked?: boolean;
}

function renderAutoHide(initial: Options) {
  return renderHook((options: Options) => useDockAutoHide(options), {
    initialProps: initial,
  });
}

function movePointer() {
  window.dispatchEvent(new Event('pointermove'));
}

describe('도크 자동 숨김(useDockAutoHide)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('꺼져 있으면 숨기지 않는다', () => {
    const { result } = renderAutoHide({
      isEnabled: false,
      isMainRunning: true,
    });
    act(() => vi.advanceTimersByTime(DOCK_AUTO_HIDE_DELAY_MS * 2));
    expect(result.current.isHidden).toBe(false);
  });

  it('주 타이머가 흐르는 동안 마우스·터치 입력이 5초 없으면 숨기고, 포인터를 움직이면 다시 보인다', () => {
    const { result } = renderAutoHide({ isEnabled: true, isMainRunning: true });

    act(() => vi.advanceTimersByTime(DOCK_AUTO_HIDE_DELAY_MS - 1));
    expect(result.current.isHidden).toBe(false);
    act(() => vi.advanceTimersByTime(1));
    expect(result.current.isHidden).toBe(true);

    act(() => movePointer());
    expect(result.current.isHidden).toBe(false);
  });

  it('키보드 입력으로는 숨은 도크를 다시 보여주지 않는다', () => {
    const { result } = renderAutoHide({ isEnabled: true, isMainRunning: true });
    act(() => vi.advanceTimersByTime(DOCK_AUTO_HIDE_DELAY_MS));

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));
    });
    expect(result.current.isHidden).toBe(true);
  });

  it('타이머가 멈춰 있거나 작전 시간 모달처럼 막힌 상태면 새로 숨기지 않는다', () => {
    const { result, rerender } = renderAutoHide({
      isEnabled: true,
      isMainRunning: false,
    });
    act(() => vi.advanceTimersByTime(DOCK_AUTO_HIDE_DELAY_MS * 2));
    expect(result.current.isHidden).toBe(false);

    rerender({ isEnabled: true, isMainRunning: true, isBlocked: true });
    act(() => vi.advanceTimersByTime(DOCK_AUTO_HIDE_DELAY_MS * 2));
    expect(result.current.isHidden).toBe(false);
  });

  it('도크 위에 포인터가 있는 동안에는 숨기지 않는다', () => {
    const { result } = renderAutoHide({ isEnabled: true, isMainRunning: true });

    act(() => result.current.dockHandlers.onPointerEnter());
    act(() => vi.advanceTimersByTime(DOCK_AUTO_HIDE_DELAY_MS * 2));
    expect(result.current.isHidden).toBe(false);

    act(() => result.current.dockHandlers.onPointerLeave());
    act(() => vi.advanceTimersByTime(DOCK_AUTO_HIDE_DELAY_MS));
    expect(result.current.isHidden).toBe(true);
  });

  it('숨은 상태에서 키보드로 타이머를 멈춰도 숨김을 유지한다', () => {
    const { result, rerender } = renderAutoHide({
      isEnabled: true,
      isMainRunning: true,
    });
    act(() => vi.advanceTimersByTime(DOCK_AUTO_HIDE_DELAY_MS));
    rerender({ isEnabled: true, isMainRunning: false });
    expect(result.current.isHidden).toBe(true);
  });
});
