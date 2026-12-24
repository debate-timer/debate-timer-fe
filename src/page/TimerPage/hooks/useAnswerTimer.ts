import { useCallback, useEffect, useRef, useState } from 'react';
import { DebateTableData, TimeBasedStance } from '../../../types/type';
import { NormalTimerLogics } from './useNormalTimer';
import shouldIgnoreTimerHotkey from './shouldIgnoreTimerHotkey';
import { TimeBasedTimerLogics } from './useTimeBasedTimer';

export type AnswerTimerOwner = 'NORMAL' | 'PROS' | 'CONS';

type AnswerTimerStatus = 'running' | 'stopped' | 'resetting';

export interface AnswerTimerState {
  owner: AnswerTimerOwner;
  status: AnswerTimerStatus;
  /** 경과 시간(초). 설정 시간을 넘어도 계속 늘어남 */
  elapsedTime: number;
  /** 주 타이머가 끝나 그 값에서 멈춘 상태인지 (주 타이머 정지로 초기화하지 않음) */
  isFinished?: boolean;
}

/** 사라지는 페이드 아웃 시간(ms) */
export const ANSWER_TIMER_FADE_OUT_MS = 200;

interface UseAnswerTimerParams {
  isEnabled?: boolean;
  isInputBlocked?: boolean;
  data: DebateTableData | undefined;
  index: number;
  normalTimer: NormalTimerLogics;
  timer1: TimeBasedTimerLogics;
  timer2: TimeBasedTimerLogics;
  prosConsSelected: TimeBasedStance;
}

export function useAnswerTimer(params: UseAnswerTimerParams) {
  const {
    isEnabled = true,
    isInputBlocked = false,
    data,
    index,
    normalTimer,
    timer1,
    timer2,
    prosConsSelected,
  } = params;
  const [answerTimerState, setAnswerTimerState] =
    useState<AnswerTimerState | null>(null);
  const previousProsConsSelectedRef = useRef(prosConsSelected);
  const answerTimerOwner = answerTimerState?.owner;
  const isAnswerTimerMainTimerRunning =
    answerTimerOwner === 'NORMAL'
      ? normalTimer.isRunning
      : answerTimerOwner === 'PROS'
        ? timer1.isRunning
        : answerTimerOwner === 'CONS'
          ? timer2.isRunning
          : true;
  // 주 타이머의 남은 시간: 일반은 남은 시간, 자유토론은 1회당 발언 시간(없으면 팀당 시간)
  const ownerTimer =
    answerTimerOwner === 'PROS'
      ? timer1
      : answerTimerOwner === 'CONS'
        ? timer2
        : null;
  const ownerRemaining =
    answerTimerOwner === 'NORMAL'
      ? normalTimer.timer
      : ownerTimer
        ? (ownerTimer.speakingTimer ?? ownerTimer.totalTimer)
        : null;
  const previousOwnerRemainingRef = useRef(ownerRemaining);

  const resetAnswerTimer = useCallback(() => {
    setAnswerTimerState((currentState) => {
      if (!currentState) {
        return currentState;
      }

      // 페이드 아웃 동안 마지막 값을 보여주도록 경과 시간을 유지함
      return { ...currentState, status: 'resetting' };
    });
  }, []);

  const handleClickAnswerTimer = useCallback(
    (owner: AnswerTimerOwner, isMainTimerRunning: boolean) => {
      if (!isEnabled || isInputBlocked) {
        return;
      }
      setAnswerTimerState((currentState) => {
        if (currentState?.owner !== owner) {
          if (!isMainTimerRunning) {
            return currentState;
          }

          return { owner, status: 'running', elapsedTime: 0 };
        }

        if (currentState.status === 'running') {
          return { ...currentState, status: 'stopped' };
        }

        return { ...currentState, status: 'resetting' };
      });
    },
    [isEnabled, isInputBlocked],
  );

  useEffect(() => {
    if (answerTimerState?.status !== 'running') {
      return;
    }

    const intervalId = window.setInterval(() => {
      setAnswerTimerState((currentState) => {
        if (currentState?.status !== 'running') {
          return currentState;
        }

        // 설정 시간은 게이지 표시 기준일 뿐이며 넘어도 계속 흐름
        return {
          ...currentState,
          elapsedTime: Number((currentState.elapsedTime + 0.1).toFixed(1)),
        };
      });
    }, 100);

    return () => window.clearInterval(intervalId);
  }, [answerTimerState?.status]);

  useEffect(() => {
    if (answerTimerState?.status !== 'resetting') {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      setAnswerTimerState((currentState) => {
        if (currentState?.status !== 'resetting') {
          return currentState;
        }

        return null;
      });
    }, ANSWER_TIMER_FADE_OUT_MS);

    return () => window.clearTimeout(timeoutId);
  }, [answerTimerState?.status]);

  // 주 타이머가 0초에 도달하는 순간(발언 종료) 답변 시간을 그 값에서 멈추고(이미 정지한 값도 보존),
  // 종료 뒤 주 타이머를 초기화해 남은 시간이 다시 생기면 새 발언을 위해 답변 시간을 닫음
  useEffect(() => {
    const previousRemaining = previousOwnerRemainingRef.current;
    previousOwnerRemainingRef.current = ownerRemaining;

    if (ownerRemaining === null || previousRemaining === null) {
      return;
    }

    if (previousRemaining > 0 && ownerRemaining <= 0) {
      setAnswerTimerState((currentState) =>
        currentState?.status === 'running' || currentState?.status === 'stopped'
          ? { ...currentState, status: 'stopped', isFinished: true }
          : currentState,
      );
      return;
    }

    if (previousRemaining <= 0 && ownerRemaining > 0) {
      setAnswerTimerState((currentState) =>
        currentState?.isFinished
          ? { ...currentState, status: 'resetting' }
          : currentState,
      );
    }
  }, [ownerRemaining]);

  // 사회자가 주 타이머를 멈추면 초기화함 (종료로 멈춘 값은 유지)
  useEffect(() => {
    if (!answerTimerOwner || isAnswerTimerMainTimerRunning) {
      return;
    }

    setAnswerTimerState((currentState) => {
      if (!currentState || currentState.isFinished) {
        return currentState;
      }

      return { ...currentState, status: 'resetting' };
    });
  }, [answerTimerOwner, isAnswerTimerMainTimerRunning]);

  useEffect(() => {
    if (previousProsConsSelectedRef.current === prosConsSelected) {
      return;
    }

    previousProsConsSelectedRef.current = prosConsSelected;

    if (answerTimerOwner !== 'PROS' && answerTimerOwner !== 'CONS') {
      return;
    }

    resetAnswerTimer();
  }, [answerTimerOwner, prosConsSelected, resetAnswerTimer]);

  useEffect(() => {
    setAnswerTimerState(null);
  }, [index, isEnabled]);

  useEffect(() => {
    if (!data || !isEnabled || isInputBlocked) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (shouldIgnoreTimerHotkey(event)) {
        return;
      }
      if (event.code !== 'ShiftLeft' && event.code !== 'ShiftRight') {
        return;
      }
      if (event.repeat) {
        return;
      }

      event.preventDefault();

      if (event.target instanceof HTMLElement) {
        event.target.blur();
      }

      const boxType = data.table[index].boxType;

      if (boxType === 'NORMAL') {
        handleClickAnswerTimer('NORMAL', normalTimer.isRunning);
        return;
      }

      if (prosConsSelected === 'PROS') {
        handleClickAnswerTimer('PROS', timer1.isRunning);
        return;
      }

      handleClickAnswerTimer('CONS', timer2.isRunning);
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    data,
    isEnabled,
    isInputBlocked,
    handleClickAnswerTimer,
    index,
    normalTimer.isRunning,
    prosConsSelected,
    timer1.isRunning,
    timer2.isRunning,
  ]);

  return {
    answerTimerState,
    handleClickAnswerTimer,
  };
}
