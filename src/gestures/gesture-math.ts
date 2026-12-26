import { distanceBetween, midpoint, radToDeg } from '../geometry/math';
import type { Point } from '../types';

export interface PointerPairMetrics {
  center: Point;
  distance: number;
  angle: number;
}

export function getPointerPairMetrics(first: Point, second: Point): PointerPairMetrics {
  return {
    center: midpoint(first, second),
    distance: distanceBetween(first, second),
    angle: radToDeg(Math.atan2(second.y - first.y, second.x - first.x)),
  };
}
