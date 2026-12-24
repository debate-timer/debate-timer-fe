# 타이머 조작부 레이아웃

## 목적과 제공 기능

사회자가 `TimerPage`(일반·자유토론)와 `FeedbackTimerPage`(피드백)에서 타이머 조작부를 `CLASSIC`(기존 분산형) 또는 `DOCK`(하단 도크 통합형) 중 선택해 사용하는 기능임. 기존 사용자의 경로 의존성을 유지하면서, 분산된 타이머 조작 요소를 화면 하단 도크에 모아 통일성과 직관성을 높이는 것을 목표로 함.

한국어 UI와 정책 문서에서 Dock의 표기는 **`도크`**로 통일함.

**지식 상태:** `CLASSIC` 레이아웃은 현재 구현에서 확인한 사실이자 공존 유지 대상으로 승인된 정책임. 공용 `Tooltip` 추출(`DebateFeatureIndicators` 적용 포함)과 이슈 `#634`(PR 3-A) 범위인 `DOCK` 독립 UI 컴포넌트·훅·툴팁 연결은 로컬 구현을 완료한 **확정 정책 · 구현에서 확인한 사실**임. 반면 페이지 레이아웃 스위칭(`CLASSIC` ↔ `DOCK` 실행 중 즉시 전환), 도크 자동 숨김(`timerControl.autoHide`·`hideDelay`), `SettingsModal` UI 노출·BE DTO 연동(PR 3-B, `#635`)은 2026-12-02 사용자 결정과 Notion 기획 문서를 근거로 한 **확정 정책 · 목표**이며 아직 코드에 반영되지 않았음. 상태의 효력은 [위키 유지보수 기준](../maintenance.md#지식의-상태와-근거)을 따름.

타이머 계산·완료·종료·단축키 규칙은 [타이머 진행](timer.md), 설정 저장·계정별 수명·모달 노출 조건은 [전역 설정](settings.md), 답변 시간 활성화·제한 시간 선택과 토론 메뉴는 [토론 메뉴와 진행 수명](debate-controls.md)이 소유함.

## 주요 개념과 관계

| 개념 | 의미 |
| --- | --- |
| `CLASSIC` | 기존 타이머 화면의 분산형 조작부 레이아웃임. 현행 UI와 동작을 그대로 유지함 |
| `DOCK` | 주요 타이머 조작 버튼을 화면 중앙 하단의 도크로 통합한 신규 레이아웃임 |
| 도크 | 화면 하단에 배치되어 타이머 조작 버튼을 묶어 제공하는 조작 영역임 |
| 주 영역 `(주)` | 재생·일시정지·초기화 등 핵심 타이머 제어 버튼을 담는 공용 주 도크(`TimerPrimaryDock`) 영역임. 서브 영역과 통일된 외곽 표면 위에 강한 강조색과 한 단계 높은 높이로 핵심 위계를 구분함 |
| 서브 영역 | 보조 타이머, 진영 전환, 피드백 시간 조절·종료 이동 등 타이머별 보조 조작을 담는 공용 서브 도크(`TimerSubDock`) 영역임. 주 영역과 통일된 외곽 표면을 공유하되 중립색과 한 단계 낮은 높이로 보조 위계를 구분함 |
| 도크 자동 숨김 | `DOCK` 모드에서 도크를 평소 숨겼다가 하단 감지 영역 진입 또는 터치 호출 시 표시하고 지연 시간 후 다시 숨기는 옵션(`timerControl.autoHide`)임 |
| 숨김 지연 시간 | `DOCK` 자동 숨김 모드에서 도크 호버 이탈 후 다시 숨길 때까지의 대기 시간(`timerControl.hideDelay`, 1~5초)임 |
| 공용 툴팁 | 마우스 호버·키보드 포커스·터치 롱프레스 시 버튼 역할과 단축키를 안내하는 공용 표시 요소임 |

## 기본 동작

1. 타이머 화면은 [전역 설정](settings.md#타이머-조작부-레이아웃과-도크-자동-숨김-목표)의 `timerControl.layout` 적용값에 따라 `CLASSIC` 또는 `DOCK`을 렌더링함.
2. 타이머 실행 중에 레이아웃을 `CLASSIC` ↔ `DOCK`으로 변경하면 진행 중인 타이머·차례·보조 상태를 초기화하지 않고 유지한 채 즉시 조작부 UI만 전환함.
3. 도크 통합, 답변 시간 팝오버화, 도크 자동 숨김, 도크 버튼 공용 툴팁 적용은 모두 `DOCK` 전용임. 작전 시간 모달은 예외로 `CLASSIC` 일반 타이머에도 적용하며([SHARED-DEC-004](../decisions/shared.md#shared-dec-004--작전-시간-원형-타이머-모달과-팀별-사용-기록)), 그 밖의 `CLASSIC` UI와 동작은 변경하지 않음.

## 조건별 정책과 예외

### `CLASSIC` 레이아웃 (현행 유지 · 확정 정책)

**지식 상태:** 확정 정책 · 구현에서 확인한 사실임. 기존 회원의 경로 의존성을 보장하기 위해 `DOCK` 도입 후에도 `CLASSIC` 옵션을 유지하며 현행 동작을 그대로 보존함.

| 타이머 종류 | 본문 및 조작부 배치 | 비고 |
| --- | --- | --- |
| 일반 타이머 (`NORMAL`) | 좌측 발언 정보 아래에 보조 작전 시간 버튼(`작전 시간 사용`)을 두고, 누르면 화면 중앙 [작전 시간 모달](#보조-타이머--작전-시간-모달)을 엶. 우측 원형 타이머 아래에 답변 시간 인라인 버튼·진행 바(`AnswerTimeTimer`)와 주 타이머 조작부(`TimerController`)를 세로 배치함. 화면 하단 중앙에 `RoundControlRow`(이전·다음/종료)를 배치함 | 작전 시간은 0초 도달 시 정지하고 모달을 유지함. 답변 시간은 버튼·진행 바 클릭 또는 `Shift`로 3단계 토글함 |
| 자유토론 타이머 (`TIME_BASED`) | 찬성·반대 두 원형 타이머 각각의 하단에 개별 답변 시간 인라인 UI와 주 타이머 조작부(`TimerController`)를 배치함. 두 타이머 사이에 `ENTER` 진영 전환 버튼을 두고, 화면 하단 중앙에 `RoundControlRow`를 배치함 | 비선택 진영은 흐림·흑백과 `pointer-events-none`으로 클릭을 차단함. 상대 팀 완료 시(`!canSwitchCamp`) 진영 전환을 수행하지 않음 |
| 피드백 타이머 (`FEEDBACK`) | 좌측 제목 아래에 시간 조절 버튼 4개(`-5분`, `-1분`, `+1분`, `+5분`)를, 우측 원형 타이머 아래에 브랜드 강조색 `TimerController`를, 화면 하단 고정 위치에 `종료 화면으로 돌아가기` 버튼(`GoToDebateEndButton`)을 배치함 | 시간 조절 버튼은 실행 중 비활성화함 |

- `RoundControlRow`는 첫 차례에서 이전 버튼을 숨기고, 마지막 차례에서 다음 버튼 자리에 토론 종료 버튼을 표시하며 500ms 쿨다운을 공유함.
- `timerControl.layout === 'CLASSIC'`이면 도크 자동 숨김을 적용하지 않으며 설정 모달에서도 자동 숨김 관련 항목을 숨김.
- 구현 근거: [TimerPage](../../../src/page/TimerPage/TimerPage.tsx), [TimerView](../../../src/page/TimerPage/components/TimerView.tsx), [NormalTimer](../../../src/page/TimerPage/components/NormalTimer.tsx), [TimeBasedTimer](../../../src/page/TimerPage/components/TimeBasedTimer.tsx), [RoundControlRow](../../../src/page/TimerPage/components/RoundControlRow.tsx), [TimeoutTimerModal](../../../src/page/TimerPage/components/TimeoutTimerModal.tsx), [AnswerTimeTimer](../../../src/page/TimerPage/components/AnswerTimeTimer.tsx), [FeedbackTimerPage](../../../src/page/TimerPage/FeedbackTimerPage.tsx), [FeedbackTimer](../../../src/page/TimerPage/components/FeedbackTimer.tsx).

### `DOCK` 레이아웃 — 공통 규칙

**지식 상태:** 확정 정책 · 구현에서 확인한 사실(독립 공용 도크·차례 이동 컴포넌트 및 공용 툴팁 연결) · 목표(페이지 본문 단순화 및 레이아웃 통합 연결은 미구현)임.

- **본문 단순화**: 본문 영역에서 주·보조 타이머 조작부를 제거하고 발언 정보와 원형 타이머 표시만 유지함.
- **시각적 계층**: 주 타이머 제어 버튼(재생/일시정지, 초기화)은 강한 강조색으로 표현하고 `(주)` 영역의 높이를 비주 영역보다 소폭 높게 구성함. 나머지 보조 버튼은 중립 색상으로 비중을 낮춤.
- **차례 이동 · 종료 버튼 (도크 외부 · 본문 좌·우 중앙)**: 이전 차례·다음 차례 버튼은 **도크에서 제외**하고 **타이머 화면 본문의 왼쪽 중앙(이전 차례)과 오른쪽 중앙(다음 차례)**에 배치함. 타이머 종류에 따라 도크 형태가 크게 달라지더라도 차례 이동은 타이머 종류에 종속되지 않고 항상 동일한 위치·경험을 제공하기 위함임. 이전 차례·다음 차례는 **아이콘만** 표시하며, 첫 차례에서는 이전 차례 아이콘을 숨기되 본문 레이아웃이 왜곡되지 않도록 처리함. 마지막 차례에서는 오른쪽 중앙 자리에 토론 종료 버튼을 **아이콘만 교체**해 표시하며 기존 500ms 쿨다운 공유 규칙을 유지함.
  - 타이머 본문 레이어와 조작부 레이어(도크·차례 이동 버튼)를 분리해 DOM 순서상 조작부 레이어가 타이머 레이어 위에 오도록 배치함(`z-index` 미사용, 빈 영역 포인터 통과).
  - 좌·우 차례 이동 버튼은 도크 배치·높이·팝오버 개폐와 무관하게 본문 영역 높이의 중간에 고정하되, 최소 하한선은 도크 본체 공간과 상단 일부 패딩 위로 제한함.
- **공용 툴팁**: 도크와 차례 이동·종료의 모든 버튼은 공용 툴팁을 통해 마우스 호버·키보드 포커스·터치 롱프레스 시 버튼 이름과 **단축키를 함께 표시**함(예: `재생 (Space)`, `초기화 (R)`, `답변 시간 (Shift)`, `진영 전환 (Enter)`).
- 구현 근거: [timerDockStyles](../../../src/page/TimerPage/components/timerDockStyles.ts), [TimerPrimaryDock](../../../src/page/TimerPage/components/TimerPrimaryDock.tsx), [TimerSubDock](../../../src/page/TimerPage/components/TimerSubDock.tsx), [TimerTurnNavigateButtons](../../../src/page/TimerPage/components/TimerTurnNavigateButtons.tsx).

### `DOCK` 레이아웃 — 타이머별 구성

**지식 상태:** 확정 정책 · 구현에서 확인한 사실(타이머별 독립 도크 컴포넌트 3종) · 목표(페이지 통합 연결은 미구현)임. 타이머 종류(`NORMAL`·`TIME_BASED`·`FEEDBACK`)에 따라 전용 도크 구성을 렌더링하며, `NORMAL`·`TIME_BASED`의 차례 이동·종료 버튼은 도크 밖 본문 왼쪽 중앙·오른쪽 중앙에 공통 배치함.

| 타이머 종류 | 좌측 영역 | 중앙 영역 | 우측 영역 |
| --- | --- | --- | --- |
| 일반 (`NORMAL`) | 서브 도크: 작전 시간 버튼 | `(주)`: 주 타이머 제어(초기화, 재생/일시정지) | 서브 도크: 답변 시간 버튼 |
| 자유토론 (`TIME_BASED`) | `(주)` 찬성 타이머 아래: 찬성 제어(초기화, 재생/일시정지) | 단일 서브 도크: `[답변 시간, 진영 전환(ENTER)]` | `(주)` 반대 타이머 아래: 반대 제어(초기화, 재생/일시정지) |
| 피드백 (`FEEDBACK`) | 서브: 시간 조절 버튼 4개(`-5분`, `-1분`, `+1분`, `+5분`) | `(주)`: 피드백 타이머 제어(초기화, 재생/일시정지, 브랜드 강조색) | 서브: 종료 화면으로 돌아가기 아이콘 버튼 |

- **일반 타이머 보조 버튼 유지**: 비활성 조건에서도 좌·우 두 서브 도크와 버튼을 숨기지 않고 `disabled`로 유지해 기능의 존재를 알림. 작전 시간 버튼은 보조 작전 시간 사용 불가(`isAdditionalTimerAvailable === false`)일 때만 비활성화하며 `isAdditionalTimerAvailable === true`이면 주 타이머 정지 중에도 활성 상태를 유지함. 답변 시간 버튼은 답변 시간 비활성화(`isAnswerTimeEnabled === false`)이거나 주 타이머가 정지 상태이고 팝오버가 닫혀 있을 때(`!isRunning && !isAnswerTimerActive`) 비활성화하며, 답변 시간이 켜진 상태에서 팝오버가 이미 열려 있으면(`isAnswerTimerActive === true`) 닫기 동작을 위해 주 타이머 정지 중에도 활성 상태를 유지함.
- **자유토론 정렬과 비발언 상태**: 찬성·반대 양쪽 `(주)` 조작부는 본문 각 원형 타이머의 중심선과 X좌표를 맞춰 배치함. 현재 발언하지 않는 진영의 `(주)` 조작부도 숨기지 않고 항상 표시하되 클릭 불가(`disabled`)와 시각 구분을 적용함([마우스 진영 전환 금지](timer.md#단축키시간-경고) 준수).
- **자유토론 진영 전환**: 기존 본문 중앙의 `ENTER` 버튼을 하단 중앙 단일 서브 도크(`[답변 시간, 진영 전환(ENTER)]`)로 통합함. 상대 진영이 시간 소진·완료 상태(`!canSwitchCamp`)일 때는 현행 정책을 준용해 진영 전환을 수행하지 않으며 버튼도 `disabled` 처리함.
- **피드백 타이머 통합**: 본문에는 좌측 `피드백 타이머` 제목과 우측 원형 타이머만 남기고, 기존 하단 고정 `GoToDebateEndButton`을 도크 우측 아이콘 버튼과 공용 툴팁으로 통합함. 시간 조절 버튼 4개는 실행 중 `disabled` 정책을 유지함.
- 구현 근거: [NormalTimerDock](../../../src/page/TimerPage/components/NormalTimerDock.tsx), [TimeBasedTimerDock](../../../src/page/TimerPage/components/TimeBasedTimerDock.tsx), [FeedbackTimerDock](../../../src/page/TimerPage/components/FeedbackTimerDock.tsx).

### `DOCK` 전용 보조 타이머 — 답변 시간 팝오버

**지식 상태:** 확정 정책 · 구현에서 확인한 사실(독립 팝오버 UI 컴포넌트) · 목표(페이지 자동 숨김 연동·토글 연결은 미구현)임.

- 답변 시간 타이머를 활성화하면 도크 위쪽 별도 팝오버에 경과 시간과 진행 상태를 표시함.
- 팝오버 내부에 별도의 **정지 · 초기화 · 닫기** 버튼을 제공함.
- 팝오버가 열린 상태에서 도크의 **답변 시간 버튼**을 다시 누르면 팝오버를 닫고 답변 시간 타이머를 정지·초기화함.
- 도크 `자동 숨김`으로 도크가 숨겨져 있어도 활성화된 답변 시간 팝오버는 숨기지 않고 화면에 계속 유지함.
- 주 타이머 정지·차례 이동·진영 전환 시 초기화 조건과 `Shift` 단축키·토론 메뉴 제한 시간 설정은 [타이머 진행](timer.md#답변시간-타이머)과 [토론 메뉴](debate-controls.md#기능별-정책)를 따름.
- 구현 근거: [AnswerTimePopover](../../../src/page/TimerPage/components/AnswerTimePopover.tsx).

### 보조 타이머 — 작전 시간 모달

**지식 상태:** 확정 정책 · 구현에서 확인한 사실(모달 UI·`useTimeoutTimer`·팀별 사용 기록, `CLASSIC` 일반 타이머 연결과 주 타이머 정지·단축키 차단) · 목표(`DOCK` 페이지 연결과 답변 시간 팝오버 정지 연동은 [#635](https://github.com/debate-timer/debate-timer-fe/issues/635))임. 2026-12-24 결정은 [SHARED-DEC-004](../decisions/shared.md#shared-dec-004--작전-시간-원형-타이머-모달과-팀별-사용-기록)에 기록함.

- `CLASSIC` 일반 타이머의 `작전 시간 사용` 버튼(구현)과 `DOCK` 도크의 작전 시간 버튼(목표, [#635](https://github.com/debate-timer/debate-timer-fe/issues/635))은 같은 타이머 화면 중앙 모달을 열고, 열리는 즉시 **주 타이머와 답변 시간 타이머를 정지**함. 모달을 닫으면 연 버튼으로 포커스를 돌려줌.
- 모달이 열린 동안 발생하는 조작과 단축키는 작전 시간 타이머로 전달하며, 주 타이머로의 조작 신호 전달은 차단함.
- 배경 클릭·`Escape`·닫기 버튼으로 모달을 닫을 때는 현행 정책대로 작전 시간을 초기화함. 모달 종료 후 주 타이머와 답변 시간 타이머는 자동 재개하지 않고 정지 상태를 유지함.
- **0초 도달 시 자동 닫힘 폐기**: `CLASSIC`·`DOCK` 모두 작전 시간 모달은 0초에 도달해도 자동으로 닫지 않고 타이머만 정지한 채 열린 상태를 유지함. 기존 `CLASSIC` 인라인 작전 시간의 0초 자동 닫힘은 폐기했음.
- **내부 UI**: 메인 타이머와 같은 원형 타이머로 남은 시간을 표시하고, 원 색은 선택한 팀의 진영색(미선택 시 중립색)을 따름. 조작 구조(`-1분`, `-30초`, 재생/일시정지, `+30초`, `+1분`, 닫기)는 기존 작전 시간을 계승하며 시간 조절 버튼은 각각 독립된 버튼으로 표시함. 세로 여유가 부족한 넓은 화면은 팀 기록을 오른쪽으로 보내는 2열로 배치함. 세부 디자인은 [공통 디자인](../../conventions/design.md)을 준용함.
- **팀별 사용 기록**:
  - 원형 타이머 아래 찬성·반대 팀 카드에서 작전 시간을 쓰는 팀을 고름. 카드 전체가 선택 영역이며 다시 누르면 해제함. 팀을 고르지 않아도 작전 시간을 사용할 수 있고 이때는 기록하지 않음.
  - 팀을 고르고 재생하면 그 팀의 **사용 횟수**를 1 올림. 모달을 연 동안 정지 후 다시 재생해도 팀별로 한 번만 올림.
  - 재생 중에는 실제로 흐른 시간을 선택한 팀의 **누적 사용 시간**에 더함. 정지·재개를 반복해도 1초 미만 사용분을 모아 정수 초로 기록함. 시간 가감은 누적하지 않으며, 재생 중에는 팀을 바꿀 수 없음.
  - 사용 횟수와 누적 사용 시간은 연필 아이콘이 붙은 값을 눌러 직접 수정함. `Enter`·포커스 이동으로 저장하고 `Escape`는 모달을 닫지 않고 수정만 취소함.
  - 기록은 시간표(라우트 ID: 회원 시간표 ID 또는 `guest`)별로 브라우저 `localStorage`에 저장해 새로고침·차례 이동 후에도 유지함. 시간표 개요에서 `토론하기`로 토론을 새로 시작하면 해당 시간표의 기록만 초기화함.
- 구현 근거: [TimeoutTimerModal](../../../src/page/TimerPage/components/TimeoutTimerModal.tsx), [useTimeoutTimer](../../../src/page/TimerPage/hooks/useTimeoutTimer.ts), [useTimeoutUsage](../../../src/page/TimerPage/hooks/useTimeoutUsage.ts), [timeoutUsage](../../../src/util/timeoutUsage.ts), [TableOverviewPage](../../../src/page/TableOverviewPage/TableOverviewPage.tsx).

### 도크 자동 숨김

**지식 상태:** 확정 정책 · 목표임.

- `timerControl.autoHide === false`(고정)이면 도크를 하단 제 위치에 상시 노출함.
- `timerControl.autoHide === true`(자동 숨김)이면 다음 규칙을 적용함.
  - 타이머 화면 진입 직후 도크를 잠시 보여준 뒤 자동으로 숨김.
  - 마우스가 화면 하단 감지 영역(실제 구현된 도크 높이에 맞춰 설정)에 진입할 때 도크를 노출함.
  - 터치 환경(호버 미지원)에서도 사용할 수 있도록 하단 영역 탭·스와이프 등 명시적 터치 트리거를 함께 제공함.
  - 키보드 포커스가 도크 내부로 진입하면 숨겨진 도크를 다시 표시하고 포커스가 도크 안에 머무는 동안 숨기지 않음.
  - 마우스는 **도크 위 호버 중일 때만 숨기지 않으며**, 도크 호버 이탈 또는 키보드 포커스 이탈 시점부터 전역 설정의 `timerControl.hideDelay`(1~5초, `step = 1초`, 기본값 3초) 경과 시 다시 숨김.
  - 터치로 도크를 호출한 경우에는 도크가 열린 시점(도크 내 터치 조작이 이어지면 마지막 터치 조작 종료 시점)부터 `timerControl.hideDelay` 경과 시 다시 숨기며, 도크 바깥 영역을 터치하면 즉시 숨김.
  - 등장과 숨김 애니메이션은 공용 `Overlay`의 위쪽 등장 방향(`direction="up"`)을 사용함.

### 공용 툴팁 (`Tooltip`)

**지식 상태:** 확정 정책 · 구현에서 확인한 사실임(페이지 통합 시 도크 화면 노출 연결은 PR 3-B `#635` 목표).

- 기존 `DebateFeatureIndicators`의 어두운 툴팁을 `src/components/Tooltip/`으로 추출해 헤더 기능 상태 인디케이터에 적용했고, `DOCK` 공용 주·서브 도크, 차례 이동·종료, 보조 타이머 UI 버튼에도 연결했음.
- 마우스 호버(`pointerType === 'mouse'`), 키보드 `focus-visible` 및 `Escape` 닫기, 터치 롱프레스(`pointerType === 'touch'`, 450ms 판정)를 모두 지원함.
- 터치 롱프레스로 열린 툴팁은 손을 뗀 뒤 **2초간 유지 후 자동 닫힘**으로 동작하며, 그전에 바깥 터치·다른 요소 롱프레스·스크롤·`Escape` 입력이 발생하면 즉시 닫힘. 롱프레스 직후 손을 뗄 때 의도치 않은 버튼 클릭이 실행되지 않도록 클릭을 억제함.
- 입력 경로 분기·접근성·테스트 일반 규칙은 [React·UI 컨벤션](../../conventions/react-and-ui.md)과 [테스트·Storybook 컨벤션](../../conventions/testing-and-storybook.md)을 따름.
- 구현 근거: [Tooltip](../../../src/components/Tooltip/Tooltip.tsx), [DebateFeatureIndicators](../../../src/page/TimerPage/components/DebateFeatureIndicators.tsx), [TimerPrimaryDock](../../../src/page/TimerPage/components/TimerPrimaryDock.tsx), [TimerSubDock](../../../src/page/TimerPage/components/TimerSubDock.tsx), [TimerTurnNavigateButtons](../../../src/page/TimerPage/components/TimerTurnNavigateButtons.tsx).

## 현재 구현과 목표의 차이

**구현에서 확인한 사실:** 현재 저장소는 `CLASSIC` 조작부, 선행 공용 `Tooltip`, FE 전역 설정 데이터 계층(`timerControl`)과 함께 이슈 `#634`(PR 3-A) 범위의 `DOCK` 독립 UI 컴포넌트·훅이 로컬 구현되어 있으며, 페이지 레이아웃 통합·도크 자동 숨김 연결과 `SettingsModal` UI 노출·BE DTO 연동(PR 3-B, `#635`)은 아직 미구현 상태임.

| 영역 | 현재 확인한 사실 | 목표와의 차이 및 분리 단위 |
| --- | --- | --- |
| `CLASSIC` 레이아웃 | 일반·자유토론·피드백 타이머의 현행 UI로 동작 중임 | 현행 유지 대상임. `timerControl.layout === 'CLASSIC'` 분기로 보존함 |
| 공용 `Tooltip` | `src/components/Tooltip/`으로 공용 추출하고 `DebateFeatureIndicators`와 `DOCK` 공용·타이머별 도크·차례 이동·보조 타이머 버튼에 적용함(배치 보정·단축키 병기·마우스·터치 롱프레스·키보드 `Escape`·접근성 구현 완료) | 실제 타이머 페이지 내 도크 노출은 PR 3-B(`#635`) 페이지 통합 시 함께 연결함 |
| 전역 설정 확장 | FE 전역 설정 데이터 계층(`timerControl`: `layout`·`autoHide`·`hideDelay`)을 확장 구현함 (`SettingsModal` UI는 미노출 상태) | `SettingsModal` UI 노출은 PR 3-B(`#635`)에서 연결하고, BE DTO 확장·실제 서버 연동은 별도임 |
| `DOCK` 독립 UI·훅 (PR 3-A, `#634`) | 공용 도크 스타일 토큰([timerDockStyles.ts](../../../src/page/TimerPage/components/timerDockStyles.ts)), 공용 주·서브 도크([TimerPrimaryDock.tsx](../../../src/page/TimerPage/components/TimerPrimaryDock.tsx), [TimerSubDock.tsx](../../../src/page/TimerPage/components/TimerSubDock.tsx)), 타이머별 도크 3종([NormalTimerDock.tsx](../../../src/page/TimerPage/components/NormalTimerDock.tsx), [TimeBasedTimerDock.tsx](../../../src/page/TimerPage/components/TimeBasedTimerDock.tsx), [FeedbackTimerDock.tsx](../../../src/page/TimerPage/components/FeedbackTimerDock.tsx)), 본문 좌·우 중앙 차례 이동·종료([TimerTurnNavigateButtons.tsx](../../../src/page/TimerPage/components/TimerTurnNavigateButtons.tsx)), `DOCK` 전용 보조 타이머 UI·훅([AnswerTimePopover.tsx](../../../src/page/TimerPage/components/AnswerTimePopover.tsx), [TimeoutTimerModal.tsx](../../../src/page/TimerPage/components/TimeoutTimerModal.tsx), [useTimeoutTimer.ts](../../../src/page/TimerPage/hooks/useTimeoutTimer.ts))이 로컬 구현됨 | 페이지 연결 전 독립 컴포넌트·훅·단위 테스트·개별 Story 상태임 |
| 작전 시간 모달·팀별 기록 (`#652`) | 원형 타이머 모달과 팀별 사용 횟수·누적 사용 시간 기록을 구현하고 `CLASSIC` 일반 타이머의 `작전 시간 사용` 버튼에 연결했음 | `DOCK` 도크 버튼 연결은 `#635`에서 함께 연결함 |
| `DOCK` 페이지 통합·자동 숨김 (PR 3-B, `#635`) | 미구현 상태임 | `TimerPage`·`FeedbackTimerPage`의 `CLASSIC`/`DOCK` 레이아웃 스위칭 및 실행 중 즉시 전환, 도크 자동 숨김(`timerControl.autoHide`·`hideDelay`) 동작 연결이 필요함 |
| 기존 화면 터치 대응·온보딩 | `Table` 카드 호버 액션, 헤더 `title` 버튼, 기존 회원 온보딩 미정비 상태임 | 도크 개편 Outrange로 별도 후속 PR·온보딩 작업에 분리함 |

## 결정 근거와 검증 한계

- 정책 승인 근거와 대안·대체 관계는 [SHARED-DEC-002](../decisions/shared.md#shared-dec-002--타이머-조작부-도크-개편과-전역-설정-확장)와 [SHARED-DEC-003](../decisions/shared.md#shared-dec-003--일반-타이머-도크-좌우-서브-도크-대칭-배치)에 기록함.
- PR 3-A(`#634`)의 `DOCK` 독립 컴포넌트·훅과 통합 미리보기 Story([TimerDockLayoutPreview](../../../src/page/TimerPage/stories/TimerDockLayoutPreview.stories.tsx))는 로컬 구현을 마쳤으며, 페이지 통합(`CLASSIC`/`DOCK` 실행 중 즉시 전환·도크 자동 숨김 타이머·`SettingsModal` UI 노출)은 PR 3-B(`#635`)에서 구현 및 통합·브라우저 시각 검증을 별도로 수행함.
