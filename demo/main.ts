import Konva from 'konva/lib/index.js';
import {
  centerToTopLeft,
  DEFAULT_TEXT_SNAPSHOT,
  EditableTextController,
  normalizeAngle,
  topLeftToCenter,
} from '../packages/konva/src/index';

declare global {
  interface Window {
    __controller: EditableTextController;
  }
}

function element<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing demo element #${id}`);
  return node as T;
}

const container = element<HTMLDivElement>('stage');
const stage = new Konva.Stage({
  container,
  width: container.clientWidth,
  height: container.clientHeight,
});
const layer = new Konva.Layer();
stage.add(layer);

const controller = new EditableTextController(stage, layer, {
  ...DEFAULT_TEXT_SNAPSHOT,
  text: 'Edit this text',
  x: stage.width() / 2 - 124,
  y: stage.height() / 2 - 28,
  width: 248,
  height: 56,
  padding: 6,
  fontSize: 32,
  fill: '#182641',
  align: 'center',
  overlay: { submitOnEnter: new URLSearchParams(location.search).has('submitOnEnter') },
});
layer.draw();
window.__controller = controller;

const rotate = element<HTMLButtonElement>('rotate');
const zoom = element<HTMLButtonElement>('zoom');
const undo = element<HTMLButtonElement>('undo');
const redo = element<HTMLButtonElement>('redo');
const json = element<HTMLTextAreaElement>('snapshot');
const status = element('status');
const telemetry = element('telemetry');

rotate.onclick = () => {
  const snapshot = controller.getSnapshot();
  const center = topLeftToCenter(snapshot, snapshot.rotation);
  const rotation = normalizeAngle(snapshot.rotation + 45);
  controller.loadSnapshot({ ...snapshot, ...centerToTopLeft(center, snapshot, rotation), rotation });
};
const syncStage = () => {
  stage.size({ width: container.clientWidth, height: container.clientHeight });
  const scale = zoom.getAttribute('aria-pressed') === 'true' ? 1.5 : 1;
  stage.scale({ x: scale, y: scale });
  stage.position({ x: (stage.width() * (1 - scale)) / 2, y: (stage.height() * (1 - scale)) / 2 });
};
zoom.onclick = () => {
  zoom.setAttribute('aria-pressed', String(zoom.getAttribute('aria-pressed') !== 'true'));
  syncStage();
};
undo.onclick = () => controller.undo();
redo.onclick = () => controller.redo();
element('export').onclick = () => {
  json.value = controller.toJSON();
  status.textContent = 'Snapshot exported.';
};
element('import').onclick = () => {
  try {
    const snapshot: unknown = JSON.parse(json.value);
    if (typeof snapshot !== 'object' || snapshot === null || !('version' in snapshot) || snapshot.version !== 1)
      throw new Error('Expected a version 1 snapshot');
    controller.fromJSON(json.value);
    status.textContent = 'Snapshot imported.';
  } catch {
    status.textContent = 'Enter a valid version 1 snapshot.';
  }
};

const render = () => {
  const snapshot = controller.getSnapshot();
  const { x, y } = topLeftToCenter(snapshot, snapshot.rotation);
  telemetry.textContent = `centerX ${x.toFixed(2)} · centerY ${y.toFixed(2)} · rotation ${snapshot.rotation}° · fontSize ${snapshot.fontSize}px · ${JSON.stringify(snapshot.text)}`;
  undo.disabled = !controller.history.canUndo();
  redo.disabled = !controller.history.canRedo();
};
controller.subscribe(render);
render();

const observer = new ResizeObserver(syncStage);
observer.observe(container);
window.addEventListener('pagehide', (event) => {
  if (event.persisted) return;
  observer.disconnect();
  controller.destroy();
  stage.destroy();
});
