# React와 UI 컨벤션

## 컴포넌트와 Props

주 컴포넌트는 PascalCase 함수 선언문과 default export로 작성함. Props 객체는
같은 파일의 `interface {ComponentName}Props`로 선언하고, 함수 매개변수가 아니라
본문에서 구조분해함. HTML 요소를 감싼 공용 UI는 해당 HTML attribute interface를
확장해 나머지 props를 전달함. 단순 컨테이너의 children은 `PropsWithChildren`,
명시적 계약이 필요하면 `ReactNode`를 사용함. 근거는
`src/components/ClearableInput/ClearableInput.tsx`,
`src/components/DialogModal/DialogModal.tsx`,
`src/layout/defaultLayout/DefaultLayout.tsx`에 있음.

콜백 prop은 `on*`, 컴포넌트 내부 이벤트 처리 함수는 `handle*`로 명명함. 값과
변경 콜백을 받는 입력 컴포넌트는 controlled 방식으로 작성함. 큰 레이아웃은 합성
가능한 컴포넌트로 조립함. 로딩·오류·데이터 부재·유형별 UI는 상단 분기 또는 전용
렌더 함수로 분리함.

## 훅과 효과

사용자 훅은 `use{Feature}`로 명명하고 주 훅을 default export함. 여러 화면에서
쓰는 훅은 `src/hooks/`, 화면 전용 훅은 해당 `src/page/**/hooks/`에 둠. 선택
동작이 늘어나는 훅은 기본값 `{}`인 options 객체와 내부 기본값을 사용함.
조회·구독의 조건부 실행은 `enabled`로 제어함.

DOM 이벤트와 timer를 등록한 effect는 cleanup 또는 종료 조건에서 해제함. 이전
상태에 의존하는 변경은 함수형 setter를 사용함. effect 의존성·자식 props·외부
listener에 전달할 제어 함수는 `useCallback`으로 안정화함. `useLayoutEffect`는 DOM 측정·전체 화면처럼
paint 전에 동기화해야 하는 작업에 한정함. 근거는
`src/hooks/useDocumentVisibility.ts`, `src/hooks/useModal.tsx`,
`src/hooks/useFullscreen.ts`에 있음.

effect가 등록한 이벤트에서 최신 콜백을 읽되 콜백 변경으로 재구독할 필요가 없으면
`useEffectEvent`를 사용함. Effect Event는 정의한 컴포넌트·훅의 effect와 그 내부
이벤트에서만 호출하며 반환하거나 다른 훅·컴포넌트에 전달하지 않음. effect 의존성에
넣거나 실제 재구독 조건을 숨기는 데 사용하지 않음. 클릭 핸들러·외부 호출 API처럼
effect 밖에서도 호출해야 하는 콜백은 기존 함수·`useCallback`·Ref 방식을 유지함.
근거는 `src/hooks/useDocumentVisibility.ts`임. Hooks 검사는 `eslint.config.js`의
`rules-of-hooks`·`exhaustive-deps`가 소유하며 Compiler 규칙은 별도 도입함.

## 스타일과 접근성

새 UI는 기존 UI의 재사용 가능성을 먼저 확인하고,
[공통 디자인](design.md)에서 시각 역할·필요한 변형을 선택함. 구현 시 실제 CSS
정의와 사용처를 대조하고, 관련 상태·긴 번역 문구·화면 조건에서 결과를 확인함.
UI 책임과 재사용 범위는 [구조와 UI](../architecture/structure-and-ui.md),
검증 절차는 [테스트·Storybook](testing-and-storybook.md)을 따름.

Tailwind utility와 제한된 공통 CSS를 사용함. `className` 문자열이 100자를
초과하면 `UPPER_SNAKE_CASE` 상수로 분리함. `DT*` 아이콘은 해당 아이콘 컴포넌트
파일에서 직접 import함. 다른 아이콘의 export 방식은 규정하지 않음.

Tailwind CSS 4 설정은 `src/index.css`가 소유함. 공통 Vite 설정의
`@tailwindcss/vite` 플러그인이 앱과 Storybook에 한 번씩 적용됨. 클래스 탐색은
`source(none)`과 `@source './'`로 `src`에 한정함. 색상·글꼴·글자 크기·그림자·
애니메이션은 `@theme`, 배경 이미지는 `@utility`로 등록함. `@apply`에는 등록된
utility를 사용하며 일반 CSS 선택자를 참조하지 않음. 기존 `.button`·글자 스타일
선택자는 우선순위를 유지하기 위해 계층 밖에 둠. 기본 문단 줄바꿈은 `base` 계층에 두어
`base` 계층에 두어 `truncate`·`whitespace-*` utility가 우선하도록 함.

화면 조건은 `md` 768px 이상, `lg` 1280px 이상임. `xl`은 너비 1600px 이상이면서
높이 1024px 이상, `short`는 높이 500px 이하인 사용자 정의 variant임. 기본
breakpoint는 초기화하며 `sm` 등 다른 화면 조건을 자동으로 추가하지 않음.
기본 팔레트는 별도 재정의 없이 Tailwind CSS 4의 내장값을 사용함. 브랜드·진영색과 기존 UI가 소비하는 `default-*`·`semantic-*` 사용자 정의 색상은 `src/index.css`에 남아 있음. 색상의 의미별 사용 기준은 [공통 디자인](design.md#색상과-강조)이 소유하며, 기존 사용자 정의 색상을 전환할 때는 사용처를 함께 확인함. 새 글자 역할은 [역할별 타이포그래피](design.md#타이포그래피)의 `text-ui-*`를 사용하며, 기존의 크기 전용 글자 스타일 선택자와 구분함. 사양과 소스의 동기화는 [사용과 사양 동기화](design.md#사용과-사양-동기화)를 따름.

클래스 정렬은 `.prettierrc`의 `prettier-plugin-tailwindcss`가 담당함.
`tailwindStylesheet`는 `./src/index.css`, `tailwindFunctions`는 `['clsx']`임.
지원 브라우저는 Safari 16.4+, Chrome 111+, Firefox 128+임. 공용
[`vite.config.ts`](../../vite.config.ts)의 `build.target`에 `chrome111`,
`safari16.4`, `firefox128`을 명시하며 Storybook도 이 대상을 전달받음. Vite의
기본값 변경으로 지원 범위를 축소하지 않음. `hover`는 기본 입력
장치가 hover를 지원할 때만 적용되므로 터치 동작을 hover에 의존하지 않음.

사용자 클릭 동작에는 `<button>`·`<a>` 같은 시맨틱 요소를 사용함. **모든 버튼에
번역된 `aria-label`을 부여함.** `title`은 보조 설명으로만 사용함.
펼침·선택·토글·검증 상태는 해당하는 `aria-expanded`, `aria-selected`,
`aria-pressed`, `aria-invalid`로 노출함. 근거는
`src/components/DropdownMenu/DropdownMenu.tsx`,
`src/layout/components/header/LanguageSelector.tsx`,
`src/components/ClearableInput/ClearableInput.tsx`에 있음.

### 포인터와 입력 경로

모든 상호작용 UI는 마우스(호버 가능 포인터), 터치(호버 불가 포인터), 키보드 세 입력 경로를 명시적으로 고려함.

- 호버에만 의존해 노출하는 필수 조작·메뉴·도구·안내를 만들지 않음. 호버로 표시하는 UI에는 터치 환경의 동등한 진입·해제 경로(롱프레스, 탭 토글, 스와이프, 상시 노출 등)를 함께 정의함.
- JS로 포인터 진입·이탈 상태를 관리할 때는 `onMouseEnter`·`onMouseLeave` 대신 `PointerEvent.pointerType`(`'mouse'`·`'touch'`·`'pen'`)을 구분해 처리함으로써 터치 탭 뒤 호버 상태가 고착되는 현상을 방지함.
- 터치 롱프레스로 보조 안내를 띄울 때는 이동 임계값 초과·스크롤·`pointercancel` 시 예약을 취소하고, 롱프레스가 발동한 직후 손을 뗄 때 대상 요소의 `click`이 의도치 않게 실행되지 않도록 클릭을 억제하며, 브라우저 기본 컨텍스트 메뉴·텍스트 선택과의 충돌을 방지함.
- 드래그·제스처 영역에는 의도에 맞는 `touch-action`을 명시함. 호버·포커스로 열린 보조 안내는 `Escape`로 즉시 닫을 수 있게 제공하며, 요소의 접근 가능한 이름과 중복되는 안내는 스크린 리더 중복 낭독을 방지함.

## 사용자 문구

공용 버튼의 반복되는 크기·형태는 제공된 API를 우선 사용함. 같은 높이·패딩·글자 크기 덮어쓰기가 여러 호출자에 반복되면 공용 변형으로 정리하며, 화면은 너비·배치와 동작을 소유함. 아이콘 전용 버튼에는 번역된 접근 가능한 이름을 제공하고 장식 아이콘은 `aria-hidden`으로 숨김. 입력 오류 설명은 호출자의 `aria-describedby`와 병합하며 긴 설명·카운터가 주변 입력과 겹치지 않도록 공간을 확보함. 스타일 변경은 실제 생성 스타일과 주변 UI 조합에서 확인함.

제품 UI, 접근성 문구, 사용자에게 보이는 오류 문구는 `useTranslation()`의 `t()`를
거침. Story의 예시 문구와 개발 로그에는 강제하지 않음. 번역 파일과 URL 언어
동기화는 [앱·라우팅·국제화](../architecture/app-routing-i18n.md)가 소유함. 기존
코드의 하드코딩 문구나 버튼 이름 누락은 새 코드의 예외가 아님.
