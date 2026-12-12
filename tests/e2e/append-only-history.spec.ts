// Append Only history: the Design view's property, the versions of a cell, « Show Column History » on a table and on an updatable query,
// turning it off (the versions stay, no question), dropping the field (a question naming the count).
import { test, expect, type Page } from '@playwright/test';
import { saveObject } from '../../src/main/db/objects';
import { createTable } from '../../src/main/db/schema';
import { insertRow } from '../../src/main/db/write-layer';
import { localeInfo } from '../../src/shared/locale-format';
import { f, t } from '../../src/shared/test-fixtures';
import { colLeft, launchApp, seedBase } from './helpers';

const HEADER = 34, ROW = 30;
const notes = t('Notes', [f('ID', 'autoNumber', { primaryKey: true }), f('Title', 'shortText'), f('Remarks', 'longText')]);
const base = () => seedBase('append-only', async (db) => {
  createTable(db, notes);
  await insertRow(db, notes, { Title: 'A' }, localeInfo('en-US'));
  saveObject(db, 'query', 'QNotes', { formatVersion: '1.0', sql: 'SELECT ID, Title, Remarks FROM Notes ORDER BY ID;' }, null);
});
type Api = { basecraft: { history: { list(t: string, f: string, r: number): Promise<{ at: string; text: string }[]>; counts(t: string, f: string[]): Promise<Record<string, number>> }; tables: { design(t: string): Promise<{ fields: { name: string; props: Record<string, unknown> }[] }> } } };
const versions = (page: Page) => page.evaluate(() => (window as unknown as Api).basecraft.history.list('Notes', 'Remarks', 1).then((v) => v.map((x) => x.text)));
const design = (page: Page) => page.evaluate(() => (window as unknown as Api).basecraft.tables.design('Notes'));
const openDesign = async (page: Page) => {
  await page.getByTestId('nav-item-Notes').click({ button: 'right' });
  await page.getByTestId('nav-menu-design').click();
  await expect(page.getByTestId('design-row-2-name')).toHaveValue('Remarks');
};
const setAppendOnly = async (page: Page, v: 'yes' | 'no') => {
  await page.getByTestId('design-row-2-name').click();
  await page.getByTestId('prop-appendOnly').selectOption(v);
  await page.keyboard.press('Control+s');
  await expect.poll(async () => !!(await design(page)).fields[2]!.props.appendOnly).toBe(v === 'yes');
};
const closeTab = async (page: Page) => { await page.getByTestId('doc-tab-close-Notes').click(); await expect(page.getByTestId('doc-tab-Notes')).toHaveCount(0); };
const rightClickRemarks = async (page: Page, canvas = page.getByTestId('data-grid-canvas').filter({ visible: true }).first()) => {
  await expect(canvas).toBeVisible();
  const b = (await canvas.boundingBox())!;
  await page.mouse.click(b.x + colLeft(2) + 30, b.y + HEADER + ROW / 2, { button: 'right' });
  await expect(page.getByTestId('cell-menu')).toBeVisible();
};
const showHistory = async (page: Page) => {
  const item = page.getByTestId('cell-menu-showColumnHistory');
  await expect(item).toBeEnabled();
  await item.click();
  const list = page.getByTestId('column-history-list');
  await expect(list).toBeVisible();
  return list;
};

test('Append Only: property, three versions, Show Column History (table and query), off keeps them, a drop asks', async () => {
  test.setTimeout(120_000);
  const { app, page } = await launchApp({ args: [await base()], env: { BASECRAFT_REGION: 'en-US' } });
  try {
    // 1. Design view: Append Only = Yes on the Long Text field, saved
    await openDesign(page);
    await expect(page.getByTestId('prop-appendOnly')).toHaveCount(0);   // none until the field is picked
    await setAppendOnly(page, 'yes');
    await closeTab(page);

    // 2. three values typed, one save each; Show Column History lists them oldest first
    await page.getByTestId('nav-item-Notes').dblclick();
    const canvas = page.getByTestId('datasheet').getByTestId('data-grid-canvas');
    await expect(canvas).toBeVisible();
    const b = (await canvas.boundingBox())!;
    for (const [i, text] of ['first', 'second', 'third'].entries()) {
      await page.mouse.click(b.x + colLeft(2) + 30, b.y + HEADER + ROW / 2);
      await page.keyboard.type(text);
      await page.keyboard.press('Enter');
      await expect.poll(() => versions(page)).toHaveLength(i + 1);
    }
    expect(await versions(page)).toEqual(['first', 'second', 'third']);
    await rightClickRemarks(page, canvas);
    const list = await showHistory(page);
    await expect(page.getByTestId('column-history-subject')).toContainText('Notes - Remarks');
    const rows = await list.locator('> div').allTextContents();
    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatch(/^\d{1,2}\/\d{1,2}\/\d{4} \d{1,2}:\d{2}:\d{2} [AP]Mfirst$/);   // General Date of en-US (the date, then the text), not only the words
    expect(rows.map((r) => r.replace(/^.*?(first|second|third)$/, '$1'))).toEqual(['first', 'second', 'third']);
    await page.getByTestId('column-history-close').click();
    await expect(list).toHaveCount(0);
    await closeTab(page);

    // 3. off: no question, the versions are still there (D2)
    await openDesign(page);
    await setAppendOnly(page, 'no');
    await expect(page.getByTestId('modal')).toHaveCount(0);
    expect(await page.evaluate(() => (window as unknown as Api).basecraft.history.counts('Notes', ['Remarks']))).toEqual({ Remarks: 3 });
    await setAppendOnly(page, 'yes');   // on again: the history goes on
    await expect(page.getByTestId('modal')).toHaveCount(0);
    expect(await versions(page)).toEqual(['first', 'second', 'third']);
    await closeTab(page);

    // 5. a datasheet on an updatable query over the table: the same item, the same history
    await page.getByTestId('nav-item-query-QNotes').dblclick();
    await expect(page.getByTestId('datasheet').getByTestId('data-grid-canvas')).toBeVisible();
    await rightClickRemarks(page);
    const queryList = await showHistory(page);
    const queryRows = await queryList.locator('> div').allTextContents();
    expect(queryRows.map((r) => r.replace(/^.*?(first|second|third)$/, '$1'))).toEqual(['first', 'second', 'third']);   // the same history, in the same order
    await page.getByTestId('column-history-close').click();
    await page.keyboard.press('Escape');
    await page.getByTestId('doc-tab-close-query-QNotes').click();

    // 4. dropping the field: a question naming the count; No keeps the field
    await openDesign(page);
    await page.getByTestId('design-row-2-key').click();
    await page.getByTestId('cmd-deleteRows').click();
    await page.getByTestId('modal-btn-yes').click();   // Access's own « Delete rows? » question
    await expect(page.getByTestId('design-row-2-name')).not.toHaveValue('Remarks');
    await page.keyboard.press('Control+s');
    const ask = page.getByTestId('modal');
    await expect(ask).toBeVisible();
    await expect(ask).toContainText('3 versions');
    await page.getByTestId('modal-btn-no').click();
    await expect(ask).toHaveCount(0);
    expect((await design(page)).fields.map((x) => x.name)).toEqual(['ID', 'Title', 'Remarks']);
    expect(await versions(page)).toEqual(['first', 'second', 'third']);
  } finally { await app.close(); }
});
