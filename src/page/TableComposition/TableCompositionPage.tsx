import { useTranslation } from 'react-i18next';
import DefaultLayout from '../../layout/defaultLayout/DefaultLayout';
import TableNameAndType from './components/TableNameAndType/TableNameAndType';
import useFunnel from '../../hooks/useFunnel';
import useTableFrom from './hook/useTableFrom';
import TimeBoxStep from './components/TimeBoxStep/TimeBoxStep';
import { useSearchParams } from 'react-router-dom';
import { useMemo } from 'react';
import { DebateInfo, TimeBoxInfo } from '../../types/type';
import {
  canFetchDebateTable,
  useGetDebateTableData,
} from '../../hooks/query/useGetDebateTableData';
import ErrorIndicator from '../../components/ErrorIndicator/ErrorIndicator';
import { isGuestFlow } from '../../util/sessionStorage';
import useBeforeUnloadGuard from '../../hooks/useBeforeUnloadGuard';

export type TableCompositionStep = 'NameAndType' | 'TimeBox';
type Mode = 'edit' | 'add';

export default function TableCompositionPage() {
  useBeforeUnloadGuard();
  const { t } = useTranslation();
  // URL 등으로부터 "editMode"와 "tableId"를 추출
  const [searchParams] = useSearchParams();
  const rawMode = searchParams.get('mode');
  const rawTableId = searchParams.get('tableId');

  if (rawMode !== 'edit' && rawMode !== 'add') {
    throw new Error(t('테이블 모드가 올바르지 않습니다.'));
  }
  const mode = rawMode as Mode;

  if (
    !isGuestFlow() &&
    mode === 'edit' &&
    (rawTableId === null || isNaN(Number(rawTableId)))
  ) {
    throw new Error(t('테이블 ID가 올바르지 않습니다.'));
  }
  const tableId = rawTableId ? Number(rawTableId) : 0;

  const initialMode: TableCompositionStep =
    mode !== 'edit' ? 'NameAndType' : 'TimeBox';
  const { Funnel, currentStep, goToStep } =
    useFunnel<TableCompositionStep>(initialMode);

  // edit 모드일 때만 서버에서 initData를 가져옴
  const {
    data,
    isError: isFetchError,
    isRefetchError,
    isLoading: isFetching,
    isRefetching,
    refetch,
  } = useGetDebateTableData(tableId, mode === 'edit');

  // 테이블 데이터 패칭 분기
  const initData = useMemo(() => {
    if (mode === 'edit' && data) {
      const info = data.info as DebateInfo;

      return {
        info: info,
        table: data.table as TimeBoxInfo[],
      };
    }
    return undefined;
  }, [mode, data]);

  // Declare constants to handle async request
  // 조회할 수 없는 ID는 조회 자체를 하지 않으므로 오류 화면으로 안내함
  const isError =
    mode === 'add'
      ? false
      : isFetchError || isRefetchError || !canFetchDebateTable(tableId);
  const isLoading = mode === 'add' ? false : isFetching || isRefetching;

  const {
    formData,
    updateInfo,
    updateTable,
    addTable,
    editTable,
    isAddingTable,
    isModifyingTable,
  } = useTableFrom(currentStep, initData);

  const handleButtonClick = () => {
    const patchedInfo = {
      ...formData.info,
      name: formData.info.name ?? t('시간표 1'),
      prosTeamName: formData.info.prosTeamName ?? t('찬성'),
      consTeamName: formData.info.consTeamName ?? t('반대'),
    };
    updateInfo(patchedInfo);

    if (mode === 'edit') {
      editTable(tableId);
    } else {
      addTable();
    }
  };

  // If error, print error message and let user be able to retry
  if (isError) {
    return (
      <DefaultLayout>
        <DefaultLayout.ContentContainer>
          <ErrorIndicator onClickRetry={() => refetch()}>
            {t('시간표 정보를 불러오지 못했어요.\n다시 시도할까요?')}
          </ErrorIndicator>
        </DefaultLayout.ContentContainer>
      </DefaultLayout>
    );
  }

  // If no error or on loading, print contents
  // Only pass isLoading because isError is used right above this code line
  return (
    <Funnel
      step={{
        NameAndType: (
          <TableNameAndType
            info={formData.info}
            isLoading={isLoading}
            isEdit={mode === 'edit'}
            onInfoChange={updateInfo}
            onButtonClick={() => goToStep('TimeBox')}
          />
        ),

        TimeBox: (
          <TimeBoxStep
            initData={formData}
            isLoading={isLoading}
            isEdit={mode === 'edit'}
            onTimeBoxChange={updateTable}
            onFinishButtonClick={handleButtonClick}
            onEditTableInfoButtonClick={() => goToStep('NameAndType')}
            isSubmitting={mode === 'edit' ? isModifyingTable : isAddingTable}
          />
        ),
      }}
    />
  );
}
