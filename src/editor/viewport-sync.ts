import type Konva from 'konva';
import KonvaRuntime from 'konva/lib/index.js';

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

export function getOverlayLayout(node: Konva.Text): { box: OverlayTransform; transform: string } {
  const stage = node.getStage();
  const container = stage?.container()?.getBoundingClientRect();
  const content = stage?.getContent();
  const contentRect = content?.getBoundingClientRect();
  const rect = contentRect && (contentRect.width || contentRect.height) ? contentRect : container;
  const cssX = content && rect && content.clientWidth > 0 ? rect.width / content.clientWidth || 1 : 1;
  const cssY = content && rect && content.clientHeight > 0 ? rect.height / content.clientHeight || 1 : 1;
  const absolute = node.getAbsoluteTransform();
  const [a = 1, b = 0, c = 0, d = 1, x = 0, y = 0] = absolute.getMatrix();
  const cssMatrix = [a * cssX, b * cssY, c * cssX, d * cssY, x * cssX, y * cssY];
  const { scaleX, scaleY, rotation, skewX, skewY } =
    cssX === 1 && cssY === 1 ? absolute.decompose() : new KonvaRuntime.Transform(cssMatrix).decompose();
  const degrees = KonvaRuntime.angleDeg ? rotation : (rotation * 180) / Math.PI;
  const view = stage?.container()?.ownerDocument.defaultView;
  return {
    box: {
      left: (rect?.left ?? 0) + x * cssX,
      top: (rect?.top ?? 0) + y * cssY,
      width: node.width(),
      height: node.height(),
      scaleX,
      scaleY,
      rotation: degrees,
      dpr: view?.devicePixelRatio ?? (typeof window === 'undefined' ? 1 : window.devicePixelRatio),
    },
    // CSS positions and transform coefficients use CSS pixels even on HiDPI.
    transform:
      Math.abs(skewX) + Math.abs(skewY) < 1e-10
        ? `rotate(${degrees}deg) scale(${scaleX}, ${scaleY})`
        : `matrix(${a * cssX}, ${b * cssY}, ${c * cssX}, ${d * cssY}, 0, 0)`,
  };
}

export function computeOverlayTransform(node: Konva.Text): OverlayTransform {
  return getOverlayLayout(node).box;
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
