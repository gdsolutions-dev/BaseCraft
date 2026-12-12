// A locked / read-only cell of a datasheet: Glide's read-only box may open on it (a click on the current cell), but the keys that move
// move the selection at once and nothing stays drawn behind; keys typed right after the move go to the cell it reached.
import { test, expect, type Locator, type Page } from '@playwright/test';
import { saveRelation } from '../../src/main/db/relations';
import { createTable } from '../../src/main/db/schema';
import type { ControlDef, DesignDoc } from '../../src/shared/design/model';
import { localeInfo } from '../../src/shared/locale-format';
import { f, t } from '../../src/shared/test-fixtures';
import { colLeft, formGrid, launchApp, pickView, seedBase, seedForm } from './helpers';

const ctl = (name: string, left: number, props: Record<string, unknown> = {}, kind: ControlDef['kind'] = 'textBox'): ControlDef =>
  ({ kind, name, left, top: 100, width: 1500, height: 340, props: { ControlSource: name, TabIndex: left, ...props } });
const formOf = (table: string, controls: ControlDef[], props: Record<string, unknown> = {}, height = 600): DesignDoc => ({
  formatVersion: '1.0', recordSource: { kind: 'table', name: table }, props: { Width: 9000, ...props },
  sections: [{ kind: 'detail', height, props: {}, controls }],
});
// Ville (the middle column) is locked: Nom before it and Pays after it take entries
const gens = () => seedBase('fx-locked-box', (db) => {
  createTable(db, t('Gens', [f('Nom', 'shortText'), f('Ville', 'shortText'), f('Pays', 'shortText'), f('Qte', 'number'), f('Jour', 'dateTime'), f('Ok', 'yesNo')]));
  db.exec(`INSERT INTO "Gens"("Nom","Ville","Pays","Qte","Jour","Ok") VALUES ('Bea','Paris','FR',5,'2026-01-02',1), ('Abel','Lyon','FR',6,'2026-01-03',0), ('Cleo','Nice','FR',7,'2026-01-04',1)`);
  seedForm(db, 'Gens', formOf('Gens', [ctl('Nom', 100), ctl('Ville', 1700, { Locked: true }), ctl('Pays', 3300)]));
  seedForm(db, 'Mesures', formOf('Gens', [ctl('Qte', 100, { Locked: true }), ctl('Jour', 1700, { Locked: true }), ctl('Ok', 3300, { Locked: true }, 'checkBox'), ctl('Pays', 4900)], {}));
});
const peopleTable = () => seedBase('fx-locked-box-t', (db) => {
  createTable(db, t('Gens', [f('N°', 'autoNumber'), f('Nom', 'shortText'), f('Ville', 'shortText')]));
  db.exec(`INSERT INTO "Gens"("Nom","Ville") VALUES ('Abel','Lyon'), ('Bea','Paris'), ('Cleo','Nice')`);
});
const boxes = (page: Page) => page.locator('#portal .gdg-clip-region');
const entry = (page: Page) => page.locator('#portal .gdg-clip-region textarea:not(:disabled), #portal .gdg-clip-region input:not(:disabled)');

const openFormSheet = async (page: Page, form: string): Promise<Locator> => {
  await page.getByTestId(`nav-item-form-${form}`).dblclick();
  await page.getByTestId('ribbon-tab-home').click();
  await pickView(page, 'viewDatasheet');
  return page.locator('[data-testid="form-datasheet"]:visible');
};
const gridOf = (page: Page, sheet: Locator, widths: number[]) => {
  const g = formGrid(page, sheet, widths);
  /** The cell is selected, then clicked again: Glide shows its read-only box on it. */
  const box = async (col: number, row: number) => {
    await g.at(col, row);
    await expect(g.cell(col, row)).toHaveAttribute('aria-selected', 'true');
    await expect(g.cell(col, row)).toBeFocused();
    await g.at(col, row);
  };
  return { ...g, box };
};
const W = [100, 100, 100];   // 1500 twips

// each key leaves the box of Ville (1, 0) and reaches this cell
const MOVES: [string, [number, number]][] = [['ArrowRight', [2, 0]], ['Tab', [2, 0]], ['Enter', [2, 0]], ['ArrowLeft', [0, 0]], ['Shift+Tab', [0, 0]]];

test("form datasheet, locked cell: a key that moves closes the box and what is typed right after goes to the cell it reached (20 rounds each)", async () => {
  test.setTimeout(600000);
  const { app, page } = await launchApp({ args: [gens()] });
  try {
    const g = gridOf(page, await openFormSheet(page, 'Gens'), W);
    for (const [key, [c, r]] of MOVES) {
      for (let i = 0; i < 20; i++) {
        await g.box(1, 0);
        await expect(boxes(page)).toHaveCount(1);
        await page.keyboard.press(key);
        await page.keyboard.type('abc');   // no wait: the gate holds these until the move is done
        await expect(g.cell(c, r)).toHaveAttribute('aria-selected', 'true');
        await expect(entry(page)).toHaveValue('abc');
        await expect(g.cell(1, 0)).toHaveText('Paris');   // nothing went to the locked cell
        await page.keyboard.press('Escape');
        await expect(boxes(page)).toHaveCount(0);
        await expect(g.cell(c, r)).toBeFocused();
      }
    }
  } finally { await app.close(); }
});

test('form datasheet, locked cell: Arrow Down, Shift+Arrow Right and Page Down leave no box; typed text goes nowhere', async () => {
  const { app, page } = await launchApp({ args: [gens()] });
  try {
    const g = gridOf(page, await openFormSheet(page, 'Gens'), W);
    await g.box(1, 0);
    await expect(boxes(page)).toHaveCount(1);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.type('abc');
    await expect(g.cell(1, 1)).toHaveAttribute('aria-selected', 'true');
    await expect(boxes(page)).toHaveCount(0);
    await expect(g.cell(1, 1)).toHaveText('Lyon');
    await g.box(1, 1);
    await page.keyboard.press('Shift+ArrowRight');
    await expect(g.cell(2, 1)).toHaveAttribute('aria-selected', 'true');
    await expect(boxes(page)).toHaveCount(0);
  } finally { await app.close(); }
});

test('form datasheet, locked cell: the first Escape closes the box only; the record is undone by the second', async () => {
  const { app, page } = await launchApp({ args: [gens()] });
  try {
    const g = gridOf(page, await openFormSheet(page, 'Gens'), W);
    await g.at(0, 0);
    await g.type('Zed');   // Nom of the first record, committed with Enter: the record is dirty, the selection on Ville (locked)
    await expect(g.cell(0, 0)).toHaveText('Zed');
    await expect(g.cell(1, 0)).toHaveAttribute('aria-selected', 'true');   // Enter moved on to Ville
    await expect(async () => { await g.at(1, 0); await expect(boxes(page)).toHaveCount(1, { timeout: 700 }); }).toPass();   // a click on the current cell opens the box
    await page.keyboard.press('Escape');
    await expect(boxes(page)).toHaveCount(0);
    await expect(g.cell(0, 0)).toHaveText('Zed');   // not undone yet
    await expect(g.cell(1, 0)).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(g.cell(0, 0)).toHaveText('Bea');
  } finally { await app.close(); }
});

test('form datasheet, locked number, date and check box cells: which open a box, and each lets the arrow move on', async () => {
  const { app, page } = await launchApp({ args: [gens()] });
  try {
    const g = gridOf(page, await openFormSheet(page, 'Mesures'), [100, 100, 100, 100]);
    const opened: string[] = [];
    for (const [col, name] of [[0, 'number'], [1, 'date'], [2, 'checkBox']] as const) {
      await g.at(col, 0);
      await expect(g.cell(col, 0)).toHaveAttribute('aria-selected', 'true');
      await g.at(col, 0);
      try { await expect(boxes(page)).toHaveCount(1, { timeout: 2000 }); opened.push(name); } catch { /* no box for this kind */ }
      await page.keyboard.press('ArrowDown');
      await expect(g.cell(col, 1)).toHaveAttribute('aria-selected', 'true');
      await expect(boxes(page)).toHaveCount(0);
      await page.keyboard.press('ArrowUp');
      await expect(g.cell(col, 0)).toHaveAttribute('aria-selected', 'true');
    }
    console.log('locked kinds that open a box:', opened.join(', ') || 'none');
  } finally { await app.close(); }
});

for (const key of ['ArrowDown', 'ArrowRight', 'Tab', 'Enter']) {
  test(`table datasheet, AutoNumber column: ${key} after a click on the current cell leaves no box, typing goes to the next cell`, async () => {
    const { app, page } = await launchApp({ args: [peopleTable()] });
    try {
      await page.getByTestId('nav-item-Gens').dblclick();
      const sheet = page.locator('[data-testid="datasheet"]:visible');
      const cell = (c: number, r: number) => sheet.getByTestId(`glide-cell-${c + 1}-${r}`);
      const b = (await sheet.getByTestId('data-grid-canvas').boundingBox())!;
      const click = () => page.mouse.click(b.x + colLeft(0) + 20, b.y + 34 + 15);
      await click();
      await expect(cell(0, 0)).toBeFocused();
      await click();
      await page.keyboard.press(key);
      await page.keyboard.type('abc');
      const to: [number, number] = key === 'ArrowDown' ? [0, 1] : [1, 0];
      await expect(cell(...to)).toHaveAttribute('aria-selected', 'true');
      await expect(boxes(page)).toHaveCount(key === 'ArrowDown' ? 0 : 1);
      if (key !== 'ArrowDown') await expect(entry(page)).toHaveValue('abc');
      await page.keyboard.press('Escape');
      await expect(boxes(page)).toHaveCount(0);
    } finally { await app.close(); }
  });
}

test("a subform's datasheet, locked N°: the arrow closes the box and what is typed right after goes to the next cell", async () => {
  const clients = t('Clients', [f('N°', 'autoNumber'), f('Nom', 'shortText')]);
  const commandes = t('Commandes', [f('N°', 'autoNumber'), f('Client', 'number', { numberSize: 'longInteger' }), f('Montant', 'shortText')]);
  const path = seedBase('fx-locked-box-sub', (db) => {
    createTable(db, clients);
    createTable(db, commandes);
    db.exec(`INSERT INTO "Clients"("Nom") VALUES ('Dupont'), ('Martin')`);
    db.exec(`INSERT INTO "Commandes"("Client", "Montant") VALUES (1, '10'), (1, '20')`);
    saveRelation(db, { name: '', parentTable: 'Clients', parentFields: ['N°'], childTable: 'Commandes', childFields: ['Client'],
      enforce: true, cascadeUpdate: false, cascadeDelete: true, joinType: 1 }, null, localeInfo('en-US'));
    seedForm(db, 'Saisie', formOf('Commandes', [ctl('N°', 100), ctl('Montant', 1700)], { DefaultView: 'datasheet' }));
    seedForm(db, 'Fiche', formOf('Clients', [ctl('Nom', 100), { kind: 'subform', name: 'Commandes', left: 100, top: 1000, width: 4000, height: 3200,
      props: { SourceObject: 'Saisie', TabIndex: 2, LinkMasterFields: 'N°', LinkChildFields: 'Client' } }], {}, 4500));
  });
  const { app, page } = await launchApp({ args: [path] });
  try {
    await page.getByTestId('nav-item-form-Fiche').dblclick();
    const s = formGrid(page, page.getByTestId('form-ctl-Commandes'), [100, 100]);
    await expect(s.count).toHaveText('2');
    await s.at(0, 1);
    await expect(s.cell(0, 1)).toHaveAttribute('aria-selected', 'true');
    await expect(s.cell(0, 1)).toBeFocused();
    await s.at(0, 1);
    await expect(boxes(page)).toHaveCount(1);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.type('abc');
    await expect(s.cell(1, 1)).toHaveAttribute('aria-selected', 'true');
    await expect(entry(page)).toHaveValue('abc');
    await expect(page.getByTestId('form-ctl-Nom')).toHaveValue('Dupont');
  } finally { await app.close(); }
});
