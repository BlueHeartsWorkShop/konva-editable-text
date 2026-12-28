import type Konva from 'konva';
import { computeCenterLockedPosition } from '../geometry/transform';
import type { OverlayOptions } from '../types';
import { ImeGuard } from './ime-guard';
import { measureTextBox } from './text-metrics';
import { attachVisualViewportSync, getOverlayLayout } from './viewport-sync';

interface EditSession {
  textarea: HTMLTextAreaElement;
  original: { text: string; x: number; y: number; width: number; height: number; visible: boolean };
  cleanup: () => void;
}

const layoutEvents = [
  'xChange',
  'yChange',
  'scaleXChange',
  'scaleYChange',
  'rotationChange',
  'widthChange',
  'heightChange',
  'offsetXChange',
  'offsetYChange',
  'skewXChange',
  'skewYChange',
  'fontSizeChange',
  'fontFamilyChange',
  'fontStyleChange',
  'fillChange',
  'alignChange',
  'lineHeightChange',
  'paddingChange',
]
  .map((event) => `${event}.inlineOverlay`)
  .join(' ');

export class InlineOverlayEditor {
  private session: EditSession | undefined;

  constructor(
    private readonly node: Konva.Text,
    private readonly options: OverlayOptions = {},
    private readonly onChange: () => void = () => {},
    private readonly onEnd: (committed: boolean) => void = () => {},
  ) {}

  get isEditing(): boolean {
    return this.session !== undefined;
  }

  start(): void {
    const { node } = this;
    const stage = node.getStage();
    if (this.session || !stage) return;

    const container = stage.container();
    const document = container?.ownerDocument;
    if (!container || !document?.body) return;
    const view = document.defaultView;
    const textarea = document.createElement('textarea');
    const original = {
      text: node.text(),
      ...node.position(),
      ...node.size(),
      visible: node.visible(),
    };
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

    const layoutNodes: Konva.Node[] = [];
    for (let current: Konva.Node | null = node; current; current = current.getParent()) {
      layoutNodes.push(current);
      current.on(layoutEvents, update);
    }
    const onDestroy = () => this.stop(false, false);
    node.on('destroy.inlineOverlay', onDestroy);
    // Konva does not emit a 'destroy' event when stage/layer/node.destroy() is called.
    const hadOwnDestroy = Object.hasOwn(node, 'destroy');
    const previousDestroy = node.destroy;
    const wrappedDestroy: typeof node.destroy = () => {
      this.stop(false, false);
      return previousDestroy.call(node);
    };
    node.destroy = wrappedDestroy;
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(update);
    observer?.observe(container);
    const content = stage.getContent();
    if (content) observer?.observe(content);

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
        node.off('destroy.inlineOverlay', onDestroy);
        if (node.destroy === wrappedDestroy) {
          if (hadOwnDestroy) {
            node.destroy = previousDestroy;
          } else {
            delete (node as { destroy?: unknown }).destroy;
          }
        }
        for (const current of layoutNodes) current.off(layoutEvents, update);
        observer?.disconnect();
        stopViewportSync?.();
        textarea.remove();
      },
    };

    node.hide();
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
    if (commit) {
      if (textarea.value !== this.node.text()) this.resizeToText(textarea.value, false);
      this.node.visible(original.visible);
    } else {
      this.node.setAttrs(original);
    }
    if (notify) this.onEnd(commit);
  }

  destroy(): void {
    this.stop(false, false);
  }

  private resizeToText(text: string, notify = true): void {
    const { node } = this;
    const { width, height } = measureTextBox(text, {
      fontSize: node.fontSize(),
      fontFamily: node.fontFamily(),
      fontStyle: node.fontStyle(),
      lineHeight: node.lineHeight(),
      padding: node.padding(),
      minWidth: node.fontSize(),
    });
    const centerPosition =
      this.options.keepCenterOnResize !== false
        ? computeCenterLockedPosition({ ...node.position(), ...node.size() }, { width, height }, node.rotation())
        : node.position();
    node.setAttrs({ text, width, height, ...centerPosition });
    if (notify) this.onChange();
  }

  private syncLayout(textarea: HTMLTextAreaElement): void {
    const { node } = this;
    if (!node.getStage()) {
      this.stop(false);
      return;
    }
    const { box, transform } = getOverlayLayout(node);
    const fontStyle = node.fontStyle().split(/\s+/);
    Object.assign(textarea.style, {
      left: `${box.left}px`,
      top: `${box.top}px`,
      width: `${box.width}px`,
      height: `${box.height}px`,
      transform,
      fontFamily: node.fontFamily(),
      fontSize: `${node.fontSize()}px`,
      fontStyle: fontStyle.find((value) => value === 'italic' || value === 'oblique') ?? 'normal',
      fontWeight:
        fontStyle.find(
          (value) => value === 'bold' || value === 'bolder' || value === 'lighter' || /^\d+$/.test(value),
        ) ?? 'normal',
      color: String(node.fill()),
      textAlign: node.align(),
      lineHeight: String(node.lineHeight()),
      padding: `${node.padding()}px`,
    });
  }
}
