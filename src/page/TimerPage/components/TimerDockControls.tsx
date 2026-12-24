import clsx from 'clsx';
import { useEffect, useRef, useState } from 'react';
import { SocketEventType } from '../../../apis/sockets/type';
import useThrottle from '../../../hooks/useThrottle';
import { AnswerTimerOwner, AnswerTimerState } from '../hooks/useAnswerTimer';
import useDockAutoHide from '../hooks/useDockAutoHide';
import useDockScale from '../hooks/useDockScale';
import { TimerPageLogics } from '../hooks/useTimerPageState';
import NormalTimerDock from './NormalTimerDock';
import { ROUND_CONTROL_COOLDOWN_MS } from './RoundControlRow';
import TimeBasedTimerDock from './TimeBasedTimerDock';
import { TimerDockTurnProps } from './TimerDockParts';

/** 도크 아래 여백(px). 높이 500px 이하 화면은 줄임 */
const DOCK_BOTTOM_GAP = 24;
const DOCK_BOTTOM_GAP_SHORT = 10;
const SHORT_VIEWPORT_MAX_HEIGHT = 500;
/** 배율 1배일 때 주 도크 높이(px) */
const DOCK_BASE_HEIGHT = 80;

interface TimerDockControlsProps {
  state: TimerPageLogics;
  onEvent: (invoke: () => void, eventType: SocketEventType) => void;
  isAnswerTimeEnabled: boolean;
  answerTimerState: AnswerTimerState | null;
  onClickAnswerTimer: (
    owner: AnswerTimerOwner,
    isMainTimerRunning: boolean,
  ) => void;
  /** 전역 설정의 도크 자동 숨김 사용 여부 */
  isAutoHideEnabled: boolean;
  /** 작전 시간 모달을 여는 콜백 (주 타이머 정지는 호출자가 처리) */
  onOpenTimeout: () => void;
  /** 마지막 차례의 토론 종료 콜백 */
  onFinish: () => void;
  /** 타이머 본문이 비워 둘 하단 높이(px)가 바뀔 때 호출 */
  onReservedHeightChange: (height: number) => void;
}

/**
 * `DOCK` 레이아웃의 하단 도크 조작부를 조립하는 페이지 전용 컴포넌트.
 * 타이머 종류에 맞는 도크를 화면 하단 가운데에 두고, 화면 크기 기준 배율·아이콘 전용 전환·5초 자동 숨김을 적용함.
 * 차례 이동·토론 종료는 기존 `RoundControlRow`와 같은 500ms 쿨다운을 공유함.
 * 자동 숨김을 쓰면 도크가 없는 화면 기준으로, 아니면 도크 높이를 비운 화면 기준으로 타이머를 정렬하도록
 * 비워 둘 하단 높이를 `onReservedHeightChange`로 알림.
 */
export default function TimerDockControls(props: TimerDockControlsProps) {
  const {
    state,
    onEvent,
    isAnswerTimeEnabled,
    answerTimerState,
    onClickAnswerTimer,
    isAutoHideEnabled,
    onOpenTimeout,
    onFinish,
    onReservedHeightChange,
  } = props;
  const {
    data,
    index,
    normalTimer,
    timer1,
    timer2,
    prosConsSelected,
    goToOtherItem,
    switchCamp,
    canSwitchCamp,
  } = state;
  const boxType = data?.table[index]?.boxType;
  const measureRef = useRef<HTMLDivElement | null>(null);
  // 차례 이동으로 도크 종류가 바뀌면 바깥 크기가 같아도 다시 잼
  const { scale, isCompact } = useDockScale(measureRef, boxType);
  const handleRoundControl = useThrottle(onEvent, ROUND_CONTROL_COOLDOWN_MS);
  const [isShortViewport, setIsShortViewport] = useState(
    () => window.innerHeight <= SHORT_VIEWPORT_MAX_HEIGHT,
  );

  const isTimeBased = boxType === 'TIME_BASED';
  const selectedTimer = prosConsSelected === 'PROS' ? timer1 : timer2;
  const isMainRunning = isTimeBased
    ? selectedTimer.isRunning
    : normalTimer.isRunning;
  const owner: AnswerTimerOwner = isTimeBased ? prosConsSelected : 'NORMAL';
  const isAnswerTimerActive =
    answerTimerState?.owner === owner &&
    answerTimerState.status !== 'resetting';

  const { isHidden, dockHandlers } = useDockAutoHide({
    isEnabled: isAutoHideEnabled,
    isMainRunning,
    isBlocked: normalTimer.isAdditionalTimerOn,
  });

  // 화면 높이가 500px 경계를 넘으면 도크 아래 여백(`short:`)이 바뀌므로 예약 높이도 다시 계산함
  useEffect(() => {
    const handleResize = () =>
      setIsShortViewport(window.innerHeight <= SHORT_VIEWPORT_MAX_HEIGHT);

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    const gap = isShortViewport ? DOCK_BOTTOM_GAP_SHORT : DOCK_BOTTOM_GAP;
    onReservedHeightChange(
      isAutoHideEnabled ? gap : Math.round(DOCK_BASE_HEIGHT * scale + gap * 2),
    );
  }, [isAutoHideEnabled, isShortViewport, onReservedHeightChange, scale]);

  // 숨긴 도크 안에 포커스가 남아 있으면 보이지 않는 버튼이 키보드로 눌리지 않도록 뺌
  useEffect(() => {
    if (!isHidden) {
      return;
    }

    const activeElement = document.activeElement;
    if (
      activeElement instanceof HTMLElement &&
      measureRef.current?.contains(activeElement)
    ) {
      activeElement.blur();
    }
  }, [isHidden]);

  if (!data || (boxType !== 'NORMAL' && boxType !== 'TIME_BASED')) {
    return null;
  }

  const turn: TimerDockTurnProps = {
    isFirstRound: index === 0,
    isLastRound: index === data.table.length - 1,
    onPrev: () => handleRoundControl(() => goToOtherItem(true), 'BEFORE'),
    onNext: () => handleRoundControl(() => goToOtherItem(false), 'NEXT'),
    onFinish: () => handleRoundControl(onFinish, 'FINISHED'),
  };
  const toggleAnswerTimer = () => onClickAnswerTimer(owner, isMainRunning);

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-6 flex justify-center short:bottom-2.5">
      <div
        ref={measureRef}
        data-testid="timer-dock"
        data-hidden={isHidden}
        // 숨긴 도크는 Tab 이동과 키보드 실행에서도 제외함
        inert={isHidden}
        onPointerEnter={dockHandlers.onPointerEnter}
        onPointerLeave={dockHandlers.onPointerLeave}
        // 배율만큼 넓힌 뒤 축소해 화면 폭 전체에서 주 도크가 가운데에 오도록 함
        style={{
          width: `${100 / scale}%`,
          transform: `scale(${scale})`,
          transformOrigin: '50% 100%',
        }}
        className={clsx(
          'shrink-0 transition-[opacity,translate] duration-300 motion-reduce:transition-none',
          isHidden && 'translate-y-12 opacity-0 [&_*]:pointer-events-none!',
        )}
      >
        {isTimeBased ? (
          <TimeBasedTimerDock
            selectedStance={prosConsSelected}
            prosControl={{
              isRunning: timer1.isRunning,
              onStart: () => onEvent(timer1.startTimer, 'PLAY'),
              onPause: () => onEvent(timer1.pauseTimer, 'STOP'),
              onReset: () => onEvent(() => timer1.resetCurrentTimer(), 'RESET'),
            }}
            consControl={{
              isRunning: timer2.isRunning,
              onStart: () => onEvent(timer2.startTimer, 'PLAY'),
              onPause: () => onEvent(timer2.pauseTimer, 'STOP'),
              onReset: () => onEvent(() => timer2.resetCurrentTimer(), 'RESET'),
            }}
            canSwitchCamp={canSwitchCamp}
            turn={turn}
            isAnswerTimeEnabled={isAnswerTimeEnabled}
            isAnswerTimerActive={isAnswerTimerActive}
            isTimeoutOpen={normalTimer.isAdditionalTimerOn}
            isCompact={isCompact}
            onSwitchCamp={() => {
              if (canSwitchCamp) {
                onEvent(switchCamp, 'TEAM_SWITCH');
              }
            }}
            onToggleAnswerTimer={toggleAnswerTimer}
            onOpenTimeoutModal={onOpenTimeout}
          />
        ) : (
          <NormalTimerDock
            stance={data.table[index].stance}
            isRunning={normalTimer.isRunning}
            turn={turn}
            isAnswerTimeEnabled={isAnswerTimeEnabled}
            isAnswerTimerActive={isAnswerTimerActive}
            isTimeoutOpen={normalTimer.isAdditionalTimerOn}
            isCompact={isCompact}
            onStart={() => onEvent(normalTimer.startTimer, 'PLAY')}
            onPause={() => onEvent(normalTimer.pauseTimer, 'STOP')}
            onReset={() => onEvent(normalTimer.resetTimer, 'RESET')}
            onToggleAnswerTimer={toggleAnswerTimer}
            onOpenTimeoutModal={onOpenTimeout}
          />
        )}
      </div>
    </div>
  );
}
