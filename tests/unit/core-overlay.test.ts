import {
  computeOverlayLayoutFromMatrix,
  decomposeAffine2D,
  type EditableTextStyle,
  type EditableTextTarget,
  HeadlessInlineOverlayEditor,
} from '@blueheartsworkshop/editable-text-core';
import { describe, expect, it, vi } from 'vitest';

describe('editable-text-core affine layout', () => {
  it('decomposes identity, scale, and rotation matrices in degrees', () => {
    const id = decomposeAffine2D([1, 0, 0, 1, 10, 20]);
    expect(id.x).toBe(10);
    expect(id.y).toBe(20);
    expect(id.scaleX).toBeCloseTo(1);
    expect(id.scaleY).toBeCloseTo(1);
    expect(id.rotation).toBeCloseTo(0);

    const rad = Math.PI / 2;
    const rot = decomposeAffine2D([Math.cos(rad) * 2, Math.sin(rad) * 2, -Math.sin(rad) * 2, Math.cos(rad) * 2, 5, 6]);
    expect(rot.scaleX).toBeCloseTo(2);
    expect(rot.scaleY).toBeCloseTo(2);
    expect(rot.rotation).toBeCloseTo(90);
  });

  it('computes CSS overlay layout from matrix and container rect', () => {
    const layout = computeOverlayLayoutFromMatrix(
      [2, 0, 0, 2, 50, 40],
      { width: 120, height: 40 },
      { left: 100, top: 200, width: 800, height: 600 },
      { x: 1, y: 1 },
      2,
    );
    expect(layout.box.left).toBe(150);
    expect(layout.box.top).toBe(240);
    expect(layout.box.width).toBe(120);
    expect(layout.box.height).toBe(40);
    expect(layout.box.scaleX).toBeCloseTo(2);
    expect(layout.box.scaleY).toBeCloseTo(2);
    expect(layout.box.dpr).toBe(2);
    expect(layout.transform).toContain('rotate(');
    expect(layout.transform).toContain('scale(');
  });
});

describe('HeadlessInlineOverlayEditor', () => {
  it('opens a textarea, commits edits on Enter/Ctrl+Enter, and cancels on Escape', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    let state: EditableTextStyle = {
      text: 'Hello',
      x: 20,
      y: 30,
      width: 100,
      height: 30,
      fontSize: 24,
      fontFamily: 'sans-serif',
      fontStyle: 'normal',
      fill: '#000000',
      align: 'left',
      lineHeight: 1.2,
      padding: 4,
      rotation: 0,
      visible: true,
    };
    const onEnd = vi.fn();
    const target: EditableTextTarget = {
      getContainer: () => container,
      getState: () => ({ ...state }),
      applyState: (patch) => {
        state = { ...state, ...patch };
      },
      getOverlayLayout: () =>
        computeOverlayLayoutFromMatrix(
          [1, 0, 0, 1, state.x, state.y],
          { width: state.width, height: state.height },
          { left: 0, top: 0, width: 500, height: 400 },
        ),
    };

    const editor = new HeadlessInlineOverlayEditor(target, { submitOnEnter: true }, undefined, onEnd);
    editor.start();
    expect(editor.isEditing).toBe(true);
    expect(state.visible).toBe(false);

    const textarea = document.body.querySelector('textarea');
    expect(textarea).not.toBeNull();
    if (!textarea) return;

    textarea.value = 'Updated';
    textarea.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(editor.isEditing).toBe(false);
    expect(state.text).toBe('Updated');
    expect(state.visible).toBe(true);
    expect(onEnd).toHaveBeenCalledWith(true);

    editor.start();
    const textarea2 = document.body.querySelector('textarea');
    if (!textarea2) return;
    textarea2.value = 'Discard me';
    textarea2.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(state.text).toBe('Updated');
    expect(onEnd).toHaveBeenCalledWith(false);

    editor.destroy();
    container.remove();
  });
});
