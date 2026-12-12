// Show Date Picker as a field property (Table Design, Date/Time fields): "Never" takes the calendar button away from the datasheet and from
// the text boxes bound to the field; back to "For dates" it returns. A text box that sets its own Show Date Picker keeps it.
import { test, expect, type Page } from '@playwright/test';
import { createTable } from '../../src/main/db/schema';
import type { ControlDef, DesignDoc } from '../../src/shared/design/model';
import { f, t } from '../../src/shared/test-fixtures';
import { colLeft, launchApp, seedBase, seedForm } from './helpers';

const FR = { BASECRAFT_REGION: 'fr-FR' };
const box = (name: string, top: number, props: Record<string, unknown>): ControlDef =>
  ({ kind: 'textBox', name, left: 100, top, width: 2268, height: 340, props: { FontName: 'Liberation Sans', FontSize: 10, ...props } });
const form: DesignDoc = { formatVersion: '1.0', recordSource: { kind: 'table', name: 'Commandes' }, props: { Width: 4000 },
  sections: [{ kind: 'formHeader', height: 0, props: { Visible: false }, controls: [] },
    { kind: 'detail', height: 2000, props: {}, controls: [box('Le', 100, { ControlSource: 'Le', TabIndex: 0 }), box('Forced', 600, { ControlSource: 'Le', ShowDatePicker: 'forDates', TabIndex: 1 }),
      box('Note', 1100, { ControlSource: 'Note', TabIndex: 2 })] },
    { kind: 'formFooter', height: 0, props: { Visible: false }, controls: [] }] };
const vis = (page: Page, id: string) => page.getByTestId(id).filter({ visible: true });

const base = () => seedBase('show-date-picker', (db) => {
  createTable(db, t('Commandes', [f('N°', 'autoNumber'), f('Le', 'dateTime'), f('Note', 'shortText')]));
  db.exec(`INSERT INTO "Commandes"("Le","Note") VALUES ('2026-03-04 14:30:00','a')`);
  seedForm(db, 'F', form);
});

/** Table Design: sets the Show Date Picker of Le (field row 1) and saves. */
async function setPicker(page: Page, value: 'forDates' | 'never') {
  await page.getByTestId('nav-item-Commandes').click({ button: 'right' });
  await page.getByTestId('nav-menu-design').click();
  await page.getByTestId('design-row-1-name').click();
  await page.getByTestId('prop-showDatePicker').selectOption(value);
  await page.getByTestId('ribbon-tab-home').click();
  await page.getByTestId('cmd-save').click();
  await expect(page.getByTestId('doc-tab-Commandes')).not.toContainText('•');
  await page.getByTestId('doc-tab-close-Commandes').click();
  await expect(page.getByTestId('doc-tab-Commandes')).toHaveCount(0);
}
/** The datasheet of the table: whether a date cell being edited has the calendar button. */
async function datasheetCalendar(page: Page): Promise<boolean> {
  await page.getByTestId('nav-item-Commandes').dblclick();
  const sheet = page.locator('[data-testid="datasheet"]:visible');
  const b = (await sheet.getByTestId('data-grid-canvas').boundingBox())!;
  await page.mouse.click(b.x + colLeft(1) + 20, b.y + 34 + 15);
  await expect.poll(() => sheet.evaluate((el) => el.contains(document.activeElement) || !!document.activeElement?.closest('#portal'))).toBe(true);
  await page.keyboard.press('F2');
  await expect(page.getByTestId('grid-editor-portal').locator('textarea, input').first()).toBeVisible();
  const has = (await page.getByTestId('date-editor-calendar').count()) > 0;
  await page.keyboard.press('Escape');
  await page.getByTestId('doc-tab-close-Commandes').click();
  await expect(page.getByTestId('doc-tab-Commandes')).toHaveCount(0);
  return has;
}
/** The form: whether the focused text box has the calendar button. */
async function formCalendar(page: Page, name: string): Promise<boolean> {
  await page.getByTestId('nav-item-form-F').dblclick();
  await expect(vis(page, `form-ctl-${name}`).first()).toBeVisible();
  await vis(page, `form-ctl-${name}`).click();
  const has = (await vis(page, `form-ctl-${name}-calendar`).count()) > 0;
  await page.getByTestId('doc-tab-close-form-F').click();
  await expect(page.getByTestId('doc-tab-form-F')).toHaveCount(0);
  return has;
}

test('Show Date Picker Never: no calendar in the datasheet nor in a bound text box; back to For dates it returns; a box with its own setting keeps it', async () => {
  test.setTimeout(150_000);
  const { app, page } = await launchApp({ args: [base()], env: FR });
  try {
    expect(await datasheetCalendar(page)).toBe(true);
    expect(await formCalendar(page, 'Le')).toBe(true);
    await setPicker(page, 'never');
    expect(await datasheetCalendar(page)).toBe(false);
    expect(await formCalendar(page, 'Le')).toBe(false);
    expect(await formCalendar(page, 'Forced')).toBe(true);   // the box sets its own Show Date Picker
    await setPicker(page, 'forDates');
    expect(await datasheetCalendar(page)).toBe(true);
    expect(await formCalendar(page, 'Le')).toBe(true);
    // only a Date/Time field has the property
    await page.getByTestId('nav-item-Commandes').click({ button: 'right' });
    await page.getByTestId('nav-menu-design').click();
    await page.getByTestId('design-row-2-name').click();
    await expect(page.getByTestId('prop-showDatePicker')).toHaveCount(0);
    await page.getByTestId('design-row-1-name').click();
    await expect(page.getByTestId('prop-showDatePicker')).toHaveValue('forDates');
  } finally { await app.close(); }
});
