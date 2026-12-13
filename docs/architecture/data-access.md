# 데이터 접근과 저장소

## 호출 방향

```text
page/component → Query·Mutation 훅 → Repository 선택 → API 또는 Session 구현
                                         └→ 도메인 API → request<T> → Axios
```

모든 화면이 Repository를 거쳐야 하는 것은 아님. 데이터 소스를 바꿔야 하는 토론
테이블 기능은 Repository를 사용하고, 다른 도메인은 Query·Mutation 훅에서 도메인
API를 직접 호출함. 구현 형식과 테스트 규칙은
[데이터·실시간 컨벤션](../conventions/data-and-realtime.md)이 소유함.

## HTTP 경계

`src/apis/axiosInstance.ts`가 단일 Axios 인스턴스의 base URL, 기본 10초 timeout, JSON
헤더, credential, 인증·응답 interceptor를 소유함. request interceptor가 access
token을 붙임. 첫 401은 `_retry`로 제한하고, 요청 시 `Authorization` 헤더와 현재
`accessToken`이 모두 있으며 인증 경계(`/api/member`, `/api/member/reissue`,
`/api/member/logout`)가 아닌 경우에만 Single-flight(`inFlightReissue`)로 토큰을
1회 재발급해 성공하면 대기 요청들을 다시 보냄. 재발급 요청도 기본 10초 timeout을
적용하며, 비어 있지 않은 새 토큰을 받은 경우에만 저장함. 재발급이 서버 응답과
함께 실패하거나 새 토큰이 비어 있으면 인증 상태를 정리하고 홈으로 이동함. 응답 없는
실패(타임아웃·네트워크 오류)는 인증 상태를 유지하고 원 요청만 실패시킴. 온라인 상태의 GET
요청이 응답 없이 타임아웃(`ECONNABORTED`, `ETIMEDOUT`)으로 실패하면 Sentry 수집
전에 `_timeoutRetry`로 1회 자동 재시도함. 비-GET·`expectedMemberId` 결속 요청·HTTP 응답 오류·취소·오프라인·계정
전환 요청은 재시도하지 않으며, 재시도까지 실패한 경우에만 오류를 수집·전달함.

계정에 결속해야 하는 요청은 `RequestOptions.expectedMemberId`에 시작 계정을 보존함. 이 값은 Axios 내부 메타데이터이며 HTTP header·body·query로 전송하지 않음. 해당 옵션이 있는 요청은 실제 전송 전·응답 수신·401 재발급 전후에 현재 회원 ID와 토큰 존재를 확인함. 계정 변경·로그아웃 시 취소하고, 이전 요청의 재발급 결과로 새 계정 토큰을 교체하거나 인증을 정리하지 않음. 같은 계정의 토큰 재발급은 허용하며 옵션 없는 기존 API의 재발급 동작은 유지함.

브라우저가 `withCredentials` 요청에서 `HttpOnly` 인증 쿠키를 처리함. `POST /api/member/reissue`는 `refreshToken` 쿠키가 없거나 공백·만료·무효이면 `401`을 반환함. HTTP 인터셉터는 이 응답을 재발급 실패로 처리하고 Sentry에 보고하지 않음. [백엔드 PR #349](https://github.com/debate-timer/debate-timer-be/pull/349)

`POST /api/member/logout`은 액세스 토큰과 `refreshToken` 쿠키의 유무·만료 상태와 관계없이 `204`와 만료된 `HttpOnly` 쿠키를 반환함. FE는 로그아웃 요청에 `Authorization`을 생략하고 `withCredentials`를 유지함. 요청 전송과 응답 처리는 `expectedAuthRevision`으로 시작한 인증 상태에 결속함.

`src/apis/primitives.ts`의 `request<T>(method, endpoint, data, params)`가 Axios
호출과 `APIError` 변환(오류 `code` 보존 포함)을 담당함. 도메인 함수는 `src/apis/apis/{domain}.ts`에
있으며 공통 URL을 `src/apis/endpoints.ts`의 `ApiUrl`에서 가져옴. 성공 결과는
AxiosResponse 전체 대신 `response.data`로 반환함. 요청·응답 계약은
`src/apis/requests/`, `src/apis/responses/`에 배치함. 모든 요청 body를 별도 타입
파일에 두는 규칙은 없음.

파일 업로드처럼 기본 JSON 헤더·10초 제한 시간과 다른 요청은 다섯째 인자
`options`의 `headers`·`timeout`으로 덮어씀. FormData는 `Content-Type`을
`multipart/form-data`로 지정해야 Axios가 JSON으로 바꾸지 않고 boundary를 붙임.
`src/apis/apis/stt.ts`의 `postSonioxTranscription()`이 예시임. jsdom의
FormData·Blob 본문은 MSW가 끝까지 읽지 못하므로 이 API의 직접 MSW 테스트는
`// @vitest-environment node`에서 실행함.

`src/apis/apis/live.ts`의 `getChairmanToken()`은 `ApiUrl.live`에 인코딩된 table
ID를 붙여 `request<GetChairmanTokenResponseType>('GET', endpoint, null, null)`을
호출한 뒤 `response.data`를 반환함. 화면이 Axios 설정이나 HTTP 응답 전체를 알
필요가 없는 경계임. 새 도메인 함수를 추가하면 같은 경계를 유지하고
[직접 MSW 테스트](../conventions/data-and-realtime.md)를 작성함.

## 서버 상태

`src/hooks/query/`의 조회 훅은 배열 `queryKey`에 도메인과 매개변수를 포함함.
`enabled`로 ID·화면 조건을 반영함. 자체 오류 UI가 있는 조회는
`throwOnError: false`를 사용함. `QueryClient` 기본 조회 재시도는
`src/util/queryRetry.ts`에서 관리하며 Axios가 처리한 타임아웃·네트워크 오류와
4xx 클라이언트 오류는 중복 재시도하지 않음. `src/hooks/mutations/`의 변경 훅은 `mutationFn`,
후속 `onSuccess`, 필요한 `onError`를 조립함. 중복 제출 차단이 필요한 변경은
`usePreventDuplicateMutation`을 사용함. 예시는
`src/hooks/query/useGetDebateTableData.ts`,
`src/hooks/mutations/useAddDebateTable.ts`에 있음.

| 작업                                       | 선택할 진입점               | 화면에 돌려주는 결과              |
| ------------------------------------------ | --------------------------- | --------------------------------- |
| 서버 데이터 조회                           | `src/hooks/query/useGet*`   | Query의 데이터·대기·오류 상태     |
| 서버 상태 변경                             | `src/hooks/mutations/use*`  | Mutation의 실행 함수·상태         |
| 데이터 소스 전환이 필요한 토론 테이블 CRUD | `getRepository()`           | API 또는 Session 구현의 공통 응답 |
| 직접 HTTP 계약 추가                        | `src/apis/apis/{domain}.ts` | 성공 body 또는 `APIError`         |

## 조직 템플릿 조회

`getOrganizationTemplates(language?)`는 `KO_KR`·`US_EN`을 지정하면 해당 언어만 조회함. 인자 생략·`undefined`·`null`은 두 언어를 병렬 요청하고 국문 조직 배열 다음에 영문 배열을 연결함. 최신 서버 계약은 HTTP `language` 생략·빈 값으로 전체 언어 조회를 지원함. 기존 FE 함수의 생략·null 통합 조회는 두 언어를 명시하는 병렬 요청을 유지함. 한쪽이라도 실패하면 부분 목록 대신 오류를 전달하며 이름으로 병합·중복 제거하지 않음.

조직 응답의 `category`는 필수·Non-nullable이며 `TemplateCategory`의 `TOURNAMENT`·`DEBATE_CLUB`·`GLOBAL` 중 하나임. FE는 서버 분류를 그대로 보존하고 언어·이름·소속으로 추론하거나 기본값을 채우지 않음.

`useGetOrganizationTemplates`가 표시 언어 변경을 구독하고 한국어는 `KO_KR` 조회, 영어는 `US_EN` 조회를 선택함. 캐시 키는 각각 `['OrganizationTemplates', 'KO_KR']`·`['OrganizationTemplates', 'US_EN']`이며 랜딩과 전체보기가 공유함. API 함수와 조회 훅은 응답 순서를 보존하며 표시 정렬을 수행하지 않음. 표시 순서는 응답을 직접 소비하는 화면이 원본 배열의 복사본에 적용함. 언어별 정렬 계약은 [전체보기](../../src/page/TemplateListPage/TemplateListPage.tsx)·[랜딩 템플릿](../../src/page/LandingPage/components/TemplateMarquee.tsx)의 JSDoc이 소유함. `enabled`로 자동 조회를 제어하고 오류는 기존 화면에서 처리함.

## 회원 설정과 공개 투표

회원 설정은 `GET/PATCH /api/member/settings`를 사용함. `getMemberSettings()`·`patchMemberSettings()`가 기존 HTTP 경계를 재사용하며, 응답은 `language: 'ko' | 'en' | null`·`volume: number`·`timerControl: { layout: 'CLASSIC' | 'DOCK'; autoHide: boolean; hideDelay: 1 | 2 | 3 | 4 | 5 }`임. 부분 수정은 최상위 필드(`language`, `volume`, `timerControl`)뿐 아니라 `timerControl` 중첩 객체의 하위 필드(`layout`, `autoHide`, `hideDelay`)에서도 생략과 명시적 `null`을 해당 필드의 기존 값 유지로 처리하며, API는 전달받은 `null`을 그대로 전송함. 최소 한 필드에 `null`이 아닌 유효한 변경값이 필요하며 빈 객체·최상위 전부 `null`/생략·`{ timerControl: {} }`·`{ timerControl: { layout: null, autoHide: null, hideDelay: null } }`처럼 유효한 non-null 변경값이 하나도 없는 요청이나 `layout`·`autoHide`·`hideDelay` 범위·타입 위반은 유효한 수정이 아니며 MSW에서도 400으로 거절함. 음량의 범위 검사·소수 1자리 반올림은 서버가 수행하며 FE API는 정규화된 최종 응답을 반환함. 정책 근거는 [설정 결정 기록](../wiki/decisions/settings.md#settings-dec-002--회원-설정-patch의-null-의미)을 따름.

설정 API는 호출 시점에 로그인 계정을 확인하고 `expectedMemberId`로 HTTP 요청·재시도·응답까지 결속함. 훅의 진입 검사와 캐시 키 분리만으로 전송 계정의 일치를 보장하지 않음. 계정 변경에 따른 취소는 호출자에게 취소 오류로 전달하고 서버 오류로 변환하지 않음.

`useGetMemberSettings(memberId)`는 `['MemberSettings', memberId]` 키로 계정별 캐시를 분리함. 회원 ID는 캐시 식별자이며 HTTP body·query로 보내지 않음. 현재 access token과 일치하는 회원 ID가 있어야 조회하며, 수동 재시도도 같은 인증 조건을 검사함. 자동 재시도·재마운트·포커스·재연결·주기 재조회를 끄고 `staleTime`·`gcTime`은 `Infinity`로 설정함.

`usePatchMemberSettings(memberId)`는 요청 시작 계정을 보존함. 성공 시 해당 계정의 진행 중 조회를 취소해 지연 조회가 최종 저장값을 되돌리지 못하게 하고, 여전히 같은 계정으로 로그인한 경우에만 전체 최종 응답을 캐시에 반영함. 같은 계정의 토큰 재발급은 허용함. 실패 시 기존 캐시를 유지하고 두 훅 모두 `throwOnError: false`로 지역 복구 상태를 제공함.

설정 훅은 공용 전역 설정 계층에서 사용함. 적용값·저장 지연·순서·계정별 조회 취소와 캐시 제거는 해당 계층이 소유함. 비회원 값이나 조회 실패의 기본값을 서버에 자동 저장하지 않음.

공개 `GET /api/polls/{pollId}/votes`의 서버 응답 타입 `GetVoterPollInfoResponseType`은 `tableInfo: { id: number; name: string; agenda: string | null }`를 포함함. 최상위 `id`는 투표 ID이며 `tableInfo.id`는 시간표 ID임. `getVoterPollInfo()`는 응답의 `agenda`가 `null`이면 빈 문자열로 변환해 반환하며 조회 훅도 이 반환 타입을 추론함. 공개 응답에는 `voterNames`가 없고 사회자 조회의 이름 목록은 유지함. FE는 숫자 투표 ID를 인코딩해 URL 문자열로 전송하며 기존 `['VoterPoll', pollId]` 키를 유지함.

회원 설정 MSW 핸들러는 모의 인증 토큰별로 저장 상태를 분리하며 초기 기본값은 `{ language: null, volume: 0.5, timerControl: { layout: 'DOCK', autoHide: false, hideDelay: 3 } }`이고 `resetMemberSettings()`로 초기화함. 토큰 문자열은 개발·테스트용 계정 구분자임. 실제 서버의 토큰 검증·계정 저장 구현을 모방하는 계약은 아님. `setup.ts`가 각 테스트 뒤 상태를 초기화하고, 공개 투표의 진행·종료·빈 정보·오류는 테스트별 핸들러로 검증함.

## Repository와 MSW

`src/repositories/DebateTableRepository.ts`가 토론 테이블 CRUD 계약과
`getRepository()` 선택을 소유함. 게스트 흐름은 `SessionDebateTableRepository`,
그 외는 `ApiDebateTableRepository`를 사용함. 두 구현은 같은 인터페이스를 따르는
인스턴스로 제공됨. `useGetDebateTableData`는 게스트 흐름이 아니면 양의 정수 ID만
조회하며, fetch 시점에 게스트 세션이 없고 ID도 유효하지 않으면 서버 요청 없이
실패 처리함. 조회할 수 없는 ID로 들어온 개요·수정 화면은 오류 화면을 보여줌.
게스트 테이블 세션 저장의 브라우저 경계는 `src/util/sessionStorage.ts`가 소유함. 타이머 화면에서 쌓아 종료 화면에서 보내는
토론 기록 초안은 `src/util/transcriptDraft.ts`가 테이블별 키로 소유함. 초안은
STT 모드(`RPC`·`SONIOX`)와 Soniox 전사를 기다리는 구간을 함께 저장함. 종료
화면은 초안을 끝낸 것으로 표시하고 제출 상태만 읽음. 제출은 `RootLayout`이
연결한 앱 수명의 `useTranscriptDraftSubmitter`가 대기 구간이 끝난 뒤 수행하므로
종료 화면을 떠나도 이어짐. 실패하면 간격을 두고 자동으로 다시 보내고, 모두
실패하면 초안에 실패를 표시해 종료 화면의 다시 시도를 기다림. 끝냈지만 제출 전인
초안은 같은 테이블로 새 기록을 시작할 때 초안 ID 키로 옮겨 보관하고 함께 제출함.
보관 초안의 제출 ID는 테이블의 제출 ID로 남기지 않음. 보관 초안은 다시 시도할
화면이 없어 실패로 멈추지 않고 마지막 간격으로 계속 보냄. 보관에 실패하면 끝낸
초안을 덮어쓰지 않음. 탭 닫기·새로고침으로 끊긴
요청과 sessionStorage 유실은 복구하지 않음.

`src/mocks/handlers/global.ts`의 `allHandlers`가 브라우저 개발 모드와 Node
테스트의 공통 핸들러 집합임. `src/mocks/browser.ts`와 `src/mocks/server.ts`는
같은 집합을 사용함. 도메인별 핸들러는 실제 `ApiUrl`을 재사용함. 테스트별 응답
변경은 `server.use()`로 해당 시나리오만 덮어씀.

API 실패의 사용자 복구와 Sentry 수집은 [오류와 관측](errors-observability.md)이
소유함.

## MP-02 저장 수명

공용 설정 계층이 500ms 대기·조작 완료 저장·직렬 PATCH를 소유함. 직접 변경한 필드만 저장하고 중첩 `timerControl` 변경도 500ms 대기·직렬 PATCH·실패 보존·로그아웃 직전 발행에서 깊은 병합으로 유실 없이 합쳐지며, 실패한 변경은 다음 직접 변경 때 최신값과 합쳐 다시 저장함. 자동 반복 재시도는 하지 않음. 일반 로그아웃 직전에는 진행 중·미저장 필드를 합쳐 도메인 API로 즉시 발행하고 응답을 기다리지 않음. 이 발행은 직렬 큐를 기다리지 않으므로 최종 저장·서버 완료 순서를 보장하지 않으며 계정 결속 검사는 유지함. 설정 상태 UI·재시도 버튼·설정으로 인한 beforeunload 차단은 제공하지 않음. 인증 revision을 내부 요청 메타데이터로 함께 확인해 A→B→A의 이전 응답도 배제함. 비회원 브라우저 저장소 키는 `guest-settings-language`·`timer-volume`·`guest-settings-timer-control-layout`·`guest-settings-timer-control-auto-hide`·`guest-settings-timer-control-hide-delay`이며 직접 변경한 키만 저장하고 회원 설정을 복제하지 않음.

## MP-03 초안과 계정 결속

초안은 테이블별 키 안에 `memberId`·`draftId`를 보존함. `startTranscriptDraft`가 반환한 `TranscriptDraftContext`는 계정·테이블·초안·인증 revision을 결합함. RPC·Soniox·제출 응답은 시작 문맥을 전달해 삭제·교체·계정 변경 뒤의 결과를 무시함. 소유 정보 없는 과거 초안은 자동 승계·제출하지 않음. 서버에 제출된 기록을 폐기하는 API는 추가하지 않음.

STT·기록 제출 API는 선택적인 `expectedMemberId`·`expectedAuthRevision`을 기존 HTTP 경계에 전달함. 실제 기록·제출 훅은 시작 계정을 결속하고 이전 계정의 요청이 새 인증으로 전송·재시도되지 않게 함. 제출 성공 뒤의 초안 정리와 제출 ID 보관도 시작 문맥을 검사함. 일반 종료 후 전사 결과 반영은 유지하고 폐기된 초안은 지연 결과로 재생성하지 않음.

명시적 공유의 토큰 Query는 테이블·계정·인증 revision으로 분리함. 기존 화면 어댑터는 MP-04에서 제거했음. 연결 종료는 해당 테이블의 토큰 키 하위 항목까지 제거함. 토큰 조회 실패는 지역 오류로 처리함. 호출 흐름과 페이지 연결 경계는 [연결 훅의 JSDoc](../../src/page/TimerPage/hooks/useDebateControls.ts)을 따름.

## 완료 화면의 공개 정보

`useGetCompletionInfo`는 투표의 `['VoterPoll', pollId]`·라이브의 `['DebateTableDataForShare', tableId]` 키와 기존 공개 API를 공유함. 최상위 응답 ID와 이름·주제의 타입이 맞는 캐시만 재사용함. 유효한 캐시는 오래되었어도 헤더 표시를 위한 중복 요청을 만들지 않음. 캐시가 없거나 잘못되었으면 양의 안전한 정수 ID일 때만 조회함.

완료 정보의 마운트·포커스·재연결 정책은 진행·참여 화면과 분리함. 유효 캐시가 없을 때의 초기 조회 외 자동 재조회·자동 재시도는 하지 않고 `throwOnError: false`로 지역 오류와 수동 재시도를 제공함. Query의 원본 공개 응답은 유지하고 화면에는 이름·주제만 선택해 반환함. 정보 실패 때문에 완료·종료 안내를 제거하지 않음. 참가자 입력·참여 코드의 추가 저장소나 제출 성공 판정 API는 만들지 않음.
