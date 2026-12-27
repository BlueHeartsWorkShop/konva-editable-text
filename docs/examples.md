# End-to-end examples

[한국어](./examples.ko.md) · [← README](../README.md)

Use one recipe at a time in a browser TypeScript project. Install the package and Konva with `pnpm add konva konva-editable-text`. For recipe 2, also install `react`, `react-dom`, and their TypeScript types. Use a bundler such as Vite, keep Konva on a single installed version, and use the browser entry `konva/lib/index.js` in these recipes. The sample canvases have fixed dimensions. Give them enough layout space or place them in a scrollable host.

For each mount function, save the block as its own module and call it with an element already attached to the page, such as `const dispose = mountEditor(document.getElementById('app')!)` for an existing `<div id="app"></div>`. Keep the returned function and call it before replacing the host, leaving the route, or remounting the recipe. For custom fonts, wait for the specific face to load before the first measurement.

## 1. Vanilla TypeScript full editor

**Pre-flight.** Save as `editor.ts` and call `mountEditor(host)`. Double-click or double-tap to edit. Use Ctrl/⌘+Enter to commit or Escape to cancel. Use **Export and save** to put the current snapshot in the JSON field and store it for this browser origin. **Import JSON** reads the field. **Restore saved JSON** reads the last explicit save. Storage failures appear in the status output.

**Invariants.** The toolbar commits an open edit before applying style, reads the current snapshot, and records changes through `loadSnapshot`. Resizing and rotation use the visual center in layer coordinates. Toolbar size changes use 2 px steps within 8–256 px. Programmatic loads apply the supplied origin directly. Drag and transform completion run the controller's bounds correction. Imports reject invalid JSON and unsupported root versions before applying a document. Within a version 1 object, the serializer defaults missing or invalid fields and normalizes numeric values. The color picker displays a fallback swatch for fills outside six-digit hex. Choosing a color with the picker updates the current snapshot’s fill.

```ts
import Konva from 'konva/lib/index.js';
import {
  centerToTopLeft,
  DEFAULT_TEXT_SNAPSHOT,
  EditableTextController,
  measureTextBox,
  topLeftToCenter,
  type EditableTextSnapshot,
} from 'konva-editable-text';

export function mountEditor(host: HTMLElement): () => void {
  const root = document.createElement('section');
  root.innerHTML = `
    <div role="group" aria-label="Text style">
      <button type="button" data-action="smaller" aria-label="Decrease font size">−</button>
      <button type="button" data-action="larger" aria-label="Increase font size">+</button>
      <label>Color <input data-color type="color"></label>
      <label>Alignment <select data-align>
        <option value="left">Left</option>
        <option value="center">Center</option>
        <option value="right">Right</option>
      </select></label>
      <button type="button" data-action="rotate">Rotate +45°</button>
      <button type="button" data-action="undo">Undo</button>
      <button type="button" data-action="redo">Redo</button>
    </div>
    <div data-canvas></div>
    <label>Snapshot JSON <textarea data-json rows="6"></textarea></label>
    <button type="button" data-action="export">Export and save</button>
    <button type="button" data-action="import">Import JSON</button>
    <button type="button" data-action="restore">Restore saved JSON</button>
    <output data-status role="status"></output>
  `;
  const canvas = root.querySelector<HTMLDivElement>('[data-canvas]')!;
  const color = root.querySelector<HTMLInputElement>('[data-color]')!;
  const align = root.querySelector<HTMLSelectElement>('[data-align]')!;
  const json = root.querySelector<HTMLTextAreaElement>('[data-json]')!;
  const status = root.querySelector<HTMLOutputElement>('[data-status]')!;
  const button = (action: string) => root.querySelector<HTMLButtonElement>(`[data-action="${action}"]`)!;
  const storageKey = 'cookbook:vanilla:v1';
  const events = new AbortController();

  host.append(root);
  const stage = new Konva.Stage({ container: canvas, width: 720, height: 360 });
  const layer = new Konva.Layer();
  stage.add(layer);

  const initial: EditableTextSnapshot = {
    ...DEFAULT_TEXT_SNAPSHOT,
    text: 'Double-click to edit',
    x: 230,
    y: 150,
    fontSize: 32,
    fill: '#243b65',
    padding: 6,
  };
  const controller = new EditableTextController(stage, layer, {
    ...initial,
    ...measureTextBox(initial.text, initial),
    bounds: { animate: false },
    gesture: { minFontSize: 8, maxFontSize: 256 },
  });
  stage.draw();

  const loadStyle = (update: (current: EditableTextSnapshot) => EditableTextSnapshot) => {
    controller.stopEditing(true);
    controller.loadSnapshot(update(controller.getSnapshot()));
  };

  const resize = (step: number) =>
    loadStyle((current) => {
      const fontSize = Math.min(256, Math.max(8, current.fontSize + step));
      if (fontSize === current.fontSize) return current;
      const { width, height } = measureTextBox(current.text, { ...current, fontSize });
      const center = topLeftToCenter(current, current.rotation);
      const position = centerToTopLeft(center, { width, height }, current.rotation);
      return { ...current, ...position, width, height, fontSize };
    });

  const listen = (element: HTMLElement, type: string, action: () => void) => {
    element.addEventListener(type, action, { signal: events.signal });
  };
  listen(button('smaller'), 'click', () => resize(-2));
  listen(button('larger'), 'click', () => resize(2));
  listen(color, 'change', () => loadStyle((current) => ({ ...current, fill: color.value })));
  listen(align, 'change', () => {
    const value = align.value;
    if (value === 'left' || value === 'center' || value === 'right') {
      loadStyle((current) => ({ ...current, align: value }));
    }
  });
  listen(button('rotate'), 'click', () =>
    loadStyle((current) => {
      const rotation = current.rotation + 45;
      const center = topLeftToCenter(current, current.rotation);
      return { ...current, ...centerToTopLeft(center, current, rotation), rotation };
    }),
  );
  listen(button('undo'), 'click', () => controller.undo());
  listen(button('redo'), 'click', () => controller.redo());

  const importSnapshot = (raw: string) => {
    const input: unknown = JSON.parse(raw);
    if (
      typeof input !== 'object' ||
      input === null ||
      Array.isArray(input) ||
      !('version' in input) ||
      input.version !== 1
    ) {
      throw new Error('Expected a version 1 text snapshot.');
    }
    controller.fromJSON(raw);
    json.value = controller.toJSON();
  };
  const report = (action: () => string) => {
    try {
      status.textContent = action();
    } catch (error) {
      status.textContent = error instanceof Error ? error.message : 'Operation failed.';
    }
  };

  listen(button('export'), 'click', () =>
    report(() => {
      controller.stopEditing(true);
      json.value = controller.toJSON();
      window.localStorage.setItem(storageKey, json.value);
      return 'Exported and saved.';
    }),
  );
  listen(button('import'), 'click', () =>
    report(() => {
      importSnapshot(json.value);
      return 'Imported.';
    }),
  );
  listen(button('restore'), 'click', () =>
    report(() => {
      const saved = window.localStorage.getItem(storageKey);
      if (saved === null) return 'No saved snapshot.';
      importSnapshot(saved);
      return 'Restored.';
    }),
  );

  const syncToolbar = () => {
    const snapshot = controller.getSnapshot();
    color.value = /^#[\da-f]{6}$/i.test(snapshot.fill) ? snapshot.fill : '#000000';
    align.value = snapshot.align;
    button('undo').disabled = !controller.history.canUndo();
    button('redo').disabled = !controller.history.canRedo();
  };
  const unsubscribe = controller.subscribe(syncToolbar);
  syncToolbar();

  return () => {
    events.abort();
    unsubscribe();
    controller.destroy();
    stage.destroy();
    root.remove();
  };
}
```

**Acceptance.** Edit the text, increase the size, and rotate twice. The center should stay fixed through the toolbar operations. Undo and redo the changes and check the button states. Save, change the text, and restore. Then try importing malformed JSON and confirm the editor retains its existing snapshot.

**Teardown.** Call the returned function to abort toolbar listeners, unsubscribe, and destroy the controller before the Stage. Any edit still open at destruction is cancelled. Explicitly saved JSON remains available to the next mount.

## 2. React full editor with `useEditableText`

**Pre-flight.** Save as `editor.tsx` and call `mountReactEditor(host)` in the browser. The first layout effect creates the custom Stage and Layer before the hook runs its layout effect. The hook owns the controller. Its options initialize a binding, and callbacks read the latest options. Apply later document changes through the hook API.

**Invariants.** The second argument to `loadSnapshot(snapshot, recordHistory)` is a boolean. Use `false` for every slider preview and `true` once on **Apply size**. Preview changes the live snapshot and notifies React while leaving the history cursor and redo branch in place. The example captures the original snapshot for **Cancel size** and prevents competing edits, canvas actions, and undo/redo during a preview. The controller cancels an active inline edit when loading a snapshot, so the slider is disabled during editing. A distinct committed snapshot creates an undo entry. A commit equal to the current history entry is deduplicated.

`onTransformEnd` saves the post-clamp snapshot after a Transformer or successful two-pointer transform. With `bounds.animate: false`, correction finishes synchronously. The persistence trigger is transform completion. Drag, text edits, toolbar size changes, and undo/redo can affect the live document independently of the stored transform checkpoint.

```tsx
import type KonvaTypes from 'konva';
import Konva from 'konva/lib/index.js';
import { StrictMode, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  computeCenterLockedPosition,
  DEFAULT_TEXT_SNAPSHOT,
  deserializeEditableText,
  measureTextBox,
  type EditableTextOptions,
  type EditableTextSnapshot,
  useEditableText,
} from 'konva-editable-text/react';

const storageKey = 'cookbook:react:transform:v1';

function initialSnapshot(): EditableTextSnapshot {
  try {
    const saved = window.localStorage.getItem(storageKey);
    if (saved !== null) {
      const input: unknown = JSON.parse(saved);
      if (typeof input === 'object' && input !== null && 'version' in input && input.version === 1) {
        return deserializeEditableText(input);
      }
    }
  } catch {
    // The editor can start even when storage cannot be read.
  }
  const snapshot = {
    ...DEFAULT_TEXT_SNAPSHOT,
    text: 'Select or edit this text',
    x: 160,
    y: 120,
    fontSize: 32,
    padding: 6,
    fill: '#243b65',
  };
  const { width, height } = measureTextBox(snapshot.text, snapshot);
  return { ...snapshot, width, height };
}

function Editor({ initial }: { initial: EditableTextSnapshot }) {
  const canvas = useRef<HTMLDivElement>(null);
  const stage = useRef<KonvaTypes.Stage | null>(null);
  const layer = useRef<KonvaTypes.Layer | null>(null);
  const [previewBase, setPreviewBase] = useState<EditableTextSnapshot | null>(null);
  const [status, setStatus] = useState('');

  // This setup must run before the hook reads the Stage and Layer refs.
  useLayoutEffect(() => {
    if (!canvas.current) return;
    stage.current = new Konva.Stage({ container: canvas.current, width: 720, height: 360 });
    layer.current = new Konva.Layer();
    stage.current.add(layer.current);
  }, []);

  const options: EditableTextOptions = {
    ...initial,
    bounds: { animate: false },
    onTransformEnd: (snapshot) => {
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(snapshot));
        setStatus('Transform saved.');
      } catch {
        setStatus('Transform applied. Saving failed.');
      }
    },
  };
  const editor = useEditableText(stage, layer, options);

  // Register Stage teardown after the hook registers controller teardown.
  useLayoutEffect(
    () => () => {
      stage.current?.destroy();
      stage.current = null;
      layer.current = null;
    },
    [],
  );

  const previewSize = (fontSize: number) => {
    const base = previewBase ?? editor.controller?.getSnapshot();
    if (!base || editor.isEditing) return;
    const { width, height } = measureTextBox(base.text, { ...base, fontSize });
    const position = computeCenterLockedPosition(base, { width, height }, base.rotation);
    setPreviewBase(base);
    editor.loadSnapshot({ ...base, ...position, width, height, fontSize }, false);
  };

  const finishPreview = (commit: boolean) => {
    const current = editor.controller?.getSnapshot();
    if (!previewBase || !current) return;
    editor.loadSnapshot(commit && current.fontSize !== previewBase.fontSize ? current : previewBase, commit);
    setPreviewBase(null);
  };

  const previewing = previewBase !== null;
  const fontSize = editor.snapshot?.fontSize ?? initial.fontSize;
  const disabled = !editor.controller || editor.isEditing;
  return (
    <section>
      <div role="group" aria-label="Editor controls">
        <button type="button" disabled={!editor.controller || previewing} onClick={editor.select}>
          Select
        </button>
        <button type="button" disabled={!editor.controller || previewing} onClick={editor.deselect}>
          Deselect
        </button>
        <button type="button" disabled={disabled || previewing} onClick={editor.startEditing}>
          Edit
        </button>
        <button type="button" disabled={disabled || previewing || !editor.canUndo} onClick={editor.undo}>
          Undo
        </button>
        <button type="button" disabled={disabled || previewing || !editor.canRedo} onClick={editor.redo}>
          Redo
        </button>
        <label>
          Font size ({fontSize}px)
          <input
            type="range"
            min={8}
            max={256}
            step={1}
            value={fontSize}
            disabled={disabled}
            onChange={(event) => previewSize(event.currentTarget.valueAsNumber)}
          />
        </label>
        <button type="button" disabled={!previewing} onClick={() => finishPreview(true)}>
          Apply size
        </button>
        <button type="button" disabled={!previewing} onClick={() => finishPreview(false)}>
          Cancel size
        </button>
      </div>
      <output role="status">
        {editor.isSelected ? 'Selected' : 'Unselected'} · {editor.isEditing ? 'Editing' : 'Idle'}
        {status && ` · ${status}`}
      </output>
      <div ref={canvas} style={{ pointerEvents: previewing ? 'none' : 'auto' }} />
    </section>
  );
}

export function mountReactEditor(host: HTMLElement): () => void {
  const initial = initialSnapshot();
  const root = createRoot(host);
  root.render(
    <StrictMode>
      <Editor initial={initial} />
    </StrictMode>,
  );
  return () => root.unmount();
}
```

**Acceptance.** Select and edit text to check both status indicators. Move the slider repeatedly, cancel, and check that the previous size returns. Move it again, apply, and undo once to return to the pre-preview size. Resize with a Transformer handle, reload, and verify the saved transform and text as they were at the checkpoint.

**Teardown.** Call the disposer to unmount the React root. The hook unsubscribes and destroys its controller. The later layout cleanup then destroys the Stage and clears both refs. In development Strict Mode, the setup and cleanup sequence can run twice. Each setup gets a fresh Stage, Layer, and controller.

## 3. Multi-text scene manager

**Pre-flight.** Save as `scene.ts` and call `mountScene(host)`. The manager owns a dedicated Stage container and one Layer. It creates one controller per text item. Click or tap an item to select it, double-click or double-tap to edit, and click or tap empty canvas to clear selection. Use the toolbar to add, duplicate, or delete.

**Invariants.** A controller subscription detects selection transitions, and `onEditStart` also enforces exclusive ownership. Selecting an item commits any sibling edit through `deselect()`. A guard prevents synchronous notifications during deselection from reactivating a sibling. An empty-canvas click must also begin on the Stage because starting an edit can hide the text before Konva resolves the click target. Each controller installs a PointerEngine on the same container. This recipe sets both `enablePinch` and `enableRotate` to `false` so per-item gesture engines cannot compete for the same two pointers. Single-pointer selection, text dragging, and Transformer handles remain available. The dedicated container starts with the three inline interaction styles used by PointerEngine, so deleting controllers in any order keeps those styles consistent.

The version 1 scene envelope stores item snapshots in draw order. Item IDs are optional. The manager tracks controller identity and omits the source ID when duplicating. Export commits the active edit. Restore validates the envelope and each item's version, normalizes fields through the library serializer, and builds the replacement before destroying the old entries. An empty array is a valid empty scene. A restored scene starts with no active item and fresh per-item histories.

```ts
import Konva from 'konva/lib/index.js';
import {
  DEFAULT_TEXT_SNAPSHOT,
  deserializeEditableText,
  EditableTextController,
  measureTextBox,
  type EditableTextSnapshot,
} from 'konva-editable-text';

interface Scene {
  version: 1;
  items: EditableTextSnapshot[];
}

function parseScene(raw: string): Scene {
  const input: unknown = JSON.parse(raw);
  if (
    typeof input !== 'object' ||
    input === null ||
    Array.isArray(input) ||
    !('version' in input) ||
    input.version !== 1 ||
    !('items' in input) ||
    !Array.isArray(input.items)
  ) {
    throw new Error('Expected a version 1 scene with an items array.');
  }
  const items = input.items.map((item: unknown) => {
    if (
      typeof item !== 'object' ||
      item === null ||
      Array.isArray(item) ||
      !('version' in item) ||
      item.version !== 1
    ) {
      throw new Error('Every scene item must be a version 1 text snapshot.');
    }
    return deserializeEditableText(item);
  });
  return { version: 1, items };
}

export function mountScene(host: HTMLElement): () => void {
  const root = document.createElement('section');
  root.innerHTML = `
    <button type="button" data-action="add">Add text</button>
    <button type="button" data-action="duplicate">Duplicate selected</button>
    <button type="button" data-action="delete">Delete selected</button>
    <div data-canvas style="touch-action: none; -webkit-user-select: none; user-select: none"></div>
    <label>Scene JSON <textarea rows="8"></textarea></label>
    <button type="button" data-action="export">Export scene</button>
    <button type="button" data-action="restore">Restore scene</button>
    <output role="status"></output>
  `;
  const button = (action: string) => root.querySelector<HTMLButtonElement>(`[data-action="${action}"]`)!;
  const canvas = root.querySelector<HTMLDivElement>('[data-canvas]')!;
  const json = root.querySelector('textarea')!;
  const status = root.querySelector('output')!;
  const events = new AbortController();

  host.append(root);
  const stage = new Konva.Stage({ container: canvas, width: 720, height: 400 });
  const layer = new Konva.Layer();
  stage.add(layer);

  type Entry = { controller: EditableTextController; unsubscribe: () => void };
  let entries: Entry[] = [];
  let active: EditableTextController | null = null;
  let coordinating = false;

  const syncButtons = () => {
    button('duplicate').disabled = active === null;
    button('delete').disabled = active === null;
  };

  const selectOnly = (next: EditableTextController | null) => {
    if (coordinating) return;
    coordinating = true;
    try {
      active = next;
      for (const { controller } of entries) {
        if (controller !== next && (controller.isSelected || controller.isEditing)) {
          controller.deselect();
        }
      }
      if (next) {
        next.select();
        next.transformer.moveToTop();
      }
    } finally {
      coordinating = false;
      syncButtons();
    }
  };

  const createEntry = (snapshot: EditableTextSnapshot): Entry => {
    const controller = new EditableTextController(stage, layer, {
      ...snapshot,
      bounds: { animate: false },
      gesture: { enablePinch: false, enableRotate: false },
      onEditStart: () => selectOnly(controller),
    });
    let wasSelected = controller.isSelected;
    const unsubscribe = controller.subscribe(() => {
      const selected = controller.isSelected;
      const changed = selected !== wasSelected;
      wasSelected = selected;
      if (!changed || coordinating) return;
      if (selected) selectOnly(controller);
      else if (active === controller) selectOnly(null);
    });
    return { controller, unsubscribe };
  };

  const destroyEntry = ({ controller, unsubscribe }: Entry) => {
    unsubscribe();
    controller.destroy();
  };

  const add = (snapshot: EditableTextSnapshot) => {
    const entry = createEntry(snapshot);
    entries.push(entry);
    selectOnly(entry.controller);
  };

  const listen = (action: string, handle: () => void) => {
    button(action).addEventListener('click', handle, { signal: events.signal });
  };

  listen('add', () => {
    const count = entries.length;
    const snapshot: EditableTextSnapshot = {
      ...DEFAULT_TEXT_SNAPSHOT,
      text: 'New text',
      x: 48 + (count % 6) * 24,
      y: 48 + (count % 6) * 24,
      fontSize: 28,
      padding: 6,
    };
    const { width, height } = measureTextBox(snapshot.text, snapshot);
    add({ ...snapshot, width, height });
  });

  listen('duplicate', () => {
    if (!active) return;
    active.stopEditing(true);
    const snapshot = active.getSnapshot();
    add({ ...snapshot, id: undefined, x: snapshot.x + 16, y: snapshot.y + 16 });
  });

  listen('delete', () => {
    const entry = entries.find(({ controller }) => controller === active);
    if (!entry) return;
    active = null;
    entries = entries.filter((item) => item !== entry);
    destroyEntry(entry);
    syncButtons();
  });

  let pressStartedOnStage = false;
  stage.on('mousedown.scene touchstart.scene', (event) => {
    pressStartedOnStage = event.target === stage;
  });
  stage.on('click.scene tap.scene', (event) => {
    const clickedEmptyStage = pressStartedOnStage && event.target === stage;
    pressStartedOnStage = false;
    if (clickedEmptyStage) selectOnly(null);
  });

  listen('export', () => {
    active?.stopEditing(true);
    const scene: Scene = {
      version: 1,
      items: entries.map(({ controller }) => controller.getSnapshot()),
    };
    json.value = JSON.stringify(scene, null, 2);
    status.textContent = 'Scene exported.';
  });

  listen('restore', () => {
    const replacement: Entry[] = [];
    try {
      const scene = parseScene(json.value);
      for (const snapshot of scene.items) replacement.push(createEntry(snapshot));
    } catch (error) {
      for (const entry of replacement) destroyEntry(entry);
      status.textContent = error instanceof Error ? error.message : 'Restore failed.';
      return;
    }
    const previous = entries;
    entries = replacement;
    active = null;
    for (const entry of previous) destroyEntry(entry);
    syncButtons();
    status.textContent = 'Scene restored.';
  });

  syncButtons();
  button('add').click();
  stage.draw();

  return () => {
    events.abort();
    stage.off('.scene');
    for (const entry of entries) destroyEntry(entry);
    entries = [];
    active = null;
    stage.destroy();
    root.remove();
  };
}
```

**Acceptance.** Add and duplicate texts, switch selections while editing, and check that only one Transformer is active. Click empty canvas and verify that duplicate and delete are disabled. Export, delete an item, and restore. Try `{"version":1,"items":[null]}` and confirm the existing scene remains in place. Restore `{"version":1,"items":[]}` to clear the scene.

**Teardown.** Abort toolbar listeners, remove the namespaced Stage handlers, and unsubscribe and destroy every controller before destroying the Stage. The dedicated container is removed with the recipe.

## 4. Stage wheel zoom and drag pan

**Pre-flight.** Save as `viewport.ts` and call `mountViewport(host)`. Wheel over the canvas to zoom. Start a primary mouse drag on bare Stage to pan. Drag text or its Transformer handles to manipulate the document. Double-click the text to test inline editing. **Reset view** restores unit scale and zero position.

**Invariants.** Convert the Stage-relative pointer to a world point using the old scale and position. Choose a uniform scale in the 0.25–4 range, then solve the new Stage position so that the same world point stays under the pointer. The viewport changes leave the text snapshot and its undo history untouched. The overlay listens to transform attributes on the text node and its ancestors, including the Stage. Stage scale and position changes therefore update the live textarea in CSS pixels without an application-side overlay calculation. Read the translation with `stage.position()` and write it with `stage.x()` and `stage.y()`. In Konva 9, the combined position setter batches transform cache invalidation until after synchronous change listeners have run. The individual setters let the overlay read the new absolute transform during those callbacks.

The textarea is a separate DOM element. To keep editing active when testing wheel zoom, place the pointer over the canvas outside the textarea and use the wheel without clicking. Starting a pan with a pointer press on bare Stage commits the current edit through outside-pointer handling. This recipe gives mouse drags on empty canvas to the viewport and leaves touch input to the controller.

```ts
import type KonvaTypes from 'konva';
import Konva from 'konva/lib/index.js';
import { DEFAULT_TEXT_SNAPSHOT, EditableTextController, measureTextBox } from 'konva-editable-text';

export function mountViewport(host: HTMLElement): () => void {
  const root = document.createElement('section');
  const reset = document.createElement('button');
  reset.type = 'button';
  reset.textContent = 'Reset view';
  const canvas = document.createElement('div');
  root.append(reset, canvas);
  host.append(root);

  const stage = new Konva.Stage({ container: canvas, width: 720, height: 400 });
  const layer = new Konva.Layer();
  stage.add(layer);
  const initial = {
    ...DEFAULT_TEXT_SNAPSHOT,
    text: 'Zoom at the cursor',
    x: 200,
    y: 130,
    fontSize: 32,
    padding: 6,
    rotation: 15,
  };
  const { width, height } = measureTextBox(initial.text, initial);
  const controller = new EditableTextController(stage, layer, {
    ...initial,
    width,
    height,
    bounds: { animate: false, minVisibleRatio: 0.25 },
  });
  stage.draw();

  stage.on('wheel.viewport', (event: KonvaTypes.KonvaEventObject<WheelEvent>) => {
    if (stage.isDragging() || controller.textNode.isDragging() || controller.transformer.isTransforming()) return;
    const pointer = stage.getPointerPosition();
    if (!pointer) return;
    if (event.evt.cancelable) event.evt.preventDefault();
    const oldScale = stage.scaleX();
    const oldPosition = stage.position();
    const scale = Math.min(4, Math.max(0.25, oldScale * (event.evt.deltaY < 0 ? 1.1 : 1 / 1.1)));
    if (scale === oldScale || event.evt.deltaY === 0) return;

    const world = {
      x: (pointer.x - oldPosition.x) / oldScale,
      y: (pointer.y - oldPosition.y) / oldScale,
    };
    stage.scale({ x: scale, y: scale });
    // Set each axis so overlay listeners read an up-to-date absolute transform.
    stage.x(pointer.x - world.x * scale);
    stage.y(pointer.y - world.y * scale);
    stage.batchDraw();
  });

  // Start a mouse pan only on bare Stage. Text and handles keep their own drag behavior.
  stage.on('mousedown.viewport', (event: KonvaTypes.KonvaEventObject<MouseEvent>) => {
    if (event.target === stage && event.evt.button === 0) {
      controller.deselect();
      stage.startDrag(event);
    }
  });

  const events = new AbortController();
  const stopPan = () => {
    if (stage.isDragging()) stage.stopDrag();
  };
  window.addEventListener('blur', stopPan, { signal: events.signal });
  reset.addEventListener(
    'click',
    () => {
      stopPan();
      stage.scale({ x: 1, y: 1 });
      stage.x(0);
      stage.y(0);
      stage.batchDraw();
    },
    { signal: events.signal },
  );

  return () => {
    events.abort();
    stage.off('.viewport');
    stopPan();
    controller.destroy();
    stage.destroy();
    root.remove();
  };
}
```

**Acceptance.** Wheel in and out with the pointer over a recognizable canvas point. It should remain under the cursor at each zoom step. Pan, start editing, and wheel over the surrounding canvas. Check that the textarea follows the same transformed position, rotation, and scale as the text. Reset and check that the Stage returns to its origin at scale 1.

**Teardown.** Abort the reset and window blur listeners, remove the Stage handlers by namespace, and stop any active pan. Destroy the controller before the Stage to release the overlay and pointer listeners.

## 5. Standalone headless building blocks

Each block is a separate module. Use the core entry point and run the three mount functions against an attached host. The geometry block can run on its own.

### 5.1 IME-safe textarea with `ImeGuard`

**Pre-flight.** Call `mountImeField(host, onCommit, initialValue)` with a synchronous save callback, for example `mountImeField(host, (text) => console.log(text), 'Draft')`.

**Invariants.** The guard runs before any shortcut or `preventDefault()`. It checks composition events, `isComposing`, legacy key code 229, and a timestamp difference under 50 ms from the last `compositionend`. Ctrl/⌘+Enter saves, Escape restores the last saved value, and plain Enter inserts a newline.

```ts
import { ImeGuard } from 'konva-editable-text';

export function mountImeField(host: HTMLElement, onCommit: (value: string) => void, initial = ''): () => void {
  const field = document.createElement('textarea');
  field.setAttribute('aria-label', 'Note');
  field.placeholder = 'Ctrl/⌘+Enter to save; Escape to revert';
  field.value = initial;
  host.append(field);

  let committed = initial;
  const guard = new ImeGuard(field);
  const onKeyDown = (event: KeyboardEvent) => {
    if (guard.isComposing(event)) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      field.value = committed;
    } else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      onCommit(field.value);
      committed = field.value;
    }
  };
  field.addEventListener('keydown', onKeyDown);

  return () => {
    field.removeEventListener('keydown', onKeyDown);
    guard.destroy();
    field.remove();
  };
}
```

**Acceptance and teardown.** With an IME active, use Enter to accept a candidate and confirm the save callback has not run. After composition finishes, use Ctrl/⌘+Enter to save. Call the disposer to remove the keyboard listener, destroy the guard, and remove the textarea.

### 5.2 Pinch and rotation on a DOM surface with `PointerEngine`

**Pre-flight.** Call `mountPinchSurface(host)` on a Pointer Events browser with two same-type pointers, such as two touch contacts. Keep the surface and its ancestors free of CSS scaling and rotation for this coordinate mapping.

**Invariants.** The engine reports relative scale, accumulated degrees, and a midpoint in viewport CSS pixels. Each update uses the pose captured at gesture start. The midpoint delta translates the card. Scale and rotation pivot about the card's center. Cancellation restores the captured pose. A successful end keeps the last pose as the starting point for the next gesture.

```ts
import { PointerEngine, type Point } from 'konva-editable-text';

interface Pose {
  x: number;
  y: number;
  scale: number;
  rotation: number;
}

export function mountPinchSurface(host: HTMLElement): () => void {
  const surface = document.createElement('div');
  surface.setAttribute('aria-label', 'Two-finger gesture area');
  Object.assign(surface.style, {
    display: 'grid',
    placeItems: 'center',
    width: 'min(100%, 520px)',
    height: '280px',
    overflow: 'hidden',
    background: '#e7edf7',
  });
  const card = document.createElement('div');
  card.textContent = 'Pinch or rotate with two fingers';
  Object.assign(card.style, {
    padding: '16px',
    background: '#243b65',
    color: '#fff',
    transformOrigin: 'center',
    pointerEvents: 'none',
  });
  surface.append(card);
  host.append(surface);

  let pose: Pose = { x: 0, y: 0, scale: 1, rotation: 0 };
  let start: { pose: Pose; center: Point } | undefined;
  const paint = () => {
    card.style.transform = `translate(${pose.x}px, ${pose.y}px) rotate(${pose.rotation}deg) scale(${pose.scale})`;
  };
  const engine = new PointerEngine(
    surface,
    {
      onTransformStart: ({ center }) => {
        start = { pose, center };
      },
      onTransform: ({ center, scale, rotation }) => {
        if (!start) return;
        pose = {
          x: start.pose.x + center.x - start.center.x,
          y: start.pose.y + center.y - start.center.y,
          scale: Math.min(4, Math.max(0.25, start.pose.scale * scale)),
          rotation: start.pose.rotation + rotation,
        };
        paint();
      },
      onTransformEnd: (cancelled) => {
        if (cancelled && start) {
          pose = start.pose;
          paint();
        }
        start = undefined;
      },
    },
    { enablePinch: true, enableRotate: true },
  );

  paint();
  return () => {
    engine.destroy();
    surface.remove();
  };
}
```

**Acceptance and teardown.** Pinch and rotate twice to verify that the second gesture starts at the first gesture's final pose. Cancel a gesture through `pointercancel` or `lostpointercapture` and verify rollback. Destroy the engine before removing its surface so it can release pointer capture, remove listeners, cancel an active transform, and restore the surface's inline styles.

### 5.3 Bounded custom-state history with `SnapshotHistory<T>`

**Pre-flight.** Call `mountCounterHistory(host)`. Pass immutable snapshots to the history. For nested state, replace modified branches or supply a suitable equality function as the third constructor argument.

**Invariants.** The limit of three entries includes the current snapshot. `subscribe` receives the event and current snapshot on a history change. Render once explicitly at setup. A distinct push after undo discards the redo branch. The default comparator shallowly deduplicates plain records.

```ts
import { SnapshotHistory } from 'konva-editable-text';

type Counter = Readonly<{ count: number }>;

export function mountCounterHistory(host: HTMLElement): () => void {
  const root = document.createElement('section');
  root.innerHTML = `
    <output role="status"></output>
    <button type="button" data-increment>Increment</button>
    <button type="button" data-undo>Undo</button>
    <button type="button" data-redo>Redo</button>
  `;
  const count = root.querySelector('output')!;
  const increment = root.querySelector<HTMLButtonElement>('[data-increment]')!;
  const undo = root.querySelector<HTMLButtonElement>('[data-undo]')!;
  const redo = root.querySelector<HTMLButtonElement>('[data-redo]')!;
  host.append(root);

  const history = new SnapshotHistory<Counter>({ count: 0 }, 3);
  const render = (state: Counter) => {
    count.value = String(state.count);
    undo.disabled = !history.canUndo();
    redo.disabled = !history.canRedo();
  };
  const unsubscribe = history.subscribe((_event, state) => render(state));
  render(history.current);

  const events = new AbortController();
  const options = { signal: events.signal };
  increment.addEventListener(
    'click',
    () => {
      history.push({ count: history.current.count + 1 });
    },
    options,
  );
  undo.addEventListener('click', () => history.undo(), options);
  redo.addEventListener('click', () => history.redo(), options);

  return () => {
    events.abort();
    unsubscribe();
    root.remove();
  };
}
```

**Acceptance and teardown.** Increment three times, then undo twice. The oldest retained count is 1. Increment from there and verify redo becomes unavailable. Call the disposer to abort the UI listeners, unsubscribe from the history, and remove the UI.

### 5.4 Measure, lock the center, then clamp

**Pre-flight.** Run the module as-is or call `fitText(current, text, viewport, bounds)`. The current box and the viewport must use the same coordinate units, with viewport origin at `(0, 0)`. The box uses a top-left rotation origin with zero offset. Use positive finite dimensions.

**Invariants.** `measureTextBox` uses canvas text metrics when a 2D context is available, with estimated widths otherwise. `computeCenterLockedPosition` preserves the center at the current rotation. `computeClampedPosition` then shifts the rotated axis-aligned bounding box to meet the visible fraction along each axis where possible. When clamping shifts the box, fitting within the requested visibility takes priority over retaining its center. The geometry is synchronous. The bounds option `animate` is used by the controller.

```ts
import {
  computeCenterLockedPosition,
  computeClampedPosition,
  DEFAULT_TEXT_SNAPSHOT,
  measureTextBox,
  type BoundsClampOptions,
  type EditableTextSnapshot,
  type Size,
} from 'konva-editable-text';

export function fitText(
  current: EditableTextSnapshot,
  text: string,
  viewport: Size,
  bounds: BoundsClampOptions = { padding: 12, minVisibleRatio: 1 },
): { snapshot: EditableTextSnapshot; clamped: boolean } {
  const { width, height } = measureTextBox(text, { ...current, minWidth: current.fontSize });
  const position = computeCenterLockedPosition(current, { width, height }, current.rotation);
  const next = { ...current, ...position, text, width, height };
  const { x, y, clamped } = computeClampedPosition(next, next.rotation, viewport, bounds);
  return { snapshot: { ...next, x, y }, clamped };
}

const current: EditableTextSnapshot = {
  ...DEFAULT_TEXT_SNAPSHOT,
  text: 'Gate A4',
  x: 16,
  y: 20,
  width: 112,
  height: 30,
  rotation: 20,
  fontSize: 20,
};
const result = fitText(current, 'Gate B12\nBoarding', { width: 320, height: 180 });
console.log(result.snapshot, result.clamped);
```

**Acceptance and teardown.** Run with a large viewport and a box well inside it to check the unchanged center. Move the box near an edge to exercise clamping and inspect `clamped`. The function creates no Stage, listeners, or DOM nodes attached to the page. No teardown is required.

## 6. Testing and mocking with Vitest and jsdom

**Pre-flight.** Install `vitest` and `jsdom` as dev dependencies if needed. Save as `tests/unit/cookbook-controller.test.ts` and run `pnpm exec vitest run tests/unit/cookbook-controller.test.ts`. The per-file directive selects jsdom. Import Konva's browser build so the controller and fixture run against the same Konva runtime.

**Invariants.** Stub the narrow canvas surface used by this test before constructing the Stage. Turn off Konva auto-drawing, disable bounds animation and virtual-keyboard adjustment, and drive edit completion with synchronous DOM events. This verifies edit, history, and teardown. Real canvas rasterization, native IME event ordering, and visual overlay alignment belong in browser tests.

```ts
// @vitest-environment jsdom
import type KonvaTypes from 'konva';
import Konva from 'konva/lib/index.js';
import { expect, it, vi } from 'vitest';
import { DEFAULT_TEXT_SNAPSHOT, EditableTextController } from 'konva-editable-text';

it('commits an inline edit, undoes it, and removes an open overlay on destroy', () => {
  const context = {
    scale: vi.fn(),
    clearRect: vi.fn(),
    measureText: (text: string) => ({ width: Array.from(text).length * 10 }),
  } as unknown as CanvasRenderingContext2D;
  const getContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context);
  const autoDraw = Konva.autoDrawEnabled;
  const container = document.createElement('div');
  document.body.append(container);
  let stage: KonvaTypes.Stage | undefined;
  let controller: EditableTextController | undefined;

  try {
    Konva.autoDrawEnabled = false;
    stage = new Konva.Stage({ container, width: 320, height: 200 });
    const layer = new Konva.Layer();
    stage.add(layer);
    controller = new EditableTextController(stage, layer, {
      ...DEFAULT_TEXT_SNAPSHOT,
      x: 48,
      y: 48,
      text: 'Before',
      bounds: { animate: false },
      overlay: { submitOnEnter: true, adjustForVirtualKeyboard: false },
    });

    controller.startEditing();
    const field = document.querySelector<HTMLTextAreaElement>('textarea[aria-label="Edit text"]');
    if (!field) throw new Error('Expected an inline textarea');
    field.value = 'After';
    field.dispatchEvent(new Event('input', { bubbles: true }));
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    expect(controller.isEditing).toBe(false);
    expect(field.isConnected).toBe(false);
    expect(controller.history.canUndo()).toBe(true);
    expect(controller.getSnapshot().text).toBe('After');

    controller.undo();
    expect(controller.getSnapshot().text).toBe('Before');
    controller.startEditing();
    const openField = document.querySelector('textarea[aria-label="Edit text"]');
    expect(openField?.isConnected).toBe(true);
    controller.destroy();
    expect(openField?.isConnected).toBe(false);
    expect(layer.getChildren()).toHaveLength(0);
  } finally {
    controller?.destroy();
    stage?.destroy();
    container.remove();
    Konva.autoDrawEnabled = autoDraw;
    getContext.mockRestore();
  }
});
```

**Acceptance and teardown.** The test checks that Enter commits, Undo restores the prior text, and destroying an active editor removes its textarea and Konva nodes. The `finally` block also cleans up after a failed assertion and restores the canvas spy and Konva global.

[API reference](./api.md) · [Behavior](./behavior.md) · [Customizing](./customizing.md) · [Troubleshooting](./troubleshooting.md)
