import type { BoundsClampOptions, Point, Rect, Size } from '../types';
import { clamp } from './math';
import { getRotatedBoundingBox } from './transform';

function clampAxis(start: number, size: number, stageSize: number, padding: number, ratio: number) {
  const inset = clamp(padding, 0, Math.max(0, stageSize / 2));
  const innerEnd = Math.max(0, stageSize) - inset;
  const visible = Math.min(size * ratio, innerEnd - inset);
  return clamp(start, inset + visible - size, innerEnd - visible);
}

/** Clamp the rotated AABB, keeping the requested fraction visible along each axis when possible. */
export function computeClampedPosition(
  rect: Rect,
  rotationDeg: number,
  stageSize: Size,
  options: BoundsClampOptions = {},
): Point & { clamped: boolean } {
  const { padding = 0, minVisibleRatio = 1 } = options;
  const ratio = clamp(minVisibleRatio, 0, 1);
  const box = getRotatedBoundingBox(rect, rotationDeg);
  const dx = clampAxis(box.x, box.width, stageSize.width, padding, ratio) - box.x;
  const dy = clampAxis(box.y, box.height, stageSize.height, padding, ratio) - box.y;
  const x = rect.x + dx;
  const y = rect.y + dy;
  return { x, y, clamped: x !== rect.x || y !== rect.y };
}
