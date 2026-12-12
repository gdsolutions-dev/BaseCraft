// Navigation Pane: an object dragged onto a group of a custom category joins it, group to group moves it, onto Unassigned Objects leaves its group.
import { test, expect } from '@playwright/test';
import { createTable } from '../../src/main/db/schema';
import { updateOptions } from '../../src/main/db/file-format';
import { clients, f, t } from '../../src/shared/test-fixtures';
import { launchApp, seedBase } from './helpers';

const FR = { BASECRAFT_REGION: 'fr-FR' };
const seed = (name: string) => seedBase(name, (db) => {
  createTable(db, clients); createTable(db, t('Produits', [f('Nom', 'shortText')]));
  updateOptions(db, (o) => { o.navigation = { category: 'c1', categories: [{ id: 'c1', name: 'Mes groupes', groups: [{ id: 'ga', name: 'Alpha', items: [] }, { id: 'gb', name: 'Beta', items: [] }] }] }; });
});

test('drag into a group, from group to group, back to Unassigned Objects; kept after reopening', async () => {
  test.setTimeout(120000);
  const base = seed('nav-glisser-groupes');
  let { app, page, userDataDir } = await launchApp({ args: [base], env: FR });
  const inGroup = (g: string, n: string) => page.getByTestId(`nav-group-${g}`).getByTestId(`nav-item-${n}`);
  try {
    await expect(page.getByTestId('nav-group-unassigned').getByTestId('nav-item-Clients')).toBeVisible();
    await page.getByTestId('nav-item-Clients').dragTo(page.getByTestId('nav-group-ga').locator('summary'));
    await expect(inGroup('ga', 'Clients')).toBeVisible();
    await expect(page.getByTestId('nav-group-unassigned').getByTestId('nav-item-Clients')).toHaveCount(0);
    await inGroup('ga', 'Clients').dragTo(page.getByTestId('nav-group-gb').locator('summary'));
    await expect(inGroup('gb', 'Clients')).toBeVisible();
    await expect(inGroup('ga', 'Clients')).toHaveCount(0);
    await page.getByTestId('nav-item-Produits').dragTo(page.getByTestId('nav-group-ga').locator('summary'));
    await expect(inGroup('ga', 'Produits')).toBeVisible();
    await inGroup('gb', 'Clients').dragTo(page.getByTestId('nav-group-unassigned').locator('summary'));
    await expect(page.getByTestId('nav-group-unassigned').getByTestId('nav-item-Clients')).toBeVisible();
    await expect(inGroup('gb', 'Clients')).toHaveCount(0);
    // reopened: the groups are as left
    await app.close();
    ({ app, page } = await launchApp({ args: [base], env: FR, userDataDir }));
    await expect(inGroup('ga', 'Produits')).toBeVisible();
    await expect(page.getByTestId('nav-group-unassigned').getByTestId('nav-item-Clients')).toBeVisible();
    await expect(page.getByTestId('nav-group-gb').getByTestId('nav-item-Clients')).toHaveCount(0);
  } finally {
    await app.close();
  }
});

test('read-only base: the drop is refused, nothing moves', async () => {
  test.setTimeout(120000);
  const base = seed('nav-glisser-lecture');
  const a = await launchApp({ args: [base], env: FR });
  const b = await launchApp({ args: [base], env: FR });
  try {
    const p = b.page;
    await expect(p.getByTestId('banner-readonly')).toBeVisible();
    await p.getByTestId('nav-item-Clients').dragTo(p.getByTestId('nav-group-ga').locator('summary'));
    await expect(p.getByTestId('nav-group-ga').getByTestId('nav-item-Clients')).toHaveCount(0);
    await expect(p.getByTestId('nav-group-unassigned').getByTestId('nav-item-Clients')).toBeVisible();
  } finally {
    await b.app.close();
    await a.app.close();
  }
});
