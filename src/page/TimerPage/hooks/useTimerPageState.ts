import {
  Dispatch,
  SetStateAction,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useGetDebateTableData } from '../../../hooks/query/useGetDebateTableData';
import { TimeBasedTimerLogics, useTimeBasedTimer } from './useTimeBasedTimer';
import { NormalTimerLogics, useNormalTimer } from './useNormalTimer';
import { useBellSound } from './useBellSound';
import {
  DebateTableData,
  TimeBasedStance,
  TimerBGState,
} from '../../../types/type';
import { useTimerBackground } from './useTimerBackground';
import useFullscreen from '../../../hooks/useFullscreen';
import { shouldReuseSpeakingTime } from '../../../util/shouldReuseSpeakingTime';

const VOLUME_SCALE = 10;

type SwitchCampRunner = (invoke: () => void) => void;

/**
 * 타이머 페이지의 상태(타이머, 라운드, 벨 등) 전반을 관리하는 커스텀 훅
 */
export function useTimerPageState(tableId: number): TimerPageLogics {
  // Get data with useQuery of TanStack Query
  const {
    data,
    isLoading: isFetching,
    isError: isFetchingError,
    isRefetching,
    isRefetchError,
    refetch,
  } = useGetDebateTableData(tableId);
  const isLoading = isFetching || isRefetching;
  const isError = isFetchingError || isRefetchError;

  // 추가 타이머가 가능한지 여부 (예: 사전에 설정한 "작전 시간"이 있으면 false)
  const isAdditionalTimerAvailable = useMemo(() => {
    if (data) {
      return !data.table.some((value) => value.speechType === '작전 시간');
    }
    return true;
  }, [data]);

  // 현재 진행 중인 토론 순서 인덱스
  const [index, setIndex] = useState(0);

  // 자유토론 타이머, 일반 타이머 상태 관리 커스텀 훅
  const timer1 = useTimeBasedTimer();
  const timer2 = useTimeBasedTimer();
  const normalTimer = useNormalTimer();

  // 현재 발언자('PROS'/'CONS')
  const [prosConsSelected, setProsConsSelected] =
    useState<TimeBasedStance>('PROS');

  // 벨 사운드 관련 훅
  const { volume: rawVolume, updateVolume: updateRawVolume } = useBellSound({
    normalTimer,
    bells: data?.table[index]?.bell,
  });

  // 볼륨 값과 조절 함수
  // - React 내부적으로는 0.0 ~ 1.0 사이 값 사용
  // - 아래 값과 함수를 통해 사용자에게는 0 ~ 10 사이 값으로 인식되게 값을 변형
  const volume = Math.round(rawVolume * VOLUME_SCALE);
  const updateVolume = (value: number) => {
    if (value < 0 || value > VOLUME_SCALE) {
      return;
    }

    // UI 상의 0 ~ 10 볼륨을 React 내부 로직의 0.0 ~ 1.0으로 바꾸어서 갱신
    updateRawVolume(value / VOLUME_SCALE);
  };

  // 벨 볼륨 관련
  const [isVolumeBarOpen, setIsVolumeBarOpen] = useState(false);
  const toggleVolumeBar = useCallback(() => {
    setIsVolumeBarOpen((prev) => !prev);
  }, []);

  const { bg, setBg } = useTimerBackground({
    timer1,
    timer2,
    normalTimer,
    prosConsSelected,
    data,
    index,
  });

  const { isFullscreen, setFullscreen, toggleFullscreen } = useFullscreen();

  /**
   * 라운드 이동 (이전/다음)
   */
  const goToOtherItem = useCallback(
    (isPrev: boolean) => {
      if (isPrev) {
        if (index > 0) {
          setIndex((prev) => prev - 1);
        }
      } else {
        if (data && index < data.table.length - 1) {
          setIndex((prev) => prev + 1);
        }
      }
    },
    [index, data],
  );

  // 상대 팀이 시간을 모두 소진했다면 차례를 넘기지 않음
  const canSwitchCamp = !(prosConsSelected === 'PROS' ? timer2 : timer1).isDone;

  /**
   * 발언 진영 전환(ENTER 키/버튼)
   * - pros → cons, cons → pros로 타이머/상태 전환
   */
  const switchCamp = useCallback(() => {
    // 1. 현재 팀과 다음 팀의 정보 설정
    const currentTimer = prosConsSelected === 'PROS' ? timer1 : timer2;
    const nextTimer = prosConsSelected === 'PROS' ? timer2 : timer1;
    const nextTeam = prosConsSelected === 'PROS' ? 'CONS' : 'PROS';

    // 2. 상대 팀이 시간을 모두 소진했을 경우, 차례를 넘기지 않고 반환
    if (!canSwitchCamp) {
      return;
    }

    // 3. 현재 팀의 발언이 종료되었는지 확인
    const isOpponentDone =
      currentTimer.totalTimer !== null && currentTimer.totalTimer <= 0;

    // 4. 현재 타이머를 멈추기 전, 실행 중이었는지를 저장
    const wasRunning = currentTimer.isRunning;

    // 5. 다음 팀이 발언권을 넘긴 뒤 2초 이내에 되돌아오는지 판단
    //    - 실수나 짧은 첨언으로 전환한 경우 1회당 발언 시간을 초기화하지 않음
    const isQuickReturn = shouldReuseSpeakingTime({
      isSpeakingTimerAvailable: nextTimer.isSpeakingTimerAvailable,
      speakingTimer: nextTimer.speakingTimer,
      isOpponentDone,
      lastYieldedAt: nextTimer.getLastYieldedAt(),
      now: Date.now(),
    });

    // 6. 이제 현재 타이머를 정지하고, 발언권을 넘긴 시각을 기록
    currentTimer.pauseTimer();
    currentTimer.markYielded();

    // 7. 발언권을 다음 팀에게 넘김 (현재 발언권 가진 팀을 다음 팀으로 설정)
    setProsConsSelected(nextTeam);

    if (isQuickReturn) {
      // 8-1. 빠르게 되돌아왔다면 남은 발언 시간을 그대로 이어서 사용
      //      (실행 중이었을 때만 재개하고, 정지 중이었다면 남은 값만 유지)
      if (wasRunning) {
        nextTimer.startTimer();
      }
    } else if (wasRunning) {
      // 8-2. 만약 타이머가 실행 중이었다면, 다음 타이머 초기화 후 즉시 시작
      nextTimer.resetAndStartTimer(isOpponentDone);
    } else {
      // 8-3. 만약 타이머가 멈춰 있었다면, 다음 타이머 초기화만 진행
      nextTimer.resetTimerForNextPhase(isOpponentDone);
    }
  }, [canSwitchCamp, prosConsSelected, timer1, timer2]);

  /**
   * 특정 진영(팀)을 활성화하는 함수
   * - 사용자가 좌/우 타이머 영역을 직접 클릭할 때 사용
   * - 현재 진영이 아닌 타이머를 클릭한 경우에만 동작
   */
  const handleActivateTeam = useCallback(
    (team: TimeBasedStance, runSwitchCamp: SwitchCampRunner) => {
      const clickedTimerStance = team === 'PROS' ? 'PROS' : 'CONS';
      const clickedTimer = clickedTimerStance === 'PROS' ? timer1 : timer2;

      // 클릭한 타이머가 현재 타이머와 동일한 타이머라면, 바로 반환
      if (prosConsSelected === clickedTimerStance) return;

      // 아니라면, 타이머 변경
      const handleSwitching = () => {
        if (clickedTimer.isDone) {
          setProsConsSelected(clickedTimerStance);
        } else {
          switchCamp();
        }
      };

      runSwitchCamp(handleSwitching);
    },
    [prosConsSelected, switchCamp, timer1, timer2],
  );

  // 볼륨 바 바깥 영역에서의 클릭을 처리하기 위한 레퍼런스와 함수
  const volumeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        volumeRef.current &&
        !volumeRef.current.contains(event.target as Node) &&
        isVolumeBarOpen
      ) {
        toggleVolumeBar();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isVolumeBarOpen, toggleVolumeBar]);

  /**
   * 라운드 이동/초기 진입 시 타이머 상태 초기화 및 셋업
   */
  useEffect(() => {
    if (!data) return;
    const currentBox = data.table[index];
    timer1.clearTimer();
    timer2.clearTimer();
    normalTimer.clearTimer();
    normalTimer.handleCloseAdditionalTimer();

    // 일반 타이머(중립 발언 등)
    if (currentBox.boxType === 'NORMAL') {
      const defaultTime = currentBox.time ?? 0;
      normalTimer.setDefaultTimer(defaultTime);
      normalTimer.setTimer(defaultTime);
    }
    // 진영별 타이머(찬/반)
    else if (currentBox.boxType === 'TIME_BASED') {
      normalTimer.clearTimer();
      const defaultTotalTimer = currentBox.timePerTeam;
      const defaultSpeakingTimer = currentBox.timePerSpeaking;
      [timer1, timer2].forEach((timer) => {
        timer.setDefaultTime({ defaultTotalTimer, defaultSpeakingTimer });
        timer.setTimers(defaultTotalTimer, defaultSpeakingTimer);
        timer.setIsDone(false);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    data,
    index,
    timer1.setDefaultTime,
    timer1.setTimers,
    timer2.setDefaultTime,
    timer2.setTimers,
    normalTimer.setDefaultTimer,
    normalTimer.setTimer,
  ]);

  /**
   * 진영 전환 시, 상대 타이머가 작동가능하면 isDone false로 변경
   */
  useEffect(() => {
    const isPros = prosConsSelected === 'PROS';
    const opponentTimer = isPros ? timer2 : timer1;
    if (opponentTimer.totalTimer !== null && opponentTimer.totalTimer > 0) {
      opponentTimer.setIsDone(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prosConsSelected]);

  /**
   * 각 타이머가 종료 시 자동으로 타이머 일시정지
   */
  useEffect(() => {
    [timer1, timer2].forEach((timer) => {
      if (timer.speakingTimer === 0 || timer.totalTimer === 0) {
        timer.pauseTimer();
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    timer1.speakingTimer,
    timer1.totalTimer,
    timer2.speakingTimer,
    timer2.totalTimer,
  ]);

  /**
   * 각 진영의 타이머가 완전히 끝난 경우(isDone 처리)
   */
  useEffect(() => {
    const selectedTimer = prosConsSelected === 'PROS' ? timer1 : timer2;

    const isDone = selectedTimer.isSpeakingTimerAvailable
      ? selectedTimer.speakingTimer === 0
      : selectedTimer.totalTimer === 0;

    if (isDone) {
      selectedTimer.setIsDone(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    timer1.totalTimer,
    timer1.speakingTimer,
    timer2.totalTimer,
    timer2.speakingTimer,
  ]);

  return {
    data,
    bg,
    setBg,
    isAdditionalTimerAvailable,
    index,
    setIndex,
    timer1,
    timer2,
    normalTimer,
    prosConsSelected,
    setProsConsSelected,
    goToOtherItem,
    switchCamp,
    canSwitchCamp,
    handleActivateTeam,
    tableId,
    isLoading,
    isError,
    refetch,
    isFullscreen,
    toggleFullscreen,
    setFullscreen,
    volume,
    setVolume: updateVolume,
    isVolumeBarOpen,
    toggleVolumeBar,
    volumeRef,
  };
}

export interface TimerPageLogics {
  data: DebateTableData | undefined;
  bg: TimerBGState;
  setBg: Dispatch<SetStateAction<TimerBGState>>;
  isAdditionalTimerAvailable: boolean;
  index: number;
  setIndex: Dispatch<SetStateAction<number>>;
  timer1: TimeBasedTimerLogics;
  timer2: TimeBasedTimerLogics;
  normalTimer: NormalTimerLogics;
  prosConsSelected: TimeBasedStance;
  setProsConsSelected: Dispatch<SetStateAction<TimeBasedStance>>;
  goToOtherItem: (isPrev: boolean) => void;
  switchCamp: () => void;
  canSwitchCamp: boolean;
  handleActivateTeam: (
    team: TimeBasedStance,
    runSwitchCamp: SwitchCampRunner,
  ) => void;
  tableId: number;
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
  isFullscreen: boolean;
  toggleFullscreen: () => void;
  setFullscreen: (value: boolean) => void;
  volume: number;
  setVolume: (value: number) => void;
  toggleVolumeBar: () => void;
  isVolumeBarOpen: boolean;
  volumeRef: React.RefObject<HTMLDivElement | null>;
}
