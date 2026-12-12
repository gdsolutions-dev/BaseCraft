// The combo box wizards in Form view: « find a record » moves the form (numeric key, then a text key holding ' and "), and a list over
// another table stores the hidden key of the value picked.
import { test, expect, type Page } from '@playwright/test';
import { createTable } from '../../src/main/db/schema';
import type { BasecraftApi } from '../../src/shared/api';
import type { ControlDef, DesignDoc } from '../../src/shared/design/model';
import { f, t } from '../../src/shared/test-fixtures';
import { launchApp, pickView, seedBase, seedForm } from './helpers';

const cur = (page: Page) => page.locator('.doc:not([hidden])');
const box = (name: string, source: string): ControlDef => ({ kind: 'textBox', name, left: 4000, top: 100, width: 2268, height: 340, props: { ControlSource: source } });
const form = (table: string, ...controls: ControlDef[]): DesignDoc => ({ formatVersion: '1.0', recordSource: { kind: 'table', name: table }, props: {}, sections: [{ kind: 'detail', height: 4000, props: {}, controls }] });
const flat = (cs: ControlDef[]): ControlDef[] => cs.flatMap((c) => [c, ...flat(c.children ?? [])]);
const getDoc = (page: Page, name: string) => page.evaluate((n) =>
  (window as unknown as { basecraft: BasecraftApi }).basecraft.objects.get('form', n), name).then((r) => r.definition as DesignDoc);
const next = (page: Page) => page.getByTestId('wiz-next').click();

/** Design view of the form, a combo box drawn, its wizard started; returns once the first page shows. */
async function startCombo(page: Page, formName: string) {
  await page.getByTestId(`nav-item-form-${formName}`).click({ button: 'right' });
  await page.getByTestId('nav-menu-design').click();
  await expect(cur(page).getByTestId('toolbox')).toBeVisible();
  const bd = (await cur(page).locator('[data-section-body="1"]').boundingBox())!;
  await cur(page).getByTestId('tool-comboBox').click();
  await page.mouse.click(bd.x + 150, bd.y + 120);
  await expect(page.getByTestId('wiz-list-mode-source')).toBeVisible();
}
async function saveAndFormView(page: Page, formName: string): Promise<string> {
  await cur(page).getByTestId('design-canvas').focus();
  await page.keyboard.press('Control+s');
  let combo = '';
  await expect.poll(async () => (combo = flat((await getDoc(page, formName)).sections.flatMap((s) => s.controls)).find((c) => c.kind === 'comboBox' && c.props.RowSource !== undefined)?.name ?? '')).not.toBe('');
  await pickView(page, 'viewForm');
  return combo;
}
async function pick(page: Page, combo: string, text: string) {
  await page.locator(`[data-testid="form-ctl-${combo}-toggle"]:visible`).click();
  await page.locator('[role="option"]:visible', { hasText: text }).first().click();
}
const val = (page: Page, name: string) => page.locator(`[data-testid="form-ctl-${name}"]:visible`);

async function findWizard(page: Page, source: string, shown: string, matchField: string) {
  await page.getByTestId('wiz-list-mode-find').check();
  await next(page);
  await page.getByTestId('wiz-source').selectOption(source);
  await next(page);
  await page.getByTestId('wiz-list-fields-avail').selectOption(shown);
  await page.getByTestId('wiz-list-fields-add').click();
  await next(page);   // fields done: sort
  await next(page);   // sort done: widths
  await next(page);   // widths done: find
  await page.getByTestId('wiz-list-find').selectOption(matchField);
  await next(page);
  await page.getByTestId('wiz-finish').click();
}

test('Combo Box Wizard « find a record »: a numeric key and a text key holding an apostrophe and a double quote', async () => {
  test.setTimeout(150000);
  const path = seedBase('fx-wizard-find', (db) => {
    createTable(db, t('People', [f('Id', 'autoNumber', { primaryKey: true }), f('Nom', 'shortText')]));
    db.exec(`INSERT INTO "People"("Nom") VALUES ('Dupont'), ('O''Brien'), ('Martin')`);
    createTable(db, t('Tags', [f('Code', 'shortText', { primaryKey: true }), f('Info', 'shortText')]));
    db.exec(`INSERT INTO "Tags"("Code", "Info") VALUES ('plain', 'one'), ('it''s', 'two'), ('say "hi"', 'three')`);
    seedForm(db, 'FNum', form('People', box('txtNom', 'Nom')));
    seedForm(db, 'FTxt', form('Tags', box('txtInfo', 'Info')));
  });
  const { app, page } = await launchApp({ args: [path] });
  try {
    await startCombo(page, 'FNum');
    await findWizard(page, 'People', 'Nom', 'Id');
    const combo = await saveAndFormView(page, 'FNum');
    await expect(val(page, 'txtNom')).toHaveValue('Dupont');
    await pick(page, combo, "O'Brien");
    await expect(val(page, 'txtNom')).toHaveValue("O'Brien");
    await pick(page, combo, 'Martin');
    await expect(val(page, 'txtNom')).toHaveValue('Martin');

    await startCombo(page, 'FTxt');
    await findWizard(page, 'Tags', 'Code', 'Code');
    const c2 = await saveAndFormView(page, 'FTxt');
    await expect(val(page, 'txtInfo')).toHaveValue('one');
    await pick(page, c2, "it's");
    await expect(val(page, 'txtInfo')).toHaveValue('two');
    await pick(page, c2, 'say "hi"');
    await expect(val(page, 'txtInfo')).toHaveValue('three');
  } finally { await app.close(); }
});

test('Combo Box Wizard over another table: the hidden key of the value picked is stored', async () => {
  test.setTimeout(120000);
  const path = seedBase('fx-wizard-store', (db) => {
    createTable(db, t('Cities', [f('Id', 'autoNumber', { primaryKey: true }), f('Name', 'shortText')]));
    db.exec(`INSERT INTO "Cities"("Name") VALUES ('Rome'), ('Paris')`);
    createTable(db, t('Visits', [f('Vid', 'autoNumber', { primaryKey: true }), f('CityId', 'number', { numberSize: 'longInteger' })]));
    db.exec(`INSERT INTO "Visits"("CityId") VALUES (1)`);
    seedForm(db, 'FVisit', form('Visits', box('txtCity', 'CityId')));
  });
  const { app, page } = await launchApp({ args: [path] });
  try {
    await startCombo(page, 'FVisit');
    await next(page);
    await page.getByTestId('wiz-source').selectOption('Cities');
    await next(page);
    await page.getByTestId('wiz-list-fields-avail').selectOption('Name');
    await page.getByTestId('wiz-list-fields-add').click();
    await next(page);
    await next(page);
    await next(page);
    await page.getByTestId('wiz-list-remember-store').check();
    await page.getByTestId('wiz-list-store').selectOption('CityId');
    await next(page);
    await page.getByTestId('wiz-finish').click();
    const combo = await saveAndFormView(page, 'FVisit');
    await pick(page, combo, 'Paris');
    await expect(val(page, 'txtCity')).toHaveValue('2');
  } finally { await app.close(); }
});
