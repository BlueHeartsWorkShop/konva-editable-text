# 사용자 정의

[English](./customizing.md) · [← README](../README.ko.md)

## textarea 스타일 변경

`overlay.className`을 전달하고 Stage 문서의 body에 닿는 스타일시트를 사용합니다. CSS Modules를 사용한다면 변환된 클래스 문자열을 전달합니다. 편집기는 캔버스 텍스트에 맞추어 배치, 글꼴, 패딩, 색, 회전을 인라인 스타일로 적용합니다. 캔버스와 textarea의 글꼴을 함께 바꾸려면 스냅샷의 텍스트 스타일을 사용합니다. 캐럿, 포커스 링, 자리표시자는 크기 계산에 영향을 주지 않는 CSS 속성으로 꾸밀 수 있습니다.

```css
.canvas-text-input {
  caret-color: #2563eb;
}

.canvas-text-input:focus-visible {
  box-shadow: 0 0 0 3px rgb(37 99 235 / 30%);
}

.canvas-text-input::placeholder {
  color: #475569;
}
```

## Transformer와 경계 설정

기존 Stage와 Layer로 컨트롤러를 만듭니다. 생성할 때 편집기, 경계, 제스처 옵션을 전달하고 공개 Transformer 인스턴스에서 스타일을 설정합니다. 예제는 기본 모서리 앵커를 사용해 비례 크기 조절을 유지하고, 가능한 경우 회전된 경계 상자가 각 축에서 60% 이상 보이도록 설정합니다.

```js
import { DEFAULT_TEXT_SNAPSHOT, EditableTextController } from 'konva-editable-text';

const editor = new EditableTextController(stage, layer, {
  ...DEFAULT_TEXT_SNAPSHOT,
  text: 'Editable text · 편집 가능한 텍스트',
  x: 60,
  y: 60,
  width: 360,
  height: 42,
  fontSize: 22,
  overlay: {
    className: 'canvas-text-input',
    placeholder: '텍스트를 입력하세요',
    zIndex: 1200,
  },
  bounds: {
    padding: 16,
    minVisibleRatio: 0.6,
    animate: true,
    duration: 0.15,
  },
  gesture: { minFontSize: 12, maxFontSize: 96 },
});

editor.transformer.enabledAnchors(['top-left', 'top-right', 'bottom-left', 'bottom-right']);
editor.transformer.anchorSize(10);
editor.transformer.anchorCornerRadius(3);
editor.transformer.anchorStroke('#2563eb');
```

`animate: false`를 지정하면 경계를 즉시 보정합니다. 경계 보정은 드래그나 변형이 끝날 때 적용됩니다. 인라인 편집 중 크기가 바뀌면 `overlay.keepCenterOnResize` 설정을 따르며, 기본값은 경계 근처에서도 중심을 유지합니다. `gesture.minFontSize`와 `gesture.maxFontSize`는 Transformer 크기 조절과 핀치 양쪽의 글꼴 크기를 제한합니다.

## React 연동

| 연동 방식            | 용도                                                                                                                                                                                                                            |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `EditableTextCanvas` | 컴포넌트가 Stage와 Layer를 관리합니다. 초기 스냅샷과 동작은 `options`로 전달하고, 편집 상태는 `onHistoryChange` 같은 콜백으로 받습니다. 호스트 스타일은 div props로 전달합니다.                                                 |
| `useEditableText`    | 호출자가 소유한 Stage와 Layer ref에 연결합니다. 반환된 스냅샷, 편집·선택 상태, 이력 상태, 액션으로 도구 모음을 렌더링하거나 다른 캔버스 기능과 연동합니다. README 예제처럼 훅의 레이아웃 이펙트가 실행되기 전에 ref를 채웁니다. |

훅을 사용하는 컴포넌트에서 Stage와 Layer의 생명주기를 관리합니다. ref만 바꾸면 React 렌더링이 예약되지 않습니다. Stage나 Layer가 비동기로 준비된다면 ref 두 개가 모두 채워진 뒤 다시 렌더링하도록 구성합니다. 콜백 변경은 렌더링 시 반영됩니다. 같은 Stage와 Layer에서 새 문서를 열 때는 `loadSnapshot`을 호출합니다. 동작 옵션을 다시 초기화하려면 연결 컴포넌트를 다시 마운트합니다.

[React 빠른 시작](../README.ko.md#react) · [API 레퍼런스](./api.ko.md)

## JSON 저장과 복원

버전이 있는 스냅샷을 문서로 저장합니다. 예제는 활성 편집을 확정한 뒤 저장하고, 저장 값을 복원할 때 실행 취소할 수 있도록 이력에 기록합니다.

```js
import { deserializeEditableText } from 'konva-editable-text';

const key = 'canvas:caption';

function save() {
  editor.stopEditing();
  localStorage.setItem(key, editor.toJSON());
}

function restore() {
  const json = localStorage.getItem(key);
  if (json !== null) editor.fromJSON(json);
}

// 저장된 문서를 새 이력의 시작점으로 열 때 사용합니다.
const initial = deserializeEditableText(localStorage.getItem(key));
// 새 컨트롤러를 만들 때 initial을 options 인수로 전달합니다.
```

스냅샷에는 텍스트, 크기, 위치, 지원되는 글꼴 속성과 회전값이 들어 있습니다. Stage 설정과 앱 상태는 따로 저장합니다. 데이터가 잘못되거나 지원하지 않는 버전이면 역직렬화 결과는 기본값입니다. 새 문서를 열 때는 저장한 스냅샷으로 초기화합니다. 이력에 추가하지 않고 상태를 적용하려면 `loadSnapshot(snapshot, false)`를 사용합니다. 이 플래그는 기존 이력 스택을 초기화하지 않습니다.

## 실행 취소와 다시 실행 도구 모음

ID가 각각 `undo`, `redo`인 버튼을 추가합니다. 컨트롤러 알림을 구독해 편집하거나 이력을 이동할 때 버튼의 비활성 상태도 갱신합니다.

```js
const undo = document.querySelector('#undo');
const redo = document.querySelector('#redo');

const refresh = () => {
  undo.disabled = !editor.history.canUndo();
  redo.disabled = !editor.history.canRedo();
};

const onUndo = () => editor.undo();
const onRedo = () => editor.redo();
undo.addEventListener('click', onUndo);
redo.addEventListener('click', onRedo);

const unsubscribe = editor.subscribe(refresh);
refresh();

function dispose() {
  unsubscribe();
  undo.removeEventListener('click', onUndo);
  redo.removeEventListener('click', onRedo);
  editor.destroy();
}
```

React에서는 훅의 `undo`와 `redo`를 버튼에 바로 연결하고 `canUndo`와 `canRedo`로 비활성 상태를 설정합니다. 코드에서 실행 취소나 다시 실행을 호출하면 열린 편집을 취소합니다. 도구 모음 버튼을 누르는 등 textarea 바깥에서 포인터를 누르면 버튼의 클릭 핸들러가 실행되기 전에 편집이 확정될 수 있습니다.

## 편집 가능한 텍스트 노드 여러 개 관리

같은 Stage와 연결된 Layer에 텍스트 노드마다 컨트롤러를 하나 만듭니다. 선택하거나 편집을 시작할 때 다른 컨트롤러의 선택을 해제합니다. `deselect()`는 해당 컨트롤러의 진행 중인 편집을 확정하고 Transformer를 숨깁니다. 각 컨트롤러가 Stage에서 두 손가락 제스처를 독립적으로 처리하므로 이 예제에서는 내장 핀치와 회전을 끕니다.

```js
import { DEFAULT_TEXT_SNAPSHOT, EditableTextController } from 'konva-editable-text';

const controllers = ['Title', 'Caption'].map(
  (text, index) =>
    new EditableTextController(stage, layer, {
      ...DEFAULT_TEXT_SNAPSHOT,
      text,
      x: 40,
      y: 40 + index * 64,
      gesture: { enablePinch: false, enableRotate: false },
    }),
);

const unsubscribe = controllers.map((controller) => {
  let wasSelected = controller.isSelected;
  let wasEditing = controller.isEditing;

  return controller.subscribe(() => {
    const { isSelected, isEditing } = controller;
    const activated = (isSelected && !wasSelected) || (isEditing && !wasEditing);
    wasSelected = isSelected;
    wasEditing = isEditing;
    if (activated) {
      for (const sibling of controllers) {
        if (sibling !== controller) sibling.deselect();
      }
    }
  });
});

function disposeEditors() {
  for (const stop of unsubscribe) stop();
  for (const controller of [...controllers].reverse()) controller.destroy();
}
```

## Stage 확대 및 이동 연동

데모는 컨테이너 크기로 Stage 크기를 맞추고 뷰포트 중심을 기준으로 확대되도록 배율과 위치를 설정합니다. 확대 상태나 컨테이너 크기가 바뀔 때 같은 갱신을 실행합니다. 앱에서 직접 화면을 이동하려면 이동 오프셋으로 `stage.position()`을 갱신합니다. 열린 textarea는 Stage 변경을 CSS 픽셀 단위로 따라갑니다. [데모 구현](../demo/main.ts)

```js
function syncStage(zoomed) {
  stage.size({ width: container.clientWidth, height: container.clientHeight });
  const scale = zoomed ? 1.5 : 1;
  stage.scale({ x: scale, y: scale });
  stage.position({
    x: (stage.width() * (1 - scale)) / 2,
    y: (stage.height() * (1 - scale)) / 2,
  });
}
```

## 웹 글꼴 로드 기다리기

CSS `@font-face`로 글꼴을 등록한 뒤 초기 텍스트를 전달해 사용할 글꼴을 로드합니다. 글꼴이 유니코드 범위별로 나뉘어 있으면 초기 텍스트에 해당하는 글꼴을 선택하는 데 이 인수가 쓰입니다. 로드가 끝나면 상자를 측정하고 측정한 크기를 컨트롤러에 전달합니다. [FontFaceSet.load()](https://developer.mozilla.org/en-US/docs/Web/API/FontFaceSet/load)

```js
import { DEFAULT_TEXT_SNAPSHOT, EditableTextController, measureTextBox } from 'konva-editable-text';

const options = {
  ...DEFAULT_TEXT_SNAPSHOT,
  text: 'Editable text · 편집 가능한 텍스트',
  fontFamily: '"Noto Sans KR"',
  fontSize: 24,
};

await document.fonts.load(`${options.fontStyle} ${options.fontSize}px ${options.fontFamily}`, options.text);
const { width, height } = measureTextBox(options.text, { ...options, minWidth: options.fontSize });
const editor = new EditableTextController(stage, layer, { ...options, width, height });
```
