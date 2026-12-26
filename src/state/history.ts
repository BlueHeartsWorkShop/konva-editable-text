import type { HistoryListener, HistoryState } from '../types';

function isPlainRecord(value: unknown): value is Record<PropertyKey, unknown> {
  if (typeof value !== 'object' || value === null) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function shallowEqual<T>(a: T, b: T): boolean {
  if (Object.is(a, b)) return true;
  if (!isPlainRecord(a) || !isPlainRecord(b)) return false;
  const keys = Reflect.ownKeys(a);
  return (
    keys.length === Reflect.ownKeys(b).length && keys.every((key) => Object.hasOwn(b, key) && Object.is(a[key], b[key]))
  );
}

/** Store immutable snapshots with shallow deduplication for plain records. */
export class SnapshotHistory<T> {
  readonly maxEntries: number;

  private readonly entries: T[];
  private readonly listeners = new Set<HistoryListener<T>>();
  private index = 0;

  constructor(
    initialState: T,
    maxEntries = 100,
    private readonly equals: (a: T, b: T) => boolean = shallowEqual,
  ) {
    this.maxEntries = Number.isFinite(maxEntries) ? Math.max(1, Math.floor(maxEntries)) : 100;
    this.entries = [initialState];
  }

  get current(): T {
    const entry = this.entries[this.index];
    if (entry === undefined) {
      throw new RangeError('SnapshotHistory index out of bounds');
    }
    return entry;
  }

  get state(): HistoryState<T> {
    return {
      current: this.current,
      canUndo: this.canUndo(),
      canRedo: this.canRedo(),
      maxEntries: this.maxEntries,
    };
  }

  canUndo(): boolean {
    return this.index > 0;
  }

  canRedo(): boolean {
    return this.index < this.entries.length - 1;
  }

  push(snapshot: T): T {
    if (this.equals(this.current, snapshot)) return this.current;
    this.entries.splice(this.index + 1);
    this.entries.push(snapshot);
    if (this.entries.length > this.maxEntries) this.entries.shift();
    this.index = this.entries.length - 1;
    return this.notify('push');
  }

  undo(): T {
    if (!this.canUndo()) return this.current;
    this.index--;
    return this.notify('undo');
  }

  redo(): T {
    if (!this.canRedo()) return this.current;
    this.index++;
    return this.notify('redo');
  }

  /** Discard undo and redo entries while retaining the current snapshot. */
  clear(): void {
    const current = this.current;
    this.entries.splice(0, this.entries.length, current);
    this.index = 0;
    this.notify('clear');
  }

  subscribe(listener: HistoryListener<T>): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(event: Parameters<HistoryListener<T>>[0]): T {
    const current = this.current;
    for (const listener of this.listeners) listener(event, current);
    return current;
  }
}
