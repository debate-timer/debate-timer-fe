import { act, fireEvent, renderHook } from '@testing-library/react';
import { useAnswerTimer } from './useAnswerTimer';
import { useNormalTimer } from './useNormalTimer';
import { useTimeBasedTimer } from './useTimeBasedTimer';
import { DebateTableData } from '../../../types/type';

interface SubjectOptions {
  isEnabled: boolean;
  answerTime: number;
  index?: number;
  normalTimerValue?: number | null;
  isNormalRunning?: boolean;
  boxType?: 'NORMAL' | 'TIME_BASED';
  prosRunning?: boolean;
  prosSpeaking?: number | null;
  prosTotal?: number | null;
}

describe('답변 타이머 제어', () => {
  afterEach(() => vi.useRealTimers());
  function useSubject(options: SubjectOptions) {
    const normal = useNormalTimer();
    const pros = useTimeBasedTimer();
    const cons = useTimeBasedTimer();
    const boxType = options.boxType ?? 'NORMAL';
    return useAnswerTimer({
      isEnabled: options.isEnabled,
      index: options.index ?? 0,
      data: {
        table: [{ boxType }, { boxType }],
      } as DebateTableData,
      normalTimer: {
        ...normal,
        isRunning: options.isNormalRunning ?? true,
        timer:
          options.normalTimerValue === undefined
            ? normal.timer
            : options.normalTimerValue,
      },
      timer1: {
        ...pros,
        isRunning: options.prosRunning ?? pros.isRunning,
        speakingTimer:
          options.prosSpeaking === undefined
            ? pros.speakingTimer
            : options.prosSpeaking,
        totalTimer:
          options.prosTotal === undefined ? pros.totalTimer : options.prosTotal,
      },
      timer2: cons,
      prosConsSelected: 'PROS',
    });
  }
  it('끄면 초기화하고 버튼과 Shift로 시작하지 않는다', () => {
    const { result, rerender } = renderHook(useSubject, {
      initialProps: { isEnabled: true, answerTime: 30 },
    });
    act(() => result.current.handleClickAnswerTimer('NORMAL', true));
    rerender({ isEnabled: false, answerTime: 30 });
    act(() => result.current.handleClickAnswerTimer('NORMAL', true));
    fireEvent.keyDown(window, { code: 'ShiftLeft' });
    expect(result.current.answerTimerState).toBeNull();
  });

  it('설정 시간을 넘어도 멈추지 않고 계속 흐른다', () => {
    vi.useFakeTimers();
    const { result } = renderHook(useSubject, {
      initialProps: { isEnabled: true, answerTime: 30 },
    });
    act(() => result.current.handleClickAnswerTimer('NORMAL', true));
    act(() => vi.advanceTimersByTime(45000));

    expect(result.current.answerTimerState).toMatchObject({
      status: 'running',
    });
    expect(result.current.answerTimerState?.elapsedTime).toBeCloseTo(45);
  });

  it('제한 시간을 바꿔도 경과 시간과 실행 상태를 유지하고 차례 변경은 초기화한다', () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(useSubject, {
      initialProps: { isEnabled: true, answerTime: 30, index: 0 },
    });
    act(() => result.current.handleClickAnswerTimer('NORMAL', true));
    act(() => vi.advanceTimersByTime(20000));
    rerender({ isEnabled: true, answerTime: 15, index: 0 });
    expect(result.current.answerTimerState).toMatchObject({
      elapsedTime: 20,
      status: 'running',
    });
    rerender({ isEnabled: true, answerTime: 15, index: 1 });
    expect(result.current.answerTimerState).toBeNull();
  });

  it('일반 타이머가 0초에 도달하면 그 값에서 멈추고 주 타이머가 계속 흘러도 다시 흐르지 않는다', () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(useSubject, {
      initialProps: {
        isEnabled: true,
        answerTime: 30,
        normalTimerValue: 10,
      } as SubjectOptions,
    });
    act(() => result.current.handleClickAnswerTimer('NORMAL', true));
    act(() => vi.advanceTimersByTime(10000));
    rerender({ isEnabled: true, answerTime: 30, normalTimerValue: 0 });

    expect(result.current.answerTimerState).toMatchObject({
      status: 'stopped',
      isFinished: true,
    });
    const frozen = result.current.answerTimerState?.elapsedTime;
    rerender({ isEnabled: true, answerTime: 30, normalTimerValue: -5 });
    act(() => vi.advanceTimersByTime(5000));
    expect(result.current.answerTimerState?.elapsedTime).toBe(frozen);
  });

  it('주 타이머를 일시정지하면 초기화하지만 종료로 멈춘 값은 그대로 둔다', () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(useSubject, {
      initialProps: {
        isEnabled: true,
        answerTime: 30,
        normalTimerValue: 10,
      } as SubjectOptions,
    });
    act(() => result.current.handleClickAnswerTimer('NORMAL', true));
    rerender({
      isEnabled: true,
      answerTime: 30,
      normalTimerValue: 8,
      isNormalRunning: false,
    });
    expect(result.current.answerTimerState?.status).toBe('resetting');

    act(() => vi.advanceTimersByTime(1000));
    rerender({ isEnabled: true, answerTime: 30, normalTimerValue: 8 });
    act(() => result.current.handleClickAnswerTimer('NORMAL', true));
    rerender({ isEnabled: true, answerTime: 30, normalTimerValue: 0 });
    rerender({
      isEnabled: true,
      answerTime: 30,
      normalTimerValue: 0,
      isNormalRunning: false,
    });
    expect(result.current.answerTimerState).toMatchObject({
      status: 'stopped',
      isFinished: true,
    });
  });

  it('자유토론 진영 시간이 모두 소진되어 멈추면 답변 시간도 그 값에서 멈춘다', () => {
    vi.useFakeTimers();
    const base = {
      isEnabled: true,
      answerTime: 30,
      boxType: 'TIME_BASED',
    } as const;
    const { result, rerender } = renderHook(useSubject, {
      initialProps: {
        ...base,
        prosRunning: true,
        prosSpeaking: 5,
        prosTotal: 60,
      } as SubjectOptions,
    });
    act(() => result.current.handleClickAnswerTimer('PROS', true));
    act(() => vi.advanceTimersByTime(5000));
    rerender({ ...base, prosRunning: false, prosSpeaking: 0, prosTotal: 55 });

    expect(result.current.answerTimerState).toMatchObject({
      owner: 'PROS',
      status: 'stopped',
      isFinished: true,
    });
  });
  it('답변 시간만 먼저 정지한 뒤 자유토론 진영 시간이 소진되어도 정지한 값을 그대로 둔다', () => {
    vi.useFakeTimers();
    const base = {
      isEnabled: true,
      answerTime: 30,
      boxType: 'TIME_BASED',
    } as const;
    const { result, rerender } = renderHook(useSubject, {
      initialProps: {
        ...base,
        prosRunning: true,
        prosSpeaking: 5,
        prosTotal: 60,
      } as SubjectOptions,
    });
    act(() => result.current.handleClickAnswerTimer('PROS', true));
    act(() => vi.advanceTimersByTime(2000));
    act(() => result.current.handleClickAnswerTimer('PROS', true));
    rerender({ ...base, prosRunning: false, prosSpeaking: 0, prosTotal: 55 });

    expect(result.current.answerTimerState).toMatchObject({
      owner: 'PROS',
      status: 'stopped',
      isFinished: true,
      elapsedTime: 2,
    });
  });

  it('종료로 멈춘 뒤 주 타이머를 초기화하면 답변 시간도 닫는다', () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(useSubject, {
      initialProps: {
        isEnabled: true,
        answerTime: 30,
        normalTimerValue: 3,
      } as SubjectOptions,
    });
    act(() => result.current.handleClickAnswerTimer('NORMAL', true));
    rerender({ isEnabled: true, answerTime: 30, normalTimerValue: 0 });
    expect(result.current.answerTimerState?.isFinished).toBe(true);

    rerender({
      isEnabled: true,
      answerTime: 30,
      normalTimerValue: 60,
      isNormalRunning: false,
    });
    expect(result.current.answerTimerState?.status).toBe('resetting');
  });
});
