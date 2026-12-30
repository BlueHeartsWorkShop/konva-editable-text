import {
  attachVisualViewportSync,
  computeOverlayLayoutFromMatrix,
  type OverlayLayout,
  type OverlayTransform,
} from '@blueheartsworkshop/editable-text-core';
import type Konva from 'konva';

export { attachVisualViewportSync, type OverlayLayout, type OverlayTransform };

export function getOverlayLayout(node: Konva.Text): OverlayLayout {
  const stage = node.getStage();
  const container = stage?.container()?.getBoundingClientRect();
  const content = stage?.getContent();
  const contentRect = content?.getBoundingClientRect();
  const rect = contentRect && (contentRect.width || contentRect.height) ? contentRect : container;
  const cssX = content && rect && content.clientWidth > 0 ? rect.width / content.clientWidth || 1 : 1;
  const cssY = content && rect && content.clientHeight > 0 ? rect.height / content.clientHeight || 1 : 1;
  const matrix = node.getAbsoluteTransform().getMatrix() as [number, number, number, number, number, number];
  const view = stage?.container()?.ownerDocument.defaultView;
  const dpr = view?.devicePixelRatio ?? (typeof window === 'undefined' ? 1 : window.devicePixelRatio);
  return computeOverlayLayoutFromMatrix(
    matrix,
    { width: node.width(), height: node.height() },
    {
      left: rect?.left ?? 0,
      top: rect?.top ?? 0,
      width: rect?.width ?? 0,
      height: rect?.height ?? 0,
    },
    { x: cssX, y: cssY },
    dpr,
  );
}

export function computeOverlayTransform(node: Konva.Text): OverlayTransform {
  return getOverlayLayout(node).box;
}
