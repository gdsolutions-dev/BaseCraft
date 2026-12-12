// L8: Print and Print Record on a form shown as a datasheet print the datasheet (header row, the form's filtered rows, blocks of columns for a wide form;
// Selected Record: the current row). The main window's print is held while the page is read under print media, as form-actions.spec.ts's print tests.
import { test, expect } from '@playwright/test';
import { convertAccessMacro } from '../../src/shared/access-macro';
import { seedSales } from '../../src/main/query/test-db';
import type { ControlDef, DesignDoc } from '../../src/shared/design/model';
import type { MacroItem } from '../../src/shared/macro/model';
import { launchApp, seedBase, seedForm } from './helpers';

const act = (action: string, args: Record<string, string> = {}): MacroItem => ({ k: 'action', action, args });
const embedded = (...items: MacroItem[]) => ({ embedded: { formatVersion: '1.0' as const, items } });
const box = (name: string, top: number, source: string, tab: number): ControlDef =>
  ({ kind: 'textBox', name, left: 1701, top, width: 2268, height: 340, props: { ControlSource: source, TabIndex: tab } });
const once = (v: string, ...items: MacroItem[]) => embedded({ k: 'if', branches: [{ cond: `[TempVars]![${v}] Is Null`, items: [act('SetTempVar', { Name: v, Expression: '1' }), ...items] }] });   // the timer ticks again: once per form
const doc = (controls: ControlDef[], props: Record<string, unknown>): DesignDoc => ({
  formatVersion: '1.0', recordSource: { kind: 'table', name: 'Clients' }, props: { Width: 9072, DefaultView: 'datasheet', TimerInterval: 700, ...props },
  sections: [{ kind: 'formHeader', height: 0, props: { Visible: false }, controls: [] }, { kind: 'detail', height: 9000, props: {}, controls },
    { kind: 'formFooter', height: 0, props: { Visible: false }, controls: [] }],
});
const runCommand = (n: string) => convertAccessMacro([{ action: 'RunCommand', args: [n] }]).def.items;   // 340 Print, 590 Selected Record
const cols = [box('N°', 100, 'N°', 0), box('Nom', 600, 'Nom', 1), box('Ville', 1100, 'Ville', 2)];
// twelve columns (the same three fields four times): wider than a page
const wide = Array.from({ length: 12 }, (_, i) => box(`C${i}`, 100 + 500 * i, ['N°', 'Nom', 'Ville'][i % 3]!, i));

type PrintLog = { formsPrinted: number; hold?: Promise<void>; release?: () => void };

test('a datasheet form prints its header row and filtered rows, a wide one in blocks of columns, Print Record the current row only', async () => {
  test.setTimeout(150_000);
  const path = seedBase('form-datasheet-print', (db) => {
    seedSales(db);
    seedForm(db, 'FFiltre', doc(cols, { OnLoad: embedded(act('ApplyFilter', { WhereCondition: '[N°] > 1' })), OnTimer: once('P1', ...runCommand('340')) }));
    seedForm(db, 'FLarge', doc(wide, { OnTimer: once('P2', ...runCommand('340')) }));
    seedForm(db, 'FLigne', doc(cols, { OnTimer: once('P3', act('GoToRecord', { Record: 'next' }), ...runCommand('590')) }));
  });
  const { app, page } = await launchApp({ args: [path] });
  const hold = () => app.evaluate(() => { const l = (globalThis as unknown as { __bcPrintE2E: PrintLog }).__bcPrintE2E; l.hold = new Promise<void>((r) => { l.release = r; }); });
  const release = () => app.evaluate(() => { (globalThis as unknown as { __bcPrintE2E: PrintLog }).__bcPrintE2E.release?.(); });
  const printed = () => app.evaluate(() => (globalThis as unknown as { __bcPrintE2E: PrintLog }).__bcPrintE2E.formsPrinted);
  const marks = () => page.evaluate(() => [document.documentElement.classList.contains('bc-print-record'), document.querySelectorAll('[data-print-record]').length, document.querySelectorAll('.frun-printall').length]);
  const printOf = async (name: string, check: () => Promise<void>) => {
    const before = await printed();
    await hold();
    await page.getByTestId(`nav-item-form-${name}`).dblclick();
    await expect.poll(printed).toBe(before + 1);
    await page.emulateMedia({ media: 'print' });
    try { await check(); } finally { await page.emulateMedia({ media: null }); await release(); }
    await expect.poll(marks).toEqual([false, 0, 0]);
    await page.getByTestId(`doc-tab-close-form-${name}`).click();
    if (name === 'FFiltre') await page.getByTestId('modal-btn-no').click();   // the filter made the design dirty: closed without saving it
  };
  const tableText = (b: number) => page.locator(`[data-testid="form-print-block-${b}"]`).evaluate((t) => [...t.querySelectorAll('tr')].map((r) => [...r.children].map((c) => c.textContent)));
  try {
    await printOf('FFiltre', async () => {
      await expect(page.getByTestId('form-print-block-0')).toBeVisible();
      await expect(page.getByTestId('form-print-block-1')).toHaveCount(0);
      const t = await tableText(0);
      expect(t[0]).toEqual(['N°', 'Nom', 'Ville']);   // the header row, the captions
      expect(t.slice(1).map((r) => r[0])).not.toContain('1');   // the filter: record 1 is out
      expect(t.length).toBeGreaterThan(1);
      await expect(page.locator('[data-testid="form-datasheet"]')).toBeHidden();
    });
    await printOf('FLarge', async () => {
      await expect(page.getByTestId('form-print-block-2')).toBeVisible();   // 12 columns of 151 px: three blocks of four
      await expect(page.getByTestId('form-print-block-3')).toHaveCount(0);
      for (const b of [0, 1, 2]) expect((await tableText(b))[0]).toHaveLength(4);
      expect((await tableText(0)).length).toBe((await tableText(2)).length);   // every row in every block
    });
    await printOf('FLigne', async () => {
      await expect(page.locator('[data-testid^="form-print-block-"] tbody tr')).toHaveCount(1);   // Selected Record: the current row only
      expect((await tableText(0))[1]).toContain('Martin');
    });
  } finally {
    await app.close();
  }
});

test('a datasheet form: no rows prints the header only, an unbound form its one row, the print columns are the grid columns, the new-record row and an empty set are refused', async () => {
  test.setTimeout(150_000);
  const hidden = box('Cache', 1600, 'Ville', 3); hidden.props.Visible = false;   // the grid shows it (Visible No is not applied on screen today), so the print does too
  const path = seedBase('form-datasheet-print-2', (db) => {
    seedSales(db);
    seedForm(db, 'FVide', doc([...cols, hidden], { OnLoad: embedded(act('ApplyFilter', { WhereCondition: '[N°] > 99' })), OnTimer: once('Q1', ...runCommand('340')) }));
    seedForm(db, 'FLibre', { ...doc([{ ...box('Libre', 100, '', 0), props: { TabIndex: 0 } }], { OnTimer: once('Q2', ...runCommand('340')) }), recordSource: null });
    seedForm(db, 'FVideLigne', doc(cols, { OnLoad: embedded(act('ApplyFilter', { WhereCondition: '[N°] > 99' })), OnTimer: once('Q4', ...runCommand('590')) }));
    seedForm(db, 'FNouveau', doc(cols, { OnTimer: once('Q3', act('GoToRecord', { Record: 'new' }), ...runCommand('590')) }));
  });
  const { app, page } = await launchApp({ args: [path] });
  const hold = () => app.evaluate(() => { const l = (globalThis as unknown as { __bcPrintE2E: PrintLog }).__bcPrintE2E; l.hold = new Promise<void>((r) => { l.release = r; }); });
  const release = () => app.evaluate(() => { (globalThis as unknown as { __bcPrintE2E: PrintLog }).__bcPrintE2E.release?.(); });
  const printed = () => app.evaluate(() => (globalThis as unknown as { __bcPrintE2E: PrintLog }).__bcPrintE2E.formsPrinted);
  const rowsOf = () => page.locator('[data-testid="form-print-block-0"]').evaluate((t) => [...t.querySelectorAll('tr')].map((r) => [...r.children].map((c) => c.textContent)));
  const open = async (name: string) => { await hold(); await page.getByTestId(`nav-item-form-${name}`).dblclick(); };
  const close = async (name: string, dirty = false) => { await page.getByTestId(`doc-tab-close-form-${name}`).click(); if (dirty) await page.getByTestId('modal-btn-no').click(); };
  try {
    await open('FVide');
    await expect.poll(printed).toBe(1);
    await page.emulateMedia({ media: 'print' });
    try { expect(await rowsOf()).toEqual([['N°', 'Nom', 'Ville', 'Cache']]); } finally { await page.emulateMedia({ media: null }); await release(); }   // header only, the grid's columns
    await close('FVide', true);
    await open('FLibre');
    await expect.poll(printed).toBe(2);
    await page.emulateMedia({ media: 'print' });
    try { expect((await rowsOf()).length).toBe(2); } finally { await page.emulateMedia({ media: null }); await release(); }   // header + the one row
    await close('FLibre');
    await page.getByTestId('nav-item-form-FNouveau').dblclick();
    await expect(page.getByTestId('macro-failed')).toBeVisible();   // the new-record row: nothing printed
    expect(await printed()).toBe(2);
    await page.getByTestId('macro-failed-stop').click();
    await page.getByTestId('nav-item-form-FVideLigne').dblclick();   // zero records: Print Record refused too
    await expect(page.getByTestId('macro-failed')).toBeVisible();
    expect(await printed()).toBe(2);
  } finally {
    await app.close();
  }
});
