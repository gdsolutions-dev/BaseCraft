// Command Button Wizard, end to end: draw a button, pick « Go To Next Record », text and name; the button gets its embedded On Click and
// works in Form view. Another button goes through the object page (Open Form).
import { test, expect, type Page } from '@playwright/test';
import { createTable } from '../../src/main/db/schema';
import type { BasecraftApi } from '../../src/shared/api';
import type { ControlDef, DesignDoc } from '../../src/shared/design/model';
import { clients, t } from '../../src/shared/test-fixtures';
import { launchApp, pickView, seedBase, seedForm } from './helpers';

const cur = (page: Page) => page.locator('.doc:not([hidden])');
const nom: ControlDef = { kind: 'textBox', name: 'Nom', left: 1500, top: 100, width: 2268, height: 340, props: { ControlSource: 'Nom' } };
const doc: DesignDoc = { formatVersion: '1.0', recordSource: { kind: 'table', name: 'Clients' }, props: {}, sections: [
  { kind: 'detail', height: 4000, props: {}, controls: [nom] }] };
const base = () => seedBase('fx-control-wizard-button', (db) => {
  createTable(db, t('Clients', clients.fields));
  db.exec(`INSERT INTO "Clients"("Nom", "Âge", "Actif", "Solde", "Email") VALUES ('Dupont', 30, 0, 100, 'd@x.fr'), ('Martin', 41, 1, 5, 'm@x.fr')`);
  seedForm(db, 'Fiche', doc);
  seedForm(db, 'Autre', doc);
});
const getDoc = (page: Page) => page.evaluate(() =>
  (window as unknown as { basecraft: BasecraftApi }).basecraft.objects.get('form', 'Fiche')).then((r) => r.definition as DesignDoc);
const all = (d: DesignDoc): ControlDef[] => d.sections.flatMap((s) => s.controls);
async function draw(page: Page, x: number, y: number) {
  const bd = (await cur(page).locator('[data-section-body="1"]').boundingBox())!;
  await cur(page).getByTestId('tool-commandButton').click();
  await page.mouse.click(bd.x + x, bd.y + y);
}
const next = (page: Page) => page.getByTestId('wiz-next').click();

test('Command Button Wizard: next record button works in Form view; Open Form asks for the form', async () => {
  test.setTimeout(120000);
  const { app, page } = await launchApp({ args: [base()] });
  try {
    await page.getByTestId('nav-item-form-Fiche').click({ button: 'right' });
    await page.getByTestId('nav-menu-design').click();
    await expect(cur(page).getByTestId('toolbox')).toBeVisible();

    await draw(page, 400, 150);
    await page.getByTestId('wiz-btn-category-recordNavigation').check();
    await page.getByTestId('wiz-btn-action-nextRecord').check();
    await next(page);
    await page.getByTestId('wiz-btn-text').fill('Suivant');
    await next(page);
    await page.getByTestId('wiz-btn-name').fill('cmdSuivant');
    await page.getByTestId('wiz-finish').click();

    await draw(page, 400, 250);
    await page.getByTestId('wiz-btn-category-formOperations').check();
    await page.getByTestId('wiz-btn-action-openForm').check();
    await next(page);
    await page.getByTestId('wiz-btn-object').selectOption('Autre');
    await next(page);
    await page.getByTestId('wiz-btn-link-specific').check();   // Open the form and find specific data: Nom of this form = Nom of the form opened
    await page.getByTestId('wiz-btn-this').selectOption('Nom');
    await page.getByTestId('wiz-btn-that').selectOption('Nom');
    await next(page);
    await next(page);
    await page.getByTestId('wiz-finish').click();

    await cur(page).getByTestId('design-canvas').focus();
    await page.keyboard.press('Control+s');
    await expect.poll(async () => all(await getDoc(page)).length).toBe(3);
    const d = await getDoc(page);
    const b = all(d).find((c) => c.name === 'cmdSuivant')!;
    expect(b.props.Caption).toBe('Suivant');
    expect(b.props.OnClick).toMatchObject({ embedded: { formatVersion: '1.0', items: [{ action: 'OnError' }, { action: 'GoToRecord', args: { Record: 'next' } }, { k: 'if' }] } });
    const o = all(d).find((c) => c.kind === 'commandButton' && c.name !== 'cmdSuivant')!;
    expect(o.props.OnClick).toMatchObject({ embedded: { formatVersion: '1.0', items: [{ action: 'OpenForm', args: { FormName: 'Autre', WhereCondition: '[Nom] = [Forms]![Fiche]![Nom]' } }] } });

    await pickView(page, 'viewForm');
    const nomBox = page.locator('[data-testid="form-ctl-Nom"]:visible');
    await expect(nomBox).toHaveValue('Dupont');
    await page.locator('[data-testid="form-ctl-cmdSuivant"]:visible').click();
    await expect(nomBox).toHaveValue('Martin');
    // the second button opens the other form on the record of this one, not on the first record
    await page.locator(`[data-testid="form-ctl-${o.name}"]:visible`).click();
    await expect(page.getByTestId('doc-tab-form-Autre')).toBeVisible();
    await expect(page.locator('[data-testid="form-ctl-Nom"]:visible')).toHaveValue('Martin');
  } finally { await app.close(); }
});

test('Open Form with a linking value holding quotes opens the other form on that record', async () => {
  test.setTimeout(120000);
  const btn: ControlDef = { kind: 'commandButton', name: 'cmdOuvrir', left: 1500, top: 600, width: 2268, height: 340, props: { Caption: 'Ouvrir', OnClick: { embedded: { formatVersion: '1.0', items: [
    { k: 'action', action: 'OpenForm', args: { FormName: 'Autre', WhereCondition: '[Nom] = [Forms]![Fiche]![Nom]' } }] } } } };
  const suite: ControlDef = { kind: 'commandButton', name: 'cmdSuite', left: 1500, top: 1100, width: 2268, height: 340, props: { Caption: 'Suite', OnClick: { embedded: { formatVersion: '1.0', items: [{ k: 'action', action: 'GoToRecord', args: { Record: 'next' } }] } } } };
  const withBtn: DesignDoc = { ...doc, sections: [{ kind: 'detail', height: 4000, props: {}, controls: [nom, btn, suite] }] };
  const quoted = seedBase('fx-control-wizard-button-quote', (db) => {
    createTable(db, t('Clients', clients.fields));
    db.exec(`INSERT INTO "Clients"("Nom", "Âge", "Actif", "Solde", "Email") VALUES ('Dupont', 30, 0, 100, 'd@x.fr'), ('O''Brien "Bob"', 50, 1, 7, 'o@x.fr')`);
    seedForm(db, 'Fiche', withBtn);
    seedForm(db, 'Autre', doc);
  });
  const { app, page } = await launchApp({ args: [quoted] });
  try {
    await page.getByTestId('nav-item-form-Fiche').click({ button: 'right' });
    await page.getByTestId('nav-menu-design').click();
    await pickView(page, 'viewForm');
    const nomBox = page.locator('[data-testid="form-ctl-Nom"]:visible');
    await expect(nomBox).toHaveValue('Dupont');
    await page.locator('[data-testid="form-ctl-cmdSuite"]:visible').click();
    await expect(nomBox).toHaveValue('O\'Brien "Bob"');
    await page.locator('[data-testid="form-ctl-cmdOuvrir"]:visible').click();
    await expect(page.getByTestId('doc-tab-form-Autre')).toBeVisible();
    await expect(page.locator('[data-testid="form-ctl-Nom"]:visible')).toHaveValue('O\'Brien "Bob"');
  } finally { await app.close(); }
});
