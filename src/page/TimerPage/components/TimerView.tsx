import { SocketEventType } from '../../../apis/sockets/type';
import DTExchange from '../../../components/icons/Exchange';
import { TimerControlLayout } from '../../../types/timerControl';
import { AnswerTimerOwner, AnswerTimerState } from '../hooks/useAnswerTimer';
import { TimerPageLogics } from '../hooks/useTimerPageState';
import AnswerTimeBadge from './AnswerTimeBadge';
import AnswerTimeTimer from './AnswerTimeTimer';
import NormalTimer from './NormalTimer';
import TimeBasedTimer from './TimeBasedTimer';

interface TimerViewProps {
  state: TimerPageLogics;
  onEvent: (invoke: () => void, eventType: SocketEventType) => void;
  answerTime: number;
  isAnswerTimeEnabled?: boolean;
  /** 페이지가 소유한 답변 시간 상태 (원형 게이지와 도크 버튼이 공유) */
  answerTimerState: AnswerTimerState | null;
  onClickAnswerTimer: (
    owner: AnswerTimerOwner,
    isMainTimerRunning: boolean,
  ) => void;
  /** 타이머 조작부 레이아웃. `DOCK`이면 본문 조작부를 숨기고 도크가 대신함 */
  layout?: TimerControlLayout;
}

/**
 * 일반·자유토론 타이머 본문. 원형 타이머와 우상단 답변 시간 게이지를 표시함.
 * `CLASSIC`은 본문에 조작부·답변 시간 버튼·작전 시간 진입·`ENTER` 버튼을 함께 두고,
 * `DOCK`은 발언 정보와 원형 타이머만 남겨 조작은 도크(`TimerDockControls`)가 담당함.
 */
export default function TimerView(props: TimerViewProps) {
  const {
    state,
    onEvent,
    answerTime,
    isAnswerTimeEnabled = true,
    answerTimerState,
    onClickAnswerTimer,
    layout = 'CLASSIC',
  } = props;
  const isClassic = layout === 'CLASSIC';
  // 상태 풀기
  const {
    data,
    normalTimer,
    timer1,
    timer2,
    prosConsSelected,
    index,
    isAdditionalTimerAvailable,
    handleActivateTeam,
    switchCamp,
    canSwitchCamp,
  } = state;

  const renderAnswerBadge = (
    owner: AnswerTimerOwner,
    isMainRunning: boolean,
  ) =>
    isAnswerTimeEnabled ? (
      <AnswerTimeBadge
        owner={owner}
        answerTime={answerTime}
        answerTimerState={answerTimerState}
        onClick={() => onClickAnswerTimer(owner, isMainRunning)}
      />
    ) : null;

  const renderAnswerButton = (
    owner: AnswerTimerOwner,
    isMainRunning: boolean,
  ) =>
    isClassic ? (
      <AnswerTimeTimer
        isEnabled={isAnswerTimeEnabled}
        owner={owner}
        answerTimerState={answerTimerState}
        isMainTimerRunning={isMainRunning}
        onClick={onClickAnswerTimer}
      />
    ) : null;

  // 일반 타이머
  if (data && data.table[index].boxType === 'NORMAL') {
    return (
      <NormalTimer
        normalTimerInstance={{
          timer: normalTimer.timer,
          isAdditionalTimerOn: normalTimer.isAdditionalTimerOn,
          isRunning: normalTimer.isRunning,
          handleChangeAdditionalTimer: normalTimer.handleChangeAdditionalTimer,
          handleCloseAdditionalTimer: normalTimer.handleCloseAdditionalTimer,
          startTimer: () => onEvent(normalTimer.startTimer, 'PLAY'),
          pauseTimer: () => onEvent(normalTimer.pauseTimer, 'STOP'),
          resetTimer: () => onEvent(normalTimer.resetTimer, 'RESET'),
          setTimer: normalTimer.setTimer,
        }}
        isAdditionalTimerAvailable={isClassic && isAdditionalTimerAvailable}
        item={data.table[index]}
        showController={isClassic}
        answerBadge={renderAnswerBadge('NORMAL', normalTimer.isRunning)}
        answerTimer={renderAnswerButton('NORMAL', normalTimer.isRunning)}
        teamName={
          data.table[index].stance === 'NEUTRAL'
            ? null
            : data.table[index].stance === 'PROS'
              ? data.info.prosTeamName
              : data.info.consTeamName
        }
      />
    );
  }

  // 자유 토론 타이머
  if (data && data.table[index].boxType === 'TIME_BASED') {
    return (
      <div className="flex flex-row items-center justify-center space-x-[30px]">
        {/* 왼쪽 타이머 */}
        <TimeBasedTimer
          timeBasedTimerInstance={{
            totalTimer: timer1.totalTimer,
            speakingTimer: timer1.speakingTimer,
            isRunning: timer1.isRunning,
            startTimer: () => onEvent(timer1.startTimer, 'PLAY'),
            pauseTimer: () => onEvent(timer1.pauseTimer, 'STOP'),
            resetCurrentTimer: () =>
              onEvent(() => timer1.resetCurrentTimer(), 'RESET'),
          }}
          item={data.table[index]}
          isSelected={prosConsSelected === 'PROS'}
          onActivate={() =>
            handleActivateTeam('PROS', (invoke) =>
              onEvent(invoke, 'TEAM_SWITCH'),
            )
          }
          prosCons="PROS"
          teamName={data.info.prosTeamName}
          showController={isClassic}
          answerBadge={renderAnswerBadge('PROS', timer1.isRunning)}
          answerTimer={renderAnswerButton('PROS', timer1.isRunning)}
        />

        {/* ENTER 버튼 (DOCK은 도크의 진영 전환이 대신함) */}
        {isClassic && (
          <button
            onClick={() => {
              // 사회자 화면에서 전환되지 않으면 청중에게도 발행하지 않음
              if (canSwitchCamp) {
                onEvent(switchCamp, 'TEAM_SWITCH');
              }
            }}
            className="flex flex-col items-center justify-center rounded-[14px] bg-default-black2 px-[16px] py-[8px] text-default-white shadow-xl xl:px-[32px]"
          >
            <DTExchange className="size-[48px] xl:size-[64px]" />
            <p className="text-[12px] font-semibold xl:text-[24px]">ENTER</p>
          </button>
        )}

        {/* 오른쪽 타이머 */}
        <TimeBasedTimer
          timeBasedTimerInstance={{
            totalTimer: timer2.totalTimer,
            speakingTimer: timer2.speakingTimer,
            isRunning: timer2.isRunning,
            startTimer: () => onEvent(timer2.startTimer, 'PLAY'),
            pauseTimer: () => onEvent(timer2.pauseTimer, 'STOP'),
            resetCurrentTimer: () =>
              onEvent(() => timer2.resetCurrentTimer(), 'RESET'),
          }}
          item={data.table[index]}
          isSelected={prosConsSelected === 'CONS'}
          onActivate={() =>
            handleActivateTeam('CONS', (invoke) =>
              onEvent(invoke, 'TEAM_SWITCH'),
            )
          }
          prosCons="CONS"
          teamName={data.info.consTeamName}
          showController={isClassic}
          answerBadge={renderAnswerBadge('CONS', timer2.isRunning)}
          answerTimer={renderAnswerButton('CONS', timer2.isRunning)}
        />
      </div>
    );
  }

  return null;
}
