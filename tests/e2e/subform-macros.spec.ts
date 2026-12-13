// Macros run from a subform: Requery reaching the parent form or one of its controls (Access: `[Forms]![Parent]![Control]`), so a
// parent control that totals the subform's rows (DSum) is computed again.
import { test, expect, type Page } from '@playwright/test';
import { createTable } from '../../src/main/db/schema';
import type { ControlDef, DesignDoc } from '../../src/shared/design/model';
import type { MacroItem } from '../../src/shared/macro/model';
import { f, t } from '../../src/shared/test-fixtures';
import { launchApp, seedBase, seedForm } from './helpers';

const act = (action: string, args: Record<string, string> = {}): MacroItem => ({ k: 'action', action, args });
const embedded = (...items: MacroItem[]) => ({ embedded: { formatVersion: '1.0' as const, items } });
const box = (kind: ControlDef['kind'], name: string, left: number, top: number, props: Record<string, unknown>, width = 1500, height = 340): ControlDef =>
  ({ kind, name, left, top, width, height, props });
const doc = (table: string, controls: ControlDef[], props: Record<string, unknown> = {}): DesignDoc => ({
  formatVersion: '1.0', recordSource: { kind: 'table', name: table }, props: { Width: 9000, ...props },
  sections: [{ kind: 'formHeader', height: 0, props: { Visible: false }, controls: [] }, { kind: 'detail', height: 4000, props: {}, controls },
    { kind: 'formFooter', height: 0, props: { Visible: false }, controls: [] }],
});
// each button adds 5 to the subform's Montant, saves, then asks the parent for a Requery written its own way
const bump = (name: string, top: number, control: string) => box('commandButton', name, 3500, top, { Caption: name, OnClick: embedded(
  act('SetValue', { Item: '[Montant]', Expression: '[Montant]+5' }), act('SaveRecord'), act('Requery', { ControlName: control })) }, 1500);
const base = () => seedBase('sub-macros', (db) => {
  createTable(db, t('Clients', [f('N°', 'autoNumber'), f('Nom', 'shortText')]));
  createTable(db, t('Commandes', [f('N°', 'autoNumber'), f('Client', 'number', { numberSize: 'longInteger' }), f('Montant', 'currency')]));
  db.exec(`INSERT INTO "Clients"("Nom") VALUES ('Dupont')`);
  db.exec(`INSERT INTO "Commandes"("Client", "Montant") VALUES (1, 10), (1, 20)`);
  // Montant: after it is updated, the row is saved and the parent's total asked again (a subform's AfterUpdate macro)
  seedForm(db, 'FLignes', doc('Commandes', [box('textBox', 'Montant', 100, 100, { ControlSource: 'Montant', Format: 'Currency',
    AfterUpdate: embedded(act('SaveRecord'), act('Requery', { ControlName: '[Forms]![FFiche]![txtTotal]' })) }),
  bump('cmdQualified', 600, '[Forms]![FFiche]![txtTotal]'), bump('cmdBare', 1000, 'txtTotal'), bump('cmdForm', 1400, '[Forms]![FFiche]'),
  bump('cmdDots', 1800, 'Forms.FFiche.txtTotal'), bump('cmdBad', 2200, '[Forms].[FFiche]]')]));
  seedForm(db, 'FFiche', doc('Clients', [box('textBox', 'Nom', 100, 100, { ControlSource: 'Nom' }),
    box('textBox', 'txtTotal', 4000, 100, { ControlSource: '=DSum("Montant","Commandes","Client=" & [N°])' }),
    { kind: 'subform', name: 'Lignes', left: 100, top: 600, width: 5200, height: 2400, props: { SourceObject: 'FLignes', LinkMasterFields: 'N°', LinkChildFields: 'Client' } }]));
});
const ctl = (page: Page, n: string) => page.getByTestId(`form-ctl-${n}`);
const subCtl = (page: Page, n: string) => ctl(page, 'Lignes').getByTestId(`form-ctl-${n}`);

test('a subform macro that requeries a parent control, or the parent form, computes the parent calculated controls again', async () => {
  test.setTimeout(120_000);
  const { app, page } = await launchApp({ args: [base()], env: { BASECRAFT_REGION: 'fr-FR' } });
  try {
    await page.getByTestId('nav-item-form-FFiche').dblclick();
    await expect(ctl(page, 'txtTotal')).toHaveValue('30', { timeout: 30_000 });
    await expect(subCtl(page, 'Montant')).toHaveValue(/^10,00/);
    let total = 30;
    for (const b of ['cmdQualified', 'cmdForm', 'cmdDots']) {
      await subCtl(page, b).click();
      total += 5;
      await expect(ctl(page, 'txtTotal'), b).toHaveValue(String(total));
    }
    // a bare name is the subform's own control (Access): the parent's is not looked for, the action fails with its message
    await subCtl(page, 'cmdBare').click();
    await expect(page.getByTestId('macro-failed')).toBeVisible();
    await page.getByTestId('macro-failed-stop').click();
    // a Forms reference of another shape: a clear error, nothing requeried
    await subCtl(page, 'cmdBad').click();
    await expect(page.getByTestId('macro-failed')).toBeVisible();
    await page.getByTestId('macro-failed-stop').click();
    // the subform's own AfterUpdate: no refusal for a save during an event, the total follows (45 - 25 + 100)
    await subCtl(page, 'Montant').fill('100');
    await page.keyboard.press('Tab');
    await expect(ctl(page, 'txtTotal')).toHaveValue('120');
  } finally { await app.close(); }
});
