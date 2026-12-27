# konva-editable-text

[![npm](https://img.shields.io/npm/v/konva-editable-text?label=npm)](https://www.npmjs.com/package/konva-editable-text)
[![CI](https://img.shields.io/github/actions/workflow/status/BlueHeartsWorkShop/konva-editable-text/ci.yml?branch=main&label=CI)](https://github.com/BlueHeartsWorkShop/konva-editable-text/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](./LICENSE)
![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-3178C6)
![Zero Runtime Deps](https://img.shields.io/badge/runtime%20dependencies-0-0d9488)
![Konva >=9](https://img.shields.io/badge/Konva-%3E%3D9-0D83CD)

[English](./README.md)

캔버스 편집기, 주석 도구, 디자인 도구에서 Konva 텍스트를 편집하는 라이브러리입니다. TypeScript 코어는 기존 Stage와 Layer에서 동작하며, React 진입점은 컴포넌트와 훅을 제공합니다.

- **모서리 크기 조절.** `scaleX`와 `scaleY`를 `fontSize`에 반영한 뒤 배율 1에서 텍스트 상자를 다시 측정합니다.
- **인라인 편집.** 회전된 캔버스 텍스트 위치에 네이티브 `<textarea>`를 표시합니다. 텍스트 상자가 커져도 시각적 중심을 유지합니다.
- **네이티브 멀티터치.** 별도 런타임 의존성 없이 Pointer Events로 탭, 더블 탭, 핀치, 회전을 처리합니다.
- **한국어와 CJK 입력.** IME 조합 중에는 편집 단축키를 유예합니다. Safari의 이벤트 순서에 대비한 타임스탬프 처리도 포함합니다.
- **뷰포트 정렬.** 오버레이는 Stage 확대와 이동을 따라갑니다. HiDPI 화면에서는 CSS 픽셀로 배치하고, 가상 키보드가 열리면 `visualViewport` 변화에 맞춰 위치를 조정합니다.
- **저장과 이력.** 버전이 있는 JSON 스냅샷을 저장하고 실행 취소와 다시 실행을 연결할 수 있습니다.

![코어 구조](./docs/images/architecture-flow-ko.svg)

회전된 텍스트의 크기를 바꾸거나 입력해도 시각적 중심은 그대로 유지됩니다.

![단순 확장과 중심 고정 확장 비교](./docs/images/rotation-center-lock-ko.svg)

## 진입점

| 가져오기 경로               | 용도                                                                                                                   |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `konva-editable-text`       | 프레임워크에 독립적인 컨트롤러, 저수준 헬퍼, 타입입니다. Konva 9 이상이 피어 의존성입니다.                             |
| `konva-editable-text/react` | 코어의 모든 공개 API와 `EditableTextCanvas`, `useEditableText`를 제공합니다. 이 진입점에는 React 18 이상이 필요합니다. |

## 빠른 시작

브라우저 프로젝트에 패키지와 피어 의존성인 Konva를 설치합니다. 예제는 이 저장소의 테스트와 같은 메이저 버전인 Konva 9를 사용합니다.

```sh
pnpm add konva-editable-text konva@^9
```

### Vanilla Konva

Vite 프로젝트의 `index.html`에 붙여 넣습니다. 텍스트를 더블 클릭하거나 두 번 탭하면 편집할 수 있습니다. 모서리를 드래그하면 크기가 바뀝니다.

```html
<div id="stage"></div>
<script type="module">
  import Konva from 'konva';
  import { DEFAULT_TEXT_SNAPSHOT, EditableTextController } from 'konva-editable-text';

  const stage = new Konva.Stage({ container: 'stage', width: 640, height: 360 });
  const layer = new Konva.Layer();
  stage.add(layer);

  const editor = new EditableTextController(stage, layer, {
    ...DEFAULT_TEXT_SNAPSHOT,
    text: 'Double-click or double-tap · 두 번 눌러 편집',
    x: 48,
    y: 96,
    width: 540,
    height: 56,
    fontSize: 24,
    rotation: -8,
  });

  editor.select();

  // 이 화면을 제거할 때 editor.destroy()에 이어 stage.destroy()를 호출합니다.
</script>
```

### React

Vite React 프로젝트에 필요한 React 패키지를 추가합니다. 예제를 `src/App.jsx`로 저장합니다. 컴포넌트에서 Stage를 관리하려면 `ManagedCanvas`를 렌더링하고, 직접 만든 Stage와 편집 도구 모음을 사용하려면 기본 내보내기를 사용합니다.

```sh
pnpm add react react-dom
```

```jsx
import { useLayoutEffect, useRef } from 'react';
import Konva from 'konva';
import { DEFAULT_TEXT_SNAPSHOT, EditableTextCanvas, useEditableText } from 'konva-editable-text/react';

const options = {
  ...DEFAULT_TEXT_SNAPSHOT,
  text: 'Double-click or double-tap · 두 번 눌러 편집',
  x: 48,
  y: 96,
  width: 540,
  height: 56,
  fontSize: 24,
};

export function ManagedCanvas() {
  return <EditableTextCanvas width={640} height={360} options={options} />;
}

export default function CustomCanvas() {
  const container = useRef(null);
  const stage = useRef(null);
  const layer = useRef(null);

  useLayoutEffect(() => {
    stage.current = new Konva.Stage({ container: container.current, width: 640, height: 360 });
    layer.current = new Konva.Layer();
    stage.current.add(layer.current);
  }, []);

  const editor = useEditableText(stage, layer, options);

  useLayoutEffect(
    () => () => {
      stage.current?.destroy();
      stage.current = null;
      layer.current = null;
    },
    [],
  );

  return (
    <>
      <button type="button" disabled={!editor.controller} onClick={editor.startEditing}>
        편집
      </button>
      <button type="button" disabled={!editor.canUndo} onClick={editor.undo}>
        실행 취소
      </button>
      <button type="button" disabled={!editor.canRedo} onClick={editor.redo}>
        다시 실행
      </button>
      <div ref={container} />
    </>
  );
}
```

## 문서

| 문서                                    | 내용                                                              |
| --------------------------------------- | ----------------------------------------------------------------- |
| [API 레퍼런스](./docs/api.ko.md)        | 공개 API, 시그니처, 기본값                                        |
| [동작 원리](./docs/behavior.ko.md)      | 기하 계산, 제스처, IME, 오버레이 배치                             |
| [사용자 정의](./docs/customizing.ko.md) | 스타일링, React 연동, 저장, 이력                                  |
| [비교](./docs/comparison.ko.md)         | 직접 만든 textarea, Hammer.js, Fabric.js, tldraw와의 트레이드오프 |
| [성능](./docs/performance.ko.md)        | 측정, 배율 정규화, 포인터와 오버레이 비용, 이력 상한              |
| [릴리스](./docs/releasing.ko.md)        | 버전 갱신, 패키지 확인, 배포                                      |
| [변경 이력](./CHANGELOG.ko.md)          | 버전별 변경 사항                                                  |

## 개발

Node.js 22 이상과 pnpm을 사용합니다. 잠금 파일에 맞춰 의존성을 설치하고 브라우저 테스트용 Chromium을 준비합니다. [CI 워크플로](./.github/workflows/ci.yml)

```sh
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
```

| 명령                  | 용도                                                                 |
| --------------------- | -------------------------------------------------------------------- |
| `pnpm lint`           | Biome으로 형식, import, lint 규칙 검사                               |
| `pnpm format`         | Biome 형식 정리와 안전한 수정 적용                                   |
| `pnpm typecheck`      | 엄격한 TypeScript 타입 검사                                          |
| `pnpm test`           | Vitest 단위 테스트 실행                                              |
| `pnpm test:coverage`  | V8 커버리지와 함께 단위 테스트 실행                                  |
| `pnpm build`          | ESM, CommonJS, TypeScript 선언 파일 빌드                             |
| `pnpm check:packages` | publint, attw, 소스 맵 검사로 tarball 확인. 먼저 `pnpm build`를 실행 |
| `pnpm check:release`  | 버전, 두 변경 이력, 문서의 상대 링크 검사                            |
| `pnpm test:e2e`       | 데스크톱 및 터치 Chromium에서 Playwright 실행                        |
| `pnpm dev`            | 대화형 데모를 로컬에서 실행                                          |
| `pnpm build:demo`     | 정적 데모를 `dist-demo`에 빌드                                       |

## 라이선스

[MIT](./LICENSE) © 2026 konva-editable-text contributors
