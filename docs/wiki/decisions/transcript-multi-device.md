# 멀티 디바이스 속기록 결정 기록

현행 정책은 [속기록 설계 - 멀티 디바이스 기반](../feature/transcript-multi-device.md)에서 관리하며, 결정 기록의 작성·상태 관리는 [위키 유지보수 기준](../maintenance.md#결정-기록을-남기는-조건)을 따름.

### TRANSCRIPT-MULTI-DEVICE-DEC-001 — V2 분리와 턴별 후보 선택 방식

- 결정일: 2026-11-12, 상태: 승인임. 작업: BE 구현 [debate-timer-be PR #330](https://github.com/debate-timer/debate-timer-be/pull/330), 설계 문서 [PR #566](https://github.com/debate-timer/debate-timer-fe/pull/566)임.
- 승인 근거: 계획 대화에서 사용자가 청중 기기 녹음 수집과 턴별 최고 품질 선택을 요청하고, 아래 세 선택지를 고른 뒤 계획의 구현을 요청했음.
- 이 승인은 FE 구현·서버 운영 배포의 증거가 아님.

| 결정 | 이유·한계 | 현행 정책 |
| --- | --- | --- |
| 기존 속기 코드를 수정하지 않고 V2 API·서비스·테이블로 분리함 | 이후 V1·V2 중 하나로 전환할 수 있도록 함께 걷어낼 수 있어야 함. [DEC-005](#transcript-multi-device-dec-005--속기-방식을-다기기-녹음으로-통일)에서 V2로 전환하고 V1을 걷어냄 | [목적과 제공 기능](../feature/transcript-multi-device.md#목적과-제공-기능) |
| 품질은 기기가 계산한 Web Audio 지표를 서버가 범위·크기 검증한 뒤 점수화함 | 서버 ffmpeg 분석은 1GB 인스턴스의 CPU·메모리 부담과 인프라 변경이 크고, 모든 후보 전사 후 비교는 비용이 기기 수만큼 늘어남. 지표 조작 가능성은 받아들임 | [후보 선택](../feature/transcript-multi-device.md#후보-선택) |
| 청중은 세션 참가 코드로 기기 토큰을 받아 업로드함 | `roomId`만으로 참가하면 추측 가능한 테이블 ID로 누구나 올릴 수 있음 | [녹음 세션과 권한](../feature/transcript-multi-device.md#녹음-세션과-권한) |
| 종료 후 서버가 턴 전사 결과로 속기록을 만들고 FE는 상태를 폴링함 | FE가 결과를 모아 기존 생성 API로 제출하는 방식보다 FE 로직이 단순함 | [기본 동작](../feature/transcript-multi-device.md#기본-동작) |

### TRANSCRIPT-MULTI-DEVICE-DEC-002 — FE 진입점과 청중 참여 방식

- 결정일: 2026-11-15, 상태: 승인임. 작업: FE [PR #578](https://github.com/debate-timer/debate-timer-fe/pull/578)(공통)과 develop 화면 연결 PR(#577)임.
- 승인 근거: FE 작업 계획 대화에서 사용자가 아래 선택지를 고른 뒤 계획 승인과 구현을 요청했음. 상대 팀 작전 대화 녹음 위험은 같은 날 대응안(발언 팀 기기 제한 등)을 검토한 뒤 현재 정책을 유지하기로 했음.

| 결정 | 이유·한계 | 현행 정책 |
| --- | --- | --- |
| 속기 방식 선택에 "Soniox 다기기 녹음"을 세 번째 옵션으로 추가하고 플래그 회원에게만 보임 | V1 RPC·Soniox와 나란히 두어 비교·전환이 쉬움. 플래그가 있을 때 Soniox를 V2로 바꾸는 안은 V1과 비교하기 어려움. **대체:** 방식 선택은 [DEC-005](#transcript-multi-device-dec-005--속기-방식을-다기기-녹음으로-통일)에서 제거함 | [진입점과 청중 참여](../feature/transcript-multi-device.md#진입점과-청중-참여) |
| 중도 입장·재연결 청중은 시작 이벤트를 직접 받은 구간부터 녹음함 | FE만으로 중복 전사를 막음. 동기화 응답에 시작 version을 싣는 안은 소켓·BE 계약 변경이 필요함. 입장 직후 진행 중인 구간은 그 기기 녹음이 빠짐 | [턴 키와 시간 기준](../feature/transcript-multi-device.md#턴-키와-시간-기준) |
| 청중 녹음은 기본 고지·동의 후 시작하고 거절하면 보기만 계속함 | 문구 확정 전에도 녹음 사실을 알리고 동의를 받음. 문구는 번역 키로 두고 교체함 | [진입점과 청중 참여](../feature/transcript-multi-device.md#진입점과-청중-참여) |

### TRANSCRIPT-MULTI-DEVICE-DEC-003 — 공유 채널로 녹음 참가 정보 전파

- 결정일: 2026-11-15, 상태: 승인임. 작업: FE [PR #582](https://github.com/debate-timer/debate-timer-fe/pull/582)(이슈 #581), BE [PR #334](https://github.com/debate-timer/debate-timer-be/pull/334)임.
- 승인 근거: 계획 대화에서 사용자가 "공유 → 다기기 녹음" 순서일 때 이미 열린 공유 화면에서도 바로 녹음할 수 있게 웹소켓 이벤트를 추가하자고 요청하고, 참가 코드 전파와 신호만 전파하는 안을 비교한 뒤 참가 코드 전파와 동기화마다 재전송을 선택했음.

| 결정 | 이유·한계 | 현행 정책 |
| --- | --- | --- |
| 사회자가 `RECORDING_OPENED`로 참가 정보(sessionKey·joinCode)를 공유 채널에 보냄 | 링크를 다시 나눠주지 않아도 기존 청중이 바로 참여함. 청중 채널은 roomId만 알면 구독할 수 있어 참가 코드의 "링크를 받은 사람만" 보호가 약해짐. 정원 8대·동의 절차는 유지 | [진입점과 청중 참여](../feature/transcript-multi-device.md#진입점과-청중-참여) |
| 상태 동기화에 응답할 때마다 참가 정보를 다시 보냄 | 녹음을 켠 뒤 들어오거나 재연결한 청중도 받음 | [진입점과 청중 참여](../feature/transcript-multi-device.md#진입점과-청중-참여) |

### TRANSCRIPT-MULTI-DEVICE-DEC-004 — 기기 토큰 무효를 재참가로 복구

- 결정일: 2026-11-15, 상태: 승인임. 작업: BE [debate-timer-be PR #330](https://github.com/debate-timer/debate-timer-be/pull/330) 리뷰 반영, FE #577 후속 PR임.
- 승인 근거: PR #330 리뷰(녹음 중 업로드 간격만으로 기기를 지우는 문제)와 무중단 배포 스크립트 검토 대화에서, 사용자가 이 문제를 기기의 재참가·재업로드로 반영하도록 요청했음.
- 이 승인은 서버 운영 배포의 증거가 아님.

| 결정 | 이유·한계 | 현행 정책 |
| --- | --- | --- |
| 업로드가 `403 INVALID_RECORDING_DEVICE`면 사회자는 `host-device`, 청중은 참가 코드로 다시 참가해 같은 턴을 한 번만 다시 올림. 녹음 중 생존 신호로 토큰을 유지하는 방식은 쓰지 않음 | 10분 무활동 정리, 서버 재시작, 무중단 배포의 nginx 전환은 모두 서버가 기기 토큰을 잃는 같은 상황이라 한 경로로 복구함. 기기 목록을 DB로 옮기거나 생존 신호 API를 추가하는 비용을 피함. 지워진 기기는 턴 마감 판단에서 빠져 늦게 다시 올린 녹음이 버려질 수 있고, 이전 앱이 모으던 마감 전 턴의 후보는 잃음 | [기기 토큰 무효와 재참가](../feature/transcript-multi-device.md#기기-토큰-무효와-재참가) |

### TRANSCRIPT-MULTI-DEVICE-DEC-005 — 속기 방식을 다기기 녹음으로 통일

- 결정일: 2026-12-20, 상태: 승인임. 작업: FE [PR #650](https://github.com/debate-timer/debate-timer-fe/pull/650)(이슈 #649), BE [PR #361](https://github.com/debate-timer/debate-timer-be/pull/361)(이슈 #360)임.
- 승인 근거: 사용자가 속기록 STT에서 구글 STT(크롬 실시간 인식)와 단일 기기 Soniox를 제외하고 V2 다기기 녹음으로 통일하도록 요청했음. `TRANSCRIPT` 피쳐 플래그는 프론트에서 유지하고, 다기기 녹음 전용 플래그는 지우도록 지정했음.
- 대체 관계: [DEC-002](#transcript-multi-device-dec-002--fe-진입점과-청중-참여-방식)의 방식 선택지 항목과 [DEBATE-CONTROLS-DEC-002](debate-controls.md#debate-controls-dec-002--종료한-기록의-앱-수명-제출) 전체를 대체함.

| 결정 | 이유·한계 | 현행 정책 |
| --- | --- | --- |
| 토론 메뉴의 음성 인식 방식 선택을 없애고 속기는 항상 다기기 녹음으로 시작함. RPC·단일 기기 Soniox 훅, `POST /api/stt/soniox`, 기록 초안·앱 수명 제출기, `POST /api/transcripts/{tableId}`를 FE·BE에서 제거함 | 청중이 없으면 사회자 기기만 후보가 되므로 단일 기기 Soniox의 역할을 대신함. 크롬 실시간 인식은 크롬에서만 동작하고 서버가 오디오를 보관하지 않음. 녹음을 지원하지 않는 브라우저는 속기를 쓸 수 없음 | [진입점과 청중 참여](../feature/transcript-multi-device.md#진입점과-청중-참여) |
| 속기 진입과 다기기 녹음 사회자 API는 `TRANSCRIPT` 플래그만 확인함. `MULTI_DEVICE_RECORDING` 플래그는 FE 타입·BE enum에서 지우고 부여된 행은 마이그레이션으로 삭제함 | 사용자가 `TRANSCRIPT`만 있어도 속기를 쓸 수 있게 하고, 쓰이지 않는 `MULTI_DEVICE_RECORDING` 플래그는 지우도록 요청함. 기존 `TRANSCRIPT` 회원이 따로 플래그를 받지 않아도 새 기록을 만듦 | [토론 메뉴와 진행 수명](../feature/debate-controls.md#기능별-정책) |
| 이전 속기록의 STT 모드 값(`RPC`·`SONIOX`)과 조회 표시는 유지함 | 이미 만든 기록을 그대로 보여 줌. 새 기록은 모두 `SONIOX`임 | [목적과 제공 기능](../feature/transcript-multi-device.md#목적과-제공-기능) |
