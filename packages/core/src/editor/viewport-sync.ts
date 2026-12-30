import type { Size } from '../types';

export interface OverlayTransform {
  left: number;
  top: number;
  width: number;
  height: number;
  scaleX: number;
  scaleY: number;
  rotation: number;
  dpr: number;
}

export interface OverlayLayout {
  box: OverlayTransform;
  transform: string;
}

export interface ContainerRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface DecomposedAffine2D {
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  rotation: number;
  skewX: number;
  skewY: number;
}

/**
 * Decomposes a 2D affine matrix `[a, b, c, d, e, f]` matching standard canvas/CSS
 * `matrix(a, b, c, d, e, f)` column-major convention. Returns rotation in degrees.
 */
export function decomposeAffine2D(
  matrix: readonly [number, number, number, number, number, number],
): DecomposedAffine2D {
  const [a, b, c, d, e, f] = matrix;
  const delta = a * d - b * c;
  const result: DecomposedAffine2D = {
    x: e,
    y: f,
    rotation: 0,
    scaleX: 0,
    scaleY: 0,
    skewX: 0,
    skewY: 0,
  };

  if (a !== 0 || b !== 0) {
    const r = Math.hypot(a, b);
    result.rotation = b > 0 ? Math.acos(a / r) : -Math.acos(a / r);
    result.scaleX = r;
    result.scaleY = delta / r;
    result.skewX = (a * c + b * d) / delta;
    result.skewY = 0;
  } else if (c !== 0 || d !== 0) {
    const s = Math.hypot(c, d);
    result.rotation = Math.PI / 2 - (d > 0 ? Math.acos(-c / s) : -Math.acos(c / s));
    result.scaleX = delta / s;
    result.scaleY = s;
    result.skewX = 0;
    result.skewY = (a * c + b * d) / delta;
  }

  result.rotation = (result.rotation * 180) / Math.PI;
  return result;
}

export function computeOverlayLayoutFromMatrix(
  matrix: readonly [number, number, number, number, number, number],
  size: Size,
  containerRect: ContainerRect,
  cssScale: { x: number; y: number } = { x: 1, y: 1 },
  dpr = typeof window === 'undefined' ? 1 : window.devicePixelRatio,
): OverlayLayout {
  const [a, b, c, d, x, y] = matrix;
  const cssX = cssScale.x;
  const cssY = cssScale.y;
  const cssMatrix: [number, number, number, number, number, number] = [
    a * cssX,
    b * cssY,
    c * cssX,
    d * cssY,
    x * cssX,
    y * cssY,
  ];
  const { scaleX, scaleY, rotation, skewX, skewY } = decomposeAffine2D(cssMatrix);
  return {
    box: {
      left: containerRect.left + x * cssX,
      top: containerRect.top + y * cssY,
      width: size.width,
      height: size.height,
      scaleX,
      scaleY,
      rotation,
      dpr,
    },
    transform:
      Math.abs(skewX) + Math.abs(skewY) < 1e-10
        ? `rotate(${rotation}deg) scale(${scaleX}, ${scaleY})`
        : `matrix(${a * cssX}, ${b * cssY}, ${c * cssX}, ${d * cssY}, 0, 0)`,
  };
}

export function attachVisualViewportSync(textarea: HTMLTextAreaElement, onUpdate: () => void): () => void {
  const view = textarea.ownerDocument.defaultView;
  const viewport = view?.visualViewport;
  if (!viewport) return () => {};

  const update = () => {
    onUpdate();
    textarea.style.translate = '';
    if (textarea.ownerDocument.activeElement !== textarea) return;

    const rect = textarea.getBoundingClientRect();
    const top = viewport.offsetTop + 8;
    const bottom = viewport.offsetTop + viewport.height - 8;
    const shift = Math.max(top, Math.min(rect.top, bottom - rect.height)) - rect.top;
    if (Math.abs(shift) > 0.5) textarea.style.translate = `0 ${shift}px`;
  };

  viewport.addEventListener('resize', update);
  viewport.addEventListener('scroll', update);
  update();
  return () => {
    viewport.removeEventListener('resize', update);
    viewport.removeEventListener('scroll', update);
    textarea.style.translate = '';
  };
}
