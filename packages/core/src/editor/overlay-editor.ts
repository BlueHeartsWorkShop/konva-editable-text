import { computeCenterLockedPosition } from '../geometry/transform';
import type { OverlayOptions } from '../types';
import { ImeGuard } from './ime-guard';
import { measureTextBox } from './text-metrics';
import { attachVisualViewportSync, type OverlayLayout } from './viewport-sync';

export interface EditableTextStyle {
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
  visible: boolean;
}

export interface EditableTextTarget {
  getContainer(): HTMLElement | null;
  getContentElement?(): HTMLElement | null;
  getState(): EditableTextStyle;
  applyState(patch: Partial<EditableTextStyle>): void;
  getOverlayLayout(): OverlayLayout;
  subscribeLayout?(onUpdate: () => void): () => void;
  subscribeDestroy?(onDestroy: () => void): () => void;
}

interface EditSession {
  textarea: HTMLTextAreaElement;
  original: Pick<EditableTextStyle, 'text' | 'x' | 'y' | 'width' | 'height' | 'visible'>;
  cleanup: () => void;
}

export class HeadlessInlineOverlayEditor {
  private session: EditSession | undefined;

  constructor(
    private readonly target: EditableTextTarget,
    private readonly options: OverlayOptions = {},
    private readonly onChange: () => void = () => {},
    private readonly onEnd: (committed: boolean) => void = () => {},
  ) {}

  get isEditing(): boolean {
    return this.session !== undefined;
  }

  start(): void {
    if (this.session) return;
    const container = this.target.getContainer();
    const document = container?.ownerDocument;
    if (!container || !document?.body) return;

    const view = document.defaultView;
    const state = this.target.getState();
    const original = {
      text: state.text,
      x: state.x,
      y: state.y,
      width: state.width,
      height: state.height,
      visible: state.visible,
    };

    const textarea = document.createElement('textarea');
    textarea.value = original.text;
    textarea.className = this.options.className ?? '';
    textarea.placeholder = this.options.placeholder ?? '';
    textarea.setAttribute('aria-label', 'Edit text');
    textarea.wrap = 'off';
    Object.assign(textarea.style, {
      position: 'fixed',
      margin: '0',
      border: '0',
      borderRadius: '0',
      boxSizing: 'border-box',
      transformOrigin: 'top left',
      whiteSpace: 'pre',
      resize: 'none',
      overflow: 'hidden',
      background: 'transparent',
      outline: '1px solid #5271ca',
      zIndex: String(this.options.zIndex ?? 1000),
    });

    const guard = new ImeGuard(textarea);
    const update = () => this.syncLayout(textarea);
    const input = () => this.resizeToText(textarea.value);
    const blur = () => this.stop();
    const outside = (event: PointerEvent) => {
      if (!event.composedPath().includes(textarea)) this.stop();
    };
    const keydown = (event: KeyboardEvent) => {
      if (guard.isComposing(event)) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        this.stop(false);
      } else if (
        event.key === 'Enter' &&
        (event.metaKey || event.ctrlKey || (this.options.submitOnEnter && !event.shiftKey))
      ) {
        event.preventDefault();
        this.stop();
      }
    };

    textarea.addEventListener('input', input);
    textarea.addEventListener('compositionend', input);
    textarea.addEventListener('keydown', keydown);
    textarea.addEventListener('blur', blur);
    document.addEventListener('pointerdown', outside, true);
    view?.addEventListener('resize', update);
    view?.addEventListener('scroll', update, true);

    const unsubscribeLayout = this.target.subscribeLayout?.(update);
    const unsubscribeDestroy = this.target.subscribeDestroy?.(() => this.stop(false, false));
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(update);
    observer?.observe(container);
    const content = this.target.getContentElement?.();
    if (content && content !== container) observer?.observe(content);

    let stopViewportSync: (() => void) | undefined;
    this.session = {
      textarea,
      original,
      cleanup: () => {
        guard.destroy();
        textarea.removeEventListener('input', input);
        textarea.removeEventListener('compositionend', input);
        textarea.removeEventListener('keydown', keydown);
        textarea.removeEventListener('blur', blur);
        document.removeEventListener('pointerdown', outside, true);
        view?.removeEventListener('resize', update);
        view?.removeEventListener('scroll', update, true);
        unsubscribeLayout?.();
        unsubscribeDestroy?.();
        observer?.disconnect();
        stopViewportSync?.();
        textarea.remove();
      },
    };

    this.target.applyState({ visible: false });
    document.body.appendChild(textarea);
    update();
    textarea.focus({ preventScroll: true });
    textarea.setSelectionRange(textarea.value.length, textarea.value.length);
    if (this.options.adjustForVirtualKeyboard !== false && this.session?.textarea === textarea) {
      stopViewportSync = attachVisualViewportSync(textarea, update);
    }
  }

  stop(commit = true, notify = true): void {
    const session = this.session;
    if (!session) return;

    this.session = undefined;
    session.cleanup();
    const { original, textarea } = session;
    const current = this.target.getState();
    if (commit) {
      if (textarea.value !== current.text) this.resizeToText(textarea.value, false);
      this.target.applyState({ visible: original.visible });
    } else {
      this.target.applyState(original);
    }
    if (notify) this.onEnd(commit);
  }

  destroy(): void {
    this.stop(false, false);
  }

  private resizeToText(text: string, notify = true): void {
    const state = this.target.getState();
    const { width, height } = measureTextBox(text, {
      fontSize: state.fontSize,
      fontFamily: state.fontFamily,
      fontStyle: state.fontStyle,
      lineHeight: state.lineHeight,
      padding: state.padding,
      minWidth: state.fontSize,
    });
    const centerPosition =
      this.options.keepCenterOnResize !== false
        ? computeCenterLockedPosition(
            { x: state.x, y: state.y, width: state.width, height: state.height },
            { width, height },
            state.rotation,
          )
        : { x: state.x, y: state.y };
    this.target.applyState({ text, width, height, ...centerPosition });
    if (notify) this.onChange();
  }

  private syncLayout(textarea: HTMLTextAreaElement): void {
    if (!this.target.getContainer()) {
      this.stop(false);
      return;
    }
    const state = this.target.getState();
    const { box, transform } = this.target.getOverlayLayout();
    const fontStyle = state.fontStyle.split(/\s+/);
    Object.assign(textarea.style, {
      left: `${box.left}px`,
      top: `${box.top}px`,
      width: `${box.width}px`,
      height: `${box.height}px`,
      transform,
      fontFamily: state.fontFamily,
      fontSize: `${state.fontSize}px`,
      fontStyle: fontStyle.find((value) => value === 'italic' || value === 'oblique') ?? 'normal',
      fontWeight:
        fontStyle.find(
          (value) => value === 'bold' || value === 'bolder' || value === 'lighter' || /^\d+$/.test(value),
        ) ?? 'normal',
      color: String(state.fill),
      textAlign: state.align,
      lineHeight: String(state.lineHeight),
      padding: `${state.padding}px`,
    });
  }
}
