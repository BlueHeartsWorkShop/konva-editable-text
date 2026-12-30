import { describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_TEXT_SNAPSHOT,
  deserializeEditableText,
  SnapshotHistory,
  serializeEditableText,
} from '../../packages/konva/src/index';

describe('snapshot serialization', () => {
  it('round-trips supported fields and strips extras', () => {
    const snapshot = {
      ...DEFAULT_TEXT_SNAPSHOT,
      id: 'greeting',
      text: '안녕하세요',
      rotation: 45,
    };
    const withExtraField = { ...snapshot, ignored: true };
    const serialized = serializeEditableText(withExtraField);
    expect(serialized).toEqual(snapshot);
    expect(deserializeEditableText(JSON.stringify(serialized))).toEqual(snapshot);
  });

  it('defaults invalid fields, clamps numeric fields and normalizes rotation', () => {
    expect(
      deserializeEditableText({
        x: Infinity,
        width: -5,
        height: '20',
        fontSize: 0,
        align: 'diagonal',
        lineHeight: -1,
        fill: false,
        padding: -2,
        rotation: 540,
      }),
    ).toEqual({
      ...DEFAULT_TEXT_SNAPSHOT,
      width: 1,
      fontSize: 1,
      lineHeight: 0.1,
      rotation: 180,
    });
  });

  it('returns fresh defaults for malformed or unsupported snapshots', () => {
    for (const input of [null, [], '{', { version: 2, text: 'future' }]) {
      const result = deserializeEditableText(input);
      expect(result).toEqual(DEFAULT_TEXT_SNAPSHOT);
      expect(result).not.toBe(DEFAULT_TEXT_SNAPSHOT);
    }
  });
});

describe('SnapshotHistory', () => {
  it('deduplicates flat snapshots and discards redo entries on a new branch', () => {
    const initial = { text: 'initial' };
    const history = new SnapshotHistory(initial);
    expect(history.current).toBe(initial);
    expect(history.push({ ...initial })).toBe(initial);
    expect(history.canUndo()).toBe(false);

    history.push({ text: 'second' });
    expect(history.undo()).toBe(initial);
    expect(history.push({ ...initial })).toBe(initial);
    expect(history.canRedo()).toBe(true);
    expect(history.redo()).toEqual({ text: 'second' });
    history.undo();
    history.push({ text: 'new branch' });
    expect(history.canRedo()).toBe(false);
  });

  it('evicts the oldest entry and retains the current snapshot on clear', () => {
    const history = new SnapshotHistory('first', 2);
    history.push('second');
    history.push('third');
    expect(history.undo()).toBe('second');
    expect(history.canUndo()).toBe(false);
    history.clear();
    expect(history.state).toEqual({
      current: 'second',
      canUndo: false,
      canRedo: false,
      maxEntries: 2,
    });
  });

  it('publishes changes and supports unsubscribing', () => {
    const history = new SnapshotHistory(0);
    const listener = vi.fn();
    const unsubscribe = history.subscribe(listener);
    history.push(0);
    history.push(1);
    history.undo();
    history.redo();
    history.clear();
    unsubscribe();
    history.push(2);
    expect(listener.mock.calls).toEqual([
      ['push', 1],
      ['undo', 0],
      ['redo', 1],
      ['clear', 1],
    ]);
  });
});
