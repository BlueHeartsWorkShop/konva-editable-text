import {
  centerToTopLeft,
  clamp,
  computeCenterLockedPosition,
  computeClampedPosition,
  computeOverlayLayoutFromMatrix,
  degToRad,
  deserializeEditableText,
  distanceBetween,
  type EditableTextOptions,
  type EditableTextSnapshot,
  type EditableTextTarget,
  type GestureTransform,
  HeadlessInlineOverlayEditor,
  measureTextBox,
  normalizeAngle,
  type Point,
  PointerEngine,
  radToDeg,
  SnapshotHistory,
  serializeEditableText,
  shortestAngleDelta,
  topLeftToCenter,
} from '@blueheartsworkshop/editable-text-core';
import { type EditableTextHitZone, hitTestEditableText } from './hit-test';
import { renderEditableText, type ViewportTransform } from './renderer';

export interface CanvasEditableTextOptions extends EditableTextOptions {
  viewport?: ViewportTransform;
  handleSize?: number;
  rotateHandleOffset?: number;
  selectionColor?: string;
  autoRender?: boolean;
}

interface PointerInteraction {
  id: number;
  zone: EditableTextHitZone;
  start: EditableTextSnapshot;
  clientPoint: Point;
  worldPoint: Point;
  moved: boolean;
}

const pointerEvents = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'lostpointercapture'] as const;

function normalizedViewport({ x, y, zoom }: ViewportTransform): ViewportTransform {
  return {
    x: Number.isFinite(x) ? x : 0,
    y: Number.isFinite(y) ? y : 0,
    zoom: Number.isFinite(zoom) ? Math.max(zoom, 1e-6) : 1,
  };
}

function angleFrom(center: Point, point: Point): number {
  return radToDeg(Math.atan2(point.y - center.y, point.x - center.x));
}

export class CanvasEditableTextController {
  readonly history: SnapshotHistory<EditableTextSnapshot>;

  private snapshot: EditableTextSnapshot;
  private viewport: ViewportTransform;
  private readonly overlay: HeadlessInlineOverlayEditor;
  private readonly pointerEngine: PointerEngine;
  private readonly unsubscribeHistory: () => void;
  private readonly listeners = new Set<() => void>();
  private readonly layoutListeners = new Set<() => void>();
  private readonly pointers = new Set<number>();
  private pointerType: string | undefined;
  private interaction: PointerInteraction | undefined;
  private gestureStart: EditableTextSnapshot | undefined;
  private selected = false;
  private textVisible = true;
  private destroyed = false;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly options: CanvasEditableTextOptions,
  ) {
    this.snapshot = deserializeEditableText(options);
    this.viewport = normalizedViewport(options.viewport ?? { x: 0, y: 0, zoom: 1 });
    this.history = new SnapshotHistory(this.getSnapshot());
    this.unsubscribeHistory = this.history.subscribe((event, snapshot) => {
      if (event === 'undo' || event === 'redo') this.snapshot = { ...snapshot };
      this.options.onHistoryChange?.(snapshot);
      this.notify();
    });

    const target: EditableTextTarget = {
      getContainer: () => this.canvas,
      getState: () => ({ ...this.snapshot, visible: this.textVisible }),
      applyState: ({ visible, ...patch }) => {
        if (visible !== undefined) this.textVisible = visible;
        this.snapshot = { ...this.snapshot, ...patch };
        this.updateLayout();
      },
      getOverlayLayout: () => {
        const { x, y, zoom } = this.viewport;
        const { rect, cssScale } = this.canvasLayout();
        const angle = degToRad(this.snapshot.rotation);
        const a = Math.cos(angle) * zoom;
        const b = Math.sin(angle) * zoom;
        return computeOverlayLayoutFromMatrix(
          [a, b, -b, a, x + this.snapshot.x * zoom, y + this.snapshot.y * zoom],
          this.snapshot,
          rect,
          cssScale,
          this.canvas.ownerDocument.defaultView?.devicePixelRatio ?? 1,
        );
      },
      subscribeLayout: (listener) => {
        this.layoutListeners.add(listener);
        return () => this.layoutListeners.delete(listener);
      },
    };
    this.overlay = new HeadlessInlineOverlayEditor(
      target,
      options.overlay,
      () => this.notify(),
      (committed) => {
        if (this.destroyed) return;
        this.publishSnapshot(committed);
        this.options.onEditEnd?.();
      },
    );

    // Process the single-pointer state before the engine handles taps and two-pointer transitions.
    for (const type of pointerEvents) this.canvas.addEventListener(type, this.onPointer, true);
    this.pointerEngine = new PointerEngine(
      canvas,
      {
        onTap: (point) => this.handleTap(point, false),
        onDoubleTap: (point) => this.handleTap(point, true),
        onTransformStart: ({ center }) => this.beginGesture(center),
        onTransform: ({ scale, rotation }) => this.updateGesture({ scale, rotation }),
        onTransformEnd: (cancelled) => this.endGesture(cancelled),
      },
      options.gesture,
    );
    if (options.autoRender !== false) this.renderFrame();
  }

  get isEditing(): boolean {
    return this.overlay.isEditing;
  }

  get isSelected(): boolean {
    return this.selected;
  }

  getViewport(): ViewportTransform {
    return { ...this.viewport };
  }

  setViewport(viewport: ViewportTransform): void {
    if (this.destroyed) return;
    const next = normalizedViewport(viewport);
    if (next.x === this.viewport.x && next.y === this.viewport.y && next.zoom === this.viewport.zoom) return;
    this.viewport = next;
    this.updateLayout();
    this.notify();
  }

  getSnapshot(): EditableTextSnapshot {
    return serializeEditableText(this.snapshot);
  }

  loadSnapshot(snapshot: EditableTextSnapshot, recordHistory = true): void {
    if (this.destroyed) return;
    this.stopEditing(false);
    this.interaction = undefined;
    this.gestureStart = undefined;
    this.snapshot = deserializeEditableText(snapshot);
    this.publishSnapshot(recordHistory);
  }

  toJSON(): string {
    return JSON.stringify(this.getSnapshot());
  }

  fromJSON(json: string): void {
    this.loadSnapshot(deserializeEditableText(json));
  }

  undo(): void {
    this.restoreHistory('undo');
  }

  redo(): void {
    this.restoreHistory('redo');
  }

  select(): void {
    if (this.destroyed || this.selected) return;
    this.selected = true;
    this.notify();
  }

  deselect(): void {
    if (this.destroyed) return;
    this.stopEditing();
    if (!this.selected) return;
    this.selected = false;
    this.notify();
  }

  startEditing(): void {
    if (this.destroyed || this.isEditing || this.gestureStart || this.interaction?.moved) return;
    this.select();
    if (this.destroyed || this.isEditing) return;
    this.overlay.start();
    if (this.isEditing) {
      this.notify();
      this.options.onEditStart?.();
    }
  }

  stopEditing(commit = true): void {
    this.overlay.stop(commit);
  }

  /** Draw in logical canvas coordinates, scaled to the backing store. */
  render(ctx?: CanvasRenderingContext2D): void {
    if (this.destroyed) return;
    const context = ctx ?? this.canvas.getContext('2d');
    if (!context) return;
    const { width, height } = this.canvasLayout();
    context.save();
    try {
      context.scale(this.canvas.width / width, this.canvas.height / height);
      renderEditableText(context, this.snapshot, {
        viewport: this.viewport,
        selected: this.selected,
        editing: !this.textVisible,
        handleSize: this.options.handleSize,
        rotateHandleOffset: this.options.rotateHandleOffset,
        selectionColor: this.options.selectionColor,
      });
    } finally {
      context.restore();
    }
  }

  subscribe(listener: () => void): () => void {
    if (this.destroyed) return () => {};
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.selected = false;
    for (const type of pointerEvents) this.canvas.removeEventListener(type, this.onPointer, true);
    this.cancelInteractions();
    this.pointers.clear();
    this.pointerEngine.destroy();
    this.overlay.destroy();
    this.unsubscribeHistory();
    this.layoutListeners.clear();
    this.listeners.clear();
  }

  private notify(): void {
    if (this.destroyed) return;
    if (this.options.autoRender !== false) this.renderFrame();
    this.options.onChange?.(this.getSnapshot());
    for (const listener of this.listeners) listener();
  }

  private renderFrame(): void {
    const ctx = this.canvas.getContext('2d');
    if (!ctx) return;
    ctx.save();
    try {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      this.render(ctx);
    } finally {
      ctx.restore();
    }
  }

  private updateLayout(): void {
    for (const listener of this.layoutListeners) listener();
  }

  private publishSnapshot(recordHistory: boolean): void {
    const previous = this.history.current;
    if (!recordHistory || this.history.push(this.getSnapshot()) === previous) this.notify();
  }

  private cancelInteractions(): boolean {
    const start = this.gestureStart ?? (this.interaction?.moved ? this.interaction.start : undefined);
    this.interaction = undefined;
    this.gestureStart = undefined;
    if (!start) return false;
    this.snapshot = start;
    return true;
  }

  private restoreHistory(direction: 'undo' | 'redo'): void {
    if (this.destroyed) return;
    this.stopEditing(false);
    const cancelled = this.cancelInteractions();
    const available = direction === 'undo' ? this.history.canUndo() : this.history.canRedo();
    if (available) this.history[direction]();
    else if (cancelled) this.notify();
  }

  private canvasLayout() {
    const rect = this.canvas.getBoundingClientRect();
    const width = this.canvas.clientWidth || rect.width || this.canvas.width || 1;
    const height = this.canvas.clientHeight || rect.height || this.canvas.height || 1;
    return { rect, width, height, cssScale: { x: rect.width / width || 1, y: rect.height / height || 1 } };
  }

  private toWorld(point: Point): Point {
    const { rect, cssScale } = this.canvasLayout();
    const { x, y, zoom } = this.viewport;
    return { x: ((point.x - rect.left) / cssScale.x - x) / zoom, y: ((point.y - rect.top) / cssScale.y - y) / zoom };
  }

  private hitTest(point: Point): EditableTextHitZone | null {
    return hitTestEditableText(point, this.snapshot, {
      selected: this.selected,
      viewport: this.viewport,
      handleSize: this.options.handleSize,
      rotateHandleOffset: this.options.rotateHandleOffset,
    });
  }

  private handleTap(point: Point, doubleTap: boolean): void {
    const hit = this.hitTest(this.toWorld(point));
    if (hit === 'body') {
      if (doubleTap) this.startEditing();
      else this.select();
    } else if (!hit) {
      this.deselect();
    }
  }

  private readonly onPointer = (event: PointerEvent): void => {
    const { pointerId, pointerType } = event;
    const point = { x: event.clientX, y: event.clientY };
    if (event.type === 'pointerdown') {
      if ((pointerType === 'mouse' && event.button !== 0) || this.pointers.has(pointerId)) return;
      if (this.pointers.size > 0 && this.pointerType !== pointerType) return;
      this.pointerType = pointerType;
      this.pointers.add(pointerId);
      if (this.pointers.size === 1 && !this.isEditing) {
        const worldPoint = this.toWorld(point);
        const zone = this.hitTest(worldPoint);
        if (zone) {
          this.interaction = {
            id: pointerId,
            zone,
            start: this.snapshot,
            clientPoint: point,
            worldPoint,
            moved: false,
          };
        }
      } else if (this.pointers.size === 2 && this.cancelInteractions()) {
        this.notify();
      }
      return;
    }

    if (event.type === 'pointermove') {
      if (this.interaction?.id === pointerId) this.movePointer(this.interaction, point);
      return;
    }

    this.pointers.delete(pointerId);
    const active = this.interaction;
    if (!active || active.id !== pointerId) return;

    if (event.type === 'pointerup') {
      this.movePointer(active, point);
      if (this.interaction !== active) return;
      this.interaction = undefined;
      if (active.moved) this.finishInteraction(active.zone !== 'body');
    } else {
      this.interaction = undefined;
      if (active.moved) {
        this.snapshot = active.start;
        this.notify();
      }
    }
  };

  private movePointer(active: PointerInteraction, clientPoint: Point): void {
    const tapSlop = Math.max(0, this.options.gesture?.tapSlopPx ?? 10);
    if (!active.moved && distanceBetween(active.clientPoint, clientPoint) <= tapSlop) return;
    active.moved = true;
    this.selected = true;
    const point = this.toWorld(clientPoint);
    const { start, worldPoint } = active;
    if (active.zone === 'body') {
      this.snapshot = { ...start, x: start.x + point.x - worldPoint.x, y: start.y + point.y - worldPoint.y };
    } else {
      const center = topLeftToCenter(start, start.rotation);
      if (active.zone === 'rotate') {
        if (distanceBetween(center, point) > 1e-6) {
          const rotation = shortestAngleDelta(angleFrom(center, point), angleFrom(center, worldPoint));
          this.snapshot = this.transformSnapshot(start, 1, rotation);
        }
      } else {
        // Project movement onto the rotated center-to-corner diagonal for uniform scaling.
        const dx = active.zone === 'ne' || active.zone === 'se' ? start.width / 2 : -start.width / 2;
        const dy = active.zone === 'se' || active.zone === 'sw' ? start.height / 2 : -start.height / 2;
        const angle = degToRad(start.rotation);
        const x = dx * Math.cos(angle) - dy * Math.sin(angle);
        const y = dx * Math.sin(angle) + dy * Math.cos(angle);
        const scale = 1 + ((point.x - worldPoint.x) * x + (point.y - worldPoint.y) * y) / (x * x + y * y);
        this.snapshot = this.transformSnapshot(start, Math.max(0, scale), 0);
      }
    }
    this.notify();
  }

  private beginGesture(center: Point): void {
    if (this.destroyed || (!this.selected && this.hitTest(this.toWorld(center)) !== 'body')) return;
    this.stopEditing();
    if (this.destroyed) return;
    this.gestureStart = this.snapshot;
    this.select();
  }

  private updateGesture({ scale, rotation }: Pick<GestureTransform, 'scale' | 'rotation'>): void {
    if (!this.gestureStart) return;
    this.snapshot = this.transformSnapshot(this.gestureStart, scale, rotation);
    this.notify();
  }

  private endGesture(cancelled: boolean): void {
    const start = this.gestureStart;
    if (!start) return;
    this.gestureStart = undefined;
    if (cancelled) {
      this.snapshot = start;
      this.notify();
    } else {
      this.finishInteraction(true);
    }
  }

  private transformSnapshot(start: EditableTextSnapshot, scale: number, angle: number): EditableTextSnapshot {
    const min = Math.max(1, this.options.gesture?.minFontSize ?? 8);
    const max = Math.max(min, this.options.gesture?.maxFontSize ?? 256);
    const fontSize = Math.abs(scale - 1) < 1e-6 ? start.fontSize : clamp(Math.round(start.fontSize * scale), min, max);
    const size =
      fontSize === start.fontSize ? start : measureTextBox(start.text, { ...start, fontSize, minWidth: fontSize });
    const rotation = normalizeAngle(start.rotation + angle);
    const position =
      angle === 0
        ? computeCenterLockedPosition(start, size, rotation)
        : centerToTopLeft(topLeftToCenter(start, start.rotation), size, rotation);
    return { ...start, ...position, width: size.width, height: size.height, fontSize, rotation };
  }

  private finishInteraction(transformed: boolean): void {
    const { width, height } = this.canvasLayout();
    const { x, y, zoom } = this.viewport;
    const offset = { x: -x / zoom, y: -y / zoom };
    const local = { ...this.snapshot, x: this.snapshot.x - offset.x, y: this.snapshot.y - offset.y };
    const position = computeClampedPosition(
      local,
      local.rotation,
      { width: width / zoom, height: height / zoom },
      this.options.bounds,
    );
    if (position.clamped) {
      this.snapshot = { ...this.snapshot, x: position.x + offset.x, y: position.y + offset.y };
    }
    this.publishSnapshot(true);
    if (transformed) this.options.onTransformEnd?.(this.getSnapshot());
  }
}
