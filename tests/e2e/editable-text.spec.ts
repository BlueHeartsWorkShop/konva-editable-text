import { expect, type Page, test } from '@playwright/test';

async function textCenter(page: Page) {
  return page.evaluate(() => {
    const node = window.__controller.textNode;
    const point = node.getAbsoluteTransform().point({ x: node.width() / 2, y: node.height() / 2 });
    const rect = node.getStage()?.getContent().getBoundingClientRect();
    return { x: point.x + (rect?.left ?? 0), y: point.y + (rect?.top ?? 0) };
  });
}

async function openEditor(page: Page, hasTouch: boolean) {
  const { x, y } = await textCenter(page);
  if (hasTouch) {
    await page.touchscreen.tap(x, y);
    await page.touchscreen.tap(x, y);
  } else {
    await page.mouse.dblclick(x, y);
  }
  const editor = page.getByRole('textbox', { name: 'Edit text', exact: true });
  await expect(editor).toBeFocused();
  return editor;
}

test('opens by double-click or double-tap and commits when tapping outside', async ({ page, hasTouch }) => {
  await page.goto('/');
  const editor = await openEditor(page, hasTouch);
  await editor.fill('Canvas edit');
  const stage = page.locator('#stage');
  if (hasTouch) await stage.tap({ position: { x: 4, y: 4 } });
  else await stage.click({ position: { x: 4, y: 4 } });

  await expect(editor).toHaveCount(0);
  await expect(page.getByLabel('Text telemetry')).toContainText('Canvas edit');
  await expect.poll(() => page.evaluate(() => window.__controller.isSelected)).toBe(false);
});

test('keeps the visual center stable during a rotated multiline edit at 1.5× zoom', async ({ page, hasTouch }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Rotate +45°' }).click();
  await page.getByRole('button', { name: 'Zoom 1.5x / Reset' }).click();
  const before = await textCenter(page);
  const editor = await openEditor(page, hasTouch);
  await editor.fill('Multiline\n안녕하세요\nThird line');
  await expect(page.getByLabel('Text telemetry')).toContainText('rotation 45°');

  const overlay = await editor.boundingBox();
  expect(overlay).not.toBeNull();
  if (!overlay) throw new Error('Expected overlay bounds');
  expect(Math.abs(overlay.x + overlay.width / 2 - before.x)).toBeLessThan(2);
  expect(Math.abs(overlay.y + overlay.height / 2 - before.y)).toBeLessThan(2);

  await editor.press('Control+Enter');
  await expect(editor).toHaveCount(0);
  const after = await textCenter(page);
  expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeLessThan(2);
});

test('guards Enter during Korean IME composition with submitOnEnter enabled', async ({ page, hasTouch }) => {
  await page.goto('/?submitOnEnter');
  const editor = await openEditor(page, hasTouch);
  await editor.dispatchEvent('compositionstart');
  await editor.fill('안녕');
  await editor.dispatchEvent('keydown', { key: 'Enter', isComposing: true });
  await expect(editor).toBeFocused();
  await editor.fill('안녕하세요');
  await editor.dispatchEvent('compositionend', { data: '안녕하세요' });
  await editor.dispatchEvent('keydown', { key: 'Enter' });
  await expect(editor).toBeFocused();

  // The timestamp guard covers WebKit's post-composition keydown.
  await expect
    .poll(() =>
      editor.evaluate((element) => {
        const key = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true });
        return !element.dispatchEvent(key);
      }),
    )
    .toBe(true);
  await expect(editor).toHaveCount(0);
  await expect(page.getByLabel('Text telemetry')).toContainText('안녕하세요');
});

test('undoes and redoes edits and round-trips a snapshot through the JSON controls', async ({ page, hasTouch }) => {
  await page.goto('/');
  const editor = await openEditor(page, hasTouch);
  await editor.fill('Round trip');
  await editor.press('Control+Enter');
  await page.getByRole('button', { name: 'Rotate +45°' }).click();
  await page.getByRole('button', { name: 'Export JSON' }).click();
  const json = page.getByRole('textbox', { name: 'Snapshot JSON' });
  const exported = await json.inputValue();
  const telemetry = page.getByLabel('Text telemetry');

  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(telemetry).toContainText('rotation 0°');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(telemetry).toContainText('Edit this text');

  await page.getByRole('button', { name: 'Redo' }).click();
  await expect(telemetry).toContainText('Round trip');
  await page.getByRole('button', { name: 'Import JSON' }).click();
  await expect(telemetry).toContainText('rotation 45°');
  expect(await page.evaluate(() => window.__controller.toJSON())).toBe(exported);
});

test('commits on a transformer handle and normalizes a corner resize', async ({ page, hasTouch }) => {
  test.skip(hasTouch, 'Exercises the mouse-driven Transformer handles');
  await page.goto('/');
  const editor = await openEditor(page, false);
  await editor.fill('Resize this');
  const before = await page.evaluate(() => window.__controller.getSnapshot());
  const anchor = await page.evaluate(() => {
    const { transformer, textNode } = window.__controller;
    const handle = transformer.findOne('.bottom-right');
    if (!handle) throw new Error('Expected a bottom-right Transformer handle');
    const { x, y } = handle.getAbsolutePosition();
    const rect = textNode.getStage()?.getContent().getBoundingClientRect();
    return { x: x + (rect?.left ?? 0), y: y + (rect?.top ?? 0) };
  });

  // Reach the part of the corner handle just outside the overlay.
  await page.mouse.move(anchor.x + 3, anchor.y + 3);
  await page.mouse.down();
  await expect(editor).toHaveCount(0);
  await page.mouse.move(anchor.x + 40, anchor.y + 20, { steps: 5 });
  await page.mouse.up();
  await expect
    .poll(() => page.evaluate(() => window.__controller.textNode.fontSize()))
    .toBeGreaterThan(before.fontSize);
  expect(await page.evaluate(() => window.__controller.textNode.scale())).toEqual({ x: 1, y: 1 });
});

test('pinches and rotates a selection around its center', async ({ page, context, hasTouch }) => {
  test.skip(!hasTouch, 'Exercises Chromium multi-touch input');
  await page.goto('/');
  const before = await textCenter(page);
  await page.touchscreen.tap(before.x, before.y);
  await expect.poll(() => page.evaluate(() => window.__controller.isSelected)).toBe(true);

  const cdp = await context.newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [
      { x: before.x - 30, y: before.y, id: 1 },
      { x: before.x + 30, y: before.y, id: 2 },
    ],
  });
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [
      { x: before.x - 36, y: before.y - 36, id: 1 },
      { x: before.x + 36, y: before.y + 36, id: 2 },
    ],
  });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const snapshot = await page.evaluate(() => window.__controller.getSnapshot());
  const after = await textCenter(page);
  expect(snapshot.fontSize).toBeCloseTo(54, 0);
  expect(snapshot.rotation).toBeCloseTo(45);
  expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeLessThan(2);
  expect(await page.evaluate(() => window.__controller.history.canUndo())).toBe(true);
});
