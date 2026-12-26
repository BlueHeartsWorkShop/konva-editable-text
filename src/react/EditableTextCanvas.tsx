import type Konva from 'konva';
import KonvaRuntime from 'konva/lib/index.js';
import { type ComponentPropsWithoutRef, useLayoutEffect, useRef } from 'react';
import type { EditableTextOptions } from '../types';
import { useEditableText } from './useEditableText';

export interface EditableTextCanvasProps extends Omit<ComponentPropsWithoutRef<'div'>, 'children'> {
  width: number;
  height: number;
  options: EditableTextOptions;
}

export function EditableTextCanvas({ width, height, options, ...props }: EditableTextCanvasProps) {
  const container = useRef<HTMLDivElement>(null);
  const stage = useRef<Konva.Stage | null>(null);
  const layer = useRef<Konva.Layer | null>(null);

  useLayoutEffect(() => {
    if (container.current) {
      stage.current = new KonvaRuntime.Stage({ container: container.current });
      layer.current = new KonvaRuntime.Layer();
      stage.current.add(layer.current);
    }
  }, []);

  useLayoutEffect(() => {
    stage.current?.size({ width, height });
  }, [width, height]);

  useEditableText(stage, layer, options);

  useLayoutEffect(
    () => () => {
      stage.current?.destroy();
      stage.current = null;
      layer.current = null;
    },
    [],
  );

  return <div {...props} ref={container} />;
}
