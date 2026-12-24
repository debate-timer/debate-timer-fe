import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { AnswerTimerOwner, AnswerTimerState } from '../hooks/useAnswerTimer';
import releasePointerFocus from '../util/releasePointerFocus';

const ANSWER_BUTTON_CLASS =
  'flex h-[40px] w-[168px] shrink-0 items-center justify-center rounded-[44px] border bg-default-white leading-none font-semibold disabled:cursor-not-allowed xl:w-[208px]';

interface AnswerTimeTimerProps {
  owner: AnswerTimerOwner;
  isEnabled?: boolean;
  answerTimerState: AnswerTimerState | null;
  isMainTimerRunning: boolean;
  onClick: (owner: AnswerTimerOwner, isMainTimerRunning: boolean) => void;
}

export default function AnswerTimeTimer(props: AnswerTimeTimerProps) {
  const {
    owner,
    isEnabled = true,
    answerTimerState,
    isMainTimerRunning,
    onClick,
  } = props;
  const { t } = useTranslation();

  if (!isEnabled) {
    return null;
  }

  const ownState =
    answerTimerState?.owner === owner ? answerTimerState.status : null;
  // 경과 시간은 원형 타이머 우상단 게이지(AnswerTimeBadge)가 표시하고, 이 줄은 조작 버튼만 제공함
  const label =
    ownState === 'running'
      ? t('답변 시간 정지')
      : ownState === 'stopped'
        ? t('답변 시간 닫기')
        : t('답변시간 타이머 시작');
  const isActive = ownState === 'running' || ownState === 'stopped';

  return (
    <div className="flex h-[40px] w-full items-center justify-center">
      <button
        type="button"
        className={clsx(
          ANSWER_BUTTON_CLASS,
          isActive
            ? 'border-default-black2 text-default-black'
            : 'border-default-disabled-hover text-default-neutral',
        )}
        aria-label={label}
        aria-pressed={isActive}
        disabled={
          ownState === 'resetting' || (!isActive && !isMainTimerRunning)
        }
        onClick={(event) => {
          releasePointerFocus(event);
          onClick(owner, isMainTimerRunning);
        }}
      >
        {label}
      </button>
    </div>
  );
}
