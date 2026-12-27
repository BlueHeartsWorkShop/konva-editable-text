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

### Usage

Pass an existing `<div>` to `mountEditor` in the browser. Call the returned `destroy()` when removing the view.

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

![Core architecture](./images/architecture-flow-en.svg)

## Snapshots and controller options

`EditableTextOptions` extends `EditableTextSnapshot` and adds the optional groups `bounds?: BoundsClampOptions`, `gesture?: GestureOptions`, and `overlay?: OverlayOptions`, plus the callbacks below. Omit a group to use its defaults. Every snapshot field except `id` is required in typed inputs. Spread `DEFAULT_TEXT_SNAPSHOT` to supply those fields conveniently. The table gives the fallback and normalization rules used by both serialization and deserialization.

`MAX` is `Number.MAX_SAFE_INTEGER` (`2^53 − 1`). For fields typed as `number`, the rules below apply to finite values. Missing values, numeric strings, `NaN`, and `±Infinity` use the fallback for that field. Clamping preserves fractional values within the range.

| Field             | Type                                | Fallback    | Unit                    | Valid range and clamping                                                                               |
| ----------------- | ----------------------------------- | ----------- | ----------------------- | ------------------------------------------------------------------------------------------------------ |
| `version`         | `1`                                 | `1`         | —                       | Only `1`. An omitted version is treated as `1`. Any other supplied version resets the entire snapshot. |
| `id?`             | `string`                            | Omitted     | —                       | Strings, including the empty string. Other values omit the field.                                      |
| `text`            | `string`                            | `''`        | —                       | Any string.                                                                                            |
| `x`, `y`          | `number`                            | `0`, `0`    | px (parent coordinates) | Top-left rotation origin. Clamp to `[-MAX, MAX]`.                                                      |
| `width`, `height` | `number`                            | `100`, `30` | px (node-local)         | Clamp to `[1, MAX]`.                                                                                   |
| `fontSize`        | `number`                            | `14`        | px (node-local)         | Clamp to `[1, MAX]`.                                                                                   |
| `fontFamily`      | `string`                            | `'Arial'`   | —                       | Any string. Font availability is resolved at render time.                                              |
| `fontStyle`       | `string`                            | `'normal'`  | —                       | Any string. Use a style supported by the renderer.                                                     |
| `fill`            | `string`                            | `'#000000'` | —                       | Any string. Use a color supported by the renderer.                                                     |
| `align`           | `'left'` \| `'center'` \| `'right'` | `'left'`    | —                       | Other values fall back to `'left'`.                                                                    |
| `lineHeight`      | `number`                            | `1.2`       | Unitless multiplier     | Clamp to `[0.1, MAX]`.                                                                                 |
| `padding`         | `number`                            | `0`         | px (node-local)         | Clamp to `[0, MAX]`.                                                                                   |
| `rotation`        | `number`                            | `0`         | deg                     | Normalize to `(-180, 180]` by wrapping modulo 360. Both −180 and 180 map to 180.                       |

### Callbacks

| Field and type                                               | Default     | Behavior                                                                                                                                |
| ------------------------------------------------------------ | ----------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `onChange?: (snapshot: EditableTextSnapshot) => void`        | `undefined` | Receives state notifications during edits, selection changes, drag, transforms, and history updates. Calls can include equal snapshots. |
| `onEditStart?: () => void`                                   | `undefined` | Fires after the overlay opens.                                                                                                          |
| `onEditEnd?: () => void`                                     | `undefined` | Fires when an edit commits or cancels during normal operation.                                                                          |
| `onTransformEnd?: (snapshot: EditableTextSnapshot) => void`  | `undefined` | Fires after a completed transform settles, including any return tween.                                                                  |
| `onHistoryChange?: (snapshot: EditableTextSnapshot) => void` | `undefined` | Receives the current entry after history events, including clear.                                                                       |

### `BoundsClampOptions`

Pass finite values for numeric options. In the table, `stageLength` is the Stage length on the given axis in the clamping coordinate space.

| Field and type             | Default | Unit                    | Valid range and clamping                                                                                                                                                  |
| -------------------------- | ------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `padding?: number`         | `0`     | px (parent coordinates) | Clamp independently on each axis to `[0, max(0, stageLength / 2)]`. The inset reduces the available interval on both ends.                                                |
| `minVisibleRatio?: number` | `1`     | Unitless fraction       | Clamp to `[0, 1]`. Per axis, require the lesser of the rotated bounding box length × ratio and the available length after padding.                                        |
| `animate?: boolean`        | `true`  | —                       | `true` allows the controller to tween a required correction when `duration > 0`. `false` applies the correction immediately.                                              |
| `duration?: number`        | `0.2`   | s                       | `> 0` enables a tween of that duration when animation is enabled and correction is required. `<= 0` applies the correction immediately. The library imposes no upper cap. |

### `GestureOptions`

Pass finite values for numeric options. During resizing, the controller rounds the calculated font size with `Math.round` before clamping to the effective bounds. The bounds themselves may be fractional. A pinch scale of exactly `1` preserves the starting font size. Setting both `enablePinch` and `enableRotate` to `false` disables two-pointer transforms. A standalone `PointerEngine` ignores font-size options.

| Field and type              | Default | Unit              | Valid range and clamping                                                                                                                                   |
| --------------------------- | ------- | ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `enablePinch?: boolean`     | `true`  | —                 | `true` enables two-pointer scaling. `false` keeps gesture scale at `1`.                                                                                    |
| `enableRotate?: boolean`    | `true`  | —                 | `true` enables two-pointer rotation. `false` keeps gesture rotation at `0`.                                                                                |
| `doubleTapDelayMs?: number` | `300`   | ms                | Floor at `0` with no upper cap. Same-type tap releases must be separated by a time in `[0, max(0, doubleTapDelayMs)]`, inclusive.                          |
| `tapSlopPx?: number`        | `10`    | CSS px (viewport) | Floor at `0` with no upper cap. This inclusive Euclidean distance limit applies both from pointer-down during a tap and between two tap release positions. |
| `minFontSize?: number`      | `8`     | px (node-local)   | Effective lower bound is `max(1, minFontSize)`.                                                                                                            |
| `maxFontSize?: number`      | `256`   | px (node-local)   | Effective upper bound is `max(effectiveMinFontSize, maxFontSize)`. The library imposes no additional upper cap on this option.                             |

### `OverlayOptions`

| Field and type                       | Default | Unit                 | Valid range and clamping                                                                                                                                                                                         |
| ------------------------------------ | ------- | -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `submitOnEnter?: boolean`            | `false` | —                    | `true` makes Enter without Shift commit. Enter with Ctrl or Meta commits in either mode, including with Shift. Other Enter combinations retain native textarea behavior. The IME guard takes precedence.         |
| `placeholder?: string`               | `''`    | —                    | Any string. Assigned to the native textarea placeholder.                                                                                                                                                         |
| `zIndex?: number`                    | `1000`  | Unitless CSS integer | Use a finite integer whose string form is a CSS integer. Negative, zero, and positive values are allowed. The library stringifies it without rounding or clamping. The browser parses and applies CSS `z-index`. |
| `className?: string`                 | `''`    | —                    | Any string. Assigned to the textarea class attribute.                                                                                                                                                            |
| `keepCenterOnResize?: boolean`       | `true`  | —                    | `true` keeps the rotated center fixed when input changes the text box size. `false` keeps the node origin fixed.                                                                                                 |
| `adjustForVirtualKeyboard?: boolean` | `true`  | —                    | `true` enables focused textarea repositioning via `visualViewport` where supported. `false` disables that synchronization.                                                                                       |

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
- `ImeGuard` listens for composition events on its target. Call `isComposing(event)` before handling shortcuts. It returns `true` during tracked composition, when `event.isComposing` is true, when `event.keyCode === 229`, or when the absolute timestamp difference from the last `compositionend` is less than `50 ms`. Call `destroy()` to remove the listeners.
- `measureTextBox` measures explicit newline-delimited lines, using Canvas 2D measurement when available and a glyph-width estimate otherwise. Defaults are `fontStyle: 'normal'`, `lineHeight: 1`, `padding: 0`, and `minWidth: 1`. Width rounds up after adding padding, then applies the minimum. Height is line count × font size × line height plus twice the padding, with a floor of 1. An empty string counts as one line.
- `computeOverlayTransform` returns viewport `left` and `top` in CSS pixels, local node dimensions, effective scales, rotation in degrees, and the display pixel ratio. `attachVisualViewportSync` calls `onUpdate` immediately and on viewport resize or scroll when supported, then shifts a focused textarea vertically as needed. Its returned function removes listeners and clears the shift. Without `visualViewport` it returns a no-op.

### Inline editing and IME example

Use `openInlineEditor` with a node attached to a Stage. Use `bindEscape` to add a shortcut to a textarea you manage separately. Each function returns a cleanup function.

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

### Measurement and viewport sync example

In the browser, pass a node whose effective transform has no skew and a separate textarea attached to the DOM. Call the returned function to detach viewport synchronization.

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

`PointerEngine` attaches to the supplied element immediately. Both optional constructor arguments default to `{}`; omitted handlers are skipped. Tap positions and gesture centers use viewport CSS pixels. Scale is relative to the initial pair distance, or the first nonzero distance if the pointers start at the same position. Rotation accumulates in degrees. The transform starts with `scale: 1` and `rotation: 0`. Release reports `cancelled: false`; cancellation, capture loss, or teardown of an active transform reports `true`. `destroy()` releases captures, detaches listeners, and restores inline interaction styles. A single tap must release within `500 ms` of pointer-down. The first tap calls `onTap` immediately. A qualifying second tap calls `onDoubleTap`, or `onTap` if there is no double-tap handler.

`getPointerPairMetrics` returns the midpoint, Euclidean distance, and `atan2` angle in degrees for the vector from the first point to the second.

### Usage

Listen for gestures on a DOM element. Call the returned function to detach the gesture engine.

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

![Pointer gesture pipeline](./images/gesture-pipeline-en.svg)

## Serialization and history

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

`DEFAULT_TEXT_SNAPSHOT` is frozen. `serializeEditableText` returns a plain snapshot containing supported fields only. Use `JSON.stringify` for a string. `deserializeEditableText` accepts an object or JSON string and tolerates a missing version. Malformed JSON, non-record inputs (including arrays), and explicit versions other than `1` give a fresh default snapshot. Individual missing fields or invalid types use their fallbacks.

`SnapshotHistory` retains snapshot references, so treat each entry as immutable. Capacity defaults to `100`, includes the initial entry, and is floored to an integer of at least `1`; nonfinite capacity falls back to `100`. The default comparator uses `Object.is` and shallow own-key equality for plain records. A distinct push drops redo entries and evicts the oldest entry at capacity. `push`, `undo`, and `redo` return the resulting current entry and suppress notifications for no-ops. `clear()` retains the current entry and emits `clear`. `state` exposes the current entry, capacity, and traversal flags. `subscribe` returns an unsubscribe function.

### Usage

Restore a saved snapshot, step back one history entry, and save the resulting entry as JSON.

```ts
import { deserializeEditableText, serializeEditableText, SnapshotHistory } from 'konva-editable-text';

const initial = deserializeEditableText('{"version":1,"text":"First revision"}');
const history = new SnapshotHistory(initial);
history.push({ ...initial, text: 'Second revision' });
history.undo();
const json = JSON.stringify(serializeEditableText(history.current));
console.log(deserializeEditableText(json).text);
```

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

### Usage

Calculate a new origin around the visual center, then clamp the resized box to the Stage. Use the same coordinate space for both calculations.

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

### Usage

Paste into a `.tsx` file. Use the managed component or bind the hook to the Stage you create.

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

[Behavior](./behavior.md) · [Customizing](./customizing.md) · [Examples](./examples.md) · [Troubleshooting](./troubleshooting.md)
