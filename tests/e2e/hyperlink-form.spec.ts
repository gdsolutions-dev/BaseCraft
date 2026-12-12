// A text box bound to a Hyperlink field in a form: it shows the display text as a link, a click on it asks before opening, Ctrl+K edits the four parts.
import { test, expect } from '@playwright/test';
import { createTable } from '../../src/main/db/schema';
import type { DesignDoc } from '../../src/shared/design/model';
import { f, t } from '../../src/shared/test-fixtures';
import { checkView, formGrid, inFile, launchApp, pickView, seedBase, seedForm } from './helpers';

const sites = t('Sites', [f('N°', 'autoNumber', { primaryKey: true }), f('Site', 'hyperlink')]);
const fiche: DesignDoc = { formatVersion: '1.0', recordSource: { kind: 'table', name: 'Sites' }, props: { Width: 5670 }, sections: [
  { kind: 'formHeader', height: 0, props: { Visible: false }, controls: [] },
  { kind: 'detail', height: 1134, props: {}, controls: [
    { kind: 'textBox', name: 'Lien', left: 1134, top: 113, width: 3402, height: 340, props: { ControlSource: 'Site' } }] },
  { kind: 'formFooter', height: 0, props: { Visible: false }, controls: [] }] };

test('Form text box on a Hyperlink field: display text as a link, a click asks, Ctrl+K stores the four parts', async () => {
  test.setTimeout(120000);
  const base = seedBase('hyperlink-form', (db) => {
    createTable(db, sites);
    db.exec(`INSERT INTO "Sites" ("Site") VALUES ('Home#https://example.com/docs#top#tip')`);
    seedForm(db, 'Fiche', fiche);
  });
  const { app, page } = await launchApp({ args: [base] });
  try {
    await page.getByTestId('nav-item-form-Fiche').click({ button: 'right' });
    await page.getByTestId('nav-menu-design').click();
    await checkView(page, 'viewForm', (v) => expect(v).toBeEnabled());
    await pickView(page, 'viewForm');
    const box = page.getByTestId('form-ctl-Lien');
    await expect(box).toHaveValue('Home');
    await expect(box).toHaveCSS('text-decoration-line', 'underline');
    await box.click();
    await expect(page.getByTestId('modal')).toContainText('https://example.com/docs#top');
    await page.getByTestId('modal-btn-no').click();
    await expect(page.getByTestId('modal')).toHaveCount(0);
    await expect(box).toHaveValue('Home');   // declined: still the display text
    await box.press('F2');
    await expect(box).toHaveValue('Home#https://example.com/docs#top#tip');   // F2: the stored string is edited
    await page.keyboard.press('Control+k');
    await expect(page.getByTestId('hyperlink-dialog')).toBeVisible();
    await page.getByTestId('hyperlink-text').fill('Docs');
    await page.getByTestId('hyperlink-ok').click();
    await page.keyboard.press('Shift+Enter');
    await expect.poll(() => inFile<{ Site: string }>(base, 'SELECT Site FROM Sites')[0]?.Site, { timeout: 10_000 }).toBe('Docs#https://example.com/docs#top#tip');
  } finally { await app.close(); }
});

test('Form text box on a Hyperlink field: a paste replaces the whole link, a typed web address with a fragment is stored in four parts', async () => {
  test.setTimeout(120000);
  const base = seedBase('hyperlink-form-paste', (db) => {
    createTable(db, sites);
    db.exec(`INSERT INTO "Sites" ("Site") VALUES ('Home#https://example.com/docs#top#tip')`);
    seedForm(db, 'Fiche', fiche);
  });
  const { app, page } = await launchApp({ args: [base] });
  try {
    await page.getByTestId('nav-item-form-Fiche').click({ button: 'right' });
    await page.getByTestId('nav-menu-design').click();
    await checkView(page, 'viewForm', (v) => expect(v).toBeEnabled());
    await pickView(page, 'viewForm');
    const box = page.getByTestId('form-ctl-Lien');
    await expect(box).toHaveValue('Home');
    await box.focus();
    await box.evaluate((el) => {
      const dt = new DataTransfer(); dt.setData('text', 'https://b.org/p#s');
      el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
    });
    await expect(box).toHaveValue('https://b.org/p#s');   // the editor holds what was pasted, not the display text with the paste in it
    await page.keyboard.press('Shift+Enter');
    await expect.poll(() => inFile<{ Site: string }>(base, 'SELECT Site FROM Sites')[0]?.Site, { timeout: 10_000 }).toBe('#https://b.org/p#s');
  } finally { await app.close(); }
});

test('Form shown as a datasheet, locked Hyperlink column: Ctrl+K and the menu Edit / Remove do nothing; Open and Copy still work', async () => {
  test.setTimeout(120000);
  const locked: DesignDoc = { ...fiche, sections: fiche.sections.map((sec) => sec.kind === 'detail' ? { ...sec, controls: [{ ...sec.controls[0]!, props: { ControlSource: 'Site', Locked: true } }] } : sec) };
  const base = seedBase('hyperlink-form-locked', (db) => {
    createTable(db, sites);
    db.exec(`INSERT INTO "Sites" ("Site") VALUES ('Home#https://example.com/docs#top#tip')`);
    seedForm(db, 'Fiche', locked);
  });
  const { app, page } = await launchApp({ args: [base] });
  try {
    await page.getByTestId('nav-item-form-Fiche').dblclick();
    await page.getByTestId('ribbon-tab-home').click();
    await pickView(page, 'viewDatasheet');
    const g = formGrid(page, page.locator('[data-testid="form-datasheet"]:visible'), [227]);
    await g.click(0, 0);
    await g.at(0, 0);   // a click on the current cell: a locked link opens no box showing the stored string
    await expect(page.locator('#portal .gdg-clip-region')).toHaveCount(0);
    await page.getByTestId('modal-btn-no').click({ timeout: 3000 }).catch(() => undefined);   // the link's own question, if it asks
    await page.keyboard.press('Control+k');
    await expect(page.getByTestId('hyperlink-dialog')).toHaveCount(0);
    await page.keyboard.press('Escape');   // the locked cell's read-only box, if it opened
    const b = (await g.frame.getByTestId('data-grid-canvas').boundingBox())!;
    await page.mouse.click(b.x + 44 + 20, b.y + 34 + 15, { button: 'right' });
    await page.getByTestId('cell-menu-hyperlink').click();
    await expect(page.getByTestId('cell-menu-hyperlink-hyperlinkEdit')).not.toBeEnabled();
    await expect(page.getByTestId('cell-menu-hyperlink-hyperlinkRemove')).not.toBeEnabled();
    await expect(page.getByTestId('cell-menu-hyperlink-hyperlinkOpen')).toBeEnabled();
    await expect(page.getByTestId('cell-menu-hyperlink-hyperlinkCopy')).toBeEnabled();
    expect(inFile<{ Site: string }>(base, 'SELECT Site FROM Sites')[0]?.Site).toBe('Home#https://example.com/docs#top#tip');
  } finally { await app.close(); }
});
