import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.restoreAllMocks();
  vi.resetModules();
});

describe('measureTextBox', () => {
  it('uses one canvas context and sizes the box from its widest measured line', async () => {
    const measureText = vi.fn((text: string) => ({ width: text === '한글' ? 39.5 : 10 }));
    const context = { font: '', measureText } as unknown as CanvasRenderingContext2D;
    const getContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context);
    const { measureTextBox } = await import('../../packages/core/src/editor/text-metrics');
    const style = { fontSize: 20, fontFamily: 'Arial', fontStyle: 'bold', lineHeight: 1.5, padding: 3 };

    expect(measureTextBox('a\n한글\n', style)).toEqual({ width: 46, height: 96, lineCount: 3 });
    expect(measureTextBox('한글', style).width).toBe(46);
    expect(measureText).toHaveBeenCalledWith('한글');
    expect(context.font).toBe('bold 20px Arial');
    expect(getContext).toHaveBeenCalledTimes(1);
  });

  it('falls back for unavailable canvas contexts and reserves space for empty lines', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const { measureTextBox } = await import('../../packages/core/src/editor/text-metrics');
    const style = { fontSize: 20, fontFamily: 'Arial' };

    expect(measureTextBox('', style)).toEqual({ width: 1, height: 20, lineCount: 1 });
    expect(measureTextBox('\n', { ...style, minWidth: 30 })).toEqual({
      width: 30,
      height: 40,
      lineCount: 2,
    });
    expect(measureTextBox('한字カ', style).width).toBe(60);
    expect(measureTextBox('abc', style).width).toBe(36);
  });
});
