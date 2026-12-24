import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import TimerProgressBar from '../../../components/TimerProgressBar/TimerProgressBar';
import { TimeBasedStance } from '../../../types/type';
import { Formatting } from '../../../util/formatting';
import AudienceStanceBadge from './AudienceStanceBadge';

const DISPLAY_CLASS =
  'flex min-w-0 flex-1 flex-col items-center [justify-content:safe_center] justify-center rounded-[16px] border-2 px-4 py-4 md:h-full md:px-6 md:py-8 short:py-2';
const TIMER_VALUE_BASE_CLASS =
  'grid w-[5ch] grid-cols-[2ch_1ch_2ch] items-center justify-center gap-x-[0.33ch] leading-none font-bold tabular-nums md:leading-normal short:leading-none';
const TEAM_HEADING_CLASS =
  'w-full text-center text-[22px] font-bold break-keep md:text-[52px] xl:text-[68px] short:text-[22px]';
const ONLY_TOTAL_TIMER_CLASS =
  'mt-[24px] text-[length:min(11vw,64px)] md:mt-[64px] md:text-[70px] xl:text-[110px] short:mt-[8px] short:text-[length:min(22vh,96px)]';
const TOTAL_BADGE_CLASS =
  'sr-only md:not-sr-only md:mt-[36px] md:flex md:h-[48px] md:w-[144px] md:items-center md:justify-center md:rounded-[8px] md:text-[24px] md:whitespace-nowrap md:text-white short:sr-only';
const SPEAKING_TOTAL_TIMER_CLASS =
  'mt-[16px] text-[length:min(7.7vw,45px)] md:mt-[12px] md:text-[48px] lg:text-[56px] xl:text-[72px] short:mt-[8px] short:text-[length:min(14vh,45px)]';
const CURRENT_BADGE_CLASS =
  'sr-only md:not-sr-only md:mt-[28px] md:flex md:h-[64px] md:w-[200px] md:items-center md:justify-center md:rounded-[8px] md:text-[32px] md:whitespace-nowrap md:text-white short:sr-only';
const SPEAKING_CURRENT_TIMER_CLASS =
  'mt-[20px] text-[length:min(11vw,64px)] md:mt-[12px] md:text-[70px] lg:text-[80px] xl:text-[110px] short:mt-[18px] short:text-[length:min(20vh,64px)]';
const CURRENT_TEAM_CLASS: Record<TimeBasedStance, string> = {
  PROS: 'border-stance-blue bg-stance-blue/5',
  CONS: 'border-stance-red bg-stance-red/5',
};

interface AudienceTimeBasedTimerDisplayProps {
  team: TimeBasedStance;
  teamName: string;
  timePerTeam: number;
  timePerSpeaking: number | null;
  totalRemainingTime: number;
  currentSpeakingRemainingTime: number | null;
  isCurrentTeam: boolean;
  isRunning: boolean;
}

interface TimerValueProps {
  seconds: number;
  testId: string;
  isDisabled: boolean;
  className?: string;
}

function TimerValue(props: TimerValueProps) {
  const { seconds, testId, isDisabled, className } = props;
  const normalizedSeconds = Math.max(0, seconds);
  const [minutes, remainingSeconds] =
    Formatting.formatSecondsToMMSS(normalizedSeconds).split(':');

  return (
    <span
      className={clsx(
        TIMER_VALUE_BASE_CLASS,
        isDisabled && 'text-neutral-700',
        className,
      )}
      data-testid={testId}
      aria-label={`${minutes} : ${remainingSeconds}`}
    >
      <span className="text-right">{minutes}</span>
      <span className="text-center" aria-hidden="true">
        :
      </span>
      <span className="text-left">{remainingSeconds}</span>
    </span>
  );
}

export default function AudienceTimeBasedTimerDisplay(
  props: AudienceTimeBasedTimerDisplayProps,
) {
  const {
    team,
    teamName,
    timePerTeam,
    timePerSpeaking,
    totalRemainingTime,
    currentSpeakingRemainingTime,
    isCurrentTeam,
    isRunning,
  } = props;
  const { t } = useTranslation();
  const teamId = team.toLowerCase();
  const teamLabel =
    !teamName || teamName.trim() === ''
      ? t('팀명 없음')
      : t('{{team}} 팀', { team: t(teamName) });
  const progressBase = timePerSpeaking === null ? timePerTeam : timePerSpeaking;
  const progressRemaining =
    timePerSpeaking === null
      ? totalRemainingTime
      : (currentSpeakingRemainingTime ?? timePerSpeaking);
  const progress = ((progressBase - progressRemaining) / progressBase) * 100;
  const activeCurrentBadgeClass =
    team === 'PROS' ? 'bg-stance-blue' : 'bg-stance-red';

  return (
    <section
      className={clsx(
        DISPLAY_CLASS,
        isCurrentTeam ? CURRENT_TEAM_CLASS[team] : 'border-transparent',
      )}
      data-testid={`${teamId}-timer-display`}
      aria-current={isCurrentTeam ? 'step' : undefined}
    >
      <div className="mb-3 flex w-full justify-center short:mb-1">
        <AudienceStanceBadge stance={team} />
      </div>
      {isCurrentTeam ? (
        <span className="sr-only" data-testid={`${teamId}-speaking-status`}>
          {t('현재 발언 중')}
        </span>
      ) : null}

      <h1
        className={clsx(
          TEAM_HEADING_CLASS,
          !isCurrentTeam && 'text-neutral-700',
        )}
      >
        {teamLabel}
      </h1>

      {timePerSpeaking === null ? (
        <>
          <TimerValue
            seconds={totalRemainingTime}
            testId={`${teamId}-total-timer`}
            isDisabled={!isCurrentTeam}
            className={ONLY_TOTAL_TIMER_CLASS}
          />
          <TimerProgressBar
            progress={progress}
            team={isCurrentTeam ? team : 'DISABLED'}
            isRunning={isRunning}
            className="mt-[32px] max-w-[560px] md:mt-[108px] short:mt-[16px] short:h-[12px] short:max-w-[280px]"
          />
        </>
      ) : (
        <>
          {/* 모바일(세로·가로)에서는 배지를 화면에서 숨기고 글자 크기 차이로 전체/현재 시간을 구분 */}
          <span
            className={clsx(
              TOTAL_BADGE_CLASS,
              isCurrentTeam ? 'bg-neutral-900' : 'bg-neutral-700',
            )}
          >
            {t('전체 시간')}
          </span>
          <TimerValue
            seconds={totalRemainingTime}
            testId={`${teamId}-total-timer`}
            isDisabled={!isCurrentTeam}
            className={SPEAKING_TOTAL_TIMER_CLASS}
          />
          <span
            className={clsx(
              CURRENT_BADGE_CLASS,
              isCurrentTeam ? activeCurrentBadgeClass : 'bg-neutral-700',
            )}
          >
            {t('현재 시간')}
          </span>
          <TimerValue
            seconds={currentSpeakingRemainingTime ?? 0}
            testId={`${teamId}-current-timer`}
            isDisabled={!isCurrentTeam}
            className={SPEAKING_CURRENT_TIMER_CLASS}
          />
          <TimerProgressBar
            progress={progress}
            team={isCurrentTeam ? team : 'DISABLED'}
            isRunning={isRunning}
            className="mt-[24px] max-w-[560px] md:mt-[64px] short:mt-[20px] short:h-[12px] short:max-w-[280px]"
          />
        </>
      )}
    </section>
  );
}
