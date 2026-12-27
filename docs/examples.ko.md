# 처음부터 끝까지 따라 하는 예제

[English](./examples.md) · [← README](../README.ko.md)

브라우저용 TypeScript 프로젝트에서 예제를 하나씩 실행합니다. `pnpm add konva konva-editable-text`로 패키지와 Konva를 설치하세요. 예제 2에는 `react`, `react-dom`, 그리고 두 패키지의 TypeScript 타입도 필요합니다. Vite 같은 번들러를 사용하고 Konva는 한 버전만 설치하세요. 이 예제에서는 브라우저 진입점인 `konva/lib/index.js`를 사용합니다. 예제 캔버스는 크기가 고정되어 있으므로 충분한 공간을 확보하거나 스크롤 가능한 컨테이너에 배치하세요.

각 마운트 함수 블록을 별도 모듈로 저장하고 페이지에 이미 연결된 요소를 전달합니다. 예를 들어 `<div id="app"></div>`가 있으면 `const dispose = mountEditor(document.getElementById('app')!)`로 예제 1을 실행합니다. 반환된 함수를 보관하고 호스트를 교체하거나, 라우트를 벗어나거나, 예제를 다시 마운트하기 전에 호출하세요. 커스텀 글꼴은 처음 측정하기 전에 사용할 글꼴 파일의 로딩이 완료될 때까지 기다리세요.

## 1. Vanilla TypeScript 전체 편집기

**사전 점검.** `editor.ts`로 저장하고 `mountEditor(host)`를 호출합니다. 더블 클릭이나 더블 탭으로 편집을 시작합니다. Ctrl/⌘+Enter로 확정하고 Escape로 취소합니다. **Export and save**는 현재 스냅샷을 JSON 입력란에 표시하고 현재 브라우저 origin에 저장합니다. **Import JSON**은 입력란에서, **Restore saved JSON**은 마지막으로 명시적으로 저장한 데이터에서 읽습니다. 저장소 오류는 상태 영역에 표시됩니다.

**불변 조건.** 도구 모음은 열려 있는 편집을 확정한 뒤 현재 스냅샷을 읽고 `loadSnapshot`으로 스타일 변경을 기록합니다. 크기 변경과 회전은 레이어 좌표계의 시각적 중심을 기준으로 합니다. 글꼴 크기는 도구 모음에서 8–256 px 범위 안에서 2 px씩 변경합니다. 코드에서 스냅샷을 불러오면 전달한 원점을 그대로 적용합니다. 드래그와 변형이 끝날 때는 컨트롤러가 경계를 보정합니다. 가져오기는 잘못된 JSON이나 지원하지 않는 최상위 버전을 적용하기 전에 거부합니다. 버전 1 객체에서 누락되거나 유효하지 않은 필드는 직렬화 모듈이 기본값으로 채우고 숫자 값은 정규화합니다. 색상 선택기는 6자리 16진수 형식이 아닌 채우기 색에 대체 색상을 표시합니다. 색상 선택기를 조작해 색상을 선택하면 현재 스냅샷의 채우기 색을 갱신합니다.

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

**동작 확인.** 텍스트를 편집한 후 크기를 키우고 두 번 회전합니다. 도구 모음을 조작하는 동안 중심이 그대로 유지되어야 합니다. 변경을 실행 취소하고 다시 실행하면서 버튼 상태를 확인합니다. 저장한 뒤 텍스트를 바꾸고 복원합니다. 잘못된 JSON도 가져와 보고 편집기가 기존 스냅샷을 유지하는지 확인합니다.

**정리.** 반환된 함수를 호출해 도구 모음 리스너를 해제하고 구독을 종료한 뒤, Stage보다 먼저 컨트롤러를 파괴합니다. 파괴 시 열려 있는 편집은 취소됩니다. 명시적으로 저장한 JSON은 다음 마운트에서도 불러올 수 있습니다.

## 2. `useEditableText`를 사용하는 React 전체 편집기

**사전 점검.** `editor.tsx`로 저장하고 브라우저에서 `mountReactEditor(host)`를 호출합니다. 첫 번째 레이아웃 이펙트에서 직접 Stage와 Layer를 만든 뒤 훅의 레이아웃 이펙트가 실행됩니다. 컨트롤러의 생명주기는 훅이 관리합니다. 옵션으로 바인딩을 초기화하며 콜백은 최신 옵션을 참조합니다. 초기화 이후 문서를 변경할 때는 훅 API를 사용합니다.

**불변 조건.** `loadSnapshot(snapshot, recordHistory)`의 두 번째 인자는 boolean입니다. 슬라이더 미리보기마다 `false`를 전달하고 **Apply size**에서 한 번 `true`를 전달합니다. 미리보기는 현재 스냅샷을 바꾸고 React에 알리며 이력 커서와 다시 실행 분기는 유지합니다. 예제는 **Cancel size**를 위해 원본 스냅샷을 보관하고 미리보기 중에는 다른 편집, 캔버스 조작, 실행 취소와 다시 실행을 막습니다. 컨트롤러는 스냅샷을 불러올 때 진행 중인 인라인 편집을 취소하므로 편집 동안 슬라이더를 비활성화합니다. 현재 이력 항목과 다른 스냅샷을 확정하면 실행 취소 항목이 하나 생깁니다. 같은 스냅샷을 확정하면 중복 항목을 추가하지 않습니다.

`onTransformEnd`는 Transformer 조작이나 성공한 두 포인터 변형이 끝나면 경계 보정 후의 스냅샷을 저장합니다. `bounds.animate: false`이면 보정은 동기적으로 끝납니다. 저장은 변형 완료 시점에 이루어집니다. 드래그, 텍스트 편집, 도구 모음의 크기 변경, 실행 취소와 다시 실행은 저장된 변형 시점 스냅샷과 별개로 현재 문서를 바꿀 수 있습니다.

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

**동작 확인.** 텍스트를 선택하고 편집해 두 상태 표시를 확인합니다. 슬라이더를 여러 번 움직이고 취소했을 때 이전 크기로 돌아오는지 확인합니다. 다시 움직이고 적용한 후 실행 취소 한 번으로 미리보기 이전 크기로 돌아가는지 확인합니다. Transformer 핸들로 크기를 바꾸고 페이지를 새로고침해 저장 시점의 변형과 텍스트가 복원되는지 확인합니다.

**정리.** 반환된 함수로 React 루트를 언마운트합니다. 훅이 구독을 해제하고 컨트롤러를 파괴합니다. 뒤에 등록한 레이아웃 정리 함수가 Stage를 파괴하고 두 ref를 비웁니다. 개발 환경의 Strict Mode에서는 설정과 정리가 두 차례 실행될 수 있습니다. 설정할 때마다 새 Stage, Layer, 컨트롤러가 만들어집니다.

## 3. 여러 텍스트를 관리하는 씬 매니저

**사전 점검.** `scene.ts`로 저장하고 `mountScene(host)`를 호출합니다. 매니저는 전용 Stage 컨테이너와 하나의 Layer를 만들고 텍스트마다 컨트롤러를 생성합니다. 항목을 클릭하거나 탭하면 선택되고 더블 클릭이나 더블 탭으로 편집을 시작합니다. 캔버스의 빈 곳을 클릭하거나 탭하면 선택이 해제됩니다. 도구 모음으로 추가, 복제, 삭제를 실행합니다.

**불변 조건.** 컨트롤러 구독에서 선택 상태의 전환을 감지하고 `onEditStart`에서도 활성 항목을 하나로 제한합니다. 항목을 선택하면 다른 항목의 편집이 `deselect()`로 확정됩니다. 재진입 가드를 두어 선택을 해제할 때의 동기 알림이 다른 항목을 다시 활성화하지 않도록 합니다. 빈 캔버스 클릭은 Stage에서 시작해야 합니다. 편집을 시작하면 Konva가 클릭 대상을 확정하기 전에 텍스트가 숨겨질 수 있기 때문입니다. 각 컨트롤러는 같은 컨테이너에 PointerEngine을 설치합니다. 예제는 `enablePinch`와 `enableRotate`를 모두 `false`로 설정해 여러 제스처 엔진이 같은 두 포인터에 반응하는 상황을 방지합니다. 단일 포인터 선택, 텍스트 드래그, Transformer 핸들은 계속 사용할 수 있습니다. 전용 컨테이너에는 PointerEngine이 사용하는 세 가지 인라인 상호작용 스타일을 처음부터 지정합니다. 컨트롤러를 어떤 순서로 삭제해도 해당 스타일이 일정하게 유지됩니다.

버전 1 씬 객체는 그리기 순서대로 항목 스냅샷을 저장합니다. 항목 ID는 선택 사항입니다. 매니저는 컨트롤러 객체로 항목을 식별하며 복제 시 원본 ID는 생략합니다. 내보내기는 활성 편집을 확정합니다. 복원은 씬 구조와 각 항목 버전을 검증하고 라이브러리 직렬화 모듈로 필드를 정규화한 뒤, 새 항목을 모두 만든 다음에 기존 항목을 파괴합니다. 빈 배열은 유효한 빈 씬입니다. 복원된 씬은 선택된 항목 없이 시작하고 각 항목의 이력은 새로 생성됩니다.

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

**동작 확인.** 텍스트를 추가하고 복제한 뒤 편집 중에 다른 항목을 선택해 활성 Transformer가 하나인지 확인합니다. 빈 캔버스를 클릭했을 때 복제와 삭제가 비활성화되는지 확인합니다. 내보낸 뒤 항목 하나를 삭제하고 복원합니다. `{"version":1,"items":[null]}`을 입력해 기존 씬이 유지되는지 확인합니다. `{"version":1,"items":[]}`를 복원해 씬을 비웁니다.

**정리.** 도구 모음 리스너를 해제하고 이름공간이 붙은 Stage 핸들러를 제거합니다. Stage를 파괴하기 전에 모든 컨트롤러의 구독을 해제하고 컨트롤러를 파괴합니다. 예제 UI를 제거하면 전용 컨테이너도 제거됩니다.

## 4. Stage 휠 확대·축소와 드래그 이동

**사전 점검.** `viewport.ts`로 저장하고 `mountViewport(host)`를 호출합니다. 캔버스 위에서 휠로 확대·축소합니다. 빈 Stage에서 마우스 기본 버튼으로 드래그를 시작하면 화면이 이동합니다. 텍스트나 Transformer 핸들을 드래그하면 문서를 조작할 수 있습니다. 텍스트를 더블 클릭해 인라인 편집을 확인합니다. **Reset view**는 배율을 1로, 위치를 원점으로 되돌립니다.

**불변 조건.** 기존 배율과 위치로 Stage 기준 포인터 좌표를 월드 좌표로 바꿉니다. 0.25–4 범위 안에서 균일 배율을 선택하고 같은 월드 좌표가 포인터 아래에 남도록 새 Stage 위치를 계산합니다. 뷰포트 변경 중 텍스트 스냅샷과 실행 취소 이력은 그대로 유지됩니다. 오버레이는 텍스트 노드와 Stage를 포함한 조상의 변형 속성 변경을 구독합니다. 따라서 애플리케이션에서 오버레이 좌표를 따로 계산할 필요 없이 Stage 배율과 위치 변경 시 활성 textarea가 CSS 픽셀 기준으로 갱신됩니다. 이동 좌표는 `stage.position()`으로 읽고 `stage.x()`와 `stage.y()`로 나누어 씁니다. Konva 9에서는 두 축을 한 번에 설정하면 동기 변경 리스너가 실행된 뒤에 변형 캐시가 무효화됩니다. 축별 setter를 사용하면 오버레이가 해당 콜백 안에서 갱신된 절대 변형을 읽을 수 있습니다.

Textarea는 별도의 DOM 요소입니다. 편집 상태를 유지하며 휠 확대·축소를 확인하려면 포인터를 textarea 바깥의 캔버스 위에 놓고 클릭 없이 휠을 사용합니다. 빈 Stage를 눌러 이동을 시작하면 외부 포인터 입력 처리에 따라 현재 편집이 확정됩니다. 이 예제에서는 빈 캔버스의 마우스 드래그를 뷰포트 이동에 사용하고 터치 입력은 컨트롤러에 맡깁니다.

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

**동작 확인.** 캔버스의 알아보기 쉬운 지점에 포인터를 두고 확대·축소합니다. 단계마다 같은 지점이 포인터 아래에 남아야 합니다. 화면을 이동하고 편집을 시작한 뒤 주변 캔버스 위에서 휠을 조작합니다. textarea의 위치, 회전, 배율이 텍스트 변형을 따라가는지 확인합니다. 화면을 초기화하고 Stage가 원점과 배율 1로 돌아가는지 확인합니다.

**정리.** 초기화 버튼과 창의 blur 리스너를 해제하고 이름공간으로 Stage 핸들러를 제거한 뒤 진행 중인 이동을 중단합니다. Stage보다 먼저 컨트롤러를 파괴해 오버레이와 포인터 리스너를 정리합니다.

## 5. 독립적으로 사용하는 헤드리스 구성 요소

각 코드 블록은 별도 모듈입니다. 코어 진입점을 사용하고 세 마운트 함수는 페이지에 연결된 호스트에 실행합니다. 기하 계산 블록은 단독으로 실행할 수 있습니다.

### 5.1 `ImeGuard`로 IME 입력을 보호하는 textarea

**사전 점검.** `mountImeField(host, onCommit, initialValue)`에 동기 저장 콜백을 전달합니다. 예를 들어 `mountImeField(host, (text) => console.log(text), 'Draft')`로 호출합니다.

**불변 조건.** 단축키 처리나 `preventDefault()` 호출보다 먼저 가드를 적용합니다. 가드는 조합 이벤트, `isComposing`, 구형 키 코드 229, 마지막 `compositionend`와의 50 ms 미만 타임스탬프 차이를 검사합니다. Ctrl/⌘+Enter는 저장하고 Escape는 마지막 저장 값으로 되돌리며 일반 Enter는 줄바꿈을 입력합니다.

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

**동작 확인 및 정리.** IME 조합 중 Enter로 후보를 확정하고 저장 콜백이 실행되지 않았는지 확인합니다. 조합이 끝나면 Ctrl/⌘+Enter로 저장합니다. 반환된 함수를 호출해 키보드 리스너를 제거하고 가드를 파괴한 뒤 textarea를 제거합니다.

### 5.2 `PointerEngine`을 사용한 DOM 요소 핀치와 회전

**사전 점검.** 두 터치 접점처럼 같은 유형의 포인터 두 개를 사용할 수 있는 Pointer Events 브라우저에서 `mountPinchSurface(host)`를 호출합니다. 이 좌표 변환이 성립하도록 대상 요소와 조상에 CSS 배율이나 회전을 적용하지 마세요.

**불변 조건.** 엔진은 상대 배율, 누적 회전 각도, 뷰포트 CSS 픽셀 기준 중점을 전달합니다. 업데이트마다 제스처 시작 시점에 캡처한 상태를 사용합니다. 중점 이동량만큼 카드를 옮기고, 크기 변경과 회전은 카드의 중심을 기준으로 합니다. 취소하면 시작 상태를 복원합니다. 정상 종료 시 마지막 상태가 다음 제스처의 시작 상태가 됩니다.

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

**동작 확인 및 정리.** 핀치와 회전을 두 번 수행하고 두 번째 제스처가 첫 번째의 최종 상태에서 시작되는지 확인합니다. `pointercancel` 또는 `lostpointercapture`로 제스처를 취소하고 시작 상태로 돌아오는지 확인합니다. 요소를 제거하기 전에 엔진을 파괴해 포인터 캡처 해제, 리스너 제거, 활성 변형 취소, 요소의 인라인 스타일 복원이 가능하도록 합니다.

### 5.3 `SnapshotHistory<T>`로 용량을 제한한 사용자 정의 상태 이력

**사전 점검.** `mountCounterHistory(host)`를 호출합니다. 이력에는 불변 스냅샷을 전달합니다. 중첩 상태는 변경한 분기를 교체하거나 생성자의 세 번째 인자로 적절한 동등성 비교 함수를 전달합니다.

**불변 조건.** 세 항목 제한에 현재 스냅샷이 포함됩니다. 이력이 바뀌면 `subscribe` 콜백이 이벤트와 현재 스냅샷을 받습니다. 설정할 때 최초 렌더링을 직접 한 번 수행합니다. 실행 취소 후 서로 다른 상태를 추가하면 다시 실행 분기가 사라집니다. 기본 비교 함수는 일반 객체를 얕게 비교해 중복을 제거합니다.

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

**동작 확인 및 정리.** 세 번 증가시킨 후 두 번 실행 취소합니다. 유지된 가장 오래된 값은 1입니다. 여기서 증가시키면 다시 실행할 수 없게 되는지 확인합니다. 반환된 함수를 호출해 UI 리스너와 이력 구독을 해제하고 UI를 제거합니다.

### 5.4 측정, 중심 유지, 경계 보정

**사전 점검.** 모듈을 그대로 실행하거나 `fitText(current, text, viewport, bounds)`를 호출합니다. 현재 상자와 뷰포트는 동일한 좌표 단위를 사용하며 뷰포트 원점은 `(0, 0)`입니다. 상자는 왼쪽 위 회전 원점과 오프셋 0을 사용합니다. 크기는 양의 유한한 값이어야 합니다.

**불변 조건.** `measureTextBox`는 2D 컨텍스트가 있으면 캔버스 텍스트 측정값을 사용하고, 없으면 너비를 추정합니다. `computeCenterLockedPosition`은 현재 회전에서 중심을 유지합니다. 이어서 `computeClampedPosition`은 회전된 축 정렬 경계 상자를 이동시켜 가능한 경우 각 축에서 요청한 비율만큼 보이도록 합니다. 경계 보정으로 상자가 이동하면 요청한 가시성을 확보하는 일이 중심 유지보다 우선합니다. 기하 계산은 동기적으로 실행됩니다. 경계 옵션의 `animate`는 컨트롤러에서 사용합니다.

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

**동작 확인 및 정리.** 뷰포트를 크게 잡고 상자를 안쪽에 배치해 중심이 유지되는지 확인합니다. 상자를 가장자리 가까이 옮겨 경계 보정을 실행하고 `clamped` 값을 확인합니다. 함수가 Stage, 리스너, 페이지에 연결되는 DOM 노드를 생성하지 않으므로 정리가 필요 없습니다.

## 6. Vitest와 jsdom을 사용한 테스트와 모킹

**사전 점검.** 필요한 경우 `vitest`와 `jsdom`을 개발 의존성으로 설치합니다. `tests/unit/cookbook-controller.test.ts`로 저장하고 `pnpm exec vitest run tests/unit/cookbook-controller.test.ts`를 실행합니다. 파일의 지시문이 jsdom을 선택합니다. 컨트롤러와 테스트 코드가 같은 Konva 런타임을 사용하도록 Konva 브라우저 빌드를 가져옵니다.

**불변 조건.** Stage를 만들기 전에 테스트에 필요한 캔버스 API만 스텁합니다. Konva 자동 그리기, 경계 애니메이션, 가상 키보드 보정을 끄고 동기 DOM 이벤트로 편집 완료를 재현합니다. 이 테스트로 편집과 이력, 정리를 확인합니다. 실제 캔버스 래스터화, 네이티브 IME 이벤트 순서, 오버레이의 시각적 정렬은 브라우저 테스트에서 확인합니다.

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

**동작 확인 및 정리.** 테스트는 Enter로 변경이 확정되고 실행 취소로 이전 텍스트가 복원되며 편집 중에 파괴해도 textarea와 Konva 노드가 제거되는지 확인합니다. 단언이 실패하면 `finally` 블록이 정리를 수행하고 캔버스 spy와 Konva 전역 상태를 복원합니다.

[API 레퍼런스](./api.ko.md) · [동작 원리](./behavior.ko.md) · [사용자 정의](./customizing.ko.md) · [문제 해결](./troubleshooting.ko.md)
