import { mkdtempSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig } from '@playwright/test';

// Every temporary folder of a run (seeded bases, user data, exports, the apps' own) goes under one folder, removed by
// global-teardown.ts. Workers reload this file: they inherit the variables, so they reuse the runner's folder.
if (!process.env.BASECRAFT_E2E_TMP) {
  // realpath: Windows runners' TEMP is 8.3 (RUNNER~1); the specs compare the app's paths with realpathSync.native
  const dir = realpathSync.native(mkdtempSync(join(tmpdir(), 'basecraft-run-')));
  process.env.BASECRAFT_E2E_TMP = process.env.TEMP = process.env.TMP = process.env.TMPDIR = dir;
}

// On CI (GitHub sets CI=true) a test that fails once is run once more: the slow shared runners make one of the ~1,200
// tests stall now and then; a test that passes on the second try is listed as « flaky » in the report instead of failing
// the run. Locally there is no retry, so a flaky test stays visible. On CI the « github » reporter writes each flaky test
// as an error annotation, with its failed try, on the run's summary page (and the PR's files): a retry hides nothing.
// « dot » keeps the log as it was (Playwright's default on CI).
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30000,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['dot'], ['github']] : 'list',
  globalTeardown: './tests/e2e/global-teardown.ts',
});
