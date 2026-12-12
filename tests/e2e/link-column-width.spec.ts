// A column dragged wider in the datasheet of a table linked to a BaseCraft file is kept in the front-end and found again on reopening.
import { test, expect, type Page } from '@playwright/test';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createBaseFile, openBaseFile } from '../../src/main/db/file-format';
import { addLinks } from '../../src/main/links/store';
import { seedSales } from '../../src/main/query/test-db';
import { colLeft, inFile, launchApp } from './helpers';

const HEADER = 34, ROW = 30, MORE = 60;
const sheet = (page: Page) => page.locator('[data-testid="datasheet"]:visible');
const cell = (page: Page, col: number, row: number) => sheet(page).getByTestId(`glide-cell-${col + 1}-${row}`);

test('a column widened in a table linked to a BaseCraft file is wider after closing and reopening', async () => {
  test.setTimeout(90_000);
  const root = mkdtempSync(join(tmpdir(), 'basecraft-linkw-'));
  mkdirSync(join(root, 'fe'));
  const data = join(root, 'data.basecraft'), fe = join(root, 'fe', 'front.basecraft');
  createBaseFile(data, '0.0.0');
  let { db } = openBaseFile(data, 'write', '0.0.0');
  try { seedSales(db); } finally { db.close(); }
  createBaseFile(fe, '0.0.0');
  ({ db } = openBaseFile(fe, 'write', '0.0.0'));
  try { addLinks(db, fe, 'basecraft', data, ['Clients']); } finally { db.close(); }
  const widthsInFile = () => inFile<{ n: number }>(data, `SELECT count(*) AS n FROM bc_fields WHERE props LIKE '%columnWidth%'`)[0]!.n;
  const before = widthsInFile();
  const { app, page } = await launchApp({ args: [fe], env: { BASECRAFT_REGION: 'fr-FR' } });
  try {
    const open = async () => {
      await page.getByTestId('nav-item-Clients').dblclick();
      await expect(sheet(page).getByTestId('data-grid-canvas')).toBeVisible();
      await expect(cell(page, 0, 0)).toBeAttached();
    };
    await open();
    await page.waitForTimeout(600);
    const b = (await sheet(page).getByTestId('data-grid-canvas').boundingBox())!;
    const edge = colLeft(1);
    await page.mouse.move(b.x + edge - 2, b.y + HEADER / 2);
    await page.waitForTimeout(150);
    await page.mouse.down();
    await page.mouse.move(b.x + edge + MORE, b.y + HEADER / 2, { steps: 5 });
    await page.mouse.up();
    await page.getByTestId('doc-tab-close-Clients').click();
    await page.getByTestId('modal-btn-yes').click();
    await expect(page.getByTestId('doc-tab-close-Clients')).toHaveCount(0);
    await open();
    const b2 = (await sheet(page).getByTestId('data-grid-canvas').boundingBox())!;
    await page.mouse.click(b2.x + colLeft(1) + MORE - 10, b2.y + HEADER + ROW / 2);
    await page.waitForTimeout(300);
    expect(await cell(page, 0, 0).getAttribute('aria-selected')).toBe('true');
  } finally {
    await app.close();
  }
  // closed and opened again: the width comes from the front-end, and the linked file got none
  const again = await launchApp({ args: [fe], env: { BASECRAFT_REGION: 'fr-FR' } });
  try {
    await again.page.getByTestId('nav-item-Clients').dblclick();
    await expect(sheet(again.page).getByTestId('data-grid-canvas')).toBeVisible();
    await expect(cell(again.page, 0, 0)).toBeAttached();
    const b3 = (await sheet(again.page).getByTestId('data-grid-canvas').boundingBox())!;
    await again.page.mouse.click(b3.x + colLeft(1) + MORE - 10, b3.y + HEADER + ROW / 2);
    await again.page.waitForTimeout(300);
    expect(await cell(again.page, 0, 0).getAttribute('aria-selected')).toBe('true');
  } finally {
    await again.app.close();
  }
  expect(widthsInFile()).toBe(before);
  // the stored width itself: the first field, the default width plus the drag (twips = px * 15), in the front-end's link row
  const props = JSON.parse(inFile<{ props: string }>(fe, `SELECT props FROM bc_links WHERE name = 'Clients'`)[0]!.props);
  const [first] = Object.values(props.sheet.widths) as number[];
  expect(Math.abs(first! - (colLeft(1) - colLeft(0) + MORE) * 15)).toBeLessThanOrEqual(3 * 15);
});
