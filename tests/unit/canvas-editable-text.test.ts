import {
  CanvasEditableTextController,
  type EditableTextSnapshot,
  getRotateHandlePosition,
  getTextCorners,
  hitTestEditableText,
  renderEditableText,
} from '@blueheartsworkshop/canvas-editable-text';
import { describe, expect, it, vi } from 'vitest';

const baseSnapshot: EditableTextSnapshot = {
  version: 1,
  text: 'Canvas Text',
  x: 100,
  y: 80,
  width: 160,
  height: 40,
  fontSize: 24,
  fontFamily: 'sans-serif',
  fontStyle: 'bold',
  fill: '#111827',
  align: 'left',
  lineHeight: 1.2,
  padding: 4,
  rotation: 0,
};

function createMockContext() {
  return {
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    scale: vi.fn(),
    rotate: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    arc: vi.fn(),
    rect: vi.fn(),
    strokeRect: vi.fn(),
    fillRect: vi.fn(),
    stroke: vi.fn(),
    fill: vi.fn(),
    fillText: vi.fn(),
    clearRect: vi.fn(),
    setLineDash: vi.fn(),
    font: '',
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    textAlign: 'left',
    textBaseline: 'top',
  } as unknown as CanvasRenderingContext2D;
}

describe('canvas-editable-text geometry & hit-testing', () => {
  it('computes rotated corners and rotate handle position', () => {
    const corners = getTextCorners(baseSnapshot);
    expect(corners).toEqual([
      { x: 100, y: 80 },
      { x: 260, y: 80 },
      { x: 260, y: 120 },
      { x: 100, y: 120 },
    ]);

    const handle = getRotateHandlePosition(baseSnapshot, 28, 2);
    expect(handle.x).toBeCloseTo(180);
    expect(handle.y).toBeCloseTo(80 - 14);
  });

  it('hit-tests body, corners, and rotate handle respecting viewport zoom', () => {
    expect(hitTestEditableText({ x: 150, y: 100 }, baseSnapshot)).toBe('body');
    expect(hitTestEditableText({ x: 10, y: 10 }, baseSnapshot)).toBeNull();

    // Rotate handle only active when selected
    const rotate = getRotateHandlePosition(baseSnapshot, 28, 1);
    expect(hitTestEditableText(rotate, baseSnapshot, { selected: false })).toBeNull();
    expect(hitTestEditableText(rotate, baseSnapshot, { selected: true })).toBe('rotate');

    // Corner handles
    expect(hitTestEditableText({ x: 100, y: 80 }, baseSnapshot, { selected: true })).toBe('nw');
    expect(hitTestEditableText({ x: 260, y: 80 }, baseSnapshot, { selected: true })).toBe('ne');
    expect(hitTestEditableText({ x: 260, y: 120 }, baseSnapshot, { selected: true })).toBe('se');
    expect(hitTestEditableText({ x: 100, y: 120 }, baseSnapshot, { selected: true })).toBe('sw');
  });

  it('renders text and skips fillText while editing', () => {
    const ctx = createMockContext();
    renderEditableText(ctx, baseSnapshot, { selected: true, editing: false });
    expect(ctx.fillText).toHaveBeenCalledWith('Canvas Text', 4, expect.closeTo(18.4));
    expect(ctx.strokeRect).toHaveBeenCalled();

    const ctx2 = createMockContext();
    renderEditableText(ctx2, baseSnapshot, { selected: true, editing: true });
    expect(ctx2.fillText).not.toHaveBeenCalled();
    expect(ctx2.strokeRect).toHaveBeenCalled();
  });
});

describe('CanvasEditableTextController', () => {
  it('supports viewport sync, selection, history undo/redo, JSON round-trip, and clean destroy', () => {
    const canvas = document.createElement('canvas');
    canvas.width = 800;
    canvas.height = 600;
    document.body.appendChild(canvas);

    const controller = new CanvasEditableTextController(canvas, {
      ...baseSnapshot,
      autoRender: false,
    });

    expect(controller.getSnapshot().text).toBe('Canvas Text');
    expect(controller.getViewport()).toEqual({ x: 0, y: 0, zoom: 1 });

    controller.setViewport({ x: 40, y: -20, zoom: 2 });
    expect(controller.getViewport()).toEqual({ x: 40, y: -20, zoom: 2 });

    controller.select();
    expect(controller.isSelected).toBe(true);

    const updated = { ...baseSnapshot, text: 'Hello Pure Canvas' };
    controller.loadSnapshot(updated);
    expect(controller.getSnapshot().text).toBe('Hello Pure Canvas');
    expect(controller.history.canUndo()).toBe(true);

    controller.undo();
    expect(controller.getSnapshot().text).toBe('Canvas Text');
    controller.redo();
    expect(controller.getSnapshot().text).toBe('Hello Pure Canvas');

    const json = controller.toJSON();
    controller.fromJSON(json);
    expect(controller.getSnapshot().text).toBe('Hello Pure Canvas');

    controller.startEditing();
    expect(controller.isEditing).toBe(true);
    controller.stopEditing(false);
    expect(controller.isEditing).toBe(false);

    controller.destroy();
    controller.select();
    expect(controller.isSelected).toBe(false);
    canvas.remove();
  });
});
