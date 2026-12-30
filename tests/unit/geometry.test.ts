import { describe, expect, it } from 'vitest';
import {
  centerToTopLeft,
  clamp,
  computeCenterLockedPosition,
  computeClampedPosition,
  degToRad,
  distanceBetween,
  getRotatedBoundingBox,
  getRotatedCorners,
  lerp,
  midpoint,
  normalizeAngle,
  radToDeg,
  rotatePointAround,
  shortestAngleDelta,
  topLeftToCenter,
} from '../../packages/konva/src/index';

describe('geometry math', () => {
  it('converts between degrees and radians', () => {
    expect(degToRad(90)).toBeCloseTo(Math.PI / 2);
    expect(radToDeg(-Math.PI)).toBeCloseTo(-180);
  });

  it('normalizes to (-180, 180] and computes signed deltas across the boundary', () => {
    expect(normalizeAngle(-450)).toBe(-90);
    expect(normalizeAngle(-180)).toBe(180);
    expect(normalizeAngle(-360)).toBe(0);
    expect(shortestAngleDelta(-179, 179)).toBe(2);
    expect(shortestAngleDelta(179, -179)).toBe(-2);
  });

  it('clamps, interpolates, and measures points', () => {
    const a = { x: 0, y: 0 };
    const b = { x: 3, y: 4 };
    expect(clamp(-1, 0, 5)).toBe(0);
    expect(clamp(9, 0, 5)).toBe(5);
    expect(lerp(0, 10, 0.25)).toBe(2.5);
    expect(distanceBetween(a, b)).toBe(5);
    expect(midpoint(a, b)).toEqual({ x: 1.5, y: 2 });
  });
});

describe('rotated geometry', () => {
  const rect = { x: 20, y: 35, width: 100, height: 40 };

  it('rotates corners about the top-left origin and derives their AABB', () => {
    const [topLeft, topRight] = getRotatedCorners(rect, 90);
    expect(topLeft).toEqual({ x: 20, y: 35 });
    expect(topRight.x).toBeCloseTo(20);
    expect(topRight.y).toBeCloseTo(135);
    const box = getRotatedBoundingBox(rect, 90);
    expect(box.x).toBeCloseTo(-20);
    expect(box.y).toBeCloseTo(35);
    expect(box.width).toBeCloseTo(40);
    expect(box.height).toBeCloseTo(100);
  });

  it.each([0, 33, 90, -145])('keeps the visual center during a resize at %i°', (angle) => {
    const center = topLeftToCenter(rect, angle);
    const origin = centerToTopLeft(center, rect, angle);
    expect(origin.x).toBeCloseTo(rect.x);
    expect(origin.y).toBeCloseTo(rect.y);

    const size = { width: 150, height: 18 };
    const position = computeCenterLockedPosition(rect, size, angle);
    const resizedCenter = topLeftToCenter({ ...size, ...position }, angle);
    expect(resizedCenter.x).toBeCloseTo(center.x);
    expect(resizedCenter.y).toBeCloseTo(center.y);
  });

  it('rotates about an arbitrary point', () => {
    const result = rotatePointAround({ x: 5, y: 4 }, { x: 3, y: 4 }, -90);
    expect(result.x).toBeCloseTo(3);
    expect(result.y).toBeCloseTo(2);
  });
});

describe('computeClampedPosition', () => {
  const stage = { width: 200, height: 200 };
  const rect = { x: 150, y: 150, width: 100, height: 30 };

  it('keeps the rotated AABB inside the padded stage', () => {
    const position = computeClampedPosition(rect, 90, stage, { padding: 10 });
    expect(position.clamped).toBe(true);
    expect(position.x).toBeCloseTo(150);
    expect(position.y).toBeCloseTo(90);
    expect(computeClampedPosition({ ...rect, x: 50, y: 50 }, 0, stage).clamped).toBe(false);
  });

  it('permits partial visibility and maximizes overlap when the box is oversized', () => {
    expect(computeClampedPosition(rect, 0, stage, { padding: 10, minVisibleRatio: 0.5 })).toEqual({
      x: 140,
      y: 150,
      clamped: true,
    });
    expect(computeClampedPosition({ ...rect, width: 300 }, 0, stage, { padding: 10 })).toEqual({
      x: 10,
      y: 150,
      clamped: true,
    });
  });
});
