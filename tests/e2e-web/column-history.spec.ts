import { chromium, expect, test } from '@playwright/test';
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// A published report that prints ColumnHistory (a local table, no database needed): the browser asks the server (domainRun) and the report shows the three versions, oldest first.
let dir: string, proc: ChildProcess, url: string;
test.beforeAll(async () => {
  test.setTimeout(120_000);
  dir = realpathSync.native(mkdtempSync(join(tmpdir(), 'bcweb-hist-')));
  const env: NodeJS.ProcessEnv = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;
  execFileSync(process.execPath, ['scripts/run-ts.mjs', 'tests/e2e-web/make-history-base.ts', dir], { env, stdio: 'inherit' });
  execFileSync(process.execPath, ['out-web/server/main.mjs', 'user', 'add', '--name', 'ana', '--roles', 'staff', '--users', join(dir, 'users.json')], { env: { ...env, BASECRAFT_WEB_AUDIT: join(dir, 'admin.log'), BASECRAFT_WEB_NEW_PASSWORD: 'ana long password' } });
  const log: string[] = [];
  proc = spawn(process.execPath, ['out-web/server/main.mjs', '--base', join(dir, 'hist.basecraftr'), '--port', '0', '--python', 'build/python', '--audit', join(dir, 'audit.log'), '--refresh', '300', '--auth', 'app', '--users', join(dir, 'users.json')],
    { env: { ...env, BASECRAFT_WEB_DB_USER: 'x', BASECRAFT_WEB_DB_PASSWORD: 'x' } });
  url = await new Promise<string>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`the server did not start: ${log.join('')}`)), 30000);
    proc.stdout!.on('data', (d: Buffer) => { log.push(String(d)); const m = /http:\/\/[^\s/]+:\d+\//.exec(String(d)); if (m) { clearTimeout(t); resolve(m[0]); } });
    proc.stderr!.on('data', (d: Buffer) => log.push(String(d)));
    proc.on('exit', (code) => reject(new Error(`the server ended (${code}): ${log.join('')}`)));
  });
});
test.afterAll(async () => { proc?.kill(); rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); });

test('a published report prints the versions of an Append Only field with ColumnHistory', async () => {
  test.setTimeout(120_000);
  const browser = await chromium.launch();
  try {
    const page = await (await browser.newContext({ locale: 'en-US', viewport: { width: 1280, height: 900 } })).newPage();
    await page.goto(`${url}login`);
    await page.fill('#u', 'ana'); await page.fill('#p', 'ana long password');
    await page.click('#b');
    await expect(page.getByTestId('nav-item-report-R_Notes')).toBeVisible({ timeout: 30000 });
    await page.getByTestId('nav-item-report-R_Notes').click({ button: 'right' });
    await page.getByTestId('nav-menu-printPreview').click();
    const doc = page.locator('.doc:not([hidden])');
    await expect(doc.getByTestId('preview-page-of')).toHaveText(/^Page 1 of \d+$/, { timeout: 30000 });
    await expect(doc).toContainText('|END', { timeout: 30000 });
    const text = ((await doc.textContent()) ?? '').replace(/\s+/g, ' ');
    const lines = [...text.matchAll(/\[Version: [^\]]+\] (first|second|third)/g)].map((m) => m[1]);
    expect(lines).toEqual(['first', 'second', 'third']);   // oldest first
    expect(text).not.toContain('#Error');
  } finally { await browser.close(); }
});
