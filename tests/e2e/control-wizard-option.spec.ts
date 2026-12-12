// Option Group Wizard, end to end: draw a group, type labels, pick the default and the field, then the group holds its options and
// Form view stores the chosen value.
import { test, expect, type Page } from '@playwright/test';
import { createTable } from '../../src/main/db/schema';
import type { BasecraftApi } from '../../src/shared/api';
import type { ControlDef, DesignDoc } from '../../src/shared/design/model';
import { f, t } from '../../src/shared/test-fixtures';
import { launchApp, pickView, seedBase, seedForm } from './helpers';

const cur = (page: Page) => page.locator('.doc:not([hidden])');
const doc: DesignDoc = { formatVersion: '1.0', recordSource: { kind: 'table', name: 'T' }, props: {}, sections: [
  { kind: 'detail', height: 4000, props: {}, controls: [{ kind: 'textBox', name: 'Nom', left: 3000, top: 100, width: 2268, height: 340, props: { ControlSource: 'Nom' } },
    { kind: 'textBox', name: 'txtRang', left: 3000, top: 600, width: 2268, height: 340, props: { ControlSource: 'Rang' } }] }] };
const base = (bare = false) => seedBase(bare ? 'fx-control-wizard-option-bare' : 'fx-control-wizard-option', (db) => {
  createTable(db, t('T', [f('Id', 'autoNumber'), f('Nom', 'shortText'), f('Rang', 'number', { numberSize: 'longInteger' })]));
  db.exec(`INSERT INTO "T"("Nom", "Rang") VALUES ('a', 1)`);
  seedForm(db, 'Fiche', bare ? { ...doc, sections: [{ ...doc.sections[0]!, controls: [doc.sections[0]!.controls[0]!] }] } : doc);
});
const getDoc = (page: Page) => page.evaluate(() =>
  (window as unknown as { basecraft: BasecraftApi }).basecraft.objects.get('form', 'Fiche')).then((r) => r.definition as DesignDoc);
const flat = (cs: ControlDef[]): ControlDef[] => cs.flatMap((c) => [c, ...flat(c.children ?? [])]);

test('Option Group Wizard: labels, default, values, stored in a field; the options work in Form view', async () => {
  test.setTimeout(120000);
  const { app, page } = await launchApp({ args: [base()] });
  try {
    await page.getByTestId('nav-item-form-Fiche').click({ button: 'right' });
    await page.getByTestId('nav-menu-design').click();
    await expect(cur(page).getByTestId('toolbox')).toBeVisible();
    const bd = (await cur(page).locator('[data-section-body="1"]').boundingBox())!;
    await cur(page).getByTestId('tool-optionGroup').click();
    await page.mouse.click(bd.x + 20, bd.y + 120);

    await page.getByTestId('wiz-opt-label-0').fill('Gold');
    await page.getByTestId('wiz-opt-label-1').fill('Silver');
    await page.getByTestId('wiz-opt-label-2').fill('Bronze');
    await page.getByTestId('wiz-next').click();
    await page.getByTestId('wiz-opt-default-1').check();
    await page.getByTestId('wiz-next').click();
    await page.getByTestId('wiz-next').click();   // values 1, 2, 3
    await page.getByTestId('wiz-opt-remember-store').check();
    await page.getByTestId('wiz-opt-store').selectOption('Rang');
    await page.getByTestId('wiz-next').click();
    await page.getByTestId('wiz-next').click();   // control type: option buttons
    await page.getByTestId('wiz-opt-caption').fill('Medal');
    await page.getByTestId('wiz-finish').click();

    await cur(page).getByTestId('design-canvas').focus();
    await page.keyboard.press('Control+s');
    await expect.poll(async () => flat((await getDoc(page)).sections.flatMap((s) => s.controls)).filter((c) => c.kind === 'optionButton').length).toBe(3);
    const group = flat((await getDoc(page)).sections.flatMap((s) => s.controls)).find((c) => c.kind === 'optionGroup')!;
    expect(group.props).toMatchObject({ Caption: 'Medal', ControlSource: 'Rang', DefaultValue: '2' });
    expect(group.children!.map((k) => [k.kind, k.props.OptionValue, k.children?.[0]?.props.Caption])).toEqual([['optionButton', 1, 'Gold'], ['optionButton', 2, 'Silver'], ['optionButton', 3, 'Bronze']]);

    await pickView(page, 'viewForm');
    await expect(page.locator(`[data-testid="form-ctl-${group.name}"]:visible`)).toBeVisible();
    await page.locator(`[data-testid="form-ctl-Option3"]:visible`).click();
    await expect(page.locator(`[data-testid="form-ctl-Option3"]:visible`)).toBeChecked();
    await expect(page.locator('[data-testid="form-ctl-txtRang"]:visible')).toHaveValue('3');   // the value of the option is stored in the field
  } finally { await app.close(); }
});

test('Option Group Wizard: the default option is preselected on a new record in Form view', async () => {
  test.setTimeout(120000);
  const { app, page } = await launchApp({ args: [base(true)] });   // no other box on the field: the first control bound to a field gives its default
  try {
    await page.getByTestId('nav-item-form-Fiche').click({ button: 'right' });
    await page.getByTestId('nav-menu-design').click();
    await expect(cur(page).getByTestId('toolbox')).toBeVisible();
    const bd = (await cur(page).locator('[data-section-body="1"]').boundingBox())!;
    await cur(page).getByTestId('tool-optionGroup').click();
    await page.mouse.click(bd.x + 20, bd.y + 120);
    await page.getByTestId('wiz-opt-label-0').fill('Gold');
    await page.getByTestId('wiz-opt-label-1').fill('Silver');
    await page.getByTestId('wiz-next').click();
    await page.getByTestId('wiz-opt-default-1').check();
    await page.getByTestId('wiz-next').click();
    await page.getByTestId('wiz-next').click();
    await page.getByTestId('wiz-opt-remember-store').check();
    await page.getByTestId('wiz-opt-store').selectOption('Rang');
    await page.getByTestId('wiz-next').click();
    await page.getByTestId('wiz-next').click();
    await page.getByTestId('wiz-finish').click();
    await cur(page).getByTestId('design-canvas').focus();
    await page.keyboard.press('Control+s');
    await expect.poll(async () => flat((await getDoc(page)).sections.flatMap((s) => s.controls)).filter((c) => c.kind === 'optionButton').length).toBe(2);
    await pickView(page, 'viewForm');
    await page.locator('[data-testid="nav-new"]:visible').click();
    await expect(page.locator('[data-testid="form-ctl-Option2"]:visible')).toBeChecked();
    await expect(page.locator('[data-testid="form-ctl-Option1"]:visible')).not.toBeChecked();
  } finally { await app.close(); }
});
