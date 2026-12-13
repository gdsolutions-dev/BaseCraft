// Form styling: a Corner Radius clips a rectangle, the nine font weights reach the page (Light 300, Extra Bold 800) and a bundled font
// (Geist) is drawn from its own file, whatever the weight.
import { test, expect, type Page } from '@playwright/test';
import type { DesignDoc } from '../../src/shared/design/model';
import { launchApp, seedBase, seedForm } from './helpers';

const FR = { BASECRAFT_REGION: 'fr-FR' };
const form: DesignDoc = {
  formatVersion: '1.0', recordSource: null, props: { Width: 9000 },
  sections: [{ kind: 'detail', height: 2400, props: {}, controls: [
    { kind: 'rectangle', name: 'Round', left: 200, top: 200, width: 2400, height: 600, props: { BackStyle: 'normal', BackColor: '#112233', CornerRadius: 300 } },
    { kind: 'rectangle', name: 'Square', left: 200, top: 900, width: 2400, height: 600, props: { BackStyle: 'normal', BackColor: '#112233' } },
    { kind: 'label', name: 'Light', left: 3000, top: 200, width: 3000, height: 400, props: { Caption: 'Light', FontName: 'Geist', FontWeight: 'light', FontSize: 14 } },
    { kind: 'label', name: 'Heavy', left: 3000, top: 700, width: 3000, height: 400, props: { Caption: 'Extra Bold', FontName: 'Geist', FontWeight: 'extra-bold', FontSize: 14 } },
    { kind: 'label', name: 'Plain', left: 3000, top: 1200, width: 3000, height: 400, props: { Caption: 'Plain', FontWeight: 'bold', FontSize: 14 } },
  ] }],
};
const css = (page: Page, id: string, ...names: string[]) => page.locator(`[data-testid="${id}"]:visible`).evaluate((e, n) => { const s = getComputedStyle(e); return n.map((x) => s.getPropertyValue(x)); }, names);

test('Corner Radius rounds a rectangle; Light 300 and Extra Bold 800 draw in Geist from its variable file', async () => {
  const base = seedBase('form-styling', (db) => seedForm(db, 'FStyle', form));
  const { app, page } = await launchApp({ args: [base], env: FR });
  try {
    await page.getByTestId('nav-item-form-FStyle').dblclick();
    await expect(page.locator('[data-testid="form-ctl-Round"]:visible')).toBeVisible();
    expect((await css(page, 'form-ctl-Round', 'border-top-left-radius', 'overflow'))).toEqual(['20px', 'hidden']);   // 300 twips = 15 pt = 20 px
    expect((await css(page, 'form-ctl-Square', 'border-top-left-radius'))[0]).toBe('0px');
    const [lf, lw] = await css(page, 'form-ctl-Light', 'font-family', 'font-weight');
    const [hf, hw] = await css(page, 'form-ctl-Heavy', 'font-family', 'font-weight');
    expect([lw, hw]).toEqual(['300', '800']);
    expect(lf).toContain('BC Geist'); expect(hf).toContain('BC Geist');
    expect((await css(page, 'form-ctl-Plain', 'font-weight'))[0]).toBe('700');
    // the file is fetched and used: Geist's face loads at both weights (a missing file rejects the load)
    const loaded = await page.evaluate(async () => (await Promise.all(['300 14px "BC Geist"', '800 14px "BC Geist"'].map((f) => document.fonts.load(f)))).map((r) => r.length));
    expect(loaded).toEqual([1, 1]);
    expect(await page.evaluate(() => document.fonts.check('300 14px "BC Geist"') && document.fonts.check('800 14px "BC Geist"'))).toBe(true);
  } finally {
    await app.close();
  }
});
