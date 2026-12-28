import type Konva from 'konva';
import KonvaRuntime from 'konva/lib/index.js';
import { InlineOverlayEditor } from '../editor/overlay-editor';
import { measureTextBox } from '../editor/text-metrics';
import { computeClampedPosition } from '../geometry/bounds';
import { clamp } from '../geometry/math';
import { computeCenterLockedPosition, rotatePointAround, topLeftToCenter } from '../geometry/transform';
import { PointerEngine } from '../gestures/pointer-engine';
import { SnapshotHistory } from '../state/history';
import { deserializeEditableText, serializeEditableText } from '../state/serializer';
import type { EditableTextOptions, EditableTextSnapshot, GestureTransform, Point, Rect } from '../types';

const corners = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];
const tolerance = 1e-6;

export class EditableTextController {
  readonly textNode: Konva.Text;
  readonly transformer: Konva.Transformer;
  readonly history: SnapshotHistory<EditableTextSnapshot>;

  private readonly overlay: InlineOverlayEditor;
  private readonly pointerEngine: PointerEngine;
  private readonly unsubscribeHistory: () => void;
  private readonly listeners = new Set<() => void>();
  private readonly restoreTextNodeDestroy: () => void;
  private gestureStart: EditableTextSnapshot | undefined;
  private clampTween: Konva.Tween | undefined;
  private destroyed = false;

  constructor(
    private readonly stage: Konva.Stage,
    layer: Konva.Layer,
    private readonly options: EditableTextOptions,
  ) {
    this.textNode = new KonvaRuntime.Text({ draggable: true, wrap: 'none' });
    this.applySnapshot(deserializeEditableText(options));
    this.transformer = new KonvaRuntime.Transformer({
      enabledAnchors: corners,
      keepRatio: true,
      flipEnabled: false,
      ignoreStroke: true,
      visible: false,
    });
    layer.add(this.textNode, this.transformer);

    this.history = new SnapshotHistory(this.getSnapshot());
    this.unsubscribeHistory = this.history.subscribe((event, snapshot) => {
      if (event === 'undo' || event === 'redo') this.applySnapshot(snapshot);
      options.onHistoryChange?.(snapshot);
      this.notify();
    });
    this.overlay = new InlineOverlayEditor(this.textNode, options.overlay, this.notify, (committed) => {
      if (this.destroyed) return;
      if (committed) this.history.push(this.getSnapshot());
      this.notify();
      options.onEditEnd?.();
    });

    this.textNode.on('dragstart.editableText transformstart.editableText', () => {
      this.settleBounds();
      this.select();
    });
    this.textNode.on('dragmove.editableText', this.notify);
    this.textNode.on('dragend.editableText', () => this.finishInteraction(false));
    this.textNode.on('transform.editableText', () => {
      this.normalizeScale();
      this.notify();
    });
    this.textNode.on('transformend.editableText', () => {
      this.normalizeScale();
      this.finishInteraction(true);
    });
    this.textNode.on('dblclick.editableText dbltap.editableText', () => this.startEditing());
    this.textNode.on('destroy.editableText', () => this.destroy());
    // Konva does not emit a 'destroy' event when stage/layer/node.destroy() is called.
    const hadOwnDestroy = Object.hasOwn(this.textNode, 'destroy');
    const previousDestroy = this.textNode.destroy;
    const wrappedDestroy: typeof this.textNode.destroy = () => {
      if (!this.destroyed) this.destroy();
      return previousDestroy.call(this.textNode);
    };
    this.textNode.destroy = wrappedDestroy;
    this.restoreTextNodeDestroy = () => {
      if (this.textNode.destroy === wrappedDestroy) {
        if (hadOwnDestroy) {
          this.textNode.destroy = previousDestroy;
        } else {
          delete (this.textNode as { destroy?: unknown }).destroy;
        }
      }
    };

    this.pointerEngine = new PointerEngine(
      stage.container(),
      {
        onTap: (point) => this.handleTap(point),
        onDoubleTap: (point) => this.handleTap(point, true),
        onTransformStart: ({ center }) => this.beginGesture(center),
        onTransform: (transform) => this.updateGesture(transform),
        onTransformEnd: (cancelled) => this.endGesture(cancelled),
      },
      options.gesture,
    );
  }

  get isEditing(): boolean {
    return this.overlay.isEditing;
  }

  get isSelected(): boolean {
    return this.transformer.nodes().includes(this.textNode);
  }

  getSnapshot(): EditableTextSnapshot {
    const node = this.textNode;
    return serializeEditableText({
      version: 1,
      id: node.getAttrs().id === undefined ? undefined : node.id(),
      text: node.text(),
      ...node.position(),
      ...node.size(),
      fontSize: node.fontSize(),
      fontFamily: node.fontFamily(),
      fontStyle: node.fontStyle(),
      fill: String(node.fill()),
      align: node.align() as EditableTextSnapshot['align'],
      lineHeight: node.lineHeight(),
      padding: node.padding(),
      rotation: node.rotation(),
    });
  }

  loadSnapshot(snapshot: EditableTextSnapshot, recordHistory = true): void {
    if (this.destroyed) return;
    this.stopEditing(false);
    this.settleBounds();
    this.gestureStart = undefined;
    this.textNode.draggable(true);
    this.applySnapshot(deserializeEditableText(snapshot));
    if (recordHistory) this.history.push(this.getSnapshot());
    this.notify();
  }

  toJSON(): string {
    return JSON.stringify(this.getSnapshot());
  }

  fromJSON(json: string): void {
    if (this.destroyed) return;
    this.loadSnapshot(deserializeEditableText(json));
  }

  undo(): void {
    if (this.destroyed) return;
    this.stopEditing(false);
    this.settleBounds();
    this.history.undo();
  }

  redo(): void {
    if (this.destroyed) return;
    this.stopEditing(false);
    this.settleBounds();
    this.history.redo();
  }

  select(): void {
    if (this.destroyed || this.isSelected) return;
    this.transformer.nodes([this.textNode]);
    this.transformer.show();
    this.notify();
  }

  deselect(): void {
    if (this.destroyed) return;
    this.stopEditing();
    if (!this.isSelected) return;
    this.transformer.nodes([]);
    this.transformer.hide();
    this.notify();
  }

  startEditing(): void {
    if (this.destroyed || this.isEditing || this.gestureStart) return;
    this.settleBounds();
    this.select();
    if (this.destroyed || this.isEditing || this.gestureStart) return;
    this.overlay.start();
    if (this.isEditing) {
      this.notify();
      this.options.onEditStart?.();
    }
  }

  stopEditing(commit = true): void {
    this.overlay.stop(commit);
  }

  subscribe(listener: () => void): () => void {
    if (this.destroyed) return () => {};
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.clampTween?.destroy();
    this.clampTween = undefined;
    this.gestureStart = undefined;
    this.pointerEngine.destroy();
    this.overlay.destroy();
    this.unsubscribeHistory();
    this.listeners.clear();
    this.restoreTextNodeDestroy();
    this.transformer.destroy();
    this.textNode.destroy();
  }

  private readonly notify = (): void => {
    if (this.destroyed) return;
    this.options.onChange?.(this.getSnapshot());
    for (const listener of this.listeners) listener();
  };

  private applySnapshot(snapshot: EditableTextSnapshot): void {
    const { version, ...attrs } = snapshot;
    this.textNode.setAttrs({ ...attrs, id: attrs.id, scaleX: 1, scaleY: 1 });
  }

  private fontSize(value: number): number {
    const min = Math.max(1, this.options.gesture?.minFontSize ?? 8);
    const max = Math.max(min, this.options.gesture?.maxFontSize ?? 256);
    return clamp(Math.round(value), min, max);
  }

  private normalizeScale(): void {
    const node = this.textNode;
    const { x: scaleX, y: scaleY } = node.scale();
    if (
      !Number.isFinite(scaleX) ||
      !Number.isFinite(scaleY) ||
      (Math.abs(scaleX - 1) < tolerance && Math.abs(scaleY - 1) < tolerance)
    ) {
      node.scale({ x: 1, y: 1 });
      return;
    }

    const factor = Math.abs(scaleY - 1) >= tolerance ? Math.abs(scaleY) : Math.abs(scaleX);
    if (!Number.isFinite(factor) || factor <= 0) {
      node.scale({ x: 1, y: 1 });
      return;
    }
    const fontSize = this.fontSize(node.fontSize() * factor);
    const { width, height } = measureTextBox(node.text(), { ...this.getSnapshot(), fontSize, minWidth: fontSize });
    const scaled = {
      ...node.position(),
      width: node.width() * Math.abs(scaleX),
      height: node.height() * Math.abs(scaleY),
    };
    const position = computeCenterLockedPosition(scaled, { width, height }, node.rotation());
    node.setAttrs({ ...position, width, height, fontSize, scaleX: 1, scaleY: 1 });
    this.transformer.forceUpdate();
  }

  private finishInteraction(transformed: boolean): void {
    if (this.destroyed || this.gestureStart) return;
    this.settleBounds();
    const snapshot = this.getSnapshot();
    const viewport = this.getStageBounds();
    const local = { ...snapshot, x: snapshot.x - viewport.x, y: snapshot.y - viewport.y };
    const {
      x: localX,
      y: localY,
      clamped,
    } = computeClampedPosition(local, snapshot.rotation, viewport, this.options.bounds);
    const x = localX + viewport.x;
    const y = localY + viewport.y;
    const { animate = true, duration = 0.2 } = this.options.bounds ?? {};
    const finish = () => {
      if (this.destroyed) return;
      this.clampTween?.destroy();
      this.clampTween = undefined;
      const current = this.getSnapshot();
      this.history.push(current);
      if (transformed) this.options.onTransformEnd?.(current);
    };
    if (clamped && animate && duration > 0) {
      this.clampTween = new KonvaRuntime.Tween({
        node: this.textNode,
        x,
        y,
        duration,
        easing: KonvaRuntime.Easings.EaseOut,
        onUpdate: this.notify,
        onFinish: finish,
      });
      this.clampTween.play();
    } else {
      if (clamped) this.textNode.position({ x, y });
      finish();
    }
    this.notify();
  }

  private getStageBounds(): Rect {
    const { width, height } = this.stage.size();
    const inverse = this.textNode.getParent()?.getAbsoluteTransform().copy().invert();
    if (!inverse) return { x: 0, y: 0, width, height };

    const corners = [
      { x: 0, y: 0 },
      { x: width, y: 0 },
      { x: 0, y: height },
      { x: width, y: height },
    ].map((point) => inverse.point(point));
    const xs = corners.map((point) => point.x);
    const ys = corners.map((point) => point.y);
    const x = Math.min(...xs);
    const y = Math.min(...ys);
    const bounds = { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
    return Object.values(bounds).every(Number.isFinite) ? bounds : { x: 0, y: 0, width, height };
  }

  private settleBounds(): void {
    this.clampTween?.finish();
  }

  private hitTest(point: Point): Konva.Shape | null {
    const content = this.stage.getContent();
    if (!content) return null;
    const rect = content.getBoundingClientRect();
    const scaleX = content.clientWidth > 0 ? rect.width / content.clientWidth || 1 : 1;
    const scaleY = content.clientHeight > 0 ? rect.height / content.clientHeight || 1 : 1;
    return this.stage.getIntersection({
      x: (point.x - rect.left) / scaleX,
      y: (point.y - rect.top) / scaleY,
    });
  }

  private handleTap(point: Point, doubleTap = false): void {
    const hit = this.hitTest(point);
    if (hit === this.textNode) {
      if (doubleTap) this.startEditing();
      else this.select();
    } else if (hit?.getParent() !== this.transformer) {
      this.deselect();
    }
  }

  private beginGesture(center: Point): void {
    const hit = this.hitTest(center);
    if (!this.isSelected && hit !== this.textNode) return;
    this.stopEditing();
    this.settleBounds();
    this.gestureStart = this.getSnapshot();
    this.textNode.stopDrag();
    this.textNode.draggable(false);
    this.transformer.stopTransform();
    this.select();
  }

  private updateGesture({ scale, rotation }: GestureTransform): void {
    const start = this.gestureStart;
    if (!start) return;

    const fontSize = scale === 1 ? start.fontSize : this.fontSize(start.fontSize * scale);
    const { width, height } =
      fontSize === start.fontSize ? start : measureTextBox(start.text, { ...start, fontSize, minWidth: fontSize });
    const center = topLeftToCenter(start, start.rotation);
    const origin = computeCenterLockedPosition(start, { width, height }, start.rotation);
    const position = rotatePointAround(origin, center, rotation);
    this.textNode.setAttrs({ ...position, width, height, fontSize, rotation: start.rotation + rotation });
    this.transformer.forceUpdate();
    this.notify();
  }

  private endGesture(cancelled: boolean): void {
    const start = this.gestureStart;
    if (!start) return;
    this.gestureStart = undefined;
    this.textNode.draggable(true);
    if (cancelled) {
      this.applySnapshot(start);
      this.notify();
    } else {
      this.finishInteraction(true);
    }
  }
}
