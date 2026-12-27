# 문제 해결 및 자주 묻는 질문

[English](./troubleshooting.md) · [← README](../README.ko.md)

## IME 입력 중 Enter나 Escape를 눌러도 편집기가 계속 열려 있는 이유는 무엇인가요?

한국어 등 CJK 입력에서 `ImeGuard`는 조합이 진행 중이거나 `event.isComposing`이 참이거나 `event.keyCode === 229`이면 편집기 단축키 처리를 건너뜁니다. 키 이벤트와 마지막 `compositionend`의 타임스탬프 차이가 절댓값으로 50ms 미만일 때도 같은 보호를 적용합니다. Safari에서 조합을 확정하는 키 이벤트의 `isComposing`이 이미 거짓인 경우를 처리하기 위한 동작입니다. 조합과 보호 구간이 끝난 뒤 Ctrl+Enter 또는 Cmd+Enter로 편집을 확정하고 Escape로 취소할 수 있습니다. Enter는 기본적으로 줄바꿈을 입력하며 `overlay.submitOnEnter: true`이면 편집을 확정합니다.

## 모바일 키보드가 textarea를 가리는 이유는 무엇인가요?

기본값인 `overlay.adjustForVirtualKeyboard`를 켜 둡니다. `visualViewport`를 지원하면 편집기는 뷰포트의 크기 변경 및 스크롤 이벤트에 반응해 포커스된 textarea를 8 CSS 픽셀 여백을 둔 가시 영역 쪽으로 세로 이동할 수 있습니다. 이 이동은 textarea에만 적용됩니다. textarea가 사용 가능한 뷰포트보다 높으면 가장자리를 벗어날 수 있습니다.

iOS Safari에서는 textarea의 계산된 `font-size`가 16 CSS 픽셀 미만일 때 포커스하면 페이지가 확대될 수 있습니다. 노드의 초기 `fontSize`를 16 이상으로 지정하고 필요하면 `gesture.minFontSize`를 16으로 설정해 크기를 조절할 때도 하한을 유지합니다. [iOS Safari 포커스 확대](https://danburzo.ro/css-safari-zoom-inputs/)

## 웹 글꼴을 쓰면 텍스트 상자 너비가 어긋나는 이유는 무엇인가요?

웹 글꼴이 로드되는 동안 Canvas가 대체 글꼴로 측정할 수 있습니다. `@font-face` 규칙이 준비되면 표시할 글꼴의 패밀리, 스타일, 크기, 텍스트로 `document.fonts.load('normal 24px "Noto Sans KR"', text)`를 호출하고 완료를 기다립니다. 이후 초기 크기를 측정해 컨트롤러를 생성합니다. 생성자는 전달받은 `width`와 `height`를 사용합니다. [웹 글꼴 예제](./customizing.ko.md#웹-글꼴-로드-기다리기) · [FontFaceSet.load()](https://developer.mozilla.org/en-US/docs/Web/API/FontFaceSet/load)

## React StrictMode에서 훅의 컨트롤러가 null인 이유는 무엇인가요?

React 18/19에서는 훅의 레이아웃 이펙트가 실행되기 전에 Stage와 Layer ref를 모두 채웁니다. 같은 컴포넌트의 레이아웃 이펙트에서 인스턴스를 만든다면 `useEditableText` 호출보다 앞에 선언합니다. StrictMode 개발 환경의 설정 및 정리 과정에서 훅은 연결을 해제한 뒤 다시 연결할 수 있습니다. Stage와 Layer를 정리할 때 두 ref도 비워 다음 설정 단계에서 다시 채울 수 있게 합니다. ref가 비동기로 준비된다면 둘 다 채워진 뒤 렌더링을 예약합니다. [React StrictMode](https://react.dev/reference/react/StrictMode)

## Stage를 확대하거나 HiDPI 화면을 쓸 때 textarea가 어긋나는 이유는 무엇인가요?

캔버스 확대와 이동에는 Konva의 `stage.scale()`과 `stage.position()`을 사용합니다. 오버레이는 조상 변환을 포함한 텍스트의 절대 변환과 Stage 콘텐츠의 뷰포트 사각형, CSS 크기 비율을 조합합니다. 관련 Konva 속성이 바뀌면 오버레이 배치도 갱신됩니다. `computeOverlayTransform()`이 반환하는 `dpr`은 물리 픽셀 작업을 위한 `devicePixelRatio`입니다. CSS 위치에는 반환된 `left`와 `top`을 그대로 사용합니다. [Stage 확대 및 이동 예제](./customizing.ko.md#stage-확대-및-이동-연동)

## 한 Stage에서 편집 가능한 텍스트 노드를 여러 개 관리하려면 어떻게 하나요?

편집 가능한 노드마다 컨트롤러를 하나 만들고 같은 Stage와 그에 연결된 Layer를 전달합니다. 앱에서 활성 컨트롤러를 추적합니다. 노드가 선택되거나 편집을 시작할 때 다른 컨트롤러의 `deselect()`를 호출하면 진행 중인 편집이 확정되고 Transformer가 숨겨집니다. 제스처 핸들러가 독립적이므로 선택된 노드와 제스처 시작 시 두 손가락 중점 아래에 있는 다른 노드가 같은 제스처를 처리할 수 있습니다. 공유 Stage 예제에서는 각 컨트롤러의 핀치와 회전을 끕니다. [여러 노드 관리 예제](./customizing.ko.md#편집-가능한-텍스트-노드-여러-개-관리)

## 크기를 조절한 뒤 캐시된 텍스트가 흐려지는 이유는 무엇인가요?

`node.cache()`는 텍스트를 재사용할 수 있는 캔버스 버퍼에 래스터화합니다. 텍스트 노드를 캐시한다면 `onTransformEnd`에서 `node.clearCache()`를 호출한 뒤 원하는 캐시 옵션으로 `node.cache()`를 다시 호출합니다. 이 콜백은 경계 복귀 트윈을 포함해 크기와 글꼴 크기가 확정된 뒤 실행됩니다. 캐시를 계속 사용한다면 텍스트 편집 후에도 갱신합니다. [Konva 도형 캐싱](https://konvajs.org/docs/performance/Shape_Caching.html)

## 상자 가장자리에서 텍스트가 자동으로 줄바꿈되지 않는 이유는 무엇인가요?

컨트롤러는 `wrap: 'none'`인 Konva 텍스트 노드를 만들고 textarea에는 `wrap="off"`를 설정합니다. 명시적으로 나눈 줄 중 가장 긴 줄로 너비를 측정하고 패딩과 최소 너비를 반영합니다. 줄을 나누려면 줄바꿈 문자(`\n`)를 넣습니다. 편집 중에는 기본적으로 Enter로 줄바꿈합니다. `submitOnEnter`를 켰다면 Shift+Enter를 사용합니다.

[API 레퍼런스](./api.ko.md) · [동작 원리](./behavior.ko.md) · [사용자 정의](./customizing.ko.md)
