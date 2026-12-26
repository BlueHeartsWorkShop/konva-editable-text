import { distanceBetween, shortestAngleDelta } from '../geometry/math';
import type { GestureCallbacks, GestureOptions, Point } from '../types';
import { getPointerPairMetrics } from './gesture-math';

interface ActivePointer {
  start: Point;
  point: Point;
  startedAt: number;
  type: string;
  canTap: boolean;
  captureTarget: Element;
}

interface ActiveTransform {
  initialDistance: number;
  previousAngle: number | undefined;
  rotation: number;
}

const interactionStyles = {
  'touch-action': 'none',
  '-webkit-user-select': 'none',
  'user-select': 'none',
};
const maxTapDurationMs = 500;

function viewportPoint(event: PointerEvent): Point {
  return { x: event.clientX, y: event.clientY };
}

/** Recognize single-pointer taps and two-pointer transforms on a DOM element. */
export class PointerEngine {
  private readonly pointers = new Map<number, ActivePointer>();
  private readonly restoreStyles: () => void;
  private readonly tapSlop: number;
  private readonly doubleTapDelay: number;
  private transform: ActiveTransform | undefined;
  private lastTap: { point: Point; timeStamp: number; type: string } | undefined;
  private destroyed = false;

  constructor(
    private readonly element: HTMLElement,
    private readonly callbacks: GestureCallbacks = {},
    private readonly options: GestureOptions = {},
  ) {
    this.tapSlop = Math.max(0, options.tapSlopPx ?? 10);
    this.doubleTapDelay = Math.max(0, options.doubleTapDelayMs ?? 300);

    const previousStyles = Object.entries(interactionStyles).map(([property, value]) => {
      const previous = element.style.getPropertyValue(property);
      const priority = element.style.getPropertyPriority(property);
      element.style.setProperty(property, value);
      return { property, previous, priority };
    });
    this.restoreStyles = () => {
      for (const { property, previous, priority } of previousStyles) {
        element.style.setProperty(property, previous, priority);
      }
    };

    element.addEventListener('pointerdown', this.onDown);
    element.addEventListener('pointermove', this.onMove);
    element.addEventListener('pointerup', this.onUp);
    element.addEventListener('pointercancel', this.onCancel);
    element.addEventListener('lostpointercapture', this.onCancel);
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    const { element } = this;
    element.removeEventListener('pointerdown', this.onDown);
    element.removeEventListener('pointermove', this.onMove);
    element.removeEventListener('pointerup', this.onUp);
    element.removeEventListener('pointercancel', this.onCancel);
    element.removeEventListener('lostpointercapture', this.onCancel);

    const pointers = [...this.pointers];
    this.pointers.clear();
    for (const [id, { captureTarget }] of pointers) this.releaseCapture(id, captureTarget);
    this.lastTap = undefined;
    this.restoreStyles();
    this.endTransform(true);
  }

  private readonly onDown = (event: PointerEvent): void => {
    if ((event.pointerType === 'mouse' && event.button !== 0) || this.pointers.has(event.pointerId)) return;

    const first = this.pointers.values().next().value;
    if (first && first.type !== event.pointerType) return;
    const point = viewportPoint(event);
    // Keep captured events in the original subtree so nested handlers still receive them.
    const target = event.target;
    const captureTarget = target instanceof Element && this.element.contains(target) ? target : this.element;
    this.pointers.set(event.pointerId, {
      start: point,
      point,
      startedAt: event.timeStamp,
      type: event.pointerType,
      canTap: !first,
      captureTarget,
    });
    try {
      captureTarget.setPointerCapture?.(event.pointerId);
    } catch {
      // A synthetic or already-inactive pointer may not be capturable.
    }

    if (this.pointers.size === 2) {
      if (first) first.canTap = false;
      this.lastTap = undefined;
      this.startTransform();
    }
  };

  private readonly onMove = (event: PointerEvent): void => {
    this.updatePointer(event);
    const transform = this.transform;
    const [first, second] = this.pointers.values();
    if (
      !transform ||
      !first ||
      !second ||
      (this.pointers.get(event.pointerId) !== first && this.pointers.get(event.pointerId) !== second)
    ) {
      return;
    }

    const { center, angle, distance } = getPointerPairMetrics(first.point, second.point);
    if (distance > 0) {
      if (transform.initialDistance === 0) transform.initialDistance = distance;
      if (transform.previousAngle !== undefined && this.options.enableRotate !== false) {
        transform.rotation += shortestAngleDelta(angle, transform.previousAngle);
      }
      transform.previousAngle = angle;
    }
    const scale =
      this.options.enablePinch !== false && transform.initialDistance > 0 ? distance / transform.initialDistance : 1;
    this.callbacks.onTransform?.({ center, scale, rotation: transform.rotation });
  };

  private readonly onUp = (event: PointerEvent): void => {
    this.finishPointer(event, false);
  };

  private readonly onCancel = (event: PointerEvent): void => {
    this.finishPointer(event, true);
  };

  private updatePointer(event: PointerEvent): ActivePointer | undefined {
    const pointer = this.pointers.get(event.pointerId);
    if (!pointer) return undefined;
    pointer.point = viewportPoint(event);
    if (distanceBetween(pointer.start, pointer.point) > this.tapSlop) pointer.canTap = false;
    return pointer;
  }

  private finishPointer(event: PointerEvent, cancelled: boolean): void {
    const pointer = this.updatePointer(event);
    if (!pointer) return;
    const [first, second] = this.pointers.values();
    this.pointers.delete(event.pointerId);
    this.releaseCapture(event.pointerId, pointer.captureTarget);

    if (cancelled) this.lastTap = undefined;
    if (pointer === first || pointer === second) {
      this.endTransform(cancelled);
      if (!this.destroyed) this.startTransform();
    }
    if (this.destroyed || cancelled || !pointer.canTap || event.timeStamp - pointer.startedAt > maxTapDurationMs) {
      this.lastTap = undefined;
      return;
    }

    const { point, type } = pointer;
    const { timeStamp } = event;
    const lastTap = this.lastTap;
    const elapsed = lastTap ? timeStamp - lastTap.timeStamp : Infinity;
    if (
      lastTap &&
      lastTap.type === type &&
      elapsed >= 0 &&
      elapsed <= this.doubleTapDelay &&
      distanceBetween(point, lastTap.point) <= this.tapSlop
    ) {
      this.lastTap = undefined;
      if (this.callbacks.onDoubleTap) this.callbacks.onDoubleTap(point, event);
      else this.callbacks.onTap?.(point, event);
    } else {
      this.lastTap = { point, type, timeStamp };
      this.callbacks.onTap?.(point, event);
    }
  }

  private startTransform(): void {
    if (this.transform || (this.options.enablePinch === false && this.options.enableRotate === false)) {
      return;
    }
    const [first, second] = this.pointers.values();
    if (!first || !second) return;
    const { distance, angle, center } = getPointerPairMetrics(first.point, second.point);
    this.transform = {
      initialDistance: distance,
      previousAngle: distance > 0 ? angle : undefined,
      rotation: 0,
    };
    this.callbacks.onTransformStart?.({ center, scale: 1, rotation: 0 });
  }

  private endTransform(cancelled: boolean): void {
    if (!this.transform) return;
    this.transform = undefined;
    this.callbacks.onTransformEnd?.(cancelled);
  }

  private releaseCapture(pointerId: number, target: Element): void {
    if (target.hasPointerCapture?.(pointerId)) target.releasePointerCapture(pointerId);
  }
}
