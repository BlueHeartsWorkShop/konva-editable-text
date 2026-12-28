import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '@playwright/test';

const root = resolve(import.meta.dirname, '..');
const url = 'http://127.0.0.1:4174/';
const overviewPath = resolve(root, 'docs/images/demo-overview.png');
const inlineEditPath = resolve(root, 'docs/images/demo-inline-edit.png');

async function waitForDemo(server, isListening) {
  const signal = AbortSignal.timeout(15_000);
  while (!signal.aborted) {
    if (server.exitCode !== null || server.signalCode !== null)
      throw new Error('Vite exited before the demo was ready');
    if (isListening()) {
      const response = await fetch(url, { signal }).catch(() => undefined);
      await response?.body?.cancel();
      if (response?.status === 200) return;
    }
    await delay(100);
  }
  throw new Error(`Timed out waiting for ${url}`);
}

function stopDemo(pid) {
  if (!pid) return;
  try {
    process.kill(-pid, 'SIGTERM');
  } catch (error) {
    if (error.code !== 'ESRCH') throw error;
  }
}

// Put pnpm and its Vite subprocess in one process group for shutdown.
const server = spawn('pnpm', ['exec', 'vite', 'demo', '--port', '4174', '--strictPort', '--host', '127.0.0.1'], {
  cwd: root,
  detached: true,
  stdio: ['ignore', 'pipe', 'pipe'],
});
const stopped = new Promise((done) => server.once('close', done));
server.stdout.pipe(process.stdout);
server.stderr.pipe(process.stderr);
let listening = false;
createInterface({ input: server.stdout }).on('line', (line) => {
  if (line.includes(url)) listening = true;
});

try {
  await once(server, 'spawn');
  await waitForDemo(server, () => listening);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1080, height: 760 }, deviceScaleFactor: 2 });
    await page.goto(url);
    await page.evaluate(() => {
      const controller = window.__controller;
      const stage = controller.textNode.getStage();
      const width = 420;
      const height = 84;
      const rotation = -10;
      const radians = (rotation * Math.PI) / 180;
      controller.loadSnapshot({
        ...controller.getSnapshot(),
        text: 'Konva Editable Text\n회전 · 리사이즈 · 한글 IME',
        x: (stage.width() - width * Math.cos(radians) + height * Math.sin(radians)) / 2,
        y: (stage.height() - width * Math.sin(radians) - height * Math.cos(radians)) / 2,
        width,
        height,
        fontSize: 30,
        rotation,
        fill: '#182641',
        align: 'center',
        lineHeight: 1.1,
        padding: 8,
      });
      controller.select();
    });
    await page.locator('#export').click();
    await page.waitForTimeout(150);
    await page.locator('main').screenshot({ path: overviewPath });
    console.log(overviewPath);

    await page.evaluate(() => window.__controller.startEditing());
    await page.locator('textarea:not(#snapshot)').evaluate((textarea) => {
      textarea.focus({ preventScroll: true });
      textarea.setSelectionRange(textarea.value.lastIndexOf('\n') + 1, textarea.value.length);
    });
    await page.waitForTimeout(150);
    await page.locator('section[aria-label="Editable text canvas"]').screenshot({ path: inlineEditPath });
    console.log(inlineEditPath);
  } finally {
    await browser.close();
  }
} finally {
  stopDemo(server.pid);
  await stopped;
}
