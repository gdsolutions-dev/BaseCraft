// OpenTable / OpenQuery with Data Mode Add (macro and Python): the datasheet opens on the new record only; the records added in this
// opening stay shown; reopened normally, the table shows them with the others.
import { test, expect, type Page } from '@playwright/test';
import { saveObject } from '../../src/main/db/objects';
import { createTable } from '../../src/main/db/schema';
import { saveStartupOptions } from '../../src/main/db/startup';
import { DEFAULT_STARTUP } from '../../src/shared/startup';
import type { BasecraftApi } from '../../src/shared/api';
import type { ControlDef, DesignDoc } from '../../src/shared/design/model';
import { f, t } from '../../src/shared/test-fixtures';
import { colLeft, launchApp, seedBase, seedForm } from './helpers';

const FR = { BASECRAFT_REGION: 'fr-FR' };
const act = (action: string, args: Record<string, string> = {}) => ({ k: 'action' as const, action, args });
const button = (name: string, top: number, ...items: ReturnType<typeof act>[]): ControlDef =>
  ({ kind: 'commandButton', name, left: 1701, top, width: 2268, height: 340, props: { Caption: name, OnClick: { embedded: { formatVersion: '1.0' as const, items } } } });
const form = (controls: ControlDef[]): DesignDoc => ({ formatVersion: '1.0', recordSource: null, props: { Width: 9072 },
  sections: [{ kind: 'formHeader', height: 0, props: { Visible: false }, controls: [] }, { kind: 'detail', height: 3000, props: {}, controls }, { kind: 'formFooter', height: 0, props: { Visible: false }, controls: [] }] });
const names = (page: Page) => page.evaluate(() => (window as unknown as { basecraft: BasecraftApi }).basecraft.rows.page('Clients', { offset: 0, limit: 100 })
  .then((p) => p.rows.map((r) => r.values[1])));

const seed = (name: string) => seedBase(name, (db) => {
  createTable(db, t('Clients', [f('N°', 'autoNumber'), f('Nom', 'shortText')]));
  db.exec(`INSERT INTO "Clients"("Nom") VALUES ('Dupont'), ('Martin')`);
  saveObject(db, 'query', 'QClients', { formatVersion: '1.0', sql: 'SELECT [N°], Nom FROM Clients;' }, null);
  saveObject(db, 'query', 'QPar', { formatVersion: '1.0', sql: 'SELECT [N°], Nom FROM Clients WHERE Nom <> [Quel nom];' }, null);
  seedForm(db, 'FAdd', form([button('addTable', 100, act('OpenTable', { TableName: 'Clients', View: 'datasheet', DataMode: 'add' })),
    button('addQuery', 600, act('OpenQuery', { QueryName: 'QClients', View: 'datasheet', DataMode: 'add' })),
    button('addParam', 1100, act('OpenQuery', { QueryName: 'QPar', View: 'datasheet', DataMode: 'add' }))]));
  saveStartupOptions(db, { ...DEFAULT_STARTUP, specialKeys: true });
});

const sheet = (page: Page) => page.locator('[data-testid="datasheet"]:visible');
const rowCount = (page: Page) => sheet(page).locator('table[role=grid]');
/** Types a name in the first text cell of `row` and saves the record with Shift+Enter (the new-record row is never clicked untouched: it is not a record). */
async function enter(page: Page, row: number, text: string) {
  const b = (await sheet(page).getByTestId('data-grid-canvas').boundingBox())!;
  const click = async (r: number) => {
    await page.mouse.click(b.x + colLeft(1) + 20, b.y + 34 + r * 30 + 15);
    await expect.poll(() => sheet(page).evaluate((el) => el.contains(document.activeElement) || !!document.activeElement?.closest('#portal'))).toBe(true);
  };
  await click(row);
  await page.keyboard.press('F2');
  await page.keyboard.type(text);
  await page.keyboard.press('Shift+Enter');
  await expect(sheet(page)).not.toHaveAttribute('aria-busy', 'true');
}

for (const [label, tab, close] of [['table', 'doc-tab-Clients', 'doc-tab-close-Clients'], ['query', 'doc-tab-query-QClients', 'doc-tab-close-query-QClients']] as const) {
  test(`macro OpenTable / OpenQuery in Add mode (${label}): only the new record, the added ones stay, then all of them`, async () => {
    test.setTimeout(120_000);
    const { app, page } = await launchApp({ args: [seed(`open-add-${label}`)], env: FR });
    try {
      await page.getByTestId('nav-item-form-FAdd').dblclick();
      await page.locator('[data-testid="form-ctl-' + (label === 'table' ? 'addTable' : 'addQuery') + '"]:visible').click();
      await expect(page.getByTestId(tab)).toBeVisible();
      await expect(rowCount(page)).toHaveAttribute('aria-rowcount', '2');   // header + the new-record row: Dupont and Martin are not shown
      await enter(page, 0, 'Zed');
      await enter(page, 1, 'Yan');
      await expect(rowCount(page)).toHaveAttribute('aria-rowcount', '4');   // header + the two added + the new-record row
      await expect.poll(() => names(page)).toEqual(['Dupont', 'Martin', 'Zed', 'Yan']);
      await page.getByTestId(close).click();
      await expect(page.getByTestId(tab)).toHaveCount(0);
      await page.getByTestId(label === 'table' ? 'nav-item-Clients' : 'nav-item-query-QClients').dblclick();
      await expect(page.getByTestId(tab)).toBeVisible();
      await expect.poll(() => names(page)).toEqual(['Dupont', 'Martin', 'Zed', 'Yan']);
      await expect(rowCount(page)).toHaveAttribute('aria-rowcount', '6');   // header + 4 + the new-record row
    } finally { await app.close(); }
  });
}

test('Python docmd.open_table / open_query with data_mode="add"', async () => {
  test.setTimeout(300_000);
  const { app, page } = await launchApp({ args: [seed('open-add-python')], env: FR });
  try {
    await page.keyboard.press('Control+g');
    const input = page.getByTestId('immediate-input');
    await expect(input).toBeFocused();
    await input.fill('docmd.open_table(table_name="Clients", data_mode="add")');
    await input.press('Enter');
    await expect(page.getByTestId('doc-tab-Clients')).toBeVisible({ timeout: 150_000 });
    await expect(rowCount(page)).toHaveAttribute('aria-rowcount', '2');
    await enter(page, 0, 'Zed');
    await expect(rowCount(page)).toHaveAttribute('aria-rowcount', '3');
    await expect.poll(() => names(page)).toEqual(['Dupont', 'Martin', 'Zed']);
    await input.fill('docmd.open_query(query_name="QClients", data_mode="add")');
    await input.press('Enter');
    await expect(page.getByTestId('doc-tab-query-QClients')).toBeVisible({ timeout: 60_000 });
    await expect(rowCount(page)).toHaveAttribute('aria-rowcount', '2');   // a separate opening: none of the table's records
    await enter(page, 0, 'Yan');
    await expect(rowCount(page)).toHaveAttribute('aria-rowcount', '3');
    await expect.poll(() => names(page)).toEqual(['Dupont', 'Martin', 'Zed', 'Yan']);
  } finally { await app.close(); }
});

test('Add mode: sort, delete, filter and requery act on the records added in this opening only', async () => {
  test.setTimeout(150_000);
  const { app, page } = await launchApp({ args: [seed('open-add-actions')], env: FR });
  try {
    await page.getByTestId('nav-item-form-FAdd').dblclick();
    await page.locator('[data-testid="form-ctl-addTable"]:visible').click();
    await expect(page.getByTestId('doc-tab-Clients')).toBeVisible();
    await enter(page, 0, 'Yan');
    await enter(page, 1, 'Zed');
    await enter(page, 2, 'Abe');
    const count = page.getByTestId('nav-record-count');
    const cell = (row: number) => page.getByTestId(`glide-cell-2-${row}`);
    await expect(count).toHaveText('3');
    // sort: the three records only, in order
    await page.getByTestId('ribbon-tab-home').click();
    await page.getByTestId('cmd-sortAsc').click();
    await expect(cell(0)).toHaveText('Abe');
    await expect(cell(1)).toHaveText('Yan');
    await expect(cell(2)).toHaveText('Zed');
    // delete: the record leaves the sheet and the table
    const b = (await sheet(page).getByTestId('data-grid-canvas').boundingBox())!;
    await page.mouse.click(b.x + 12, b.y + 34 + 2 * 30 + 15);   // the row selector of Zed
    await page.keyboard.press('Delete');
    await page.getByTestId('modal-btn-yes').click();
    await expect(count).toHaveText('2');
    await expect.poll(() => names(page)).toEqual(['Dupont', 'Martin', 'Yan', 'Abe']);
    // filter by selection, then Requery: still only the shown records
    await page.mouse.click(b.x + colLeft(1) + 20, b.y + 34 + 1 * 30 + 15);   // Yan
    await page.getByTestId('cmd-filterSelection').click();
    await page.getByTestId('filter-menu-equals').click();
    await expect(count).toHaveText('1');
    await expect(cell(0)).toHaveText('Yan');
    await page.keyboard.press('Shift+F9');
    await expect(count).toHaveText('1');
    await expect(cell(0)).toHaveText('Yan');
  } finally { await app.close(); }
});

test('Add mode on a parameter query: the parameter is asked first, then the sheet opens on the new record', async () => {
  test.setTimeout(120_000);
  const { app, page } = await launchApp({ args: [seed('open-add-param')], env: FR });
  try {
    await page.getByTestId('nav-item-form-FAdd').dblclick();
    await page.locator('[data-testid="form-ctl-addParam"]:visible').click();
    await expect(page.getByTestId('modal-input')).toBeVisible();   // not refused as « not updatable » before the question
    await page.getByTestId('modal-input').fill('Dupont');
    await page.getByTestId('modal-btn-ok').click();
    await expect(page.getByTestId('doc-tab-query-QPar')).toBeVisible();
    await expect(rowCount(page)).toHaveAttribute('aria-rowcount', '2');
    await enter(page, 0, 'Zed');
    await expect(rowCount(page)).toHaveAttribute('aria-rowcount', '3');
    await expect.poll(() => names(page)).toEqual(['Dupont', 'Martin', 'Zed']);
  } finally { await app.close(); }
});

test('Add mode: the filter list, the Totals row and Find cover the shown records only; a paste of 600 records is shown whole', async () => {
  test.setTimeout(180_000);
  const { app, page } = await launchApp({ args: [seed('open-add-lists')], env: FR });
  try {
    await page.getByTestId('nav-item-form-FAdd').dblclick();
    await page.locator('[data-testid="form-ctl-addTable"]:visible').click();
    await expect(page.getByTestId('doc-tab-Clients')).toBeVisible();
    await enter(page, 0, 'Yan');
    await enter(page, 1, 'Zed');
    const b = (await sheet(page).getByTestId('data-grid-canvas').boundingBox())!;
    const cell = (row: number) => page.getByTestId(`glide-cell-2-${row}`);
    await page.mouse.click(b.x + colLeft(1) + 20, b.y + 34 + 15);   // Yan
    // the filter list: the two shown names, not Dupont and Martin
    await page.getByTestId('ribbon-tab-home').click();
    await page.getByTestId('cmd-filter').click();
    await expect(page.getByTestId('filter-menu')).toBeVisible();
    await expect(page.locator('[data-testid^="filter-value-"]')).toHaveText(['Yan', 'Zed']);
    await page.keyboard.press('Escape');
    // the Totals row counts the two
    await page.getByTestId('cmd-recordsTotals').click();
    await page.getByTestId('total-Nom').selectOption('count');
    await expect(page.getByTestId('total-value-Nom')).toHaveText('2');
    // Find reads the shown records: Zed is found
    await page.mouse.click(b.x + colLeft(1) + 20, b.y + 34 + 15);
    await page.keyboard.press('Control+f');
    await page.getByTestId('find-what').fill('Zed');
    await page.getByTestId('find-match').selectOption('whole');
    await page.getByTestId('find-search').selectOption('down');
    await page.getByTestId('find-next').click();
    await expect(cell(1)).toHaveAttribute('aria-selected', 'true');
    await page.getByTestId('find-cancel').click();
    // a paste of 600 records (the list of the shown ones passes the 500 of a form's read)
    await app.evaluate(({ clipboard }, x) => clipboard.writeText(x), ['Nom', ...Array.from({ length: 600 }, (_, i) => `a${String(i).padStart(3, '0')}`)].join('\n'));
    await page.getByTestId('cmd-pasteAppend').click();
    await page.getByTestId('modal-btn-yes').click();
    await expect(page.getByTestId('nav-record-count')).toHaveText('602');
    await expect(page.getByTestId('datasheet-error')).toHaveCount(0);
    await page.getByTestId('cmd-sortAsc').click();
    await expect(cell(0)).toHaveText('a000');
    await expect(page.getByTestId('total-value-Nom')).toHaveText('602');
  } finally { await app.close(); }
});
