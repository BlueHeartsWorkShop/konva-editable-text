import type { Point, Rect, Size } from '../types';
import { degToRad } from './math';

export function rotatePointAround(point: Point, pivot: Point, rotationDeg: number): Point {
  const radians = degToRad(rotationDeg);
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const x = point.x - pivot.x;
  const y = point.y - pivot.y;
  return {
    x: pivot.x + x * cos - y * sin,
    y: pivot.y + x * sin + y * cos,
  };
}

/** Convert a Konva-style top-left rotation origin to the visual center. */
export function topLeftToCenter(rect: Rect, rotationDeg = 0): Point {
  const { x, y, width, height } = rect;
  return rotatePointAround({ x: x + width / 2, y: y + height / 2 }, rect, rotationDeg);
}

export function centerToTopLeft(center: Point, size: Size, rotationDeg = 0): Point {
  return rotatePointAround({ x: center.x - size.width / 2, y: center.y - size.height / 2 }, center, rotationDeg);
}

export function getRotatedCorners(rect: Rect, rotationDeg = 0): [Point, Point, Point, Point] {
  const { x, y, width, height } = rect;
  return [
    { x, y },
    rotatePointAround({ x: x + width, y }, rect, rotationDeg),
    rotatePointAround({ x: x + width, y: y + height }, rect, rotationDeg),
    rotatePointAround({ x, y: y + height }, rect, rotationDeg),
  ];
}

export function getRotatedBoundingBox(rect: Rect, rotationDeg = 0): Rect {
  const [tl, tr, br, bl] = getRotatedCorners(rect, rotationDeg);
  const x = Math.min(tl.x, tr.x, br.x, bl.x);
  const y = Math.min(tl.y, tr.y, br.y, bl.y);
  return {
    x,
    y,
    width: Math.max(tl.x, tr.x, br.x, bl.x) - x,
    height: Math.max(tl.y, tr.y, br.y, bl.y) - y,
  };
}

/** Return the new absolute origin after resizing around the visual center. */
export function computeCenterLockedPosition(currentRect: Rect, nextSize: Size, rotationDeg = 0): Point {
  return centerToTopLeft(topLeftToCenter(currentRect, rotationDeg), nextSize, rotationDeg);
}
