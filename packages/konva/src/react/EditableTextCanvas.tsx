import type { EditableTextOptions } from '@blueheartsworkshop/editable-text-core';
import type Konva from 'konva';
import KonvaRuntime from 'konva/lib/index.js';
import { type ComponentPropsWithoutRef, useEffect, useLayoutEffect, useRef } from 'react';
import { useEditableText } from './useEditableText';

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export interface EditableTextCanvasProps extends Omit<ComponentPropsWithoutRef<'div'>, 'children'> {
  width: number;
  height: number;
  options: EditableTextOptions;
}

export function EditableTextCanvas({ width, height, options, ...props }: EditableTextCanvasProps) {
  const container = useRef<HTMLDivElement>(null);
  const stage = useRef<Konva.Stage | null>(null);
  const layer = useRef<Konva.Layer | null>(null);

  useIsomorphicLayoutEffect(() => {
    if (container.current) {
      stage.current = new KonvaRuntime.Stage({ container: container.current });
      layer.current = new KonvaRuntime.Layer();
      stage.current.add(layer.current);
    }
  }, []);

  useIsomorphicLayoutEffect(() => {
    stage.current?.size({ width, height });
  }, [width, height]);

  useEditableText(stage, layer, options);

  useIsomorphicLayoutEffect(
    () => () => {
      stage.current?.destroy();
      stage.current = null;
      layer.current = null;
    },
    [],
  );

  return <div {...props} ref={container} />;
}
