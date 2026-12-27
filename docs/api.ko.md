# API 레퍼런스

[English](./api.md) · [← README](../README.ko.md)

## 진입점

| 가져오기 경로               | 공개 API                                                   |
| --------------------------- | ---------------------------------------------------------- |
| `konva-editable-text`       | 컨트롤러, 편집기, 제스처, 기하 계산, 저장, 이력, 관련 타입 |
| `konva-editable-text/react` | 코어의 모든 공개 API와 React 훅, 컴포넌트, props 타입      |

두 진입점 모두 ESM, CommonJS, TypeScript 선언 파일을 제공합니다. 기하 헬퍼는 각도를 도 단위로 받고, Konva offset이 0인 왼쪽 위 원점을 전제로 합니다.

## `EditableTextController`

기존 Stage와 그 Stage에 연결된 Layer를 전달합니다. 컨트롤러가 드래그 가능하고 자동 줄바꿈이 없는 텍스트 노드와 숨겨진 Transformer를 추가합니다. 선택하면 Transformer가 연결됩니다. 기본 앵커는 네 모서리이며 `keepRatio: true`, `flipEnabled: false`, `ignoreStroke: true`가 적용됩니다. `textNode`, `transformer`, `history` 속성으로 각 인스턴스에 접근할 수 있습니다.

```ts
class EditableTextController {
  constructor(stage: Konva.Stage, layer: Konva.Layer, options: EditableTextOptions);
  readonly textNode: Konva.Text;
  readonly transformer: Konva.Transformer;
  readonly history: SnapshotHistory<EditableTextSnapshot>;
  get isEditing(): boolean;
  get isSelected(): boolean;
  getSnapshot(): EditableTextSnapshot;
  loadSnapshot(snapshot: EditableTextSnapshot, recordHistory?: boolean): void;
  toJSON(): string;
  fromJSON(json: string): void;
  undo(): void;
  redo(): void;
  select(): void;
  deselect(): void;
  startEditing(): void;
  stopEditing(commit?: boolean): void;
  subscribe(listener: () => void): () => void;
  destroy(): void;
}
```

- `getSnapshot()`은 편집 중 변경을 포함해 정규화된 현재 텍스트 상태를 반환합니다. `toJSON()`은 이를 JSON으로 인코딩합니다. `fromJSON(json)`은 역직렬화해 불러옵니다.
- `loadSnapshot(snapshot, recordHistory = true)`는 편집을 취소하고 경계 Tween을 완료한 뒤, 컨트롤러의 활성 제스처와 노드 배율을 초기화하고 스냅샷을 적용합니다. `false`를 전달하면 이력에 추가하는 단계를 건너뜁니다.
- `select()`는 Transformer를 표시합니다. `deselect()`는 편집을 확정하고 Transformer를 숨깁니다. `startEditing()`은 가능한 경우 텍스트를 선택하고 편집기를 엽니다. `stopEditing(commit = true)`는 편집기를 닫으며 `false`를 전달하면 편집 시작 상태를 복원합니다.
- `undo()`와 `redo()`는 진행 중인 편집을 취소하고 경계 Tween을 완료한 뒤 이력을 이동합니다.
- `subscribe(listener)`는 컨트롤러 알림을 구독하고 구독 해제 함수를 반환합니다. `destroy()`는 편집을 취소하고 리소스를 해제하며 소유한 텍스트 노드와 Transformer를 제거합니다. Stage와 Layer는 호출자가 관리합니다.

### 사용 예제

브라우저에서 기존 `<div>`를 `mountEditor`에 전달합니다. 화면을 제거할 때 반환된 `destroy()`를 호출합니다.

```ts
import Konva from 'konva';
import { DEFAULT_TEXT_SNAPSHOT, EditableTextController } from 'konva-editable-text';

export function mountEditor(container: HTMLDivElement) {
  const stage = new Konva.Stage({ container, width: 640, height: 360 });
  const layer = new Konva.Layer();
  stage.add(layer);

  const editor = new EditableTextController(stage, layer, {
    ...DEFAULT_TEXT_SNAPSHOT,
    text: 'Edit me',
    onChange: (snapshot) => console.log(snapshot.text),
    onEditStart: () => console.log('edit started'),
    onEditEnd: () => console.log('edit ended'),
    onTransformEnd: (snapshot) => console.log(snapshot.rotation),
    onHistoryChange: (snapshot) => console.log(snapshot.version),
  });

  return {
    edit: () => editor.startEditing(),
    save: () => editor.toJSON(),
    destroy: () => {
      editor.destroy();
      stage.destroy();
    },
  };
}
```

![코어 구조](./images/architecture-flow-ko.svg)

## 스냅샷과 컨트롤러 옵션

`EditableTextOptions`는 `EditableTextSnapshot`을 확장하며 선택 그룹 `bounds?: BoundsClampOptions`, `gesture?: GestureOptions`, `overlay?: OverlayOptions`와 아래 콜백을 추가합니다. 그룹을 생략하면 기본값을 사용합니다. 타입이 지정된 입력에서는 `id`를 제외한 모든 스냅샷 필드가 필수입니다. `DEFAULT_TEXT_SNAPSHOT`을 펼치면 필수 필드를 한 번에 채울 수 있습니다. 아래 표의 기본값과 보정 규칙은 직렬화와 역직렬화에 모두 적용됩니다.

`MAX`는 `Number.MAX_SAFE_INTEGER` (`2^53 − 1`)입니다. `number` 타입 필드에 유한한 `number`를 전달하면 아래 규칙으로 보정합니다. 누락된 값, 숫자 문자열, `NaN`, `±Infinity`에는 기본값을 적용합니다. 범위 제한은 소수부를 유지합니다.

| 필드              | 타입                                | 기본값      | 단위             | 유효 범위 및 보정                                                                                            |
| ----------------- | ----------------------------------- | ----------- | ---------------- | ------------------------------------------------------------------------------------------------------------ |
| `version`         | `1`                                 | `1`         | —                | `1`만 허용합니다. 버전을 생략하면 `1`로 처리합니다. 그 외 값을 지정하면 스냅샷 전체를 기본값으로 되돌립니다. |
| `id?`             | `string`                            | 생략        | —                | 빈 문자열을 포함한 문자열을 허용합니다. 그 외 값이면 필드를 생략합니다.                                      |
| `text`            | `string`                            | `''`        | —                | 모든 문자열을 허용합니다.                                                                                    |
| `x`, `y`          | `number`                            | `0`, `0`    | px (부모 좌표계) | 왼쪽 위 회전 원점입니다. `[-MAX, MAX]`로 제한합니다.                                                         |
| `width`, `height` | `number`                            | `100`, `30` | px (노드 로컬)   | `[1, MAX]`로 제한합니다.                                                                                     |
| `fontSize`        | `number`                            | `14`        | px (노드 로컬)   | `[1, MAX]`로 제한합니다.                                                                                     |
| `fontFamily`      | `string`                            | `'Arial'`   | —                | 모든 문자열을 허용합니다. 글꼴을 사용할 수 있는지는 렌더링 시 결정됩니다.                                    |
| `fontStyle`       | `string`                            | `'normal'`  | —                | 모든 문자열을 허용합니다. 렌더러가 지원하는 스타일을 사용합니다.                                             |
| `fill`            | `string`                            | `'#000000'` | —                | 모든 문자열을 허용합니다. 렌더러가 지원하는 색상을 사용합니다.                                               |
| `align`           | `'left'` \| `'center'` \| `'right'` | `'left'`    | —                | 그 외 값은 `'left'`로 대체합니다.                                                                            |
| `lineHeight`      | `number`                            | `1.2`       | 무단위 배수      | `[0.1, MAX]`로 제한합니다.                                                                                   |
| `padding`         | `number`                            | `0`         | px (노드 로컬)   | `[0, MAX]`로 제한합니다.                                                                                     |
| `rotation`        | `number`                            | `0`         | deg              | 360으로 나눈 나머지를 기준으로 `(-180, 180]`로 정규화합니다. −180과 180은 모두 180이 됩니다.                 |

### 콜백

| 필드와 타입                                                  | 기본값      | 동작                                                                                                    |
| ------------------------------------------------------------ | ----------- | ------------------------------------------------------------------------------------------------------- |
| `onChange?: (snapshot: EditableTextSnapshot) => void`        | `undefined` | 편집, 선택 변경, 드래그, 변형, 이력 갱신 중 상태를 전달받습니다. 같은 스냅샷이 반복 전달될 수 있습니다. |
| `onEditStart?: () => void`                                   | `undefined` | 오버레이가 열린 뒤 호출됩니다.                                                                          |
| `onEditEnd?: () => void`                                     | `undefined` | 일반 동작 중 편집이 확정되거나 취소될 때 호출됩니다.                                                    |
| `onTransformEnd?: (snapshot: EditableTextSnapshot) => void`  | `undefined` | 변형과 경계 복귀 애니메이션이 완료된 뒤 호출됩니다.                                                     |
| `onHistoryChange?: (snapshot: EditableTextSnapshot) => void` | `undefined` | 초기화를 포함한 이력 이벤트 이후 현재 항목을 전달받습니다.                                              |

### `BoundsClampOptions`

숫자 옵션에는 유한한 값을 전달합니다. 아래의 `stageLength`는 보정 좌표계에서 해당 축의 Stage 길이입니다.

| 필드와 타입                | 기본값 | 단위             | 유효 범위 및 보정                                                                                                                                     |
| -------------------------- | ------ | ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `padding?: number`         | `0`    | px (부모 좌표계) | 각 축에서 `[0, max(0, stageLength / 2)]`로 제한합니다. 안쪽 여백만큼 양쪽 끝에서 가용 구간이 줄어듭니다.                                              |
| `minVisibleRatio?: number` | `1`    | 무단위 비율      | `[0, 1]`로 제한합니다. 축마다 회전 경계 상자 길이 × 비율과 여백을 뺀 가용 길이 중 작은 값만큼 표시해야 합니다.                                        |
| `animate?: boolean`        | `true` | —                | `true`이면 보정이 필요하고 `duration > 0`일 때 컨트롤러가 Tween을 적용합니다. `false`이면 즉시 보정합니다.                                            |
| `duration?: number`        | `0.2`  | s                | `> 0`이면 애니메이션이 켜져 있고 보정이 필요할 때 지정한 시간 동안 Tween을 적용합니다. `<= 0`이면 즉시 보정합니다. 라이브러리는 상한을 두지 않습니다. |

### `GestureOptions`

숫자 옵션에는 유한한 값을 전달합니다. 크기 조절 시 컨트롤러는 계산한 글꼴 크기를 `Math.round`로 반올림한 뒤 실제 상한과 하한으로 제한합니다. 상한과 하한 자체의 소수부는 유지합니다. 핀치 배율이 정확히 `1`이면 시작 글꼴 크기를 유지합니다. `enablePinch`와 `enableRotate`가 모두 `false`이면 두 포인터 변형을 시작하지 않습니다. 단독으로 쓰는 `PointerEngine`은 글꼴 크기 옵션을 사용하지 않습니다.

| 필드와 타입                 | 기본값 | 단위            | 유효 범위 및 보정                                                                                                                                             |
| --------------------------- | ------ | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `enablePinch?: boolean`     | `true` | —               | `true`이면 두 포인터로 크기를 조절합니다. `false`이면 제스처 배율이 `1`로 유지됩니다.                                                                         |
| `enableRotate?: boolean`    | `true` | —               | `true`이면 두 포인터로 회전합니다. `false`이면 제스처 회전량이 `0`으로 유지됩니다.                                                                            |
| `doubleTapDelayMs?: number` | `300`  | ms              | 하한은 `0`이며 상한은 없습니다. 같은 종류의 포인터로 두 탭을 뗀 시각 차이가 양 끝을 포함해 `[0, max(0, doubleTapDelayMs)]`에 있어야 합니다.                   |
| `tapSlopPx?: number`        | `10`   | CSS px (뷰포트) | 하한은 `0`이며 상한은 없습니다. 탭을 누른 지점으로부터의 이동 거리와 두 탭을 뗀 지점 사이의 거리에 같은 유클리드 거리 상한을 적용합니다. 상한값도 허용합니다. |
| `minFontSize?: number`      | `8`    | px (노드 로컬)  | 실제 하한은 `max(1, minFontSize)`입니다.                                                                                                                      |
| `maxFontSize?: number`      | `256`  | px (노드 로컬)  | 실제 상한은 `max(effectiveMinFontSize, maxFontSize)`입니다. 라이브러리는 이 옵션 자체에 별도의 상한을 두지 않습니다.                                          |

### `OverlayOptions`

| 필드와 타입                          | 기본값  | 단위            | 유효 범위 및 보정                                                                                                                                                                                          |
| ------------------------------------ | ------- | --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `submitOnEnter?: boolean`            | `false` | —               | `true`이면 Shift 없이 Enter를 눌러 확정합니다. Ctrl 또는 Meta와 함께 Enter를 누르면 설정이나 Shift 여부와 관계없이 확정합니다. 나머지 Enter 조합은 textarea의 기본 동작을 따릅니다. IME 가드가 우선합니다. |
| `placeholder?: string`               | `''`    | —               | 모든 문자열을 허용하며 textarea의 기본 자리표시자로 설정합니다.                                                                                                                                            |
| `zIndex?: number`                    | `1000`  | 무단위 CSS 정수 | 문자열로 변환했을 때 CSS 정수로 해석되는 유한한 정수를 사용합니다. 음수, 0, 양수를 허용합니다. 라이브러리는 반올림이나 범위 제한 없이 문자열로 변환합니다. 브라우저가 CSS `z-index`를 해석하고 적용합니다. |
| `className?: string`                 | `''`    | —               | 모든 문자열을 허용하며 textarea의 클래스 속성에 설정합니다.                                                                                                                                                |
| `keepCenterOnResize?: boolean`       | `true`  | —               | `true`이면 입력으로 텍스트 상자 크기가 바뀔 때 회전된 중심을 고정합니다. `false`이면 노드 원점을 고정합니다.                                                                                               |
| `adjustForVirtualKeyboard?: boolean` | `true`  | —               | `true`이면 지원되는 환경에서 `visualViewport`로 포커스된 textarea의 위치를 조정합니다. `false`이면 이 동기화를 끕니다.                                                                                     |

## 인라인 편집기, IME, 레이아웃

```ts
class InlineOverlayEditor {
  constructor(node: Konva.Text, options?: OverlayOptions,
    onChange?: () => void, onEnd?: (committed: boolean) => void);
  get isEditing(): boolean;
  start(): void;
  stop(commit?: boolean): void;
  destroy(): void;
}

class ImeGuard {
  constructor(target: EventTarget);
  isComposing(event: KeyboardEvent): boolean;
  destroy(): void;
}

interface TextBoxStyle {
  fontSize: number;
  fontFamily: string;
  fontStyle?: string;
  lineHeight?: number;
  padding?: number;
  minWidth?: number;
}

interface TextMetricsResult extends Size {
  lineCount: number;
}

function measureTextBox(text: string, style: TextBoxStyle): TextMetricsResult;

interface OverlayTransform {
  left: number;
  top: number;
  width: number;
  height: number;
  scaleX: number;
  scaleY: number;
  rotation: number;
  dpr: number;
}

function computeOverlayTransform(node: Konva.Text): OverlayTransform;
function attachVisualViewportSync(textarea: HTMLTextAreaElement, onUpdate: () => void): () => void;
```

- `InlineOverlayEditor`의 `options` 기본값은 `{}`이며 두 콜백의 기본값은 빈 함수입니다. `start()`에는 Stage에 연결된 노드가 필요합니다. 캔버스 노드를 숨기고 Stage가 속한 문서의 body에 textarea를 추가해 포커스합니다. 입력에 따라 크기를 다시 계산할 때마다 `onChange()`를 호출합니다. `stop(commit = true)`는 활성 세션에 대해 `onEnd(commit)`을 호출합니다. `destroy()`는 활성 세션을 취소하고 DOM과 구독을 정리합니다.
- `ImeGuard`는 대상의 조합 이벤트를 수신합니다. 단축키를 처리하기 전에 `isComposing(event)`를 호출합니다. 조합 중이거나, `event.isComposing`이 참이거나, `event.keyCode === 229`이거나, 마지막 `compositionend`와의 타임스탬프 차이의 절댓값이 `50 ms` 미만이면 `true`를 반환합니다. 사용을 마칠 때 `destroy()`로 리스너를 해제합니다.
- `measureTextBox`는 명시적인 줄바꿈으로 구분한 각 줄을 측정합니다. Canvas 2D를 사용할 수 있으면 그 측정값을 사용하고, 그 외에는 글리프 너비를 추정합니다. 기본값은 `fontStyle: 'normal'`, `lineHeight: 1`, `padding: 0`, `minWidth: 1`입니다. 너비는 패딩을 더한 뒤 올림하고 최솟값을 적용합니다. 높이는 줄 수 × 글꼴 크기 × 줄 높이에 패딩의 두 배를 더한 값이며 최솟값은 1입니다. 빈 문자열은 한 줄로 계산합니다.
- `computeOverlayTransform`은 CSS 픽셀 단위의 뷰포트 `left`와 `top`, 노드의 로컬 크기, 적용 배율, 도 단위 회전, 디스플레이 픽셀 비율을 반환합니다. `attachVisualViewportSync`는 지원 환경에서 즉시, 그리고 뷰포트 크기 변경이나 스크롤 시 `onUpdate`를 호출하고 필요할 때 포커스된 textarea를 세로로 이동합니다. 반환한 함수는 리스너와 이동을 제거합니다. `visualViewport`가 없으면 빈 함수를 반환합니다.

### 인라인 편집기와 IME 예제

Stage에 연결된 노드에는 `openInlineEditor`를 사용합니다. `bindEscape`는 별도로 관리하는 입력란에 단축키를 연결합니다. 두 함수는 각각 정리 함수를 반환합니다.

```ts
import type Konva from 'konva';
import { ImeGuard, InlineOverlayEditor } from 'konva-editable-text';

export function openInlineEditor(node: Konva.Text) {
  const editor = new InlineOverlayEditor(node, { submitOnEnter: true });
  editor.start();
  return () => editor.destroy();
}

export function bindEscape(input: HTMLTextAreaElement, cancel: () => void) {
  const guard = new ImeGuard(input);
  function onKeyDown(event: KeyboardEvent) {
    if (guard.isComposing(event) || event.key !== 'Escape') return;
    event.preventDefault();
    cancel();
  }
  input.addEventListener('keydown', onKeyDown);
  return () => {
    input.removeEventListener('keydown', onKeyDown);
    guard.destroy();
  };
}
```

### 텍스트 측정과 뷰포트 동기화 예제

브라우저에서 스큐가 없는 노드와 DOM에 연결된 별도 textarea를 전달합니다. 반환한 함수를 호출해 뷰포트 동기화를 해제합니다.

```ts
import type Konva from 'konva';
import { attachVisualViewportSync, computeOverlayTransform, measureTextBox } from 'konva-editable-text';

export function syncTextarea(node: Konva.Text, textarea: HTMLTextAreaElement) {
  const { width, height } = measureTextBox(node.text(), {
    fontSize: node.fontSize(),
    fontFamily: node.fontFamily(),
    fontStyle: node.fontStyle(),
    lineHeight: node.lineHeight(),
    padding: node.padding(),
  });
  node.size({ width, height });
  textarea.value = node.text();

  const update = () => {
    const box = computeOverlayTransform(node);
    Object.assign(textarea.style, {
      position: 'fixed',
      left: `${box.left}px`,
      top: `${box.top}px`,
      width: `${box.width}px`,
      height: `${box.height}px`,
      boxSizing: 'border-box',
      transformOrigin: 'top left',
      transform: `rotate(${box.rotation}deg) scale(${box.scaleX}, ${box.scaleY})`,
    });
  };

  update();
  return attachVisualViewportSync(textarea, update);
}
```

## 포인터 제스처

```ts
class PointerEngine {
  constructor(element: HTMLElement, callbacks?: GestureCallbacks, options?: GestureOptions);
  destroy(): void;
}

interface GestureTransform {
  scale: number;
  rotation: number;
  center: Point;
}

interface GestureCallbacks {
  onTap?: (point: Point, event: PointerEvent) => void;
  onDoubleTap?: (point: Point, event: PointerEvent) => void;
  onTransformStart?: (transform: GestureTransform) => void;
  onTransform?: (transform: GestureTransform) => void;
  onTransformEnd?: (cancelled: boolean) => void;
}

interface PointerPairMetrics {
  center: Point;
  distance: number;
  angle: number;
}

function getPointerPairMetrics(first: Point, second: Point): PointerPairMetrics;
```

`PointerEngine`은 전달받은 요소에 즉시 연결됩니다. 두 선택 인수의 기본값은 `{}`이며 생략한 핸들러는 호출하지 않습니다. 탭 위치와 제스처 중심은 뷰포트 CSS 픽셀 단위입니다. 배율은 처음 두 포인터 사이의 거리를 기준으로 하며, 처음 두 포인터가 같은 위치라면 최초로 거리가 0보다 커지는 시점의 거리를 기준으로 삼습니다. 회전은 도 단위로 누적됩니다. 변형은 `scale: 1`, `rotation: 0`으로 시작합니다. 포인터를 떼면 `cancelled: false`를, 취소·캡처 손실·활성 변형 중 해제 시에는 `true`를 전달합니다. `destroy()`는 캡처와 리스너를 해제하고 기존 인라인 상호작용 스타일을 복원합니다. 단일 탭은 누른 뒤 `500 ms` 이내에 떼어야 합니다. 첫 탭에 `onTap`을 즉시 호출합니다. 두 번째 탭이 더블 탭 조건을 충족하면 `onDoubleTap`을 호출하며, 이 핸들러를 생략한 경우 `onTap`을 호출합니다.

`getPointerPairMetrics`는 두 점의 중점과 유클리드 거리, 첫 점에서 두 번째 점으로 향하는 벡터의 도 단위 `atan2` 각도를 반환합니다.

### 사용 예제

DOM 요소로 제스처를 수신합니다. 반환한 함수를 호출해 제스처 엔진을 해제합니다.

```ts
import { getPointerPairMetrics, PointerEngine } from 'konva-editable-text';

export function watchGestures(element: HTMLElement) {
  const engine = new PointerEngine(element, {
    onDoubleTap: (point) => console.log(point),
    onTransform: ({ scale, rotation }) => console.log(scale, rotation),
    onTransformEnd: (cancelled) => console.log(cancelled),
  });
  return () => engine.destroy();
}

const pair = getPointerPairMetrics({ x: 10, y: 20 }, { x: 30, y: 20 });
console.log(pair.center, pair.distance, pair.angle);
```

![포인터 제스처 처리 흐름](./images/gesture-pipeline-ko.svg)

## 직렬화와 이력

```ts
const DEFAULT_TEXT_SNAPSHOT: Readonly<EditableTextSnapshot>;
function serializeEditableText(snapshot: EditableTextSnapshot): EditableTextSnapshot;
function deserializeEditableText(input: unknown): EditableTextSnapshot;

type HistoryListener<T> = (event: 'push' | 'undo' | 'redo' | 'clear', state: T) => void;

interface HistoryState<T> {
  current: T;
  canUndo: boolean;
  canRedo: boolean;
  maxEntries: number;
}

class SnapshotHistory<T> {
  constructor(initialState: T, maxEntries?: number, equals?: (a: T, b: T) => boolean);
  readonly maxEntries: number;
  get current(): T;
  get state(): HistoryState<T>;
  canUndo(): boolean;
  canRedo(): boolean;
  push(snapshot: T): T;
  undo(): T;
  redo(): T;
  clear(): void;
  subscribe(listener: HistoryListener<T>): () => void;
}
```

`DEFAULT_TEXT_SNAPSHOT`은 동결된 객체입니다. `serializeEditableText`는 지원 필드만 담은 일반 스냅샷 객체를 반환합니다. 문자열이 필요하면 `JSON.stringify`를 사용합니다. `deserializeEditableText`는 객체 또는 JSON 문자열을 받으며 버전은 생략할 수 있습니다. 잘못된 JSON, 배열을 포함해 레코드로 처리할 수 없는 입력, `1` 이외의 명시적인 버전은 새 기본 스냅샷을 반환합니다. 누락된 필드나 타입이 맞지 않는 필드는 기본값을 사용합니다.

`SnapshotHistory`는 스냅샷 참조를 보관하므로 각 항목을 불변 값으로 취급합니다. 용량의 기본값은 `100`이며 초기 항목을 포함합니다. 소수점 이하는 버리고 최소 `1`을 적용하며, 유한하지 않은 값은 `100`으로 처리합니다. 기본 비교는 `Object.is`와 일반 레코드 자체 키의 얕은 비교를 사용합니다. 다른 스냅샷을 추가하면 다시 실행 항목을 지우고, 용량을 초과하면 가장 오래된 항목을 제거합니다. `push`, `undo`, `redo`는 처리 후 현재 항목을 반환하며 변경이 없으면 알림을 생략합니다. `clear()`는 현재 항목을 남기고 `clear` 이벤트를 보냅니다. `state`는 현재 항목, 용량, 이력 이동 가능 여부를 제공합니다. `subscribe`는 구독 해제 함수를 반환합니다.

### 사용 예제

저장된 스냅샷을 복원하고 이력을 한 단계 되돌린 뒤 현재 항목을 JSON으로 저장합니다.

```ts
import { deserializeEditableText, serializeEditableText, SnapshotHistory } from 'konva-editable-text';

const initial = deserializeEditableText('{"version":1,"text":"First revision"}');
const history = new SnapshotHistory(initial);
history.push({ ...initial, text: 'Second revision' });
history.undo();
const json = JSON.stringify(serializeEditableText(history.current));
console.log(deserializeEditableText(json).text);
```

## 기하 헬퍼

```ts
interface Point {
  x: number;
  y: number;
}
interface Size {
  width: number;
  height: number;
}
interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

function degToRad(deg: number): number;
function radToDeg(rad: number): number;
function clamp(value: number, min: number, max: number): number;
function normalizeAngle(angle: number): number;
function shortestAngleDelta(target: number, current: number): number;
function lerp(a: number, b: number, t: number): number;
function distanceBetween(a: Point, b: Point): number;
function midpoint(a: Point, b: Point): Point;

function rotatePointAround(point: Point, pivot: Point, rotationDeg: number): Point;
function topLeftToCenter(rect: Rect, rotationDeg?: number): Point;
function centerToTopLeft(center: Point, size: Size, rotationDeg?: number): Point;
function getRotatedCorners(rect: Rect, rotationDeg?: number): [Point, Point, Point, Point];
function getRotatedBoundingBox(rect: Rect, rotationDeg?: number): Rect;
function computeCenterLockedPosition(currentRect: Rect, nextSize: Size, rotationDeg?: number): Point;

function computeClampedPosition(
  rect: Rect,
  rotationDeg: number,
  stageSize: Size,
  options?: BoundsClampOptions,
): Point & { clamped: boolean };
```

- **수학.** `degToRad`와 `radToDeg`는 각도 단위를 바꿉니다. `clamp`는 값을 지정 구간으로 제한합니다. `normalizeAngle`은 각도를 `(-180, 180]`로 정규화하며 `shortestAngleDelta`는 `target - current`를 같은 범위로 정규화합니다. `lerp`는 `t`를 제한하지 않아 보간과 외삽이 가능합니다. `distanceBetween`은 유클리드 거리를, `midpoint`는 두 좌표의 평균을 구합니다.
- **변환.** `rotatePointAround`는 지정한 기준점 주위로 회전시킵니다. 왼쪽 위와 중심 간 변환은 같은 크기와 각도에서 서로 역연산입니다. `getRotatedCorners`는 사각형 기준 왼쪽 위, 오른쪽 위, 오른쪽 아래, 왼쪽 아래 순으로 반환하며 `getRotatedBoundingBox`는 해당 꼭짓점의 AABB를 반환합니다. `computeCenterLockedPosition`은 시각적 중심을 고정하고 크기를 바꿀 때 새 왼쪽 위 좌표를 구합니다. 선택 각도 인수의 기본값은 `0`입니다.
- **경계.** `computeClampedPosition`은 조정된 원점과 이동 여부를 반환합니다. Stage 경계는 사각형과 동일한 좌표계의 `(0, 0)`에서 시작해야 합니다. 옵션 기본값은 빈 객체이며 이 함수는 `padding`과 `minVisibleRatio`만 사용합니다.

### 사용 예제

시각적 중심을 유지하며 새 원점을 구한 뒤 새 경계 상자를 Stage 안으로 보정합니다. 두 계산은 같은 좌표계를 사용합니다.

```ts
import { computeCenterLockedPosition, computeClampedPosition } from 'konva-editable-text';

const current = { x: 80, y: 60, width: 120, height: 32 };
const nextSize = { width: 160, height: 48 };
const rotation = 30;
const origin = computeCenterLockedPosition(current, nextSize, rotation);
const corrected = computeClampedPosition(
  { ...origin, ...nextSize },
  rotation,
  { width: 640, height: 360 },
  { padding: 8, minVisibleRatio: 1 },
);
console.log(corrected.x, corrected.y, corrected.clamped);
```

![중심 고정 크기 조절](./images/rotation-center-lock-ko.svg)

![회전 AABB 경계 보정](./images/bounds-clamping-ko.svg)

## React

```ts
function useEditableText(
  stageRef: RefObject<Konva.Stage | null>,
  layerRef: RefObject<Konva.Layer | null>,
  options: EditableTextOptions,
): {
  controller: EditableTextController | null;
  snapshot: EditableTextSnapshot | null;
  isEditing: boolean;
  isSelected: boolean;
  canUndo: boolean;
  canRedo: boolean;
  select: () => void | undefined;
  deselect: () => void | undefined;
  startEditing: () => void | undefined;
  stopEditing: (commit?: boolean) => void | undefined;
  undo: () => void | undefined;
  redo: () => void | undefined;
  loadSnapshot: (snapshot: EditableTextSnapshot, recordHistory?: boolean) => void | undefined;
  toJSON: () => string | undefined;
  fromJSON: (json: string) => void | undefined;
};

interface EditableTextCanvasProps extends Omit<ComponentPropsWithoutRef<'div'>, 'children'> {
  width: number;
  height: number;
  options: EditableTextOptions;
}

function EditableTextCanvas(props: EditableTextCanvasProps): import('react').JSX.Element;
```

`useEditableText`는 React 레이아웃 이펙트가 실행될 때 두 ref가 모두 채워져 있으면 컨트롤러를 연결합니다. 렌더링 후 Stage 또는 Layer 인스턴스가 바뀌면 컨트롤러를 교체하고 언마운트 시 제거합니다. 옵션은 연결할 때 초기화에 사용하며 콜백은 최신 렌더의 값을 사용합니다. 같은 연결에서 문서 내용을 교체하려면 `loadSnapshot`을 사용합니다. 연결 전에는 `controller`와 `snapshot`이 `null`이고 상태 플래그는 `false`이며 액션은 동작하지 않습니다. 이 상태에서 `toJSON()`은 `undefined`를 반환합니다.

`EditableTextCanvas`는 Stage와 Layer를 하나씩 소유하고 언마운트 시 제거합니다. `width`, `height`, `options`는 필수이며 크기 props가 바뀌면 Stage 크기를 갱신합니다. `className`, `style`, `aria-label` 같은 일반 div props는 호스트 요소에 전달합니다. UI에서 컨트롤러에 직접 접근해야 한다면 훅을 사용합니다.

### 사용 예제

`.tsx` 파일에 붙여 넣고 Stage를 소유하는 컴포넌트 또는 직접 만든 Stage에 연결하는 훅을 사용합니다.

```tsx
import Konva from 'konva';
import { useLayoutEffect, useRef } from 'react';
import { DEFAULT_TEXT_SNAPSHOT, EditableTextCanvas, useEditableText } from 'konva-editable-text/react';

const options = { ...DEFAULT_TEXT_SNAPSHOT, text: 'Edit me', x: 24, y: 24 };

export function ManagedCanvas() {
  return <EditableTextCanvas width={640} height={360} options={options} />;
}

export function CustomCanvas() {
  const host = useRef<HTMLDivElement>(null);
  const stage = useRef<Konva.Stage | null>(null);
  const layer = useRef<Konva.Layer | null>(null);

  useLayoutEffect(() => {
    if (!host.current) return;
    stage.current = new Konva.Stage({ container: host.current, width: 640, height: 360 });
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
        Edit
      </button>
      <div ref={host} />
    </>
  );
}
```

[동작 원리](./behavior.ko.md) · [사용자 정의](./customizing.ko.md) · [예제 모음](./examples.ko.md) · [문제 해결](./troubleshooting.ko.md)
