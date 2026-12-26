export interface Point {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface EditableTextSnapshot {
  version: 1;
  id?: string;
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize: number;
  fontFamily: string;
  fontStyle: string;
  fill: string;
  align: 'left' | 'center' | 'right';
  lineHeight: number;
  padding: number;
  rotation: number;
}

export interface BoundsClampOptions {
  padding?: number;
  minVisibleRatio?: number;
  animate?: boolean;
  duration?: number;
}

export interface GestureOptions {
  enablePinch?: boolean;
  enableRotate?: boolean;
  doubleTapDelayMs?: number;
  tapSlopPx?: number;
  minFontSize?: number;
  maxFontSize?: number;
}

export interface OverlayOptions {
  submitOnEnter?: boolean;
  placeholder?: string;
  zIndex?: number;
  className?: string;
  keepCenterOnResize?: boolean;
  adjustForVirtualKeyboard?: boolean;
}

export interface EditableTextOptions extends EditableTextSnapshot {
  bounds?: BoundsClampOptions;
  gesture?: GestureOptions;
  overlay?: OverlayOptions;
  onChange?: (snapshot: EditableTextSnapshot) => void;
  onEditStart?: () => void;
  onEditEnd?: () => void;
  onTransformEnd?: (snapshot: EditableTextSnapshot) => void;
  onHistoryChange?: (snapshot: EditableTextSnapshot) => void;
}

export type HistoryListener<T> = (event: 'push' | 'undo' | 'redo' | 'clear', state: T) => void;

export interface HistoryState<T> {
  current: T;
  canUndo: boolean;
  canRedo: boolean;
  maxEntries: number;
}

export interface GestureTransform {
  /** Scale relative to the initial distance between the pointers. */
  scale: number;
  /** Accumulated rotation in degrees since the gesture began. */
  rotation: number;
  /** Midpoint in viewport coordinates. */
  center: Point;
}

export interface GestureCallbacks {
  onTap?: (point: Point, event: PointerEvent) => void;
  onDoubleTap?: (point: Point, event: PointerEvent) => void;
  onTransformStart?: (transform: GestureTransform) => void;
  onTransform?: (transform: GestureTransform) => void;
  onTransformEnd?: (cancelled: boolean) => void;
}

export interface TextMetricsResult extends Size {
  lineCount: number;
}
