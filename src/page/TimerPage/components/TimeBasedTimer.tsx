import { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import TimerController from './TimerController';
import { Formatting } from '../../../util/formatting';
import KeyboardKeyA from '../../../assets/keyboard/keyboard_key_A.png';
import KeyboardKeyL from '../../../assets/keyboard/keyboard_key_l.png';
import { TimeBasedStance, TimeBoxInfo } from '../../../types/type';
import CircularTimer from './CircularTimer';
import clsx from 'clsx';
import useCircularTimerAnimation from '../hooks/useCircularTimerAnimation';
import useBreakpoint from '../../../hooks/useBreakpoint';

type TimeBasedTimerInstance = {
  totalTimer: number | null;
  speakingTimer: number | null;
  isRunning: boolean;
  startTimer: () => void;
  pauseTimer: () => void;
  resetCurrentTimer: () => void;
};

interface TimeBasedTimerProps {
  timeBasedTimerInstance: TimeBasedTimerInstance;
  isSelected: boolean;
  onActivate: () => void;
  prosCons: TimeBasedStance;
  teamName: string;
  item: TimeBoxInfo;
  answerTimer: ReactNode;
  /** 원형 타이머 우상단에 겹쳐 표시할 답변 시간 원형 게이지 */
  answerBadge?: ReactNode;
  /** 본문 조작부(초기화·재생) 표시 여부. `DOCK` 레이아웃에서는 도크가 조작부를 대신하므로 숨김 */
  showController?: boolean;
}

export default function TimeBasedTimer({
  timeBasedTimerInstance,
  isSelected,
  prosCons,
  teamName,
  item,
  answerTimer,
  answerBadge,
  showController = true,
}: TimeBasedTimerProps) {
  const { t } = useTranslation();
  const {
    totalTimer,
    speakingTimer,
    isRunning,
    startTimer,
    pauseTimer,
    resetCurrentTimer,
  } = timeBasedTimerInstance;

  const minute = Formatting.formatTwoDigits(
    Math.floor(Math.abs(totalTimer ?? 0) / 60),
  );
  const second = Formatting.formatTwoDigits(Math.abs((totalTimer ?? 0) % 60));

  const speakingMinute = Formatting.formatTwoDigits(
    Math.floor(Math.abs((speakingTimer ?? 0) / 60)),
  );
  const speakingSecond = Formatting.formatTwoDigits(
    Math.abs((speakingTimer ?? 0) % 60),
  );

  // 1회당 발언 시간 사용 여부는 순서 설정값으로 판단
  const isSpeakingTimerMode = item.timePerSpeaking !== null;

  const initRawProgress = (): number => {
    if (!isSpeakingTimerMode) {
      // 1회당 발언 시간 X일 때...
      if (item.timePerTeam && totalTimer && item.timePerTeam > 0) {
        // 팀당 발언 시간 타이머가 정상 동작 중이고 남은 시간이 있을 경우, 진행도를 계산
        if (totalTimer <= 0) {
          return 100;
        }
        return ((item.timePerTeam - totalTimer) / item.timePerTeam) * 100;
      } else {
        // 팀당 발언 시간 타이머가 멈추거나 완료된 경우,
        // 완료(100%)에 해당하는 진행도를 반환
        return 100;
      }
    } else {
      // 1회당 발언 시간 O일 때...
      if (item.timePerSpeaking && speakingTimer && item.timePerSpeaking > 0) {
        // 1회당 발언 시간 타이머가 정상 동작 중이고 남은 시간이 있을 경우, 진행도를 계산
        return (
          ((item.timePerSpeaking - speakingTimer) / item.timePerSpeaking) * 100
        );
      } else {
        // 1회당 발언 시간 타이머가 멈추거나 완료된 경우,
        // 완료(100%)에 해당하는 진행도를 반환
        return 100;
      }
    }
  };

  const rawProgress = initRawProgress();
  const progressMotionValue = useCircularTimerAnimation(rawProgress, isRunning);

  const breakpoint = useBreakpoint();
  const getStrokeWidth = () => {
    switch (breakpoint) {
      case 'xl':
        return 20;
      default:
        return 12;
    }
  };

  return (
    <div
      data-testid="timer"
      onClick={() => {
        // '26. 6. 3. 부로 마우스 클릭을 활용한 팀 전환은 비활성화
        // onActivate()
      }}
      className={clsx(
        'flex w-[400px] flex-col items-center justify-center space-y-[12px] xl:min-w-[560px] xl:space-y-[20px]',
        {
          'opacity-50 grayscale': !isSelected,
          'pointer-events-none': !isSelected, // 마우스 클릭을 활용한 팀 전환 활성화 시에 이 태그를 지우세요.
        },
      )}
    >
      {/* 제목 */}
      <section className="flex flex-row items-center justify-center space-x-[24px]">
        <h1 className="text-[48px] font-bold text-default-black xl:text-[64px]">
          {t(teamName)}
        </h1>
        <img
          src={prosCons === 'PROS' ? KeyboardKeyA : KeyboardKeyL}
          alt={prosCons === 'PROS' ? t('A키') : t('L키')}
          className="size-[44px] xl:size-[56px]"
        />
      </section>

      {/* 타이머 */}
      <CircularTimer
        progress={progressMotionValue}
        stance={prosCons}
        strokeWidth={getStrokeWidth()}
        className="size-[400px] xl:size-[560px]"
        overlay={answerBadge}
      >
        {/* 1회당 발언 시간 X */}
        {!isSpeakingTimerMode && (
          <span className="flex w-full flex-row items-center justify-center p-[16px] text-[90px] font-bold text-default-black tabular-nums xl:text-[110px]">
            <p className="flex flex-1 items-center justify-center">{minute}</p>
            <p className="flex items-center justify-center">:</p>
            <p className="flex flex-1 items-center justify-center">{second}</p>
          </span>
        )}

        {/* 1회당 발언 시간 O */}
        {isSpeakingTimerMode && (
          <span className="flex w-full flex-col items-center justify-center p-[8px] xl:p-[16px]">
            <h1 className="w-[88px] rounded-[8px] bg-default-black py-[6px] text-center text-[16px] text-default-white xl:w-[112px] xl:text-[20px]">
              {t('전체 시간')}
            </h1>
            <span className="flex flex-row text-[56px] font-semibold text-default-black tabular-nums xl:text-[72px]">
              <p className="flex w-[80px] items-center justify-center xl:w-[100px]">
                {minute}
              </p>
              <p className="flex items-center justify-center">:</p>
              <p className="flex w-[80px] items-center justify-center xl:w-[100px]">
                {second}
              </p>
            </span>

            <span className="h-[18px] xl:h-[32px]"></span>

            <h1
              className={clsx(
                'w-[140px] rounded-[8px] py-[6px] text-center text-[20px] text-default-white xl:w-[180px] xl:text-[28px]',
                { 'bg-stance-blue': prosCons === 'PROS' },
                { 'bg-stance-red': prosCons === 'CONS' },
              )}
            >
              {t('현재 시간')}
            </h1>
            <span className="flex flex-row text-[80px] font-bold text-default-black tabular-nums xl:text-[110px]">
              <p className="flex w-[120px] items-center justify-center xl:w-[180px]">
                {speakingMinute}
              </p>
              <p className="flex items-center justify-center">:</p>
              <p className="flex w-[120px] items-center justify-center xl:w-[180px]">
                {speakingSecond}
              </p>
            </span>
          </span>
        )}
      </CircularTimer>

      {answerTimer}

      {/* 조작부 */}
      {showController && (
        <TimerController
          isRunning={isRunning}
          onStart={startTimer}
          onPause={pauseTimer}
          onReset={resetCurrentTimer}
          stance={prosCons}
        />
      )}
    </div>
  );
}
