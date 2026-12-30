import type { EditableTextSnapshot } from '@blueheartsworkshop/editable-text-core';
import { type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { CanvasEditableTextController, type CanvasEditableTextOptions } from '../controller';
import type { ViewportTransform } from '../renderer';

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

function readState(controller: CanvasEditableTextController) {
  return {
    controller,
    snapshot: controller.getSnapshot(),
    isEditing: controller.isEditing,
    isSelected: controller.isSelected,
    canUndo: controller.history.canUndo(),
    canRedo: controller.history.canRedo(),
  };
}

interface Binding {
  canvas: HTMLCanvasElement;
  controller: CanvasEditableTextController;
  dispose: () => void;
}

/** Initialize a CanvasEditableTextController when the canvas ref is attached. Use loadSnapshot for later document changes. */
export function useCanvasEditableText(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  options: CanvasEditableTextOptions,
) {
  const binding = useRef<Binding | null>(null);
  const latest = useRef(options);
  const [state, setState] = useState<ReturnType<typeof readState> | null>(null);

  useIsomorphicLayoutEffect(() => {
    latest.current = options;
    const canvas = canvasRef.current;
    if (binding.current?.canvas === canvas) return;
    binding.current?.dispose();
    binding.current = null;
    if (!canvas) {
      setState(null);
      return;
    }

    const controller = new CanvasEditableTextController(canvas, {
      ...options,
      onChange: (snapshot) => latest.current.onChange?.(snapshot),
      onEditStart: () => latest.current.onEditStart?.(),
      onEditEnd: () => latest.current.onEditEnd?.(),
      onTransformEnd: (snapshot) => latest.current.onTransformEnd?.(snapshot),
      onHistoryChange: (snapshot) => latest.current.onHistoryChange?.(snapshot),
    });
    const unsubscribe = controller.subscribe(() => setState(readState(controller)));
    binding.current = {
      canvas,
      controller,
      dispose: () => {
        unsubscribe();
        controller.destroy();
      },
    };
    setState(readState(controller));
  });

  useIsomorphicLayoutEffect(
    () => () => {
      binding.current?.dispose();
      binding.current = null;
    },
    [],
  );

  return {
    controller: state?.controller ?? null,
    snapshot: state?.snapshot ?? null,
    isEditing: state?.isEditing ?? false,
    isSelected: state?.isSelected ?? false,
    canUndo: state?.canUndo ?? false,
    canRedo: state?.canRedo ?? false,
    select: () => binding.current?.controller.select(),
    deselect: () => binding.current?.controller.deselect(),
    startEditing: () => binding.current?.controller.startEditing(),
    stopEditing: (commit?: boolean) => binding.current?.controller.stopEditing(commit),
    undo: () => binding.current?.controller.undo(),
    redo: () => binding.current?.controller.redo(),
    loadSnapshot: (snapshot: EditableTextSnapshot, recordHistory?: boolean) =>
      binding.current?.controller.loadSnapshot(snapshot, recordHistory),
    setViewport: (viewport: ViewportTransform) => binding.current?.controller.setViewport(viewport),
    toJSON: () => binding.current?.controller.toJSON(),
    fromJSON: (json: string) => binding.current?.controller.fromJSON(json),
  };
}
