import { useTranslation } from 'react-i18next';
import { Formatting } from '../../../util/formatting';
import { Stance } from '../../../types/type';
import DTDebate from '../../../components/icons/Debate';
import TimerProgressBar, {
  TimerProgressBarTeam,
} from '../../../components/TimerProgressBar/TimerProgressBar';
import { normalizeSpeechTypeKey } from '../../../util/speechType';
import clsx from 'clsx';
import AudienceStanceBadge from './AudienceStanceBadge';

const STANCE_ICON_COLOR: Record<Stance, string> = {
  PROS: 'text-stance-blue',
  CONS: 'text-stance-red',
  NEUTRAL: 'text-neutral-500',
};
const TIMER_VALUE_CLASS =
  'relative mt-[32px] grid w-[5ch] grid-cols-[2ch_1ch_2ch] items-center justify-center gap-x-[0.33ch] text-[length:min(20vw,96px)] leading-none font-bold tabular-nums md:mt-[64px] md:text-[70px] md:leading-normal xl:text-[110px] short:mt-[8px] short:text-[length:min(22vh,96px)] short:leading-none';

interface AudienceNormalTimerProps {
  remainingTime: number;
  totalTime: number;
  speechType: string;
  stance: Stance;
  teamName: string;
  speaker: string | null;
  isRunning: boolean;
  hasExpiredBackground?: boolean;
}

function getProgressBarTeam(stance: Stance): TimerProgressBarTeam {
  return stance === 'NEUTRAL' ? 'DISABLED' : stance;
}

export default function AudienceNormalTimer(props: AudienceNormalTimerProps) {
  const {
    remainingTime,
    totalTime,
    speechType,
    stance,
    teamName,
    speaker,
    isRunning,
    hasExpiredBackground = false,
  } = props;
  const { t } = useTranslation();
  const normalizedSpeechType = normalizeSpeechTypeKey(speechType);
  const speechTypeLabel = normalizedSpeechType
    ? t(normalizedSpeechType)
    : speechType;
  const teamLabel =
    !teamName || teamName.trim() === ''
      ? t('팀명 없음')
      : t('{{team}} 팀', { team: t(teamName) });
  // 토론자가 없으면 메인 타이머 화면처럼 토론자 표시를 생략
  const hasSpeaker = !!speaker && speaker.trim() !== '';
  const progress = ((totalTime - remainingTime) / totalTime) * 100;
  const [minutes, seconds] = Formatting.formatSecondsToMMSS(
    Math.abs(remainingTime),
  ).split(':');
  const isOvertime = remainingTime < 0;

  return (
    <div
      className={clsx(
        'flex h-full w-full flex-col items-center [justify-content:safe_center] justify-center md:px-4',
        hasExpiredBackground && 'text-white',
      )}
    >
      <div
        className={clsx(
          'mb-3 flex justify-center short:mb-1',
          hasExpiredBackground && 'rounded-full bg-white',
        )}
      >
        <AudienceStanceBadge stance={stance} />
      </div>
      <h1 className="text-center text-[36px] font-bold break-keep md:text-[52px] xl:text-[68px] short:text-[28px]">
        {speechTypeLabel}
      </h1>

      {stance !== 'NEUTRAL' && (
        <div
          className="mt-[12px] flex max-w-full items-center justify-center gap-2 text-[20px] md:mt-[24px] md:gap-4 md:text-[34px] short:mt-[4px] short:text-[18px]"
          data-testid="participant-row"
        >
          <DTDebate
            className={clsx(
              'h-[20px] shrink-0 md:h-[34px] short:h-[18px]',
              !hasExpiredBackground && STANCE_ICON_COLOR[stance],
            )}
            data-testid="debate-icon"
            aria-hidden="true"
          />
          <p className="min-w-0 truncate">{teamLabel}</p>
          {hasSpeaker && (
            <>
              <p aria-hidden="true">|</p>
              <p className="min-w-0 truncate">
                {t('{{speaker}} 토론자', { speaker: t(speaker) })}
              </p>
            </>
          )}
        </div>
      )}

      <span
        className={TIMER_VALUE_CLASS}
        data-testid="timer-value"
        aria-label={`${isOvertime ? '- ' : ''}${minutes} : ${seconds}`}
      >
        {isOvertime ? (
          <span
            className="absolute right-full mr-[1ch]"
            data-testid="negative-sign"
            aria-hidden="true"
          >
            -
          </span>
        ) : null}
        <span className="text-right">{minutes}</span>
        <span className="text-center" aria-hidden="true">
          :
        </span>
        <span className="text-left">{seconds}</span>
      </span>

      <TimerProgressBar
        progress={progress}
        team={getProgressBarTeam(stance)}
        isRunning={isRunning}
        className="mt-[48px] max-w-[1280px] md:mt-[108px] short:mt-[16px] short:h-[12px] short:max-w-[480px]"
      />
    </div>
  );
}
