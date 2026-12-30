import type { EditableTextOptions, EditableTextSnapshot } from '@blueheartsworkshop/editable-text-core';
import type Konva from 'konva';
import { type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { EditableTextController } from '../core/editable-text-controller';

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

function readState(controller: EditableTextController) {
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
  stage: Konva.Stage;
  layer: Konva.Layer;
  controller: EditableTextController;
  dispose: () => void;
}

/** Initialize from options when stage/layer are attached. Use loadSnapshot for later document changes. */
export function useEditableText(
  stageRef: RefObject<Konva.Stage | null>,
  layerRef: RefObject<Konva.Layer | null>,
  options: EditableTextOptions,
) {
  const binding = useRef<Binding | null>(null);
  const latest = useRef(options);
  const [state, setState] = useState<ReturnType<typeof readState> | null>(null);

  useIsomorphicLayoutEffect(() => {
    latest.current = options;
    const stage = stageRef.current;
    const layer = layerRef.current;
    if (binding.current?.stage === stage && binding.current.layer === layer) return;
    binding.current?.dispose();
    binding.current = null;
    if (!stage || !layer) {
      setState(null);
      return;
    }

    const controller = new EditableTextController(stage, layer, {
      ...options,
      onChange: (snapshot) => latest.current.onChange?.(snapshot),
      onEditStart: () => latest.current.onEditStart?.(),
      onEditEnd: () => latest.current.onEditEnd?.(),
      onTransformEnd: (snapshot) => latest.current.onTransformEnd?.(snapshot),
      onHistoryChange: (snapshot) => latest.current.onHistoryChange?.(snapshot),
    });
    const unsubscribe = controller.subscribe(() => setState(readState(controller)));
    binding.current = {
      stage,
      layer,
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
    toJSON: () => binding.current?.controller.toJSON(),
    fromJSON: (json: string) => binding.current?.controller.fromJSON(json),
  };
}
