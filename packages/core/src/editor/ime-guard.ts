/** Guard keyboard shortcuts while an input method is handling composition. */
export class ImeGuard {
  private composing = false;
  private lastCompositionEndAt = Number.NEGATIVE_INFINITY;

  constructor(private readonly target: EventTarget) {
    target.addEventListener('compositionstart', this.onCompositionStart);
    target.addEventListener('compositionend', this.onCompositionEnd);
  }

  isComposing(event: KeyboardEvent): boolean {
    // Safari can emit the committing key with isComposing=false (WebKit bug 165004).
    return (
      this.composing ||
      event.isComposing ||
      event.key === 'Process' ||
      event.keyCode === 229 ||
      Math.abs(event.timeStamp - this.lastCompositionEndAt) < 50
    );
  }

  destroy(): void {
    this.target.removeEventListener('compositionstart', this.onCompositionStart);
    this.target.removeEventListener('compositionend', this.onCompositionEnd);
    this.composing = false;
    this.lastCompositionEndAt = Number.NEGATIVE_INFINITY;
  }

  private readonly onCompositionStart = (): void => {
    this.composing = true;
  };

  private readonly onCompositionEnd = (event: Event): void => {
    this.composing = false;
    this.lastCompositionEndAt = event.timeStamp;
  };
}
