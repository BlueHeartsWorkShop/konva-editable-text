import type KonvaTypes from 'konva';
import Konva from 'konva/lib/index.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  attachVisualViewportSync,
  computeOverlayTransform,
  DEFAULT_TEXT_SNAPSHOT,
  EditableTextController,
  topLeftToCenter,
} from '../../src';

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
