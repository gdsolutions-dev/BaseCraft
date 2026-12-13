// The navigation pane is resizable (width kept) and names the object in full in a tooltip; a caption with a line break (CR LF) shows two lines.
import { test, expect } from '@playwright/test';
import { createTable } from '../../src/main/db/schema';
import { f, t } from '../../src/shared/test-fixtures';
import { launchApp, seedBase, seedForm } from './helpers';

const LONG = 'Analyse des ventes par trimestre et par region';
const seed = () => seedBase('nav-resize-caption', (db) => {
  createTable(db, t('Clients', [f('Nom', 'shortText')]));
  seedForm(db, LONG, { formatVersion: '1.0', recordSource: { kind: 'table', name: 'Clients' }, props: { Width: 5500 }, sections: [{ kind: 'detail', height: 3000, props: {}, controls: [
    { kind: 'label', name: 'Lbl', left: 100, top: 100, width: 3000, height: 800, props: { Caption: 'Une\r\nDeux' } },
    { kind: 'commandButton', name: 'Btn', left: 100, top: 1100, width: 3000, height: 800, props: { Caption: 'Un\r\nDeux' } }] }] });
});

test('navigation pane: dragged wider, width kept, tooltip with the full name; a caption line break shows two lines', async () => {
  const base = seed();
  let { app, page, userDataDir } = await launchApp({ args: [base] });
  try {
    const nav = page.getByTestId('nav-pane');
    const w0 = (await nav.boundingBox())!.width;
    const g = (await page.getByTestId('nav-grip').boundingBox())!;
    await page.mouse.move(g.x + g.width / 2, g.y + 100);
    await page.mouse.down();
    await page.mouse.move(g.x + g.width / 2 + 100, g.y + 100, { steps: 5 });
    await page.mouse.up();
    expect(Math.round((await nav.boundingBox())!.width)).toBe(Math.round(w0) + 100);
    await expect(page.getByTestId(`nav-item-form-${LONG}`)).toHaveAttribute('title', LONG);
    await app.close();
    ({ app, page } = await launchApp({ args: [base], userDataDir }));
    expect(Math.round((await page.getByTestId('nav-pane').boundingBox())!.width)).toBe(Math.round(w0) + 100);

    await page.getByTestId(`nav-item-form-${LONG}`).dblclick();
    for (const id of ['Lbl', 'Btn']) {
      const el = page.locator(`[data-testid="form-ctl-${id}"]:visible`);
      await expect(el).toBeVisible();
      const lines = await el.evaluate((e) => { const r = document.createRange(); r.selectNodeContents(e); return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size; });
      expect(lines, id).toBe(2);
    }
  } finally { await app.close(); }
});

test('property sheet Caption: Ctrl+Enter inserts a line break at the caret, Enter commits it as CR LF', async () => {
  const base = seed();
  const { app, page } = await launchApp({ args: [base] });
  try {
    await page.getByTestId(`nav-item-form-${LONG}`).click({ button: 'right' });
    await page.getByTestId('nav-menu-design').click();
    await page.getByTestId('ctl-Lbl').click();
    const box = page.getByTestId('prop-Caption');
    await box.fill('ab');
    await box.press('ArrowLeft');
    await box.press('Control+Enter');
    expect(await box.inputValue()).toBe('a\nb');
    await box.pressSequentially('X');
    expect(await box.inputValue()).toBe('a\nXb');   // the caret stayed after the break
    await box.press('Enter');
    await page.getByTestId('ctl-Btn').click();
    await page.getByTestId('ctl-Lbl').click();
    await expect(page.getByTestId('prop-Caption')).toHaveValue('a\nXb');   // kept (stored with CR LF, shown with LF)
    expect(await page.getByTestId('ctl-Lbl').evaluate((e) => e.textContent)).toBe('a\r\nXb');
  } finally { await app.close(); }
});
