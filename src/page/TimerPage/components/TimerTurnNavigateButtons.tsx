import { CSSProperties } from 'react';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { SocketEventType } from '../../../apis/sockets/type';
import Tooltip from '../../../components/Tooltip/Tooltip';
import DTCheck from '../../../components/icons/Check';
import DTLeftArrow from '../../../components/icons/LeftArrow';
import DTRightArrow from '../../../components/icons/RightArrow';
import useThrottle from '../../../hooks/useThrottle';
import { ROUND_CONTROL_COOLDOWN_MS } from './RoundControlRow';

export interface TimerTurnNavigateButtonsProps {
  /** 현재 차례 인덱스 (0부터 시작) */
  index: number;
  /** 전체 타임박스 개수 (data.table.length) */
  totalRounds: number;
  /** 차례 이동 함수 (true: 이전 차례, false: 다음 차례) */
  goToOtherItem: (isPrev: boolean) => void;
  /** 마지막 차례에서 토론 종료 클릭 시 실행할 콜백 */
  openDoneModal: () => void;
  /** 소켓 이벤트 발행 래퍼 (BEFORE, NEXT, FINISHED 전달) */
  onEvent: (invoke: () => void, eventType: SocketEventType) => void;
  /** 하단 도크 상단 하한선 여백(px). 0 이상의 유한한 숫자일 때 `--dock-clearance` CSS 변수로 주입됨 */
  dockClearance?: number;
  className?: string;
  style?: CSSProperties;
}

const TURN_NAV_ROOT_CLASS =
  'pointer-events-none absolute inset-x-0 top-[min(50%,calc(100%-var(--dock-clearance,var(--dock-clearance-default))))] flex -translate-y-1/2 items-center justify-between px-3 md:px-6 [--dock-clearance-default:148px] short:[--dock-clearance-default:108px]';
const TURN_NAV_SLOT_CLASS =
  'pointer-events-none flex size-12 shrink-0 items-center justify-center md:size-14 short:size-11';
const TURN_NAV_BUTTON_BASE_CLASS =
  'pointer-events-auto flex size-12 items-center justify-center rounded-full shadow-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-neutral-900 motion-reduce:transition-none md:size-14 short:size-11';
const NEUTRAL_TURN_NAV_BUTTON_CLASS =
  'border border-neutral-300 bg-white text-neutral-800 enabled:hover:bg-neutral-100 enabled:active:bg-neutral-200';
const FINISH_TURN_NAV_BUTTON_CLASS =
  'bg-brand text-neutral-900 enabled:hover:bg-brand-hover enabled:active:bg-brand-hover';
const TURN_NAV_ICON_CLASS = 'size-5 shrink-0 md:size-6 short:size-4';

type TurnNavRootStyle = CSSProperties & {
  '--dock-clearance'?: string;
};

/**
 * `relative` 조작부 오버레이 레이어 위에 독립 행으로 배치되는 차례 이동·토론 종료 아이콘 버튼 묶음.
 *
 * - 레이어 분리: `z-index` 없이 타이머 본문 레이어 뒤의 형제 오버레이로 올라가며, 루트와 빈 슬롯은
 *   `pointer-events-none`으로 클릭·스크롤을 통과시키고 실제 `<button>`에만 `pointer-events-auto`를 부여함.
 * - 수직 위치·도크 하한선: 부모 높이의 수직 중앙(`50%`)을 기준으로 삼되, `100% - --dock-clearance`
 *   (기본값 `--dock-clearance-default`: 일반 `148px`, `short` `108px`)를 상한으로 클램핑해 하단 도크 침범을 방지함.
 * - 슬롯 대칭·종료 전환: 첫 차례(`index === 0`)에서 이전 버튼을 숨겨도 좌측 슬롯 폭을 유지하고,
 *   마지막 차례에서는 오른쪽 슬롯을 토론 종료 아이콘(`DTCheck`)과 브랜드 강조 원형으로 교체함.
 * - 툴팁·쿨다운: 공용 `Tooltip`(`placement="top"`)으로 안내를 제공하며 `ROUND_CONTROL_COOLDOWN_MS`(500ms) 스로틀을 공유함.
 */
export default function TimerTurnNavigateButtons(
  props: TimerTurnNavigateButtonsProps,
) {
  const {
    index,
    totalRounds,
    goToOtherItem,
    openDoneModal,
    onEvent,
    dockClearance,
    className,
    style,
  } = props;
  const { t } = useTranslation();

  // 이전·다음·토론 종료가 하나의 500ms 스로틀을 공유해 연타와 다음 직후 같은 자리 종료 클릭을 차단함
  const handleRoundControl = useThrottle(onEvent, ROUND_CONTROL_COOLDOWN_MS);

  const hasRounds = totalRounds > 0;
  const canGoPrev = hasRounds && index > 0;
  const isLastRound = hasRounds && index === totalRounds - 1;
  const canGoNext = hasRounds && index < totalRounds - 1;

  const hasValidDockClearance =
    typeof dockClearance === 'number' &&
    Number.isFinite(dockClearance) &&
    dockClearance >= 0;
  const rootStyle: TurnNavRootStyle | undefined = hasValidDockClearance
    ? {
        ...style,
        '--dock-clearance': `${dockClearance}px`,
      }
    : style;

  const prevLabel = t('이전 차례');
  const nextLabel = t('다음 차례');
  const finishLabel = t('토론 종료');

  const handlePrevClick = () => {
    handleRoundControl(() => goToOtherItem(true), 'BEFORE');
  };

  const handleNextClick = () => {
    handleRoundControl(() => goToOtherItem(false), 'NEXT');
  };

  const handleFinishClick = () => {
    handleRoundControl(openDoneModal, 'FINISHED');
  };

  return (
    <div style={rootStyle} className={clsx(TURN_NAV_ROOT_CLASS, className)}>
      <div data-testid="turn-nav-left-slot" className={TURN_NAV_SLOT_CLASS}>
        {canGoPrev && (
          <Tooltip content={prevLabel} placement="top">
            <button
              type="button"
              aria-label={prevLabel}
              onClick={handlePrevClick}
              className={clsx(
                TURN_NAV_BUTTON_BASE_CLASS,
                NEUTRAL_TURN_NAV_BUTTON_CLASS,
              )}
            >
              <DTLeftArrow aria-hidden="true" className={TURN_NAV_ICON_CLASS} />
            </button>
          </Tooltip>
        )}
      </div>

      <div data-testid="turn-nav-right-slot" className={TURN_NAV_SLOT_CLASS}>
        {isLastRound ? (
          <Tooltip content={finishLabel} placement="top">
            <button
              type="button"
              aria-label={finishLabel}
              onClick={handleFinishClick}
              className={clsx(
                TURN_NAV_BUTTON_BASE_CLASS,
                FINISH_TURN_NAV_BUTTON_CLASS,
              )}
            >
              <DTCheck aria-hidden="true" className={TURN_NAV_ICON_CLASS} />
            </button>
          </Tooltip>
        ) : (
          canGoNext && (
            <Tooltip content={nextLabel} placement="top">
              <button
                type="button"
                aria-label={nextLabel}
                onClick={handleNextClick}
                className={clsx(
                  TURN_NAV_BUTTON_BASE_CLASS,
                  NEUTRAL_TURN_NAV_BUTTON_CLASS,
                )}
              >
                <DTRightArrow
                  aria-hidden="true"
                  className={TURN_NAV_ICON_CLASS}
                />
              </button>
            </Tooltip>
          )
        )}
      </div>
    </div>
  );
}
