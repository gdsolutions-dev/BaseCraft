// A report wider than the printable page width is output as extra pages (Access): Print Preview and the PDF agree.
import { test, expect } from '@playwright/test';
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { saveObject } from '../../src/main/db/objects';
import { FACTURES_REPORT } from '../../src/shared/report/fixtures/factures';
import { launchApp, seedBase, seedReportsE2E } from './helpers';

const FONTS = join(__dirname, '../../src/renderer/public/fonts');
const WIDE = { ...FACTURES_REPORT, props: { ...FACTURES_REPORT.props, Width: 20000 } };   // printable width 10772 twips: two strips
const seed = () => seedBase('etats-larges', (db) => { seedReportsE2E(db); saveObject(db, 'report', 'Large', WIDE, null); });
const fontsCopy = (): string => {
  const dir = mkdtempSync(join(tmpdir(), 'basecraft-fonts-'));
  mkdirSync(join(dir, 'f'));
  for (const f of readdirSync(FONTS)) if (f.endsWith('.ttf')) copyFileSync(join(FONTS, f), join(dir, 'f', f));
  return join(dir, 'f');
};
const pdfPages = (path: string) => readFileSync(path).toString('latin1').match(/\/Type\s*\/Page[^s]/g)!.length;

test('a report wider than the page: twice the pages in Print Preview and in the PDF, a narrow one unchanged', async () => {
  const out = mkdtempSync(join(tmpdir(), 'basecraft-pdf-'));
  const pdfPath = join(out, 'a.pdf');
  const { app, page } = await launchApp({ args: [seed()], env: { BASECRAFT_REGION: 'fr-FR', BASECRAFT_E2E_PDF_PATH: pdfPath, BASECRAFT_E2E_FONTS_DIR: fontsCopy() } });
  try {
    const open = async (name: string) => {
      await page.getByTestId('nav-group-report').getByTestId(`nav-item-report-${name}`).dblclick();
      await expect(page.getByTestId(`doc-tab-report-${name}`)).toBeVisible();
    };
    const doc = page.locator('.doc:not([hidden])');
    await open('Factures par client');
    await expect(doc.getByTestId('preview-page-of')).toHaveText('Page 1 sur 3');
    await page.getByTestId('cmd-exportPdf').click();
    await page.getByTestId('modal-btn-ok').click();
    expect(pdfPages(pdfPath)).toBe(3);

    await open('Large');
    await expect(doc.getByTestId('preview-page-of')).toHaveText('Page 1 sur 6');   // the navigator counts the sheets, as Access's (measured: last page 4 for 2 pages x 2 strips)
    await expect(doc.getByTestId('report-issues')).toContainText('aucun élément dans l’espace supplémentaire');   // nothing in the extra width
    await page.getByTestId('cmd-exportPdf').click();
    await page.getByTestId('modal-btn-ok').click();
    expect(pdfPages(pdfPath)).toBe(6);
  } finally { await app.close(); }
});
