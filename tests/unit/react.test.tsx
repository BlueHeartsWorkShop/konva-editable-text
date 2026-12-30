import type Konva from 'konva';
import KonvaRuntime from 'konva/lib/index.js';
import { act, useRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EditableTextOptions, EditableTextSnapshot } from '../../packages/core/src/types';
import { DEFAULT_TEXT_SNAPSHOT } from '../../packages/konva/src/index';
import { EditableTextCanvas, useEditableText } from '../../packages/konva/src/react/index';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}

type HookApi = ReturnType<typeof useEditableText>;

interface HarnessProps {
  stage: Konva.Stage | null;
  layer: Konva.Layer | null;
  options: EditableTextOptions;
  apiBox: { current: HookApi | null };
}

function Harness({ stage, layer, options, apiBox }: HarnessProps) {
  const stageRef = useRef<Konva.Stage | null>(stage);
  const layerRef = useRef<Konva.Layer | null>(layer);
  stageRef.current = stage;
  layerRef.current = layer;
  apiBox.current = useEditableText(stageRef, layerRef, options);
  return null;
}

describe('React wrapper', () => {
  let host: HTMLDivElement;
  let root: Root;
  const autoDrawEnabled = KonvaRuntime.autoDrawEnabled;

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const context = new Proxy(
      {
        measureText: (text: string) => ({ width: Array.from(text).length * 12 }),
      },
      {
        get(target, prop) {
          if (prop in target) return target[prop as keyof typeof target];
          return vi.fn();
        },
      },
    ) as unknown as CanvasRenderingContext2D;
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context);
    KonvaRuntime.autoDrawEnabled = false;
    host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    host.remove();
    KonvaRuntime.autoDrawEnabled = autoDrawEnabled;
    vi.restoreAllMocks();
  });

  it('binds useEditableText to Konva refs and syncs imperative state & callbacks', () => {
    const stageContainer = document.createElement('div');
    document.body.append(stageContainer);
    const stage = new KonvaRuntime.Stage({ container: stageContainer, width: 480, height: 320 });
    const layer = new KonvaRuntime.Layer();
    stage.add(layer);

    const onChange = vi.fn();
    const onEditStart = vi.fn();
    const onEditEnd = vi.fn();
    const onHistoryChange = vi.fn();
    const apiBox: { current: HookApi | null } = { current: null };

    const baseOptions: EditableTextOptions = {
      ...DEFAULT_TEXT_SNAPSHOT,
      text: 'Hello React',
      x: 40,
      y: 60,
      fontSize: 24,
      onChange,
      onEditStart,
      onEditEnd,
      onHistoryChange,
    };

    act(() => {
      root.render(<Harness stage={stage} layer={layer} options={baseOptions} apiBox={apiBox} />);
    });

    expect(apiBox.current).not.toBeNull();
    expect(apiBox.current?.snapshot?.text).toBe('Hello React');
    expect(apiBox.current?.isSelected).toBe(false);
    expect(apiBox.current?.isEditing).toBe(false);
    expect(apiBox.current?.canUndo).toBe(false);

    act(() => {
      apiBox.current?.select();
    });
    expect(apiBox.current?.isSelected).toBe(true);

    act(() => {
      apiBox.current?.startEditing();
    });
    expect(apiBox.current?.isEditing).toBe(true);
    expect(onEditStart).toHaveBeenCalledTimes(1);

    act(() => {
      apiBox.current?.stopEditing(true);
    });
    expect(apiBox.current?.isEditing).toBe(false);
    expect(onEditEnd).toHaveBeenCalledTimes(1);

    const nextSnapshot: EditableTextSnapshot = {
      ...(apiBox.current?.snapshot as EditableTextSnapshot),
      text: 'Updated Text',
      rotation: 30,
    };

    act(() => {
      apiBox.current?.loadSnapshot(nextSnapshot, true);
    });
    expect(apiBox.current?.snapshot?.text).toBe('Updated Text');
    expect(apiBox.current?.snapshot?.rotation).toBe(30);
    expect(apiBox.current?.canUndo).toBe(true);
    expect(onChange).toHaveBeenCalled();
    expect(onHistoryChange).toHaveBeenCalled();

    const json = apiBox.current?.toJSON();
    expect(typeof json).toBe('string');

    act(() => {
      apiBox.current?.undo();
    });
    expect(apiBox.current?.snapshot?.text).toBe('Hello React');
    expect(apiBox.current?.canRedo).toBe(true);

    act(() => {
      apiBox.current?.redo();
    });
    expect(apiBox.current?.snapshot?.text).toBe('Updated Text');

    act(() => {
      if (json) apiBox.current?.fromJSON(json);
    });
    expect(apiBox.current?.snapshot?.text).toBe('Updated Text');

    act(() => {
      apiBox.current?.deselect();
    });
    expect(apiBox.current?.isSelected).toBe(false);

    act(() => {
      root.unmount();
    });
    stage.destroy();
    stageContainer.remove();
  });

  it('mounts, resizes, and cleans up EditableTextCanvas', () => {
    const options: EditableTextOptions = {
      ...DEFAULT_TEXT_SNAPSHOT,
      text: 'Canvas Text',
      x: 20,
      y: 20,
      fontSize: 20,
    };

    act(() => {
      root.render(<EditableTextCanvas data-testid="canvas" width={400} height={240} options={options} />);
    });

    const el = host.querySelector('[data-testid="canvas"]');
    expect(el).not.toBeNull();
    expect(el?.querySelector('.konvajs-content')).not.toBeNull();

    act(() => {
      root.render(<EditableTextCanvas data-testid="canvas" width={640} height={360} options={options} />);
    });

    const content = el?.querySelector<HTMLElement>('.konvajs-content');
    expect(content?.style.width).toBe('640px');
    expect(content?.style.height).toBe('360px');
  });
});
