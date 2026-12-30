import type KonvaTypes from 'konva';
import Konva from 'konva/lib/index.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  attachVisualViewportSync,
  computeOverlayTransform,
  DEFAULT_TEXT_SNAPSHOT,
  EditableTextController,
  measureTextBox,
  topLeftToCenter,
} from '../../packages/konva/src';

let container: HTMLDivElement;
let stage: KonvaTypes.Stage;
let layer: KonvaTypes.Layer;
let controller: EditableTextController;
const autoDrawEnabled = Konva.autoDrawEnabled;

beforeEach(() => {
  const context = {
    scale: vi.fn(),
    clearRect: vi.fn(),
    measureText: (text: string) => ({ width: Array.from(text).length * 12 }),
  } as unknown as CanvasRenderingContext2D;
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context);
  Konva.autoDrawEnabled = false;
  container = document.createElement('div');
  document.body.appendChild(container);
  stage = new Konva.Stage({ container, width: 600, height: 500 });
  layer = new Konva.Layer();
  stage.add(layer);
  controller = new EditableTextController(stage, layer, {
    ...DEFAULT_TEXT_SNAPSHOT,
    x: 210,
    y: 110,
    width: 72,
    height: 24,
    text: 'Konva',
    fontSize: 20,
    rotation: 45,
    bounds: { animate: false },
    gesture: { minFontSize: 10, maxFontSize: 40 },
  });
});

afterEach(() => {
  controller?.destroy();
  stage?.destroy();
  container?.remove();
  Konva.autoDrawEnabled = autoDrawEnabled;
  vi.restoreAllMocks();
});

describe('EditableTextController', () => {
  it('normalizes corner scale into a clamped font size around the transformed center', () => {
    const node = controller.textNode;
    node.scale({ x: 2.5, y: 2.5 });
    const center = node.getAbsoluteTransform().point({ x: node.width() / 2, y: node.height() / 2 });
    node.fire('transform');
    const snapshot = controller.getSnapshot();
    const normalized = topLeftToCenter(snapshot, snapshot.rotation);

    expect(snapshot.fontSize).toBe(40);
    expect(node.scale()).toEqual({ x: 1, y: 1 });
    expect(normalized.x).toBeCloseTo(center.x);
    expect(normalized.y).toBeCloseTo(center.y);
    expect(controller.history.canUndo()).toBe(false);
    node.fire('transformend');
    expect(controller.history.current).toEqual(snapshot);
  });

  it('resizes rotated text about its center and restores a cancelled edit', () => {
    const before = controller.getSnapshot();
    controller.startEditing();
    const textarea = document.querySelector('textarea');
    expect(textarea).toBeInstanceOf(HTMLTextAreaElement);
    if (!textarea) throw new Error('Expected inline textarea');

    textarea.value = '안녕하세요\nKonva\n';
    textarea.dispatchEvent(new Event('input'));
    const after = controller.getSnapshot();
    const center = topLeftToCenter(before, before.rotation);
    const nextCenter = topLeftToCenter(after, after.rotation);

    expect(after.height).toBeCloseTo(before.height * 3);
    expect(nextCenter.x).toBeCloseTo(center.x);
    expect(nextCenter.y).toBeCloseTo(center.y);
    expect(controller.textNode.visible()).toBe(false);
    textarea.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(controller.isEditing).toBe(false);
    expect(controller.textNode.visible()).toBe(true);
    expect(controller.getSnapshot()).toEqual(before);
    expect(controller.history.canUndo()).toBe(false);
  });

  it('records stage clamping and round-trips document changes through JSON and history', () => {
    const before = controller.getSnapshot();
    controller.textNode.position({ x: -75, y: 90 });
    controller.textNode.fire('dragend');
    const clamped = controller.getSnapshot();
    expect(clamped.x - clamped.height * Math.sin(Math.PI / 4)).toBeCloseTo(0);

    const imported = { ...clamped, text: '새 텍스트', rotation: 25, id: 'imported' };
    controller.fromJSON(JSON.stringify(imported));
    expect(JSON.parse(controller.toJSON())).toEqual(imported);
    controller.undo();
    expect(controller.getSnapshot()).toEqual(clamped);
    controller.undo();
    expect(controller.getSnapshot()).toEqual(before);
    controller.redo();
    controller.redo();
    expect(controller.getSnapshot()).toEqual(imported);
    expect(controller.history.canRedo()).toBe(false);
  });

  it('aligns CSS coordinates with a panned, zoomed stage while reporting DPR separately', () => {
    const content = stage.getContent();
    vi.spyOn(content, 'getBoundingClientRect').mockReturnValue(new DOMRect(40, 70, 600, 500));
    vi.spyOn(content, 'clientWidth', 'get').mockReturnValue(600);
    vi.spyOn(content, 'clientHeight', 'get').mockReturnValue(500);
    const originalDpr = window.devicePixelRatio;
    Object.defineProperty(window, 'devicePixelRatio', { configurable: true, value: 3 });
    try {
      stage.position({ x: -30, y: 15 });
      stage.scale({ x: 1.5, y: 1.5 });
      const box = computeOverlayTransform(controller.textNode);
      expect(box.left).toBeCloseTo(40 - 30 + 210 * 1.5);
      expect(box.top).toBeCloseTo(70 + 15 + 110 * 1.5);
      expect(box.width).toBe(72);
      expect(box.height).toBe(24);
      expect(box.scaleX).toBeCloseTo(1.5);
      expect(box.scaleY).toBeCloseTo(1.5);
      expect(box.rotation).toBeCloseTo(45);
      expect(box.dpr).toBe(3);
    } finally {
      Object.defineProperty(window, 'devicePixelRatio', { configurable: true, value: originalDpr });
    }
  });
});

it('clamps against the visible stage after zooming and panning', () => {
  stage.position({ x: -100, y: -80 });
  stage.scale({ x: 2, y: 2 });
  const node = controller.textNode;
  node.position({ x: 370, y: 120 });
  node.fire('dragend');

  const box = node.getClientRect();
  expect(box.x + box.width).toBeCloseTo(stage.width());
  expect(controller.history.current.x).toBeCloseTo(node.x());
});

it('keeps a focused textarea above a shrunken visual viewport and detaches listeners', () => {
  const viewport = Object.assign(new EventTarget(), { offsetTop: 50, height: 250 });
  vi.stubGlobal('visualViewport', viewport);
  const textarea = document.createElement('textarea');
  document.body.appendChild(textarea);
  vi.spyOn(textarea, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 280, 150, 70));
  textarea.focus();
  const onUpdate = vi.fn();
  const cleanup = attachVisualViewportSync(textarea, onUpdate);
  try {
    expect(textarea.style.translate).toBe('0 -58px');
    viewport.height = 500;
    viewport.dispatchEvent(new Event('resize'));
    expect(textarea.style.translate).toBe('');
    viewport.offsetTop = 300;
    viewport.dispatchEvent(new Event('scroll'));
    expect(textarea.style.translate).toBe('0 28px');
    expect(onUpdate).toHaveBeenCalledTimes(3);
  } finally {
    cleanup();
    textarea.remove();
    vi.unstubAllGlobals();
  }
  expect(textarea.style.translate).toBe('');
  viewport.dispatchEvent(new Event('resize'));
  expect(onUpdate).toHaveBeenCalledTimes(3);
});

describe('EditableTextController regression and coverage paths', () => {
  it('cleans up inline textarea and skips callbacks when textNode or stage is destroyed externally', () => {
    const onEditEnd = vi.fn();
    const localController = new EditableTextController(stage, layer, {
      ...DEFAULT_TEXT_SNAPSHOT,
      text: 'External Destroy',
      onEditEnd,
    });
    localController.startEditing();
    expect(document.querySelector('textarea')).toBeInstanceOf(HTMLTextAreaElement);
    expect(localController.isEditing).toBe(true);

    stage.destroy();
    expect(document.querySelector('textarea')).toBeNull();
    expect(localController.isEditing).toBe(false);
    expect(onEditEnd).not.toHaveBeenCalled();
  });

  it('ignores public API calls after destroy and prevents re-entrant startEditing', () => {
    const before = controller.getSnapshot();
    const onEditStart = vi.fn();
    let reentered = false;
    const reentrantController = new EditableTextController(stage, layer, {
      ...DEFAULT_TEXT_SNAPSHOT,
      text: 'Reentrant',
      onChange: () => {
        if (!reentered) {
          reentered = true;
          reentrantController.startEditing();
        }
      },
      onEditStart,
    });

    reentrantController.startEditing();
    expect(onEditStart).toHaveBeenCalledTimes(1);
    reentrantController.destroy();

    const listener = vi.fn();
    const unsub = reentrantController.subscribe(listener);
    unsub();
    reentrantController.loadSnapshot({ ...before, text: 'After destroy' });
    reentrantController.fromJSON(JSON.stringify({ ...before, text: 'JSON after destroy' }));
    reentrantController.undo();
    reentrantController.redo();
    reentrantController.deselect();
    expect(listener).not.toHaveBeenCalled();
  });

  it('guards non-finite and negative scales and preserves minWidth on empty text resize', () => {
    const node = controller.textNode;
    const before = controller.getSnapshot();

    node.scale({ x: Number.NaN, y: Number.POSITIVE_INFINITY });
    node.fire('transform');
    expect(node.scale()).toEqual({ x: 1, y: 1 });
    expect(Number.isFinite(node.x())).toBe(true);
    expect(Number.isFinite(node.y())).toBe(true);

    node.text('');
    node.scale({ x: -1.5, y: -1.5 });
    node.fire('transform');
    expect(node.scale()).toEqual({ x: 1, y: 1 });
    expect(node.width()).toBeGreaterThanOrEqual(node.fontSize());
    expect(Number.isFinite(node.x())).toBe(true);
    expect(Number.isFinite(node.y())).toBe(true);

    controller.loadSnapshot(before, false);
    const metrics = measureTextBox('Hello', {
      fontSize: Number.NaN,
      fontFamily: 'sans-serif',
      lineHeight: -2,
      padding: -10,
      minWidth: Number.NaN,
    });
    expect(Number.isFinite(metrics.width)).toBe(true);
    expect(Number.isFinite(metrics.height)).toBe(true);
    expect(metrics.width).toBeGreaterThanOrEqual(1);
    expect(metrics.height).toBeGreaterThanOrEqual(1);
  });

  it('handles overlay whiteSpace, outside click commit, Enter/Ctrl+Enter, IME guard, and keepCenterOnResize=false', () => {
    const localController = new EditableTextController(stage, layer, {
      ...DEFAULT_TEXT_SNAPSHOT,
      x: 100,
      y: 100,
      width: 60,
      height: 24,
      text: 'Alpha',
      overlay: { submitOnEnter: true, keepCenterOnResize: false },
    });

    localController.startEditing();
    const ta1 = document.querySelector('textarea');
    expect(ta1).toBeInstanceOf(HTMLTextAreaElement);
    if (!ta1) throw new Error('Expected textarea');
    expect(ta1.style.whiteSpace).toBe('pre');

    ta1.value = 'Alpha\nBeta';
    ta1.dispatchEvent(new Event('input'));
    expect(localController.getSnapshot().x).toBe(100);
    expect(localController.getSnapshot().y).toBe(100);

    // Enter during composition must NOT commit
    ta1.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', isComposing: true }));
    expect(localController.isEditing).toBe(true);

    // Plain Enter with submitOnEnter commits
    ta1.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(localController.isEditing).toBe(false);
    expect(localController.getSnapshot().text).toBe('Alpha\nBeta');

    // Outside pointerdown commits
    localController.startEditing();
    const ta2 = document.querySelector('textarea');
    if (!ta2) throw new Error('Expected textarea');
    ta2.value = 'Outside';
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(localController.isEditing).toBe(false);
    expect(localController.getSnapshot().text).toBe('Outside');

    // Ctrl+Enter commits
    localController.startEditing();
    const ta3 = document.querySelector('textarea');
    if (!ta3) throw new Error('Expected textarea');
    ta3.value = 'CtrlEnter';
    ta3.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true }));
    expect(localController.isEditing).toBe(false);
    expect(localController.getSnapshot().text).toBe('CtrlEnter');

    localController.destroy();
  });

  it('handles zero clientWidth in overlay layout and null content in hitTest', () => {
    const content = stage.getContent();
    vi.spyOn(content, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 20, 300, 200));
    vi.spyOn(content, 'clientWidth', 'get').mockReturnValue(0);
    vi.spyOn(content, 'clientHeight', 'get').mockReturnValue(0);
    const box = computeOverlayTransform(controller.textNode);
    expect(Number.isFinite(box.scaleX)).toBe(true);
    expect(Number.isFinite(box.scaleY)).toBe(true);

    const internal = controller as unknown as {
      hitTest: (p: { x: number; y: number }) => KonvaTypes.Shape | null;
      handleTap: (p: { x: number; y: number }, dbl?: boolean) => void;
    };
    vi.spyOn(stage, 'getIntersection').mockReturnValue(controller.textNode);
    internal.handleTap({ x: 50, y: 50 }, false);
    expect(controller.isSelected).toBe(true);
    internal.handleTap({ x: 50, y: 50 }, true);
    expect(controller.isEditing).toBe(true);

    vi.spyOn(stage, 'getContent').mockReturnValue(null as unknown as HTMLDivElement);
    expect(internal.hitTest({ x: 10, y: 10 })).toBeNull();
  });

  it('runs animated bounds-clamp Tween and handles two-pointer gesture commit/cancel', () => {
    const onTransformEnd = vi.fn();
    const tweenController = new EditableTextController(stage, layer, {
      ...DEFAULT_TEXT_SNAPSHOT,
      x: 50,
      y: 50,
      width: 60,
      height: 24,
      text: 'Tween',
      bounds: { animate: true, duration: 0.05 },
      onTransformEnd,
    });
    const internal = tweenController as unknown as {
      beginGesture: (center: { x: number; y: number }) => void;
      updateGesture: (t: { scale: number; rotation: number }) => void;
      endGesture: (cancelled: boolean) => void;
    };

    vi.spyOn(stage, 'getIntersection').mockReturnValue(tweenController.textNode);
    tweenController.select();
    const start = tweenController.getSnapshot();
    internal.beginGesture({ x: 60, y: 60 });
    internal.updateGesture({ scale: 1.5, rotation: 30 });
    expect(tweenController.getSnapshot().rotation).toBeCloseTo(30);
    internal.endGesture(true);
    expect(tweenController.getSnapshot()).toEqual(start);

    internal.beginGesture({ x: 60, y: 60 });
    internal.updateGesture({ scale: 1.25, rotation: 15 });
    internal.endGesture(false);
    expect(onTransformEnd).toHaveBeenCalledTimes(1);

    // Out-of-bounds drag triggers Tween clamp
    tweenController.textNode.position({ x: -100, y: -100 });
    tweenController.textNode.fire('dragend');
    tweenController.destroy();
  });
});
