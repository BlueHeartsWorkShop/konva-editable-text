import {
  distanceBetween,
  type EditableTextSnapshot,
  type Point,
  rotatePointAround,
} from '@blueheartsworkshop/editable-text-core';
import { getRotateHandlePosition, getTextCorners, type ViewportTransform } from './renderer';

export type EditableTextHitZone = 'body' | 'nw' | 'ne' | 'se' | 'sw' | 'rotate';

export interface HitTestOptions {
  selected?: boolean;
  viewport?: ViewportTransform;
  handleSize?: number;
  handleHitRadius?: number;
  rotateHandleOffset?: number;
}

const corners = ['nw', 'ne', 'se', 'sw'] as const;

export function hitTestEditableText(
  worldPoint: Point,
  snapshot: EditableTextSnapshot,
  options: HitTestOptions = {},
): EditableTextHitZone | null {
  if (options.selected === true) {
    const zoom = Math.max(options.viewport?.zoom ?? 1, 1e-6);
    const radius = (options.handleHitRadius ?? (options.handleSize ?? 8) * Math.SQRT1_2) / zoom;
    const rotateHandle = getRotateHandlePosition(snapshot, options.rotateHandleOffset, zoom);
    if (distanceBetween(worldPoint, rotateHandle) <= radius) return 'rotate';

    const index = getTextCorners(snapshot).findIndex((point) => distanceBetween(worldPoint, point) <= radius);
    const corner = corners[index];
    if (corner) return corner;
  }

  const point = rotatePointAround(worldPoint, snapshot, -snapshot.rotation);
  const x = point.x - snapshot.x;
  const y = point.y - snapshot.y;
  const tolerance = 1e-9;
  return x >= -tolerance && y >= -tolerance && x <= snapshot.width + tolerance && y <= snapshot.height + tolerance
    ? 'body'
    : null;
}
