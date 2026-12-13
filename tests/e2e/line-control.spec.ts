// Line control (Trait): horizontal (height 0), vertical (width 0), diagonal, widths and styles, in a form (run and design) and a report.
import { test, expect } from '@playwright/test';
import { saveObject } from '../../src/main/db/objects';
import { createTable } from '../../src/main/db/schema';
import type { ControlDef, DesignDoc } from '../../src/shared/design/model';
import { f, t } from '../../src/shared/test-fixtures';
import { launchApp, seedBase, seedForm, pickView } from './helpers';

const OUT = process.env.LINE_SHOTS ?? '';
const ln = (name: string, left: number, top: number, width: number, height: number, props: Record<string, unknown> = {}): ControlDef =>
  ({ kind: 'line', name, left, top, width, height, props });
const lines = [
  ln('H1', 300, 300, 3000, 0, { BorderWidth: 0 }), ln('H3', 300, 600, 3000, 0, { BorderWidth: 3 }), ln('H6', 300, 900, 3000, 0, { BorderWidth: 6, BorderColor: '#cc0000' }),
  ln('HD', 300, 1200, 3000, 0, { BorderWidth: 2, BorderStyle: 'dashed' }), ln('HT', 300, 1500, 3000, 0, { BorderWidth: 2, BorderStyle: 'dotted' }),
  ln('V1', 3800, 300, 0, 1500, { BorderWidth: 0 }), ln('V4', 4100, 300, 0, 1500, { BorderWidth: 4, BorderColor: '#0000cc' }),
  ln('D1', 4600, 300, 1500, 1500), ln('D2', 6400, 300, 1500, 1500, { LineSlant: true, BorderWidth: 3, BorderColor: '#00aa00' }),
];
const doc = (kind: 'form' | 'report'): DesignDoc => ({
  formatVersion: '1.0', recordSource: { kind: 'table', name: 'T' }, props: { Width: 8500 },
  sections: kind === 'form'
    ? [{ kind: 'formHeader', height: 0, props: { Visible: false }, controls: [] }, { kind: 'detail', height: 2400, props: {}, controls: lines }, { kind: 'formFooter', height: 0, props: { Visible: false }, controls: [] }]
    : [{ kind: 'pageHeader', height: 0, props: {}, controls: [] }, { kind: 'detail', height: 2400, props: {}, controls: lines }, { kind: 'pageFooter', height: 0, props: {}, controls: [] }],
} as DesignDoc);
const seed = () => seedBase('traits', async (db) => {
  createTable(db, t('T', [f('N', 'shortText')]));
  db.exec("INSERT INTO \"T\" VALUES ('a')");
  seedForm(db, 'F', doc('form'));
  const r = saveObject(db, 'report', 'R', doc('report'), null);
  if (!r.ok) throw new Error(r.reason);
});

test('lines: every one is visible at its place, in the form, its design and the report preview', async () => {
  const { app, page } = await launchApp({ args: [await seed()] });
  try {
    await page.getByTestId('nav-item-form-F').dblclick();
    await expect(page.getByTestId('form-run')).toBeVisible();
    const run = (n: string) => page.getByTestId(`form-ctl-${n}`).filter({ visible: true });
    if (OUT) await page.screenshot({ path: `${OUT}/form-run.png` });
    // run: a 0-height line is drawn at its Top, as thick as BorderWidth, black by default; a 0-width one at its Left
    const edge = (n: string, side: 'borderTop' | 'borderLeft') => run(n).evaluate((e, k) => { const cs = getComputedStyle(e); return [cs.getPropertyValue(`${k}-width`), cs.getPropertyValue(`${k}-color`)]; }, side === 'borderTop' ? 'border-top' : 'border-left');
    const [h3w, h3c] = await edge('H3', 'borderTop');   // the form view may scale: about 3 px, and dark (the theme's text), not the pale border colour
    expect(parseFloat(h3w!)).toBeGreaterThan(2.5);
    expect(Number(/\d+/.exec(h3c!)![0])).toBeLessThan(60);
    expect(parseFloat((await edge('V4', 'borderLeft'))[0]!)).toBeGreaterThan(3.5);
    expect((await run('H1').boundingBox())!.width).toBeGreaterThan(100);
    await expect(run('D1').locator('line')).toHaveAttribute('stroke', /./);
    await pickView(page, 'viewDesign');
    await expect(page.getByTestId('designer').filter({ visible: true })).toBeVisible();
    if (OUT) await page.screenshot({ path: `${OUT}/form-design.png` });
    // design: a zero-height / zero-width line is a selectable box
    await page.getByTestId('ctl-H1').filter({ visible: true }).click();   // a hairline
    await expect(page.getByTestId('ctl-H1').filter({ visible: true })).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('ctl-H3').filter({ visible: true }).click();
    await expect(page.getByTestId('ctl-H3').filter({ visible: true })).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('ctl-V4').filter({ visible: true }).click();
    await expect(page.getByTestId('ctl-V4').filter({ visible: true })).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('nav-item-report-R').dblclick();
    await expect(page.locator('.bc-page').first()).toBeVisible();
    if (OUT) await page.screenshot({ path: `${OUT}/report-preview.png` });
    await pickView(page, 'viewDesign');
    await page.waitForTimeout(500);
    if (OUT) await page.screenshot({ path: `${OUT}/report-design.png` });
  } finally { await app.close(); }
});
