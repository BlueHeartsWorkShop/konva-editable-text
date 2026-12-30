import { type ComponentPropsWithoutRef, useEffect, useLayoutEffect, useRef } from 'react';
import type { CanvasEditableTextOptions } from '../controller';
import { useCanvasEditableText } from './useCanvasEditableText';

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export interface CanvasEditableTextProps extends Omit<ComponentPropsWithoutRef<'canvas'>, 'children'> {
  width: number;
  height: number;
  options: CanvasEditableTextOptions;
}

export function CanvasEditableText({ width, height, options, style, ...props }: CanvasEditableTextProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { controller } = useCanvasEditableText(canvasRef, options);

  useIsomorphicLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1;
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    const ctx = canvas.getContext('2d');
    if (ctx && controller) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      controller.render(ctx);
    }
  }, [width, height, controller]);

  useIsomorphicLayoutEffect(() => {
    if (!controller) return;
    const render = () => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      controller.render(ctx);
    };
    return controller.subscribe(render);
  }, [controller, width, height]);

  return (
    <canvas
      {...props}
      ref={canvasRef}
      style={{
        width: `${width}px`,
        height: `${height}px`,
        touchAction: 'none',
        ...style,
      }}
    />
  );
}
