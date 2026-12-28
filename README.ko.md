# konva-editable-text

[![npm](https://img.shields.io/npm/v/konva-editable-text?label=npm)](https://www.npmjs.com/package/konva-editable-text)
[![npm downloads](https://img.shields.io/npm/dm/konva-editable-text?label=downloads)](https://www.npmjs.com/package/konva-editable-text)
[![CI](https://img.shields.io/github/actions/workflow/status/BlueHeartsWorkShop/konva-editable-text/ci.yml?branch=main&label=CI)](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/.github/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/LICENSE)
![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-3178C6)
![Zero Runtime Deps](https://img.shields.io/badge/runtime%20dependencies-0-0d9488)
![Konva >=9](https://img.shields.io/badge/Konva-%3E%3D9-0D83CD)

**[라이브 데모](https://blueheartsworkshop.github.io/konva-editable-text/)** · [API 레퍼런스](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/docs/api.ko.md) · [동작 원리](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/docs/behavior.ko.md) · [사용자 정의](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/docs/customizing.ko.md) · [예제 모음](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/docs/examples.ko.md) · [문제 해결](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/docs/troubleshooting.ko.md) · [English](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/README.md)

캔버스 편집기, 주석 도구, 디자인 도구에서 Konva 텍스트를 편집하는 라이브러리입니다. TypeScript 코어는 기존 Stage와 Layer에서 동작하며, React 진입점은 컴포넌트와 훅을 제공합니다.

- **모서리 크기 조절.** `scaleX`와 `scaleY`를 `fontSize`에 반영한 뒤 배율 1에서 텍스트 상자를 다시 측정합니다.
- **인라인 편집.** 회전된 캔버스 텍스트 위치에 네이티브 `<textarea>`를 표시합니다. 텍스트 상자가 커져도 시각적 중심을 유지합니다.
- **네이티브 멀티터치.** 별도 런타임 의존성 없이 Pointer Events로 탭, 더블 탭, 핀치, 회전을 처리합니다.
- **한국어와 CJK 입력.** IME 조합 중에는 편집 단축키를 유예합니다. Safari의 이벤트 순서에 대비한 타임스탬프 처리도 포함합니다.
- **뷰포트 정렬.** 오버레이는 Stage 확대와 이동을 따라갑니다. HiDPI 화면에서는 CSS 픽셀로 배치하고, 가상 키보드가 열리면 `visualViewport` 변화에 맞춰 위치를 조정합니다.
- **저장과 이력.** 버전이 있는 JSON 스냅샷을 저장하고 실행 취소와 다시 실행을 연결할 수 있습니다.

![모서리 핸들과 실시간 JSON 스냅샷이 표시된 회전된 이중 언어 텍스트 상자](https://raw.githubusercontent.com/BlueHeartsWorkShop/konva-editable-text/main/docs/images/demo-overview.png)

텍스트를 편집하거나 모서리를 드래그한 뒤 **Export JSON**으로 현재 상태를 확인할 수 있습니다. [라이브 데모](https://blueheartsworkshop.github.io/konva-editable-text/)

> **개발 상태** — 초기 개발 단계(v0.x)이며 API가 변경될 수 있습니다. 변경 사항은 [CHANGELOG.ko.md](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/CHANGELOG.ko.md)에 기록합니다.

## 구조와 회전 중심 고정

![컨트롤러, Konva 노드, 편집기, 제스처 엔진, 이력의 관계](https://raw.githubusercontent.com/BlueHeartsWorkShop/konva-editable-text/main/docs/images/architecture-flow-ko.svg)

텍스트 크기가 바뀌면 새 좌상단 원점을 계산해 회전된 상자의 시각적 중심을 유지합니다.

![단순 확장과 중심 고정 확장 비교](https://raw.githubusercontent.com/BlueHeartsWorkShop/konva-editable-text/main/docs/images/rotation-center-lock-ko.svg)

회전된 텍스트를 두 번 클릭하거나 두 번 탭하면 캔버스 텍스트 위치에 정렬된 네이티브 `<textarea>`가 열립니다.

![회전된 캔버스 텍스트에 정렬된 네이티브 텍스트 입력창](https://raw.githubusercontent.com/BlueHeartsWorkShop/konva-editable-text/main/docs/images/demo-inline-edit.png)

## 왜 konva-editable-text인가요?

| 기능        | `konva-editable-text`                      | `Konva.Text` + 직접 구현한 `<textarea>` | Fabric.js / tldraw                                        |
| ----------- | ------------------------------------------ | --------------------------------------- | --------------------------------------------------------- |
| 씬 연동     | 기존 Konva Stage와 Layer에서 사용          | 기존 Konva Stage와 Layer에서 사용       | 자체 객체 또는 도형 모델                                  |
| 인라인 편집 | 회전 정렬, 중심 고정, IME 보호             | 오버레이, 레이아웃, IME를 직접 구현     | 편집 가능한 텍스트 기본 제공                              |
| 터치 변형   | 두 손가락으로 크기 조절과 회전             | 제스처 직접 구현                        | 각 프레임워크의 상호작용 모델 사용                        |
| 저장과 이력 | 텍스트별 JSON 스냅샷과 실행 취소·다시 실행 | 저장과 이력 직접 구현                   | Fabric.js는 직렬화 제공, tldraw는 문서 저장소와 이력 제공 |

자동 줄바꿈과 글자별 스타일이 필요하다면 기능별 차이를 확인하세요. [비교 가이드](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/docs/comparison.ko.md)

## 진입점

| 가져오기 경로               | 용도                                                                                                                   |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `konva-editable-text`       | 프레임워크에 독립적인 컨트롤러, 저수준 헬퍼, 타입입니다. Konva 9 이상이 피어 의존성입니다.                             |
| `konva-editable-text/react` | 코어의 모든 공개 API와 `EditableTextCanvas`, `useEditableText`를 제공합니다. 이 진입점에는 React 18 이상이 필요합니다. |

## 빠른 시작

브라우저 프로젝트에 패키지와 피어 의존성인 Konva를 설치합니다. 예제는 이 저장소의 테스트와 같은 메이저 버전인 Konva 9를 사용합니다.

```sh
# npm
npm install konva-editable-text konva@^9

# pnpm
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
# npm
npm install react react-dom

# pnpm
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

## 상호작용과 키보드 단축키

| 입력                           | 기본 동작                                                                                       |
| ------------------------------ | ----------------------------------------------------------------------------------------------- |
| 클릭 / 탭                      | 텍스트를 선택합니다. 빈 캔버스를 누르면 선택이 해제됩니다.                                      |
| 더블 클릭 / 더블 탭            | 인라인 편집을 시작합니다.                                                                       |
| 드래그                         | 텍스트를 선택하고 이동합니다.                                                                   |
| 모서리 드래그                  | 글꼴 크기를 조절하고 텍스트 상자를 다시 측정합니다.                                             |
| 핀치 / 회전                    | 두 손가락으로 텍스트 중심을 기준으로 크기와 각도를 바꿉니다.                                    |
| `Enter` / `Shift+Enter`        | 줄바꿈합니다. `submitOnEnter: true`이면 `Enter`로 편집을 확정하고 `Shift+Enter`로 줄바꿈합니다. |
| `Ctrl+Enter` / `Cmd+Enter`     | 편집을 확정합니다.                                                                              |
| `Escape`                       | 편집을 취소하고 편집 전 상태로 되돌립니다.                                                      |
| 바깥 영역 누르기 / 포커스 해제 | 편집을 확정합니다.                                                                              |

IME 조합 중에는 단축키 처리를 유예합니다. [동작 원리](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/docs/behavior.ko.md#한국어와-cjk-ime)

## 브라우저 및 환경 지원

| 환경                              | 지원 범위                                                                                                                     |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| 데스크톱 Chrome, Safari, Firefox  | Pointer Events를 지원하는 최신 버전이 대상입니다. CI는 Chromium에서 테스트합니다.                                             |
| 모바일 iOS Safari, Android Chrome | 터치 제스처와 한국어·일본어·중국어 IME 조합을 지원하도록 설계했습니다. CI는 Chromium에서 모바일 터치 입력을 에뮬레이션합니다. |
| 피어 의존성                       | Konva 9 이상 필수. React 18 이상은 React 진입점을 사용할 때 필요합니다.                                                       |
| 모듈 형식                         | 두 진입점 모두 ESM, CommonJS, TypeScript 선언 파일을 제공합니다.                                                              |
| 개발 환경                         | Node.js 22 이상과 pnpm.                                                                                                       |

## 문서

| 문서                                                                                                               | 내용                                                        |
| ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------- |
| [API 레퍼런스](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/docs/api.ko.md)                 | 공개 API, 시그니처, 기본값                                  |
| [동작 원리](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/docs/behavior.ko.md)               | 기하 계산, 제스처, IME, 오버레이 배치                       |
| [사용자 정의](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/docs/customizing.ko.md)          | 스타일링, React 연동, 저장, 이력                            |
| [예제 모음](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/docs/examples.ko.md)               | Vanilla Konva, React, 저장, 사용자 정의                     |
| [문제 해결 및 FAQ](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/docs/troubleshooting.ko.md) | 키 입력, 오버레이 위치, 모바일 제스처                       |
| [비교](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/docs/comparison.ko.md)                  | 직접 구현한 textarea, Hammer.js, Fabric.js, tldraw와의 차이 |
| [성능](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/docs/performance.ko.md)                 | 측정, 배율 정규화, 포인터와 오버레이 비용, 이력 상한        |
| [릴리스](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/docs/releasing.ko.md)                 | 버전 갱신, 패키지 확인, 배포                                |
| [변경 이력](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/CHANGELOG.ko.md)                   | 버전별 변경 사항                                            |
| [기여](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/CONTRIBUTING.md)                        | 개발 환경 설정, 검사 명령, 변경 제출                        |
| [보안](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/SECURITY.md)                            | 취약점 신고 절차                                            |

## 개발

Node.js 22 이상과 pnpm을 사용합니다. 잠금 파일에 맞춰 의존성을 설치하고 브라우저 테스트용 Chromium을 준비합니다. [CI 워크플로](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/.github/workflows/ci.yml)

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
| `pnpm check:release`  | 버전, 두 변경 이력, 문서의 저장소 링크 검사                          |
| `pnpm test:e2e`       | 데스크톱 및 터치 Chromium에서 Playwright 실행                        |
| `pnpm dev`            | 대화형 데모를 로컬에서 실행                                          |
| `pnpm build:demo`     | 정적 데모를 `dist-demo`에 빌드                                       |
| `pnpm docs:media`     | Playwright Chromium으로 데모 스크린샷 생성                           |

문제를 제보할 때는 브라우저와 패키지 버전, 최소 재현 예제를 함께 남겨 주세요. [GitHub Issues](https://github.com/BlueHeartsWorkShop/konva-editable-text/issues)


## 엔지니어링 노트

설계 배경과 핵심 아키텍처 트레이드오프는 기술 블로그에서 자세히 다룹니다:

- [캔버스 위에서 한글을 치면 왜 자꾸 글자가 꼬일까](https://blueheartsworkshop.github.io/notes/konva-editable-text-ime.html)

## 라이선스

[MIT](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/LICENSE) © 2026 konva-editable-text contributors
