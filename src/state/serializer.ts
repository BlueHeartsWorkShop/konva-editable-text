import { clamp, normalizeAngle } from '../geometry/math';
import type { EditableTextSnapshot } from '../types';

export const DEFAULT_TEXT_SNAPSHOT: Readonly<EditableTextSnapshot> = Object.freeze({
  version: 1,
  text: '',
  x: 0,
  y: 0,
  width: 100,
  height: 30,
  fontSize: 14,
  fontFamily: 'Arial',
  fontStyle: 'normal',
  fill: '#000000',
  align: 'left',
  lineHeight: 1.2,
  padding: 0,
  rotation: 0,
});

const max = Number.MAX_SAFE_INTEGER;

function finite(value: unknown, fallback: number, min = -max, upper = max): number {
  return typeof value === 'number' && Number.isFinite(value) ? clamp(value, min, upper) : fallback;
}

function string(value: unknown, fallback: string): string {
  return typeof value === 'string' ? value : fallback;
}

/** Return a plain JSON-compatible snapshot with supported fields only. */
export function serializeEditableText(snapshot: EditableTextSnapshot): EditableTextSnapshot {
  return deserializeEditableText(snapshot);
}

/** Read a plain object or JSON string. Missing or invalid fields use defaults. */
export function deserializeEditableText(input: unknown): EditableTextSnapshot {
  let data = input;
  if (typeof data === 'string') {
    try {
      data = JSON.parse(data);
    } catch {
      data = undefined;
    }
  }

  const defaults = DEFAULT_TEXT_SNAPSHOT;
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return { ...defaults };

  const fields = data as Record<string, unknown>;
  if (fields.version !== undefined && fields.version !== 1) return { ...defaults };

  const { id, align } = fields;
  return {
    version: 1,
    ...(typeof id === 'string' ? { id } : {}),
    text: string(fields.text, defaults.text),
    x: finite(fields.x, defaults.x),
    y: finite(fields.y, defaults.y),
    width: finite(fields.width, defaults.width, 1),
    height: finite(fields.height, defaults.height, 1),
    fontSize: finite(fields.fontSize, defaults.fontSize, 1),
    fontFamily: string(fields.fontFamily, defaults.fontFamily),
    fontStyle: string(fields.fontStyle, defaults.fontStyle),
    fill: string(fields.fill, defaults.fill),
    align: align === 'left' || align === 'center' || align === 'right' ? align : defaults.align,
    lineHeight: finite(fields.lineHeight, defaults.lineHeight, 0.1),
    padding: finite(fields.padding, defaults.padding, 0),
    rotation:
      typeof fields.rotation === 'number' && Number.isFinite(fields.rotation)
        ? normalizeAngle(fields.rotation)
        : defaults.rotation,
  };
}
