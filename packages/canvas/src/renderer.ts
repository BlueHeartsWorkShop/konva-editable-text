import {
  degToRad,
  type EditableTextSnapshot,
  getRotatedCorners,
  type Point,
  rotatePointAround,
} from '@blueheartsworkshop/editable-text-core';

export interface ViewportTransform {
  x: number;
  y: number;
  zoom: number;
}

export interface RenderEditableTextOptions {
  selected?: boolean;
  editing?: boolean;
  viewport?: ViewportTransform;
  handleSize?: number;
  rotateHandleOffset?: number;
  selectionColor?: string;
}

/** Return the northwest, northeast, southeast, and southwest corners in world coordinates. */
export function getTextCorners(snapshot: EditableTextSnapshot): [Point, Point, Point, Point] {
  return getRotatedCorners(snapshot, snapshot.rotation);
}

export function getRotateHandlePosition(snapshot: EditableTextSnapshot, offset = 28, zoom = 1): Point {
  const point = { x: snapshot.x + snapshot.width / 2, y: snapshot.y - offset / Math.max(zoom, 1e-6) };
  return rotatePointAround(point, snapshot, snapshot.rotation);
}

export function renderEditableText(
  ctx: CanvasRenderingContext2D,
  snapshot: EditableTextSnapshot,
  options: RenderEditableTextOptions = {},
): void {
  const { width, height, padding, fontSize, fontFamily, fontStyle, align, lineHeight, fill } = snapshot;
  const { viewport, handleSize = 8, rotateHandleOffset = 28, selectionColor = '#5271ca' } = options;
  const zoom = Math.max(viewport?.zoom ?? 1, 1e-6);

  ctx.save();
  try {
    ctx.translate(viewport?.x ?? 0, viewport?.y ?? 0);
    ctx.scale(zoom, zoom);
    ctx.translate(snapshot.x, snapshot.y);
    ctx.rotate(degToRad(snapshot.rotation));

    if (options.editing !== true) {
      const tokens = fontStyle.split(/\s+/);
      const slant = tokens.find((token) => token === 'italic' || token === 'oblique') ?? 'normal';
      const weight = tokens.find((token) => /^(bold|bolder|lighter|\d+)$/.test(token)) ?? 'normal';
      ctx.font = `${slant} ${weight} ${fontSize}px ${fontFamily}`;
      ctx.fillStyle = fill;
      ctx.textAlign = align;
      ctx.textBaseline = 'middle';
      const x = align === 'center' ? width / 2 : align === 'right' ? width - padding : padding;
      const lineStep = fontSize * lineHeight;
      snapshot.text.split('\n').forEach((line, index) => {
        ctx.fillText(line, x, padding + (index + 0.5) * lineStep);
      });
    }

    if (options.selected === true) {
      const size = handleSize / zoom;
      const offset = rotateHandleOffset / zoom;
      ctx.strokeStyle = selectionColor;
      ctx.lineWidth = 1 / zoom;
      ctx.setLineDash([]);
      ctx.strokeRect(0, 0, width, height);

      ctx.beginPath();
      ctx.moveTo(width / 2, 0);
      ctx.lineTo(width / 2, -offset);
      ctx.stroke();

      ctx.fillStyle = selectionColor;
      for (const [x, y] of [
        [0, 0],
        [width, 0],
        [width, height],
        [0, height],
      ] as const) {
        ctx.fillRect(x - size / 2, y - size / 2, size, size);
      }
      ctx.beginPath();
      ctx.arc(width / 2, -offset, size / 2, 0, Math.PI * 2);
      ctx.fill();
    }
  } finally {
    ctx.restore();
  }
}
