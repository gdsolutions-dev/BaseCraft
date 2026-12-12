// Split Form (Default View = Split Form): the form and a datasheet of the same records, one current record, one record bar.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createTable } from '../../src/main/db/schema';
import { insertRow } from '../../src/main/db/write-layer';
import type { ControlDef, DesignDoc } from '../../src/shared/design/model';
import { localeInfo } from '../../src/shared/locale-format';
import { f, t } from '../../src/shared/test-fixtures';
import { formGrid, launchApp, seedBase, seedForm } from './helpers';

const text = JSON.parse(readFileSync(join(__dirname, '../../src/shared/i18n/fr.json'), 'utf8'));
const FR = { BASECRAFT_REGION: 'fr-FR' };
const fr = localeInfo('fr-FR');
const clients = t('Clients', [f('N°', 'autoNumber'), f('Nom', 'shortText'), f('Ville', 'shortText')]);
const box = (name: string, top: number): ControlDef => ({ kind: 'textBox', name, left: 1701, top, width: 2268, height: 340, props: { ControlSource: name, TabIndex: top > 100 ? 1 : 0 } });
const formDoc = (props: Record<string, unknown>): DesignDoc => ({
  formatVersion: '1.0', recordSource: { kind: 'table', name: 'Clients' }, props: { Width: 5000, DefaultView: 'split', ...props },
  sections: [{ kind: 'detail', height: 1200, props: {}, controls: [box('Nom', 100), box('Ville', 600)] }],
});
const seed = (name: string, props: Record<string, unknown> = {}) => seedBase(name, async (db) => {
  createTable(db, clients);
  for (const r of [{ Nom: 'Dupont', Ville: 'Lyon' }, { Nom: 'Durand', Ville: 'Paris' }, { Nom: 'Martin', Ville: 'Nantes' }]) await insertRow(db, clients, r, fr);
  seedForm(db, 'Fiche', formDoc(props));
});
const names = (path: string) => { const db = new DatabaseSync(path); try { return (db.prepare('SELECT Nom FROM Clients ORDER BY 1').all() as { Nom: string }[]).map((r) => r.Nom); } finally { db.close(); } };

test('Split Form: both parts follow one current record, an edit in either half is the same record, a new record puts the focus in the form', async () => {
  const path = await seed('split-form');
  const { app, page } = await launchApp({ args: [path], env: FR });
  try {
    await page.getByTestId('nav-item-form-Fiche').dblclick();
    const split = page.getByTestId('form-split');
    await expect(split).toBeVisible();
    const nom = split.getByTestId('form-ctl-Nom');
    await expect(nom).toHaveValue('Dupont');
    const grid = formGrid(page, split.getByTestId('form-datasheet'), [151, 151]);
    await expect(grid.cell(0, 1)).toHaveText('Durand');

    // the datasheet's row 2 makes the form show it
    await grid.click(0, 1);
    await expect(nom).toHaveValue('Durand');
    // a cell edited in the datasheet is written once, and the form shows it
    await grid.type('Duran');
    await expect(nom).toHaveValue('Duran');
    // the form's own edit shows in the datasheet
    await nom.fill('Durant');
    await split.getByTestId('form-ctl-Ville').click();
    await expect(grid.cell(0, 1)).toHaveText('Durant');
    // the record bar is drawn once, and the next record moves both
    await expect(page.getByTestId('nav-record-count')).toHaveCount(1);
    await page.getByRole('button', { name: text.datasheet.nav.next }).click();
    await expect(nom).toHaveValue('Martin');
    // a new record: the focus goes to the form's first control, not to the grid
    await page.getByTestId('nav-new').click();
    await expect(nom).toBeFocused();
  } finally {
    await app.close();
  }
  expect(names(path)).toEqual(['Dupont', 'Durant', 'Martin']);
});
