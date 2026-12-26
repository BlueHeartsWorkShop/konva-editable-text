# API reference

[한국어](./api.ko.md) · [← README](../README.md)

## Entry points

| Import                      | Exports                                                                  |
| --------------------------- | ------------------------------------------------------------------------ |
| `konva-editable-text`       | Controller, editor, gestures, geometry, persistence, history, and types. |
| `konva-editable-text/react` | All core exports plus the React hook, component, and props type.         |

Both entry points ship as ESM and CommonJS with TypeScript declarations. Geometry uses degree angles and assumes a top-left rotation origin with zero Konva offset.

## `EditableTextController`

Pass an existing Stage and a Layer attached to it. The controller adds a draggable, non-wrapping text node and a hidden Transformer. Selection attaches the Transformer. Its default anchors are the four corners, with `keepRatio: true`, `flipEnabled: false`, and `ignoreStroke: true`. The public `textNode`, `transformer`, and `history` properties expose the owned instances.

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

- `getSnapshot()` returns the current normalized text state, including live changes. `toJSON()` encodes it. `fromJSON(json)` deserializes and loads it.
- `loadSnapshot(snapshot, recordHistory = true)` cancels editing, settles any bounds tween, resets the active controller gesture and node scales, and applies the snapshot. Pass `false` to skip the history push.
- `select()` shows the Transformer. `deselect()` commits an active edit and hides it. `startEditing()` selects the text and opens the editor when possible. `stopEditing(commit = true)` closes it, with `false` restoring the initial edit state.
- `undo()` and `redo()` cancel an active edit and settle any pending bounds tween before stepping through history.
- `subscribe(listener)` observes controller notifications and returns an unsubscribe function. Call `destroy()` to cancel editing, release controller resources, and destroy the owned text and Transformer. The caller owns the Stage and Layer.

![Core architecture](./images/architecture-flow-en.svg)

## Snapshots and controller options

`EditableTextOptions` extends `EditableTextSnapshot` and adds the optional groups `bounds?: BoundsClampOptions`, `gesture?: GestureOptions`, and `overlay?: OverlayOptions`, plus the callbacks below. Omit a group to use its defaults. Every snapshot field except `id` is required in typed inputs. Spread `DEFAULT_TEXT_SNAPSHOT` to supply those fields conveniently. The table gives the deserializer's fallback values.

| Field             | Type                                | Fallback    |
| ----------------- | ----------------------------------- | ----------- |
| `version`         | `1`                                 | `1`         |
| `id?`             | `string`                            | Omitted     |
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

### Callbacks

| Field and type                                               | Default     | Behavior                                                                                                                                |
| ------------------------------------------------------------ | ----------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `onChange?: (snapshot: EditableTextSnapshot) => void`        | `undefined` | Receives state notifications during edits, selection changes, drag, transforms, and history updates. Calls can include equal snapshots. |
| `onEditStart?: () => void`                                   | `undefined` | Fires after the overlay opens.                                                                                                          |
| `onEditEnd?: () => void`                                     | `undefined` | Fires when an edit commits or cancels during normal operation.                                                                          |
| `onTransformEnd?: (snapshot: EditableTextSnapshot) => void`  | `undefined` | Fires after a completed transform settles, including any return tween.                                                                  |
| `onHistoryChange?: (snapshot: EditableTextSnapshot) => void` | `undefined` | Receives the current entry after history events, including clear.                                                                       |

### `BoundsClampOptions`

| Field and type             | Default | Behavior                                                                                    |
| -------------------------- | ------- | ------------------------------------------------------------------------------------------- |
| `padding?: number`         | `0`     | Inset in the text node's parent coordinates. Capped at half the stage length per axis.      |
| `minVisibleRatio?: number` | `1`     | Required visible fraction of the rotated bounding box along each axis, limited to `[0, 1]`. |
| `animate?: boolean`        | `true`  | Animate the controller's return to bounds.                                                  |
| `duration?: number`        | `0.2`   | Return tween duration in seconds. Nonpositive values apply the correction immediately.      |

### `GestureOptions`

| Field and type              | Default | Behavior                                                                             |
| --------------------------- | ------- | ------------------------------------------------------------------------------------ |
| `enablePinch?: boolean`     | `true`  | Enable two-pointer scaling.                                                          |
| `enableRotate?: boolean`    | `true`  | Enable two-pointer rotation.                                                         |
| `doubleTapDelayMs?: number` | `300`   | Maximum time between releases in milliseconds. Minimum `0`.                          |
| `tapSlopPx?: number`        | `10`    | Movement and double-tap distance tolerance in CSS pixels. Minimum `0`.               |
| `minFontSize?: number`      | `8`     | Controller font size floor for resize and pinch. Effective minimum is at least `1`.  |
| `maxFontSize?: number`      | `256`   | Controller font size ceiling for resize and pinch, floored at the effective minimum. |

### `OverlayOptions`

| Field and type                       | Default | Behavior                                                                                                                                           |
| ------------------------------------ | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `submitOnEnter?: boolean`            | `false` | Plain Enter commits when enabled. Shift+Enter inserts a newline unless Ctrl or Meta is also held. Ctrl+Enter and Meta+Enter commit in either mode. |
| `placeholder?: string`               | `''`    | Native textarea placeholder.                                                                                                                       |
| `zIndex?: number`                    | `1000`  | Inline CSS stacking index.                                                                                                                         |
| `className?: string`                 | `''`    | CSS class string assigned to the textarea.                                                                                                         |
| `keepCenterOnResize?: boolean`       | `true`  | Keep the rotated center fixed when text changes size. `false` keeps the node origin fixed.                                                         |
| `adjustForVirtualKeyboard?: boolean` | `true`  | Use `visualViewport` events to reposition the focused textarea when supported.                                                                     |

## Inline editor, IME, and layout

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

- `InlineOverlayEditor` defaults `options` to `{}` and both callbacks to no-ops. `start()` requires a node attached to a Stage. It hides the canvas node, focuses a textarea appended to the Stage document’s body, and sends `onChange()` after each input-driven resize. `stop(commit = true)` emits `onEnd(commit)` for an active session. `destroy()` cancels any active session and removes its DOM and subscriptions.
- `ImeGuard` listens for composition events on its target. Call `isComposing(event)` before handling shortcuts and `destroy()` to remove the listeners.
- `measureTextBox` measures explicit newline-delimited lines, using Canvas 2D measurement when available and a glyph-width estimate otherwise. Defaults are `fontStyle: 'normal'`, `lineHeight: 1`, `padding: 0`, and `minWidth: 1`. Width rounds up after adding padding, then applies the minimum. Height is line count × font size × line height plus twice the padding, with a floor of 1.
- `computeOverlayTransform` returns viewport `left` and `top` in CSS pixels, local node dimensions, effective scales, rotation in degrees, and the display pixel ratio. `attachVisualViewportSync` calls `onUpdate` immediately and on viewport resize or scroll when supported, then shifts a focused textarea vertically as needed. Its returned function removes listeners and clears the shift. Without `visualViewport` it returns a no-op.

## Pointer gestures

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

`PointerEngine` attaches to the supplied element immediately. Both optional constructor arguments default to `{}`; omitted handlers are skipped. Tap positions and gesture centers use viewport CSS pixels. Scale is relative to the initial pair distance, and rotation accumulates in degrees. The transform starts with `scale: 1` and `rotation: 0`. Release reports `cancelled: false`; cancellation, capture loss, or teardown of an active transform reports `true`. `destroy()` releases captures, detaches listeners, and restores inline interaction styles.

`getPointerPairMetrics` returns the midpoint, Euclidean distance, and `atan2` angle in degrees for the vector from the first point to the second.

![Pointer gesture pipeline](./images/gesture-pipeline-en.svg)

## Serialization and history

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

`DEFAULT_TEXT_SNAPSHOT` is frozen. `serializeEditableText` returns a plain snapshot containing supported fields only. Use `JSON.stringify` for a string. `deserializeEditableText` accepts an object or JSON string and tolerates a missing version. Malformed JSON, non-record inputs (including arrays), and explicit versions other than `1` give a fresh default snapshot. Individual missing fields or invalid types use their fallbacks. Coordinates are limited to the safe integer range without rounding. Sizes and font size are floored at `1`, line height at `0.1`, and padding at `0`, with `Number.MAX_SAFE_INTEGER` as their upper bound. Rotation normalizes to `(-180, 180]` degrees.

`SnapshotHistory` retains snapshot references, so treat each entry as immutable. Capacity defaults to `100`, includes the initial entry, and is floored to an integer of at least `1`; nonfinite capacity falls back to `100`. The default comparator uses `Object.is` and shallow own-key equality for plain records. A distinct push drops redo entries and evicts the oldest entry at capacity. `push`, `undo`, and `redo` return the resulting current entry and suppress notifications for no-ops. `clear()` retains the current entry and emits `clear`. `state` exposes the current entry, capacity, and traversal flags. `subscribe` returns an unsubscribe function.

## Geometry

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

- **Math.** `degToRad` and `radToDeg` convert angle units. `clamp` limits a value to the supplied interval. `normalizeAngle` wraps to `(-180, 180]`, and `shortestAngleDelta` wraps `target - current`. `lerp` interpolates or extrapolates with an unconstrained `t`. `distanceBetween` measures Euclidean distance, and `midpoint` averages both coordinates.
- **Transforms.** `rotatePointAround` rotates about an arbitrary pivot. The top-left and center conversions are inverses for the same size and angle. `getRotatedCorners` returns top-left, top-right, bottom-right, bottom-left in rectangle order, and `getRotatedBoundingBox` returns their AABB. `computeCenterLockedPosition` returns the new top-left for a size change about the visual center. Optional angles default to `0`.
- **Bounds.** `computeClampedPosition` returns the adjusted origin and whether it moved. It expects Stage bounds starting at `(0, 0)` in the rectangle's coordinate space, and uses only `padding` and `minVisibleRatio` from its default-empty options.

![Center-locked resizing](./images/rotation-center-lock-en.svg)

![Rotated AABB clamping](./images/bounds-clamping-en.svg)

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

`useEditableText` binds when both refs are populated during a React layout effect. It replaces the controller when the Stage or Layer instance changes on a render and destroys it on unmount. Options initialize each binding, and callbacks follow the latest render. Use `loadSnapshot` to replace document content on the same binding. While unbound, `controller` and `snapshot` are `null`, flags are `false`, and actions do nothing. `toJSON()` returns `undefined` in that state.

`EditableTextCanvas` owns one Stage and Layer and destroys them on unmount. It requires `width`, `height`, and `options` and updates the Stage size when the dimensions change. It forwards ordinary div props such as `className`, `style`, and `aria-label` to its host. Use the hook when your UI needs direct controller access.

[Behavior](./behavior.md) · [Customizing](./customizing.md)
