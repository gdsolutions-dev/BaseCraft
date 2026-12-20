// Starts the packaged application (electron-builder's unpacked folder) and checks what only packaging can break: it opens a base with no
// node_modules beside it, its resources are there, and it serves the base over HTTPS from its own web client.
//   node scripts/run-ts.mjs scripts/packaged-smoke.ts [path of the executable]     (Linux without a display: under xvfb-run)
// It also runs Python (the Immediate window), prints a report to a PDF (Windows: the save dialog is answered through UI Automation) and checks that
// ELECTRON_RUN_AS_NODE no longer turns the executable into Node (the Electron fuses, package.json « electronFuses »).
// The application is started as a user starts it and its window is read through Chromium's debugging port, once it is there. Not with Playwright's
// electron.launch: it holds back an application run from its sources, not a packaged one, and attaching while the window is being made it can
// wait for ever beside an application that is open and ready (21 of 60 starts on macOS, seen on the screen; 3 of 3 on GitHub's Windows).
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import https from 'node:https';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import WebSocket from 'ws';
import { createBaseFile, openBaseFile } from '../src/main/db/file-format';
import { createTable } from '../src/main/db/schema';
import { saveStartupOptions } from '../src/main/db/startup';
import { DEFAULT_STARTUP } from '../src/shared/startup';
import { saveWebApp } from '../src/main/db/web-app';
import { f, t } from '../src/shared/test-fixtures';
import { emptyWebApp } from '../src/shared/web-app';

const PLACES = ['dist/win-unpacked/BaseCraft.exe', 'dist/linux-unpacked/basecraft', 'dist/mac-arm64/BaseCraft.app/Contents/MacOS/BaseCraft'];
const RESOURCES = ['app.asar', 'web-client/index.html', 'python/pyodide.mjs', 'licenses.json', 'access-export.ps1', 'access-build.ps1', 'odbc.ps1', 'spellcheck.ps1'];
const WINDOW_MS = 90_000;
// Answers the application's own Save dialog (process SMOKE_PID) with SMOKE_PATH: the File name box (control 1001, class Edit) is given the text
// character by character (WM_CHAR) and the dialog is told OK by WM_COMMAND. Not WM_SETTEXT: the box shows the text but is not marked as edited, and
// on GitHub's Windows Server the dialog answered OK without the file being where the box said. No keystroke and no focus, so nothing can land in the window the person at the machine
// is using. Not UI Automation's Value and Invoke: from Windows PowerShell the dialog's Win32 controls come without them. Exit 3: no dialog came.
const ANSWER_SAVE_DIALOG = `
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
Add-Type -Namespace Smoke -Name User32 -MemberDefinition '[DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr SendMessage(IntPtr h, int m, IntPtr w, System.Text.StringBuilder l); [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr SendMessage(IntPtr h, int m, IntPtr w, IntPtr l); [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, int m, IntPtr w, IntPtr l);'
$A = [System.Windows.Automation.AutomationElement]; $P = [System.Windows.Automation.PropertyCondition]; $S = [System.Windows.Automation.TreeScope]
$mine = New-Object $P($A::ProcessIdProperty, [int]$env:SMOKE_PID)
$isDialog = New-Object $P($A::ClassNameProperty, '#32770')
$fileName = New-Object System.Windows.Automation.AndCondition((New-Object $P($A::AutomationIdProperty, '1001')), (New-Object $P($A::ClassNameProperty, 'Edit')))
$end = (Get-Date).AddSeconds(40)
while ((Get-Date) -lt $end) {
  foreach ($w in $A::RootElement.FindAll($S::Children, $mine)) {
    $d = if ($w.Current.ClassName -eq '#32770') { $w } else { $w.FindFirst($S::Descendants, $isDialog) }
    if (-not $d) { continue }
    $box = $d.FindFirst($S::Descendants, $fileName)
    if (-not $box) { continue }
    # A dialog still being made puts its own default name back over ours (a slow machine): OK only once the name has held for a second.
    $h = [IntPtr]$box.Current.NativeWindowHandle; $held = 0
    while ($held -lt 4 -and (Get-Date) -lt $end) {
      $now = New-Object System.Text.StringBuilder 1024
      [void][Smoke.User32]::SendMessage($h, 0x000D, [IntPtr]1024, $now)
      if ($now.ToString() -ceq $env:SMOKE_PATH) { $held++ } else { Write-Output "name box: $now"; $held = 0
        [void][Smoke.User32]::SendMessage($h, 0x00B1, [IntPtr]::Zero, [IntPtr](-1)) # EM_SETSEL: all of it, replaced by the first character
        foreach ($c in $env:SMOKE_PATH.ToCharArray()) { [void][Smoke.User32]::SendMessage($h, 0x0102, [IntPtr][int]$c, [IntPtr]::Zero) }
      }
      Start-Sleep -Milliseconds 250
    }
    if ($held -lt 4) { throw 'the File name box does not keep the name' }
    if (-not [Smoke.User32]::PostMessage([IntPtr]$d.Current.NativeWindowHandle, 0x0111, [IntPtr]1, [IntPtr]::Zero)) { throw 'WM_COMMAND IDOK not posted' }
    exit 0
  }
  Start-Sleep -Milliseconds 300
}
Write-Output 'no Save dialog of the application came up'; exit 3`;
const get = (url: string) => new Promise<{ status: number; body: string }>((ok, no) => {
  https.get(url, { rejectUnauthorized: false }, (r) => { let body = ''; r.on('data', (d) => { body += d; }); r.on('end', () => ok({ status: r.statusCode ?? 0, body })); }).on('error', no);
});

/** The answer of the page at `ws` to a debugging command. */
function command(ws: string, method: string, params: object, label = method): Promise<{ result: { value?: unknown }; exceptionDetails?: { exception?: { description?: string }; text: string } }> {
  return new Promise((ok, no) => {
    const s = new WebSocket(ws);
    const end = setTimeout(() => { s.terminate(); no(new Error(`the window does not answer: ${label.slice(0, 60)}`)); }, 30_000);
    s.on('error', (e) => { clearTimeout(end); no(e); });
    s.on('open', () => s.send(JSON.stringify({ id: 1, method, params })));
    s.on('message', (m) => {
      const r = JSON.parse(String(m)) as { id?: number; result?: never };
      if (r.id !== 1) return;
      clearTimeout(end);
      s.close();
      ok(r.result ?? ({ result: {} } as never));
    });
  });
}

/** The value of `expression` (a promise is awaited) in the page at `ws`. */
async function evaluate(ws: string, expression: string): Promise<unknown> {
  const r = await command(ws, 'Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, expression);
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
  return r.result.value;
}
const key = (ws: string, type: 'keyDown' | 'keyUp', k: string, code: string, vk: number, modifiers = 0) =>
  command(ws, 'Input.dispatchKeyEvent', { type, key: k, code, windowsVirtualKeyCode: vk, modifiers });

/** Ends `p` and the processes it started, and waits for its end (Windows: a process left behind keeps the data folder locked). */
async function end(p: ChildProcess): Promise<void> {
  if (p.exitCode !== null || p.signalCode !== null) return;
  const gone = new Promise((ok) => { p.once('exit', ok); });
  if (process.platform === 'win32') { const r = spawnSync('taskkill', ['/PID', String(p.pid), '/T', '/F'], { encoding: 'utf8' }); if (r.status) console.error(`taskkill: ${r.stdout}${r.stderr}`); } else p.kill();
  await Promise.race([gone, sleep(10_000, undefined, { ref: false })]);
}

export default async function smoke([given]: string[]): Promise<number> {
  const exe = given ?? PLACES.find((p) => existsSync(p));
  if (!exe || !existsSync(exe)) { console.error('no packaged application found'); return 2; }
  const dir = mkdtempSync(join(tmpdir(), 'basecraft-packaged-'));
  const base = join(dir, 'smoke.basecraft');
  createBaseFile(base, '0.0.0');
  const db = openBaseFile(base, 'write', '0.0.0').db;
  createTable(db, t('Items', [f('Name', 'shortText')]));
  saveStartupOptions(db, { ...DEFAULT_STARTUP, specialKeys: true }); // Ctrl+G opens the Immediate window
  saveWebApp(db, { ...emptyWebApp(), title: 'Smoke', tables: [{ name: 'Items', read: ['*'], insert: [], update: [], delete: [] }] });
  db.close();
  const env: NodeJS.ProcessEnv = { ...process.env, BASECRAFT_USER_DATA: join(dir, 'user') };
  delete env.ELECTRON_RUN_AS_NODE; // set by VS Code: the executable would start as plain Node
  const app = spawn(resolve(exe), [...(process.platform === 'linux' ? ['--no-sandbox'] : []), '--remote-debugging-port=0', base], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '', ended: string | undefined;
  for (const s of [app.stdout, app.stderr]) s.on('data', (d) => { out += d; });
  app.on('error', (e) => { ended = e.message; });
  app.on('exit', (code, signal) => { ended ??= `it ended (${code ?? signal})`; });
  try {
    let page: string | undefined, seen = 'no window';
    for (const until = Date.now() + WINDOW_MS; !page;) {
      if (ended) throw new Error(ended);
      if (Date.now() > until) throw new Error(`the base is not shown after ${WINDOW_MS / 1000} s: ${seen}`);
      await sleep(300);
      const port = /DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/.exec(out)?.[1];
      if (!port) continue;
      const list = await fetch(`http://127.0.0.1:${port}/json/list`).then((r) => r.json() as Promise<{ type: string; url: string; title: string; webSocketDebuggerUrl: string }[]>).catch(() => []);
      for (const p of list.filter((x) => x.type === 'page')) {
        seen = `${p.title} ${p.url}`;
        if (await evaluate(p.webSocketDebuggerUrl, `!!document.querySelector('[data-testid="nav-item-Items"]')`).catch(() => false)) page = p.webSocketDebuggerUrl;
      }
    }
    const version = /BaseCraft\/(\S+)/i.exec(String(await evaluate(page, 'navigator.userAgent')))?.[1];
    console.log(`ok   ${exe} ${version} opens a base`);
    const resources = process.platform === 'darwin' ? join(dirname(exe), '../Resources') : join(dirname(exe), 'resources');
    const missing = RESOURCES.filter((x) => !existsSync(join(resources, x)));
    if (missing.length) throw new Error(`missing from the package: ${missing.join(', ')}`);
    console.log('ok   its resources are there');
    const st = await evaluate(page, `basecraft.serve.account('add', 'ana', 'ana long password', []).then(() => basecraft.serve.start(0, 'local'))`) as { urls?: string[] };
    const url = st.urls?.[0];
    if (!url) throw new Error(`serving did not start: ${JSON.stringify(st)}`);
    const [health, login] = [await get(`${url}healthz`), await get(`${url}login`)];
    if (health.status !== 200 || login.status !== 200 || !/<form|<html/i.test(login.body)) throw new Error(`served page: healthz ${health.status}, login ${login.status}`);
    console.log(`ok   it serves the base at ${url}`);
    // Python: the Immediate window (Ctrl+G) runs 6 * 7 in Pyodide, loaded from the package's resources
    await key(page, 'keyDown', 'g', 'KeyG', 71, 2);
    await key(page, 'keyUp', 'g', 'KeyG', 71, 2);
    await evaluate(page, `new Promise((ok) => { const w = () => { const i = document.querySelector('[data-testid="immediate-input"]'); if (i && !i.disabled) { i.focus(); ok(true); } else setTimeout(w, 200); }; w(); })`);
    await command(page, 'Input.insertText', { text: '?6*7' });
    await key(page, 'keyDown', 'Enter', 'Enter', 13);
    await key(page, 'keyUp', 'Enter', 'Enter', 13);
    for (let i = 0; ; i++) {
      if (await evaluate(page, `[...document.querySelectorAll('[data-testid="immediate-log"] .immediate-line')].some((l) => l.textContent.trim() === '42')`) === true) break;
      if (i > 400) throw new Error('Python did not answer 6*7 within 2 minutes');
      await sleep(300);
    }
    console.log('ok   it runs Python');
    // PDF: the report is rendered by the application and written where the save dialog is told to (Windows: the dialog is answered through UI Automation)
    if (process.platform === 'win32') {
      const pdf = join(dir, 'report.pdf');
      await evaluate(page, `window.__pdf = basecraft.reports.exportPdf({ html: '<!doctype html><html><body><p>smoke</p></body></html>', name: 'smoke', landscape: false }), true`);
      const typed = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ANSWER_SAVE_DIALOG], { timeout: 60_000, encoding: 'utf8', env: { ...process.env, SMOKE_PID: String(app.pid), SMOKE_PATH: pdf } });
      if (typed.status !== 0) throw new Error(`the save dialog was not answered: ${typed.stdout}${typed.stderr}`);
      const saved = await evaluate(page, 'window.__pdf');
      const head = existsSync(pdf) ? readFileSync(pdf).subarray(0, 4).toString() : 'no file';
      if (saved !== 'saved' || head !== '%PDF') throw new Error(`no PDF written (${String(saved)}, ${head} at ${pdf}; ${typed.stdout.trim()}; under the name offered, in Documents: ${existsSync(join(homedir(), 'Documents', 'smoke.pdf'))})`);
      console.log('ok   it prints a report to a PDF');
    }
    // the Electron fuses: ELECTRON_RUN_AS_NODE does not make the executable a Node (it would run the script and print)
    const asNode = spawn(resolve(exe), ['-e', 'console.log("RAN-AS-NODE")'], { env: { ...env, BASECRAFT_USER_DATA: join(dir, 'user-node'), ELECTRON_RUN_AS_NODE: '1' }, stdio: ['ignore', 'pipe', 'pipe'] });
    let nodeOut = '';
    for (const s of [asNode.stdout, asNode.stderr]) s.on('data', (d) => { nodeOut += d; });
    await sleep(8000);
    await end(asNode);
    if (nodeOut.includes('RAN-AS-NODE')) throw new Error('ELECTRON_RUN_AS_NODE still gives Node');
    console.log('ok   ELECTRON_RUN_AS_NODE does not give Node');
    return 0;
  } catch (e) {
    console.error(`FAILED ${(e as Error).message}\n${out.slice(-4000)}`);
    if (process.platform === 'darwin') { // what is on the screen (kept by the CI)
      mkdirSync('test-results', { recursive: true });
      spawnSync('screencapture', ['-x', 'test-results/packaged-screen.png'], { timeout: 10_000 });
    }
    return 1;
  } finally {
    await end(app);
    // Windows frees the files of an ended process a little later: tried again; a folder left in the temporary folder is no failure of the package
    for (let i = 0; existsSync(dir); i++) {
      try { rmSync(dir, { recursive: true, force: true }); } catch (e) { if (i >= 20) { console.error(`left behind: ${dir} (${(e as Error).message})`); break; } await sleep(500); }
    }
  }
}
