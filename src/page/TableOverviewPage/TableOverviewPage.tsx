import { useTranslation } from 'react-i18next';
import DefaultLayout from '../../layout/defaultLayout/DefaultLayout';
import PropsAndConsTitle from '../../components/ProsAndConsTitle/PropsAndConsTitle';
import { useNavigate, useParams } from 'react-router-dom';
import HeaderDebateInfo from '../../layout/components/header/HeaderDebateInfo';
import usePatchDebateTable from '../../hooks/mutations/usePatchDebateTable';
import {
  canFetchDebateTable,
  useGetDebateTableData,
} from '../../hooks/query/useGetDebateTableData';
import TimeBox from '../../components/TimeBox/TimeBox';
import { useTableShare } from '../../hooks/useTableShare';
import { CoinState, StanceToString } from '../../types/type';
import { isGuestFlow } from '../../util/sessionStorage';
import { clearTimeoutUsage } from '../../util/timeoutUsage';
import DTShare from '../../components/icons/Share';
import DTDebate from '../../components/icons/Debate';
import DTEdit from '../../components/icons/Edit';
import ErrorIndicator from '../../components/ErrorIndicator/ErrorIndicator';
import LoadingIndicator from '../../components/LoadingIndicator/LoadingIndicator';
import Coins from '../../assets/teamSelection/coins.png';
import TeamSelectionModal from './components/TeamSelectionModal/TeamSelectionModal';
import { useModal } from '../../hooks/useModal';
import Button from '../../components/Button/Button';
import IconButton from '../../components/IconButton/IconButton';
import { useState, useCallback, useEffect, useRef } from 'react';
import {
  buildLangPath,
  DEFAULT_LANG,
  isSupportedLang,
} from '../../util/languageRouting';
import useAnalytics from '../../hooks/useAnalytics';
import { useEnsureGuestTable } from '../../hooks/useEnsureGuestTable';
import type { DebateStartSource } from '../../util/analytics/types';
import {
  clearTeamSelectionOrigin,
  hasTeamSelectionOrigin,
  setTeamSelectionOrigin,
  type TeamSelectionTableId,
} from '../../util/analytics/teamSelectionOrigin';

// 토론 개요를 보여주고 공유, 수정, 시작 액션을 제공하는 페이지다.
export default function TableOverviewPage() {
  const { t, i18n } = useTranslation();
  const { id } = useParams();
  useEnsureGuestTable(id);
  const tableId = Number(id);
  const navigate = useNavigate();
  const { openModal, closeModal, ModalWrapper } = useModal();
  const [modalCoinState, setModalCoinState] = useState<CoinState>('initial');
  const prevIdRef = useRef(id);
  const hasCompletedTeamSelectionRef = useRef(false);
  const isStartingRef = useRef(false);
  const pendingStartContextRef = useRef<{
    tableId: number;
    startSource: DebateStartSource;
    hasCompletedTeamSelection: boolean;
  } | null>(null);
  const { trackEvent } = useAnalytics();
  const currentLang = i18n.resolvedLanguage ?? i18n.language;
  const lang = isSupportedLang(currentLang) ? currentLang : DEFAULT_LANG;

  useEffect(() => {
    if (prevIdRef.current !== id) {
      prevIdRef.current = id;
      hasCompletedTeamSelectionRef.current = false;
      isStartingRef.current = false;
      pendingStartContextRef.current = null;
      setModalCoinState('initial');
      closeModal();
    }
  }, [id, closeModal]);

  // 팀 선정 모달을 초기 상태로 열어준다.
  const handleOpenModal = () => {
    const currentTableId: TeamSelectionTableId = isGuestFlow()
      ? 'guest'
      : tableId;
    trackEvent('team_selection_opened', { table_id: currentTableId });
    setModalCoinState('initial');
    openModal();
  };

  // 동전 애니메이션 단계 변화를 모달 상태에 반영한다.
  const handleCoinStateChange = useCallback(
    (newState: CoinState) => {
      setModalCoinState(newState);

      if (newState === 'front' || newState === 'back') {
        const currentTableId: TeamSelectionTableId = isGuestFlow()
          ? 'guest'
          : tableId;
        hasCompletedTeamSelectionRef.current = true;
        setTeamSelectionOrigin(currentTableId);
        trackEvent('team_selection_completed', {
          table_id: currentTableId,
          coin_result: newState,
        });
      }
    },
    [tableId, trackEvent],
  );

  // 커스터마이즈 테이블 정보만 조회하도록 관련 훅만 사용한다.
  const {
    data,
    isLoading: isFetching,
    isError: isFetchError,
    refetch,
    isRefetching,
    isRefetchError,
  } = useGetDebateTableData(tableId);
  const onModifyCustomizeTableData = usePatchDebateTable((startedTableId) => {
    isStartingRef.current = false;
    const pendingContext = pendingStartContextRef.current;
    const hasMatchingPending =
      pendingContext !== null && pendingContext.tableId === startedTableId;
    if (hasMatchingPending) {
      pendingStartContextRef.current = null;
    }

    const currentTableId: TeamSelectionTableId = isGuestFlow()
      ? 'guest'
      : tableId;
    const isSameCurrentTable = currentTableId === startedTableId;
    const hasCompletedTeamSelection = hasMatchingPending
      ? pendingContext.hasCompletedTeamSelection
      : (isSameCurrentTable && hasCompletedTeamSelectionRef.current) ||
        hasTeamSelectionOrigin(startedTableId);
    const startSource: DebateStartSource = hasMatchingPending
      ? pendingContext.startSource
      : hasCompletedTeamSelection
        ? 'direct_after_team_selection'
        : 'direct';

    trackEvent('overview_debate_started', {
      table_id: startedTableId,
      start_source: startSource,
      has_completed_team_selection: hasCompletedTeamSelection,
    });
    clearTeamSelectionOrigin(startedTableId);
    if (isSameCurrentTable) {
      hasCompletedTeamSelectionRef.current = false;
    }
    navigate(buildLangPath(`/table/customize/${startedTableId}`, lang));
  });

  // 공유 모달 열기와 링크 생성 로직을 함께 제공한다.
  const { openShareModal, TableShareModal } = useTableShare(tableId);
  const isLoading = isFetching || isRefetching;
  // 잘못된 ID는 조회 자체를 하지 않으므로 오류 화면으로 안내함
  const isError =
    isFetchError || isRefetchError || !canFetchDebateTable(tableId);

  // 토론 시작하기 핸들러
  const handleStartDebate = (trigger: 'direct' | 'team_selection_modal') => {
    if (
      !isGuestFlow() &&
      (isStartingRef.current || onModifyCustomizeTableData.isPending)
    ) {
      return;
    }

    // 시간표에서 토론을 새로 시작하므로 이전 진행의 팀별 작전 시간 사용 기록을 비움
    clearTimeoutUsage(id ?? '');

    const currentTableId: TeamSelectionTableId = isGuestFlow()
      ? 'guest'
      : tableId;
    const hasCompletedTeamSelection =
      trigger === 'team_selection_modal' ||
      hasCompletedTeamSelectionRef.current ||
      hasTeamSelectionOrigin(currentTableId);
    const startSource: DebateStartSource =
      trigger === 'team_selection_modal'
        ? 'team_selection_modal'
        : hasCompletedTeamSelection
          ? 'direct_after_team_selection'
          : 'direct';

    if (isGuestFlow()) {
      trackEvent('overview_debate_started', {
        table_id: 'guest',
        start_source: startSource,
        has_completed_team_selection: hasCompletedTeamSelection,
      });
      clearTeamSelectionOrigin('guest');
      hasCompletedTeamSelectionRef.current = false;
      navigate(buildLangPath('/table/customize/guest', lang));
    } else {
      isStartingRef.current = true;
      pendingStartContextRef.current = {
        tableId,
        startSource,
        hasCompletedTeamSelection,
      };
      onModifyCustomizeTableData.mutate(
        { tableId },
        {
          onSettled: () => {
            isStartingRef.current = false;
          },
        },
      );
    }
  };

  // 토론 수정하기 핸들러
  const handleEdit = () => {
    const currentTableId: TeamSelectionTableId = isGuestFlow()
      ? 'guest'
      : tableId;
    trackEvent('team_selection_edit_clicked', { table_id: currentTableId });

    if (isGuestFlow()) {
      navigate(buildLangPath(`/composition?mode=edit&type=CUSTOMIZE`, lang), {
        state: { step: 'NameAndType' },
      });
    } else {
      navigate(
        buildLangPath(
          `/composition?mode=edit&tableId=${tableId}&type=CUSTOMIZE`,
          lang,
        ),
        { state: { step: 'NameAndType' } },
      );
    }
  };

  if (isError) {
    return (
      <DefaultLayout>
        <DefaultLayout.ContentContainer>
          <ErrorIndicator onClickRetry={() => refetch()} />
        </DefaultLayout.ContentContainer>
      </DefaultLayout>
    );
  }

  return (
    <>
      <DefaultLayout>
        <DefaultLayout.ContentContainer>
          {isLoading && <LoadingIndicator />}
          {!isLoading && (
            <section className="mx-auto flex w-full max-w-4xl flex-col justify-center">
              <div className="mb-4">
                <HeaderDebateInfo
                  name={data?.info.name}
                  agenda={data?.info.agenda}
                />
              </div>
              <PropsAndConsTitle
                prosTeamName={
                  data !== undefined
                    ? t(data.info.prosTeamName)
                    : t(StanceToString['PROS'])
                }
                consTeamName={
                  data !== undefined
                    ? t(data.info.consTeamName)
                    : t(StanceToString['CONS'])
                }
              />

              <div className="flex w-full flex-col gap-2">
                {data?.table.map((info, index) => (
                  <TimeBox key={index} info={info} />
                ))}
              </div>
            </section>
          )}
          {!isLoading && (
            <button
              onClick={handleOpenModal}
              className="sm:right-3 sm:top-20 sm:w-24 2xl:w-40 fixed top-16 right-2 flex w-20 flex-col items-center md:top-24 md:right-4 md:w-28 lg:top-28 lg:right-6 lg:w-32 xl:top-32 xl:right-8 xl:w-36"
            >
              <img
                src={Coins}
                alt={t('팀 선정하기')}
                className="mb-2 h-auto w-full"
              />

              <div className="sm:px-3 sm:py-2 sm:text-sm w-full rounded-full border-[2px] border-default-disabled-hover bg-default-white px-2 py-1.5 text-xs font-semibold text-default-black transition-colors duration-200 hover:bg-default-disabled-hover md:px-4 md:py-2.5 md:text-base lg:px-5 lg:py-3 lg:text-lg xl:px-6">
                {t('팀 선정하기')}
              </div>
            </button>
          )}
        </DefaultLayout.ContentContainer>

        <DefaultLayout.StickyFooterWrapper>
          <div className="mx-auto mt-2 mb-8 flex w-full max-w-4xl items-center justify-between gap-2">
            <IconButton
              variant="neutral"
              aria-label={t('공유하기')}
              size="large"
              shape="circle"
              icon={<DTShare aria-hidden="true" />}
              disabled={isLoading}
              onClick={() => {
                // 공유 버튼 클릭 시 table_shared 이벤트를 기록한다.
                trackEvent('table_shared', {
                  table_id: isGuestFlow() ? 'guest' : tableId,
                });
                openShareModal();
              }}
            />
            <IconButton
              variant="neutral"
              aria-label={t('토론 정보 수정하기')}
              size="large"
              shape="circle"
              icon={<DTEdit aria-hidden="true" />}
              disabled={isLoading}
              onClick={() => {
                if (isGuestFlow()) {
                  navigate(
                    buildLangPath(
                      `/composition?mode=edit&type=CUSTOMIZE`,
                      lang,
                    ),
                  );
                } else {
                  navigate(
                    buildLangPath(
                      `/composition?mode=edit&tableId=${tableId}&type=CUSTOMIZE`,
                      lang,
                    ),
                  );
                }
              }}
            />
            <div className="flex w-full space-x-2">
              <Button
                aria-label={t('토론하기')}
                size="large"
                className="min-w-0 flex-1"
                disabled={isLoading || onModifyCustomizeTableData.isPending}
                onClick={() => handleStartDebate('direct')}
              >
                <DTDebate className="size-6 shrink-0" aria-hidden="true" />
                {t('토론하기')}
              </Button>
            </div>
          </div>
        </DefaultLayout.StickyFooterWrapper>
      </DefaultLayout>

      {TableShareModal()}
      <ModalWrapper>
        <TeamSelectionModal
          onClose={closeModal}
          onStartDebate={() => handleStartDebate('team_selection_modal')}
          onEdit={handleEdit}
          initialCoinState={modalCoinState}
          onCoinStateChange={handleCoinStateChange}
        />
      </ModalWrapper>
    </>
  );
}
