// A form bound to a LEFT JOIN query, on a row of the left table with no record of the right one (Access, measured 2026-12-17 through a form and DAO alike:
// a field of the right table typed on that row makes its record, linked to the left row; a join field typed other than the left row's key is refused;
// the left table's own join key is free while no right record uses it).
import { test, expect } from '@playwright/test';
import { saveObject } from '../../src/main/db/objects';
import { createTable } from '../../src/main/db/schema';
import { f, t } from '../../src/shared/test-fixtures';
import type { ControlDef, DesignDoc } from '../../src/shared/design/model';
import type { BasecraftApi } from '../../src/shared/api';
import { launchApp, seedBase, seedForm } from './helpers';

type Win = { basecraft: BasecraftApi };
const sql = 'SELECT Depts.Code, Depts.Nom, Staff.ID AS SID, Staff.Nom AS Employe, Staff.Dept FROM Depts LEFT JOIN Staff ON Depts.Code = Staff.Dept;';
const ctl = (name: string, top: number): ControlDef => ({ kind: 'textBox', name, left: 100, top, width: 1800, height: 340, props: { ControlSource: name } });
const doc: DesignDoc = { formatVersion: '1.0', recordSource: { kind: 'query', name: 'QDepts' }, props: { Width: 6000 },
  sections: [{ kind: 'detail', height: 2600, props: {}, controls: ['Code', 'Nom', 'SID', 'Employe', 'Dept'].map((n, i) => ctl(n, 100 + i * 400)) }] };
const rowsOf = (page: import('@playwright/test').Page, table: string) =>
  page.evaluate(async (tb) => (await (window as unknown as Win).basecraft.rows.page(tb, { offset: 0, limit: 50 })).rows.map((r) => r.values), table);

test('form on a left join: a right-table field typed on a row without its right record makes it, linked to the row; a wrong link is refused; the left key is free', async () => {
  const base = seedBase('form-left-join', (db) => {
    const int = { numberSize: 'longInteger' as const };
    createTable(db, t('Depts', [f('Code', 'number', { ...int, primaryKey: true }), f('Nom', 'shortText')]));
    createTable(db, t('Staff', [f('ID', 'autoNumber'), f('Nom', 'shortText'), f('Dept', 'number', int)]));
    db.exec("INSERT INTO Depts VALUES (1, 'Sales'), (3, 'Ops'), (4, 'Eng'), (7, 'Lab'); INSERT INTO Staff (Nom, Dept) VALUES ('Ada', 1)");
    saveObject(db, 'query', 'QDepts', { formatVersion: '1.0', sql }, null);
    seedForm(db, 'FDepts', doc);
  });
  const { app, page } = await launchApp({ args: [base] });
  const c = (n: string) => page.getByTestId(`form-ctl-${n}`).filter({ visible: true });
  const dirty = page.getByTestId('form-dirty').filter({ visible: true });
  try {
    await page.getByTestId('nav-item-form-FDepts').dblclick();
    await expect(c('Nom')).toHaveValue('Sales');
    await expect(c('Code')).toHaveAttribute('readonly', '');   // Sales has an employee: its key is read-only
    await page.locator('[data-testid="nav-record-input"]:visible').fill('2');
    await page.keyboard.press('Enter');
    await expect(c('Nom')).toHaveValue('Ops');
    await expect(c('Employe')).toHaveValue('');
    await expect(c('Employe')).not.toHaveAttribute('readonly', '');
    await expect(c('Code')).not.toHaveAttribute('readonly', '');   // Ops has none: its key may change
    // a field of the right table: its record is made, linked to the row (Dept = Code)
    await c('Employe').fill('Bob');
    await expect(dirty).toBeVisible();
    await page.keyboard.press('Shift+Enter');
    await expect(dirty).toHaveCount(0);
    expect(await rowsOf(page, 'Staff')).toMatchObject([[1, 'Ada', 1], [2, 'Bob', 3]]);
    await expect(c('Dept')).toHaveValue('3');
    await expect(c('Code')).toHaveAttribute('readonly', '');   // now Ops has an employee
    // Eng (4): a link other than its key is refused, nothing is made (Access: the field must match the join key of the table on the 1 side)
    await page.locator('[data-testid="nav-record-input"]:visible').fill('3');
    await page.keyboard.press('Enter');
    await expect(c('Nom')).toHaveValue('Eng');
    await c('Dept').fill('99');
    await page.keyboard.press('Shift+Enter');
    await expect(page.getByTestId('modal')).toBeVisible();
    await page.getByTestId('modal-btn-ok').click();
    expect(await rowsOf(page, 'Staff')).toHaveLength(2);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await expect(dirty).toHaveCount(0);
    // its own number is accepted: the record is made linked to it
    await c('Dept').fill('4');
    await expect(dirty).toBeVisible();
    await page.keyboard.press('Shift+Enter');
    await expect(dirty).toHaveCount(0);
    expect(await rowsOf(page, 'Staff')).toMatchObject([[1, 'Ada', 1], [2, 'Bob', 3], [3, null, 4]]);
    // Lab (7) has no employee: its own key is typed in the form and saved
    await page.locator('[data-testid="nav-record-input"]:visible').fill('4');
    await page.keyboard.press('Enter');
    await expect(c('Nom')).toHaveValue('Lab');
    await c('Code').fill('70');
    await expect(dirty).toBeVisible();
    await page.keyboard.press('Shift+Enter');
    await expect(dirty).toHaveCount(0);
    expect((await rowsOf(page, 'Depts')).map((r) => r[0])).toEqual([1, 3, 4, 70]);
  } finally {
    await app.close();
  }
});
