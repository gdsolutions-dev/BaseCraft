import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { createTable } from '../../src/main/db/schema';
import type { DesignDoc } from '../../src/shared/design/model';
import { clients } from '../../src/shared/test-fixtures';
import { launchApp, seedBase, seedForm } from './helpers';

// The font lists of the Format tab and the Property Sheet: theme fonts, bundled fonts under their heading, then the computer's fonts.
// Pictures go to BASECRAFT_E2E_PICTURES (a folder of the scratchpad), the opening time is printed.
const fiche: DesignDoc = { formatVersion: '1.0', recordSource: { kind: 'table', name: 'Clients' }, props: { Width: 9072 }, sections: [
  { kind: 'formHeader', height: 0, props: { Visible: false }, controls: [] },
  { kind: 'detail', height: 4536, props: {}, controls: [{ kind: 'textBox', name: 'Nom', left: 1701, top: 0, width: 2268, height: 340, props: { ControlSource: 'Nom' } }] },
  { kind: 'formFooter', height: 0, props: { Visible: false }, controls: [] }] };

for (const doubled of [false, true]) test(`font lists: order, headings, typing by the beginning, an installed font chosen${doubled ? ' (the computer list doubled: 500 families and more)' : ''}`, async () => {
  test.setTimeout(120000);
  const pics = process.env.BASECRAFT_E2E_PICTURES;
  if (pics) mkdirSync(pics, { recursive: true });
  const base = seedBase('polices-listes', (db) => { createTable(db, clients); seedForm(db, 'Fiche', fiche); });
  const { app, page } = await launchApp({ args: [base], env: { BASECRAFT_REGION: 'fr-FR' } });
  try {
    if (doubled) await page.evaluate(() => {   // the families again under other names, up to 600: a computer with a very full font folder (a CI machine has 30 to 200)
      type Face = { family: string; style: string; postscriptName: string; blob(): Promise<Blob> };
      const w = window as unknown as { queryLocalFonts: () => Promise<Face[]> };
      const read = w.queryLocalFonts;
      w.queryLocalFonts = async () => {
        const l = await read(), copies = Math.ceil(600 / Math.max(1, new Set(l.map((f) => f.family)).size));
        return [...l, ...Array.from({ length: copies - 1 }, (_, k) => l.map((f) => ({ family: `${f.family} Twin${k + 1}`, style: f.style, postscriptName: `${f.postscriptName}Twin${k + 1}`, blob: () => f.blob() }))).flat()];
      };
    });
    await page.getByTestId('nav-item-form-Fiche').click({ button: 'right' });
    await page.getByTestId('nav-menu-design').click();
    await page.getByTestId('ctl-Nom').click();
    await page.getByTestId('ribbon-tab-format').click();
    await page.getByTestId('cmd-font-toggle').click();   // first open: the installed fonts are read now
    await expect(page.getByTestId('cmd-font-list')).toBeVisible();
    await expect(page.getByTestId('cmd-font-list').locator('.cbx-head')).toHaveCount(3, { timeout: 30000 });   // the background read has ended
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('cmd-font-list')).toHaveCount(0);
    // Time from the click to the list painted. The same open of the font size list (a dozen entries) is the machine's own speed:
    // a slow CI runner takes 350 ms for the font list, so it must not take much longer than that small one.
    const opening = (id: string) => page.evaluate((id) => new Promise<number>((resolve) => {
      const t0 = performance.now();
      const done = () => requestAnimationFrame(() => requestAnimationFrame(() => resolve(performance.now() - t0)));
      const mo = new MutationObserver(() => { if (document.querySelector(`[data-testid="${id}-list"]`)) { mo.disconnect(); done(); } });
      mo.observe(document.body, { childList: true, subtree: true });
      (document.querySelector(`[data-testid="${id}-toggle"]`) as HTMLElement).click();
    }), id);
    // The least of three openings each, taken one after the other: one slow sample (CI saw 372 ms once, 22 ms in the other runs) is the runner's
    // load, a list that is really slow is slow every time.
    const times = { 'cmd-fontSize': [] as number[], 'cmd-font': [] as number[] };
    for (let i = 0; i < 3; i++) for (const id of ['cmd-fontSize', 'cmd-font'] as const) {
      times[id].push(await opening(id));
      await page.keyboard.press('Escape');
      await expect(page.getByTestId(`${id}-list`)).toHaveCount(0);
    }
    const small = Math.min(...times['cmd-fontSize']), inPage = Math.min(...times['cmd-font']);
    console.log(`FONT-LIST-OPEN-MS ${doubled ? 'doubled ' : ''}${Math.round(inPage)} (size list ${Math.round(small)}; all ${times['cmd-font'].map(Math.round)} / ${times['cmd-fontSize'].map(Math.round)})`);
    await page.getByTestId('cmd-font-toggle').click();   // the list is read below
    await expect(page.getByTestId('cmd-font-list')).toBeVisible();
    expect(inPage).toBeLessThan(Math.max(250, small * 3 + 100));
    const list = page.getByTestId('cmd-font-list');
    await list.waitFor();
    const heads = await list.locator('.cbx-head').allTextContents();
    expect(heads).toEqual(['Polices du thème', 'Identiques sur tous les ordinateurs', 'Polices de cet ordinateur']);
    const labels = await list.locator('.cbx-opt').allTextContents();
    console.log(`FONT-LIST-COUNT ${labels.length}`);
    if (doubled) expect(labels.length).toBeGreaterThan(500);
    expect(labels).toContain('Liberation Sans');
    if (pics) await page.screenshot({ path: join(pics, 'format-tab-fonts.png') });
    // an installed font of this machine (Segoe UI on Windows, not on Linux): typing its beginning lists it first, Enter chooses it
    const own = await page.evaluate(async () => (await (window as unknown as { queryLocalFonts: () => Promise<{ family: string }[]> }).queryLocalFonts())
      .map((f) => f.family).filter((n) => /^[A-Z][a-z]+( [A-Z][a-z]+)*$/.test(n) && n.length > 6 && !n.includes('Twin')).sort()[0] ?? '');
    expect(own, 'the machine has a font with a plain name').not.toBe('');
    const start = own.slice(0, 4);
    await page.getByTestId('cmd-font').fill(start);
    await expect(list.locator('.cbx-opt').first()).toHaveText(new RegExp(`^${start}`));
    await page.getByTestId('cmd-font').fill(own);
    await page.getByTestId('cmd-font').press('Enter');
    await expect(page.getByTestId('prop-FontName')).toHaveValue(own);
    await page.getByTestId('prop-FontName-toggle').click();
    await expect(page.getByTestId('prop-FontName-list')).toBeVisible();
    if (pics) await page.screenshot({ path: join(pics, 'property-sheet-fonts.png') });
  } finally { await app.close(); }
});
