import {
  type EditableTextStyle,
  type EditableTextTarget,
  HeadlessInlineOverlayEditor,
  type OverlayOptions,
} from '@blueheartsworkshop/editable-text-core';
import type Konva from 'konva';
import { getOverlayLayout } from './viewport-sync';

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

function createKonvaTextTarget(node: Konva.Text): EditableTextTarget {
  return {
    getContainer() {
      return node.getStage()?.container() ?? null;
    },
    getContentElement() {
      return node.getStage()?.getContent() ?? null;
    },
    getState(): EditableTextStyle {
      return {
        text: node.text(),
        x: node.x(),
        y: node.y(),
        width: node.width(),
        height: node.height(),
        fontSize: node.fontSize(),
        fontFamily: node.fontFamily(),
        fontStyle: node.fontStyle(),
        fill: String(node.fill()),
        align: node.align() as EditableTextStyle['align'],
        lineHeight: node.lineHeight(),
        padding: node.padding(),
        rotation: node.rotation(),
        visible: node.visible(),
      };
    },
    applyState(patch: Partial<EditableTextStyle>) {
      node.setAttrs(patch);
    },
    getOverlayLayout() {
      return getOverlayLayout(node);
    },
    subscribeLayout(onUpdate: () => void) {
      const layoutNodes: Konva.Node[] = [];
      for (let current: Konva.Node | null = node; current; current = current.getParent()) {
        layoutNodes.push(current);
        current.on(layoutEvents, onUpdate);
      }
      return () => {
        for (const current of layoutNodes) current.off(layoutEvents, onUpdate);
      };
    },
    subscribeDestroy(onDestroy: () => void) {
      node.on('destroy.inlineOverlay', onDestroy);
      const hadOwnDestroy = Object.hasOwn(node, 'destroy');
      const previousDestroy = node.destroy;
      const wrappedDestroy: typeof node.destroy = () => {
        onDestroy();
        return previousDestroy.call(node);
      };
      node.destroy = wrappedDestroy;
      return () => {
        node.off('destroy.inlineOverlay', onDestroy);
        if (node.destroy === wrappedDestroy) {
          if (hadOwnDestroy) {
            node.destroy = previousDestroy;
          } else {
            delete (node as { destroy?: unknown }).destroy;
          }
        }
      };
    },
  };
}

export class InlineOverlayEditor extends HeadlessInlineOverlayEditor {
  constructor(
    node: Konva.Text,
    options: OverlayOptions = {},
    onChange: () => void = () => {},
    onEnd: (committed: boolean) => void = () => {},
  ) {
    super(createKonvaTextTarget(node), options, onChange, onEnd);
  }
}
