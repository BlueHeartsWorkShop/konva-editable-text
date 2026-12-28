import type { TextMetricsResult } from '../types';

export interface TextBoxStyle {
  fontSize: number;
  fontFamily: string;
  fontStyle?: string;
  lineHeight?: number;
  padding?: number;
  minWidth?: number;
}

let context: CanvasRenderingContext2D | null | undefined;

function measurementContext(): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  if (context === undefined) {
    try {
      context = document.createElement('canvas').getContext('2d');
    } catch {
      context = null;
    }
  }
  return context;
}

const wideGlyph =
  /[\p{Script=Han}\p{Script=Hangul}\p{Script=Hiragana}\p{Script=Katakana}\p{Extended_Pictographic}\u3000-\u303f\uff01-\uff60\uffe0-\uffe6]/u;
const zeroWidth = /[\p{Mark}\u200d]/u;

function estimateWidth(line: string, fontSize: number): number {
  let ems = 0;
  for (const glyph of line) {
    if (zeroWidth.test(glyph)) continue;
    ems += wideGlyph.test(glyph) ? 1 : glyph === ' ' ? 0.33 : 0.6;
  }
  return ems * fontSize;
}

export function measureTextBox(text: string, style: TextBoxStyle): TextMetricsResult {
  const { fontFamily, fontStyle = 'normal' } = style;
  const fontSize = Number.isFinite(style.fontSize) && style.fontSize > 0 ? style.fontSize : 1;
  const lineHeight =
    Number.isFinite(style.lineHeight) && (style.lineHeight ?? 0) > 0 ? (style.lineHeight as number) : 1;
  const padding = Number.isFinite(style.padding) && (style.padding ?? 0) > 0 ? (style.padding as number) : 0;
  const minWidth = Number.isFinite(style.minWidth) && (style.minWidth ?? 0) > 0 ? (style.minWidth as number) : 1;
  const lines = text.split('\n');
  const canvas = measurementContext();
  if (canvas) canvas.font = `${fontStyle} ${fontSize}px ${fontFamily}`;

  let width = 0;
  for (const line of lines) {
    const lineWidth = canvas?.measureText(line).width ?? estimateWidth(line, fontSize);
    width = Math.max(width, lineWidth);
  }

  return {
    width: Math.max(1, minWidth, Math.ceil(width + padding * 2)),
    height: Math.max(1, lines.length * fontSize * lineHeight + padding * 2),
    lineCount: lines.length,
  };
}
