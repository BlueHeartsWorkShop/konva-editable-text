# Customizing

[한국어](./customizing.ko.md) · [← README](../README.md)

## Style the textarea

Pass `overlay.className` and use a stylesheet that can reach the Stage document's body. In CSS Modules, pass the resolved class string. The editor sets layout, font, padding, color, and rotation inline to match the canvas text. Use the snapshot's text styles for matching canvas and textarea typography. CSS rules for the caret, focus ring, or placeholder can style the editor without affecting its measurements.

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

## Configure the Transformer and bounds

Create a controller with an existing Stage and Layer. Set editor, bounds, and gesture options when you construct it, then style the exposed Transformer instance. The example keeps the default corner anchors to preserve proportional resizing and asks for 60% of the rotated bounding box along each axis to remain in view when possible.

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
    placeholder: 'Type here',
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

Set `animate: false` for immediate boundary correction. Bounds apply when drag or transform finishes. Inline text growth uses `overlay.keepCenterOnResize`; its default keeps the center fixed even near a boundary. `gesture.minFontSize` and `gesture.maxFontSize` control font size limits for both Transformer resizing and pinch.

## Integrate with React

| Integration          | Use                                                                                                                                                                                                                                                             |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `EditableTextCanvas` | Let the component own the Stage and Layer. Pass the initial snapshot and behavior through `options`, and use callbacks such as `onHistoryChange` to observe edits. Pass host styling through div props.                                                         |
| `useEditableText`    | Bind to Stage and Layer refs you own. Use the returned snapshot, editing and selection flags, history flags, and actions to render toolbars or integrate with the rest of the canvas. Populate the refs before the hook's layout effect runs, as in the README. |

Keep ownership of your Stage and Layer in the integrating component when using the hook. Ref mutations alone do not schedule a React render. If the Stage or Layer is attached asynchronously, arrange a render after both refs are populated. Changes to callbacks are picked up on render. For a new document in the same Stage and Layer, call `loadSnapshot`. To reinitialize behavior options, remount the binding.

[React quick start](../README.md#react) · [API reference](./api.md)

## Persist JSON

Use the versioned snapshot as the stored document. This example commits any active edit before saving, and restores an existing value as a normal undoable load.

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

// When opening a saved document as a new history baseline:
const initial = deserializeEditableText(localStorage.getItem(key));
// Use initial as the options argument when creating a new controller.
```

A snapshot contains text, dimensions, position, and supported typography and rotation fields. Store Stage settings and application state separately. On restore, the deserializer falls back to defaults for malformed data or unsupported versions. Initialize from a saved snapshot when opening a fresh document. Use `loadSnapshot(snapshot, false)` when applying state without adding an undo entry. That flag does not reset an existing history stack.

## Wire an Undo/Redo toolbar

Add two buttons with IDs `undo` and `redo`. Use the controller subscription to keep disabled states in sync with edits and history traversal.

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

In React, bind the hook's `undo` and `redo` directly to the buttons and disable them using `canUndo` and `canRedo`. Undo and Redo cancel an open edit when invoked programmatically. A pointer press outside the textarea, including a click on a toolbar button, can commit the edit before the button's click handler runs.

## Manage multiple editable text nodes

Create one controller per text node on the same Stage and attached Layer. Deselect siblings when selection or editing begins. `deselect()` commits a sibling's active edit and hides its Transformer. This setup disables built-in pinch and rotation because each controller independently handles two-finger gestures on the Stage.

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

## Coordinate Stage zoom and pan

The demo sizes the Stage from its container and sets its scale and position to zoom around the viewport center. Run the same update when the zoom toggle or container size changes. For app-controlled pan, update `stage.position()` with your pan offset. The open textarea follows these Stage changes in CSS pixels. [Demo implementation](../demo/main.ts)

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

## Wait for web fonts

After registering the font with CSS `@font-face`, load the intended face using the initial text, which helps select the matching faces when the font uses Unicode ranges. Measure the box after the load and pass the measured dimensions to the controller. [FontFaceSet.load()](https://developer.mozilla.org/en-US/docs/Web/API/FontFaceSet/load)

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
