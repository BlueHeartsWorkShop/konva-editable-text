import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GestureOptions, GestureTransform } from '../../packages/konva/src/index';
import { getPointerPairMetrics, PointerEngine } from '../../packages/konva/src/index';

describe('getPointerPairMetrics', () => {
  it('measures midpoint, distance and angle', () => {
    expect(getPointerPairMetrics({ x: 3, y: 4 }, { x: 3, y: 10 })).toEqual({
      center: { x: 3, y: 7 },
      distance: 6,
      angle: 90,
    });
  });
});

describe('PointerEngine', () => {
  let target: HTMLDivElement;
  let engine: PointerEngine | undefined;
  let timeStamp: number;
  const onTap = vi.fn();
  const onDoubleTap = vi.fn();
  const onTransformStart = vi.fn();
  const onTransform = vi.fn<(transform: GestureTransform) => void>();
  const onTransformEnd = vi.fn();

  function attach(options?: GestureOptions): void {
    engine = new PointerEngine(target, { onTap, onDoubleTap, onTransformStart, onTransform, onTransformEnd }, options);
  }

  function emit(type: string, id: number, init: PointerEventInit = {}): void {
    // jsdom 26 supports event dispatch but does not expose a PointerEvent constructor.
    const event = new MouseEvent(type, { bubbles: true, ...init });
    Object.defineProperties(event, {
      pointerId: { value: id },
      pointerType: { value: init.pointerType ?? 'touch' },
      timeStamp: { value: timeStamp },
    });
    target.dispatchEvent(event);
  }

  beforeEach(() => {
    vi.clearAllMocks();
    target = document.createElement('div');
    document.body.append(target);
    timeStamp = 100;
  });

  afterEach(() => {
    engine?.destroy();
    engine = undefined;
    target.remove();
  });

  it('recognizes spatially close taps inside the configured double-tap window', () => {
    attach({ doubleTapDelayMs: 200, tapSlopPx: 5 });
    emit('pointerdown', 1, { clientX: 10 });
    emit('pointerup', 1, { clientX: 10 });
    timeStamp += 150;
    emit('pointerdown', 2, { clientX: 12 });
    emit('pointerup', 2, { clientX: 12 });
    expect(onTap).toHaveBeenCalledTimes(1);
    expect(onDoubleTap).toHaveBeenCalledWith({ x: 12, y: 0 }, expect.any(Event));
  });

  it('ignores secondary mouse buttons, drags, and long presses', () => {
    attach();
    emit('pointerdown', 1, { pointerType: 'mouse', button: 2 });
    emit('pointerup', 1, { pointerType: 'mouse', button: 2 });
    emit('pointerdown', 2);
    emit('pointermove', 2, { clientX: 40 });
    emit('pointerup', 2);
    emit('pointerdown', 3);
    timeStamp += 600;
    emit('pointerup', 3);
    expect(onTap).not.toHaveBeenCalled();
  });

  it('reports scale and rotation while suppressing taps from a gesture', () => {
    attach();
    emit('pointerdown', 1);
    emit('pointerdown', 2, { clientX: 10 });
    expect(onTransformStart).toHaveBeenCalledWith({ center: { x: 5, y: 0 }, scale: 1, rotation: 0 });
    emit('pointermove', 2, { clientY: 20 });
    expect(onTransform).toHaveBeenLastCalledWith({ center: { x: 0, y: 10 }, scale: 2, rotation: 90 });
    emit('pointerup', 2, { clientY: 20 });
    emit('pointerup', 1);
    expect(onTransformEnd).toHaveBeenCalledTimes(1);
    expect(onTransformEnd).toHaveBeenCalledWith(false);
    expect(onTap).not.toHaveBeenCalled();
  });

  it('handles coincident pointers and can disable scale independently', () => {
    attach({ enablePinch: false });
    emit('pointerdown', 1);
    emit('pointerdown', 2);
    emit('pointermove', 2, { clientX: 10 });
    emit('pointermove', 2, { clientY: 20 });
    expect(onTransform).toHaveBeenLastCalledWith({ center: { x: 0, y: 10 }, scale: 1, rotation: 90 });
  });

  it.each(['pointercancel', 'lostpointercapture'])('cleans up after %s', (type) => {
    attach();
    emit('pointerdown', 1);
    emit('pointerdown', 2, { clientX: 10 });
    emit(type, 2);
    emit('pointerup', 2);
    emit('pointerup', 1);
    expect(onTransformEnd).toHaveBeenCalledTimes(1);
    expect(onTransformEnd).toHaveBeenCalledWith(true);
    expect(onTap).not.toHaveBeenCalled();

    emit('pointerdown', 2);
    emit('pointerup', 2);
    expect(onTap).toHaveBeenCalledTimes(1);
  });

  it('restores styles and unregisters listeners on destroy', () => {
    target.style.setProperty('user-select', 'text', 'important');
    attach();
    expect(target.style.userSelect).toBe('none');
    engine?.destroy();
    expect(target.style.userSelect).toBe('text');
    expect(target.style.getPropertyPriority('user-select')).toBe('important');
    emit('pointerdown', 1);
    emit('pointerup', 1);
    expect(onTap).not.toHaveBeenCalled();
  });
});
