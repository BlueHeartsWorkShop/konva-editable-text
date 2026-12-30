import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ImeGuard } from '../../packages/konva/src/index';

function at<T extends Event>(event: T, timeStamp: number): T {
  Object.defineProperty(event, 'timeStamp', { value: timeStamp });
  return event;
}

function keyAt(timeStamp: number, init: KeyboardEventInit = {}): KeyboardEvent {
  return at(new KeyboardEvent('keydown', { key: 'Enter', ...init }), timeStamp);
}

describe('ImeGuard', () => {
  let input: HTMLTextAreaElement;
  let guard: ImeGuard;

  beforeEach(() => {
    input = document.createElement('textarea');
    guard = new ImeGuard(input);
  });

  afterEach(() => guard.destroy());

  it('recognizes native and legacy composition signals', () => {
    expect(guard.isComposing(keyAt(10))).toBe(false);
    expect(guard.isComposing(keyAt(10, { isComposing: true }))).toBe(true);
    const legacy = keyAt(10);
    Object.defineProperty(legacy, 'keyCode', { value: 229 });
    expect(guard.isComposing(legacy)).toBe(true);
    expect(guard.isComposing(keyAt(10, { key: 'Process' }))).toBe(true);
  });

  it('tracks composition and handles Safari timestamp ordering', () => {
    input.dispatchEvent(at(new CompositionEvent('compositionstart'), 100));
    expect(guard.isComposing(keyAt(150))).toBe(true);

    input.dispatchEvent(at(new CompositionEvent('compositionend'), 200));
    expect(guard.isComposing(keyAt(195))).toBe(true);
    expect(guard.isComposing(keyAt(249))).toBe(true);
    expect(guard.isComposing(keyAt(250))).toBe(false);
  });

  it('clears composition and detaches listeners on destroy', () => {
    input.dispatchEvent(new CompositionEvent('compositionstart'));
    guard.destroy();
    input.dispatchEvent(new CompositionEvent('compositionstart'));
    expect(guard.isComposing(keyAt(200))).toBe(false);
  });
});
