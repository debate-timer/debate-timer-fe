import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { AnswerTimerOwner, AnswerTimerState } from '../hooks/useAnswerTimer';
import releasePointerFocus from '../util/releasePointerFocus';

/** 답변 시간 원형 게이지(`AnswerTimeBadge`) 컴포넌트 Props */
interface AnswerTimeBadgeProps {
  /** 이 게이지가 속한 타이머 (일반 또는 자유토론 진영) */
  owner: AnswerTimerOwner;
  /** 게이지가 가득 차는 기준 시간(초). 넘어도 경과 시간은 계속 표시함 */
  answerTime: number;
  answerTimerState: AnswerTimerState | null;
  /** 게이지를 눌렀을 때 호출 (진행 중이면 정지, 정지 상태면 닫기) */
  onClick: () => void;
}

type BadgeState = 'running' | 'over' | 'stopped';

const BADGE_BASE_CLASS =
  '@container absolute top-0 right-0 grid aspect-square w-[16%] animate-answer-badge-in place-items-center rounded-full shadow-[0_6px_16px_-4px_rgb(0_0_0/0.25)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 motion-reduce:animate-none';

const BADGE_INNER_CLASS =
  'flex size-[76%] flex-col items-center justify-center rounded-full leading-none tabular-nums';

const GAUGE_COLOR: Record<BadgeState, string> = {
  running: '#4CAF51',
  over: '#404040',
  stopped: '#A3A3A3',
};

const GAUGE_TRACK_COLOR = '#D6D7D9';

/**
 * 원형 타이머 우상단 모서리(원과 겹치지 않는 빈 공간)에 붙는 답변 시간 원형 게이지.
 * 원형 타이머 지름의 16% 크기로 타이머와 함께 확대·축소되며, 경과 시간을 정수 초로 표시함.
 * 바깥 고리는 설정 시간 대비 진행도를 채우고, 설정 시간을 넘으면 진회색으로 꽉 채운 채 숫자만 계속 늘어남.
 * 정지하면 회색 고리·흐린 숫자·일시정지 아이콘으로 바뀌고, 닫힐 때는 마지막 값을 유지한 채 빠르게 사라짐.
 * 상위 `CircularTimer`의 기준 위치(`relative`) 안에 배치해야 함.
 */
export default function AnswerTimeBadge(props: AnswerTimeBadgeProps) {
  const { owner, answerTime, answerTimerState, onClick } = props;
  const { t } = useTranslation();

  if (!answerTimerState || answerTimerState.owner !== owner) {
    return null;
  }

  const { status, elapsedTime } = answerTimerState;
  const isClosing = status === 'resetting';
  const seconds = Math.floor(elapsedTime);
  const ratio = answerTime > 0 ? elapsedTime / answerTime : 1;
  const badgeState: BadgeState =
    status === 'stopped' ? 'stopped' : ratio >= 1 ? 'over' : 'running';
  const progress = Math.min(ratio, 1) * 100;
  const gaugeColor = GAUGE_COLOR[badgeState];
  const isStopped = badgeState === 'stopped';

  return (
    <button
      type="button"
      data-state={badgeState}
      data-closing={isClosing}
      disabled={isClosing}
      aria-label={
        isStopped
          ? t('답변 시간 {{seconds}}초 정지됨', { seconds })
          : t('답변 시간 {{seconds}}초', { seconds })
      }
      onClick={(event) => {
        releasePointerFocus(event);
        onClick();
      }}
      className={clsx(
        BADGE_BASE_CLASS,
        isClosing && 'animate-answer-badge-out',
      )}
      style={{
        background: `conic-gradient(${gaugeColor} ${progress}%, ${GAUGE_TRACK_COLOR} ${progress}% 100%)`,
      }}
    >
      <span
        className={clsx(
          BADGE_INNER_CLASS,
          isStopped ? 'bg-neutral-100' : 'bg-white',
        )}
      >
        <span
          className={clsx(
            'font-bold',
            isStopped
              ? 'text-[30cqw] text-neutral-500'
              : 'text-[34cqw] text-default-black',
          )}
        >
          {seconds}
        </span>
        {isStopped && (
          <svg
            data-testid="answer-time-paused-icon"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
            className="mt-[2cqw] size-[20cqw] text-neutral-500"
          >
            <rect x="6" y="5" width="4" height="14" rx="1" />
            <rect x="14" y="5" width="4" height="14" rx="1" />
          </svg>
        )}
      </span>
    </button>
  );
}
