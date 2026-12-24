import { useTranslation } from 'react-i18next';
import { SocketEventType } from '../../../apis/sockets/type';
import DTExchange from '../../../components/icons/Exchange';
import { useAnswerTimer } from '../hooks/useAnswerTimer';
import { TimerPageLogics } from '../hooks/useTimerPageState';
import { TimeoutUsageControls } from '../hooks/useTimeoutUsage';
import AnswerTimeTimer from './AnswerTimeTimer';
import NormalTimer from './NormalTimer';
import TimeBasedTimer from './TimeBasedTimer';
import TimeoutTimerModal from './TimeoutTimerModal';

interface TimerViewProps {
  state: TimerPageLogics;
  onEvent: (invoke: () => void, eventType: SocketEventType) => void;
  answerTime: number;
  pauseAdditionalRevision?: number;
  isAnswerTimeEnabled?: boolean;
  isInputBlocked?: boolean;
  /** 시간표별 팀 작전 시간 사용 기록 */
  timeoutUsage: TimeoutUsageControls;
}

export default function TimerView(props: TimerViewProps) {
  const {
    state,
    onEvent,
    answerTime,
    pauseAdditionalRevision = 0,
    isAnswerTimeEnabled = true,
    isInputBlocked = false,
    timeoutUsage,
  } = props;
  const { t } = useTranslation();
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

  const { answerTimerState, handleClickAnswerTimer } = useAnswerTimer({
    answerTime,
    isEnabled: isAnswerTimeEnabled,
    isInputBlocked,
    data,
    index,
    normalTimer,
    prosConsSelected,
    timer1,
    timer2,
  });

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
        isAdditionalTimerAvailable={isAdditionalTimerAvailable}
        item={data.table[index]}
        timeoutTimer={
          <TimeoutTimerModal
            isOpen={normalTimer.isAdditionalTimerOn}
            onClose={normalTimer.handleCloseAdditionalTimer}
            pauseRevision={pauseAdditionalRevision}
            usage={timeoutUsage.usage}
            teamNames={{
              PROS: t(data.info.prosTeamName),
              CONS: t(data.info.consTeamName),
            }}
            onUsageStart={timeoutUsage.incrementCount}
            onUsageElapse={timeoutUsage.addSeconds}
            onUsageEdit={timeoutUsage.updateTeamUsage}
          />
        }
        answerTimer={
          <AnswerTimeTimer
            isEnabled={isAnswerTimeEnabled}
            owner="NORMAL"
            answerTime={answerTime}
            answerTimerState={answerTimerState}
            isMainTimerRunning={normalTimer.isRunning}
            onClick={handleClickAnswerTimer}
          />
        }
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
          answerTimer={
            <AnswerTimeTimer
              isEnabled={isAnswerTimeEnabled}
              owner="PROS"
              answerTime={answerTime}
              answerTimerState={answerTimerState}
              isMainTimerRunning={timer1.isRunning}
              onClick={handleClickAnswerTimer}
            />
          }
        />

        {/* ENTER 버튼 */}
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
          answerTimer={
            <AnswerTimeTimer
              isEnabled={isAnswerTimeEnabled}
              owner="CONS"
              answerTime={answerTime}
              answerTimerState={answerTimerState}
              isMainTimerRunning={timer2.isRunning}
              onClick={handleClickAnswerTimer}
            />
          }
        />
      </div>
    );
  }

  return null;
}
