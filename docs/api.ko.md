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

![코어 구조](./images/architecture-flow-ko.svg)

## 스냅샷과 컨트롤러 옵션

`EditableTextOptions`는 `EditableTextSnapshot`을 확장하며 선택 그룹 `bounds?: BoundsClampOptions`, `gesture?: GestureOptions`, `overlay?: OverlayOptions`와 아래 콜백을 추가합니다. 그룹을 생략하면 기본값을 사용합니다. 타입이 지정된 입력에서는 `id`를 제외한 모든 스냅샷 필드가 필수입니다. `DEFAULT_TEXT_SNAPSHOT`을 펼치면 필수 필드를 한 번에 채울 수 있습니다. 표는 역직렬화 시 적용하는 기본값입니다.

| 필드              | 타입                                | 기본값      |
| ----------------- | ----------------------------------- | ----------- |
| `version`         | `1`                                 | `1`         |
| `id?`             | `string`                            | 생략        |
| `text`            | `string`                            | `''`        |
| `x`, `y`          | `number`                            | `0`, `0`    |
| `width`, `height` | `number`                            | `100`, `30` |
| `fontSize`        | `number`                            | `14`        |
| `fontFamily`      | `string`                            | `'Arial'`   |
| `fontStyle`       | `string`                            | `'normal'`  |
| `fill`            | `string`                            | `'#000000'` |
| `align`           | `'left'` \| `'center'` \| `'right'` | `'left'`    |
| `lineHeight`      | `number`                            | `1.2`       |
| `padding`         | `number`                            | `0`         |
| `rotation`        | `number`                            | `0`         |

### 콜백

| 필드와 타입                                                  | 기본값      | 동작                                                                                                    |
| ------------------------------------------------------------ | ----------- | ------------------------------------------------------------------------------------------------------- |
| `onChange?: (snapshot: EditableTextSnapshot) => void`        | `undefined` | 편집, 선택 변경, 드래그, 변형, 이력 갱신 중 상태를 전달받습니다. 같은 스냅샷이 반복 전달될 수 있습니다. |
| `onEditStart?: () => void`                                   | `undefined` | 오버레이가 열린 뒤 호출됩니다.                                                                          |
| `onEditEnd?: () => void`                                     | `undefined` | 일반 동작 중 편집이 확정되거나 취소될 때 호출됩니다.                                                    |
| `onTransformEnd?: (snapshot: EditableTextSnapshot) => void`  | `undefined` | 변형과 경계 복귀 애니메이션이 완료된 뒤 호출됩니다.                                                     |
| `onHistoryChange?: (snapshot: EditableTextSnapshot) => void` | `undefined` | 초기화를 포함한 이력 이벤트 이후 현재 항목을 전달받습니다.                                              |

### `BoundsClampOptions`

| 필드와 타입                | 기본값 | 동작                                                                                           |
| -------------------------- | ------ | ---------------------------------------------------------------------------------------------- |
| `padding?: number`         | `0`    | 텍스트 노드의 부모 좌표계에서 적용하는 안쪽 여백입니다. 축마다 Stage 길이의 절반이 상한입니다. |
| `minVisibleRatio?: number` | `1`    | 회전된 경계 상자가 축별로 보여야 하는 최소 비율입니다. `[0, 1]` 범위로 제한됩니다.             |
| `animate?: boolean`        | `true` | 컨트롤러가 경계 안으로 돌아올 때 애니메이션을 적용합니다.                                      |
| `duration?: number`        | `0.2`  | 복귀 Tween의 길이(초)입니다. 0 이하면 즉시 보정합니다.                                         |

### `GestureOptions`

| 필드와 타입                 | 기본값 | 동작                                                                                        |
| --------------------------- | ------ | ------------------------------------------------------------------------------------------- |
| `enablePinch?: boolean`     | `true` | 두 포인터로 크기를 조절합니다.                                                              |
| `enableRotate?: boolean`    | `true` | 두 포인터로 회전합니다.                                                                     |
| `doubleTapDelayMs?: number` | `300`  | 두 번 뗄 때 허용하는 최대 간격(ms)입니다. 최솟값은 `0`입니다.                               |
| `tapSlopPx?: number`        | `10`   | 탭 중 이동 및 두 탭 사이 거리에 허용하는 오차(CSS 픽셀)입니다. 최솟값은 `0`입니다.          |
| `minFontSize?: number`      | `8`    | 컨트롤러가 리사이즈와 핀치에 적용하는 글꼴 크기 하한입니다. 실제 하한은 `1` 이상입니다.     |
| `maxFontSize?: number`      | `256`  | 컨트롤러가 리사이즈와 핀치에 적용하는 글꼴 크기 상한입니다. 실제 하한보다 작을 수 없습니다. |

### `OverlayOptions`

| 필드와 타입                          | 기본값  | 동작                                                                                                                                                   |
| ------------------------------------ | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `submitOnEnter?: boolean`            | `false` | 활성화하면 Enter로 확정합니다. Shift+Enter는 줄바꿈하며 Ctrl 또는 Meta를 함께 누르면 확정합니다. Ctrl+Enter와 Meta+Enter는 설정과 관계없이 확정합니다. |
| `placeholder?: string`               | `''`    | 네이티브 textarea의 자리표시자입니다.                                                                                                                  |
| `zIndex?: number`                    | `1000`  | 인라인 CSS 쌓임 순서입니다.                                                                                                                            |
| `className?: string`                 | `''`    | textarea에 설정하는 CSS 클래스 문자열입니다.                                                                                                           |
| `keepCenterOnResize?: boolean`       | `true`  | 텍스트 크기가 바뀔 때 회전된 중심을 고정합니다. `false`는 노드 원점을 고정합니다.                                                                      |
| `adjustForVirtualKeyboard?: boolean` | `true`  | 지원되는 환경에서 `visualViewport` 이벤트로 포커스된 textarea의 위치를 조정합니다.                                                                     |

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
- `ImeGuard`는 대상의 조합 이벤트를 수신합니다. 단축키를 처리하기 전에 `isComposing(event)`를 호출하고, 사용을 마칠 때 `destroy()`로 리스너를 해제합니다.
- `measureTextBox`는 명시적인 줄바꿈으로 구분한 각 줄을 측정합니다. Canvas 2D를 사용할 수 있으면 그 측정값을 사용하고, 그 외에는 글리프 너비를 추정합니다. 기본값은 `fontStyle: 'normal'`, `lineHeight: 1`, `padding: 0`, `minWidth: 1`입니다. 너비는 패딩을 더한 뒤 올림하고 최솟값을 적용합니다. 높이는 줄 수 × 글꼴 크기 × 줄 높이에 패딩의 두 배를 더한 값이며 최솟값은 1입니다.
- `computeOverlayTransform`은 CSS 픽셀 단위의 뷰포트 `left`와 `top`, 노드의 로컬 크기, 적용 배율, 도 단위 회전, 디스플레이 픽셀 비율을 반환합니다. `attachVisualViewportSync`는 지원 환경에서 즉시, 그리고 뷰포트 크기 변경이나 스크롤 시 `onUpdate`를 호출하고 필요할 때 포커스된 textarea를 세로로 이동합니다. 반환한 함수는 리스너와 이동을 제거합니다. `visualViewport`가 없으면 빈 함수를 반환합니다.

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

`PointerEngine`은 전달받은 요소에 즉시 연결됩니다. 두 선택 인수의 기본값은 `{}`이며 생략한 핸들러는 호출하지 않습니다. 탭 위치와 제스처 중심은 뷰포트 CSS 픽셀 단위입니다. 배율은 처음 두 포인터 사이의 거리를 기준으로 하며 회전은 도 단위로 누적됩니다. 변형은 `scale: 1`, `rotation: 0`으로 시작합니다. 포인터를 떼면 `cancelled: false`를, 취소·캡처 손실·활성 변형 중 해제 시에는 `true`를 전달합니다. `destroy()`는 캡처와 리스너를 해제하고 기존 인라인 상호작용 스타일을 복원합니다.

`getPointerPairMetrics`는 두 점의 중점과 유클리드 거리, 첫 점에서 두 번째 점으로 향하는 벡터의 도 단위 `atan2` 각도를 반환합니다.

![포인터 제스처 처리 흐름](./images/gesture-pipeline-ko.svg)

## 직렬화와 이력

```ts
const DEFAULT_TEXT_SNAPSHOT: Readonly<EditableTextSnapshot>;
function serializeEditableText(snapshot: EditableTextSnapshot): EditableTextSnapshot;
function deserializeEditableText(input: unknown): EditableTextSnapshot;

interface HistoryListener<T> {
  (event: 'push' | 'undo' | 'redo' | 'clear', state: T): void;
}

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

`DEFAULT_TEXT_SNAPSHOT`은 동결된 객체입니다. `serializeEditableText`는 지원 필드만 담은 일반 스냅샷 객체를 반환합니다. 문자열이 필요하면 `JSON.stringify`를 사용합니다. `deserializeEditableText`는 객체 또는 JSON 문자열을 받으며 버전은 생략할 수 있습니다. 잘못된 JSON, 배열을 포함해 레코드로 처리할 수 없는 입력, `1` 이외의 명시적인 버전은 새 기본 스냅샷을 반환합니다. 누락된 필드나 타입이 맞지 않는 필드는 기본값을 사용합니다. 좌표는 반올림 없이 안전 정수 범위로 제한합니다. 크기와 글꼴 크기의 하한은 `1`, 줄 높이는 `0.1`, 패딩은 `0`이며 각각의 상한은 `Number.MAX_SAFE_INTEGER`입니다. 회전은 도 단위 `(-180, 180]` 범위로 정규화합니다.

`SnapshotHistory`는 스냅샷 참조를 보관하므로 각 항목을 불변 값으로 취급합니다. 용량의 기본값은 `100`이며 초기 항목을 포함합니다. 소수점 이하는 버리고 최소 `1`을 적용하며, 유한하지 않은 값은 `100`으로 처리합니다. 기본 비교는 `Object.is`와 일반 레코드 자체 키의 얕은 비교를 사용합니다. 다른 스냅샷을 추가하면 다시 실행 항목을 지우고, 용량을 초과하면 가장 오래된 항목을 제거합니다. `push`, `undo`, `redo`는 처리 후 현재 항목을 반환하며 변경이 없으면 알림을 생략합니다. `clear()`는 현재 항목을 남기고 `clear` 이벤트를 보냅니다. `state`는 현재 항목, 용량, 이력 이동 가능 여부를 제공합니다. `subscribe`는 구독 해제 함수를 반환합니다.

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

[동작 원리](./behavior.ko.md) · [사용자 정의](./customizing.ko.md)
