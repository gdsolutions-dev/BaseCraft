// Combo Box / List Box Wizard, end to end: the wizard starts after the control is drawn, its answers land on the control, Cancel keeps the
// plain control, one undo removes control and wizard together, and « Use Control Wizards » turns the wizard off.
import { test, expect, type Page } from '@playwright/test';
import { createTable } from '../../src/main/db/schema';
import type { BasecraftApi } from '../../src/shared/api';
import type { ControlDef, DesignDoc } from '../../src/shared/design/model';
import { clients, t } from '../../src/shared/test-fixtures';
import { launchApp, pickView, seedBase, seedForm } from './helpers';

const cur = (page: Page) => page.locator('.doc:not([hidden])');
const empty: DesignDoc = { formatVersion: '1.0', recordSource: { kind: 'table', name: 'Clients' }, props: {}, sections: [
  { kind: 'detail', height: 4000, props: {}, controls: [] }] };
const base = () => seedBase('fx-control-wizard-list', (db) => {
  createTable(db, t('Clients', clients.fields));
  db.exec(`INSERT INTO "Clients"("Nom", "Âge", "Actif", "Solde", "Email") VALUES ('Dupont', 30, 0, 100, 'd@x.fr'), ('Martin', 41, 1, 5, 'm@x.fr')`);
  seedForm(db, 'Fiche', empty);
});
const getDoc = (page: Page) => page.evaluate(() =>
  (window as unknown as { basecraft: BasecraftApi }).basecraft.objects.get('form', 'Fiche')).then((r) => r.definition as DesignDoc);
const all = (doc: DesignDoc): ControlDef[] => doc.sections.flatMap((s) => s.controls);
const names = (page: Page) => cur(page).locator('[data-ctl]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.ctl!));
async function openDesign(page: Page) {
  await page.getByTestId('nav-item-form-Fiche').click({ button: 'right' });
  await page.getByTestId('nav-menu-design').click();
  await expect(cur(page).getByTestId('toolbox')).toBeVisible();
}
/** Picks the tool, then clicks the section body. */
async function draw(page: Page, kind: string) {
  const bd = (await cur(page).locator('[data-section-body="1"]').boundingBox())!;
  await cur(page).getByTestId(`tool-${kind}`).click();
  await page.mouse.click(bd.x + 150, bd.y + 40);
}
const next = (page: Page) => page.getByTestId('wiz-next').click();
const save = async (page: Page) => { await cur(page).getByTestId('design-canvas').focus(); await page.keyboard.press('Control+s'); };

test('Combo Box Wizard: values from a table, sorted, hidden key, stored in a field; Cancel keeps the plain control; undo is one step', async () => {
  test.setTimeout(120000);
  const { app, page } = await launchApp({ args: [base()] });
  try {
    await openDesign(page);
    // Cancel: the plain control stays
    await draw(page, 'comboBox');
    await expect(page.getByTestId('wiz-cancel')).toBeVisible();
    await page.getByTestId('wiz-cancel').click();
    await expect.poll(async () => (await names(page)).length).toBe(2);
    await cur(page).getByTestId('design-canvas').focus();
    await page.keyboard.press('Control+z');
    await expect.poll(async () => (await names(page)).length).toBe(0);

    // the whole wizard
    await draw(page, 'comboBox');
    await expect(page.getByTestId('wiz-list-mode-source')).toBeChecked();
    await next(page);
    await page.getByTestId('wiz-source').selectOption('Clients');
    await next(page);
    await page.getByTestId('wiz-list-fields-avail').selectOption('Nom');
    await page.getByTestId('wiz-list-fields-add').click();
    await next(page);
    await page.getByTestId('wiz-list-sort-0').selectOption('Nom');
    await page.getByTestId('wiz-list-desc-0').check();
    await next(page);
    await next(page);   // widths
    await page.getByTestId('wiz-list-remember-store').check();
    await page.getByTestId('wiz-list-store').selectOption('Nom');
    await next(page);
    await page.getByTestId('wiz-list-label').fill('Client:');
    await page.getByTestId('wiz-finish').click();
    await expect(page.getByTestId('wiz-finish')).toHaveCount(0);
    // one undo removes the control and the wizard together, redo brings both back (the properties are checked after the save)
    await cur(page).getByTestId('design-canvas').focus();
    await page.keyboard.press('Control+z');
    await expect.poll(async () => (await names(page)).length).toBe(0);
    await page.keyboard.press('Control+y');
    await expect.poll(async () => (await names(page)).length).toBe(2);
    await save(page);
    await expect.poll(async () => all(await getDoc(page)).length).toBe(1);
    const c = all(await getDoc(page))[0]!;
    expect(c.kind).toBe('comboBox');
    expect(c.props).toMatchObject({ RowSourceType: 'tableQuery', ControlSource: 'Nom', BoundColumn: 1, LimitToList: true });
    expect(c.props.RowSource).toMatch(/^SELECT .*\[Clients\]\.\[Nom\].* FROM \[Clients\] ORDER BY \[Clients\]\.\[Nom\] DESC;$/);
    expect(c.children?.[0]?.props.Caption).toBe('Client:');

    // Form view: the control is there
    await pickView(page, 'viewForm');
    await expect(page.locator('[data-testid^="form-ctl-"]:visible').first()).toBeVisible();
  } finally { await app.close(); }
});

test('List Box Wizard with typed values, and Use Control Wizards off: no wizard', async () => {
  test.setTimeout(120000);
  const { app, page } = await launchApp({ args: [base()] });
  try {
    await openDesign(page);
    await draw(page, 'listBox');
    await page.getByTestId('wiz-list-mode-values').check();
    await next(page);
    await page.getByTestId('wiz-list-cell-0-0').fill('Red');
    await page.getByTestId('wiz-list-cell-1-0').fill('Blue');
    await next(page);
    if (await page.getByTestId('wiz-list-remember-later').isVisible()) await next(page);   // the label page (the remember page when the form has fields)
    await page.getByTestId('wiz-finish').click();
    await save(page);
    await expect.poll(async () => all(await getDoc(page)).length).toBe(1);
    expect(all(await getDoc(page))[0]!.props).toMatchObject({ RowSourceType: 'valueList', RowSource: 'Red;Blue', ColumnCount: 1, BoundColumn: 1 });

    // the toggle: off, a new control is drawn with no wizard
    await page.getByTestId('ribbon-tab-formDesign').click();
    await page.getByTestId('cmd-useControlWizards').click();
    await draw(page, 'comboBox');
    await expect.poll(async () => (await names(page)).length).toBeGreaterThan(2);
    await expect(page.getByTestId('wiz-next')).toHaveCount(0);
  } finally { await app.close(); }
});
