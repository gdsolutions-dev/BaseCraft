// Query performance battery: the same data and queries on BaseCraft (this working tree, plus each `--also <git ref>`) and on the Access
// database engine (ACE, through DAO). A measuring tool, not a test: it reports, it never fails on a slow query.
//
//   npm run bench:battery -- [--also <ref>]... [--only <query id or family>] [--engine basecraft|access] [--limit <seconds>] [--keep] [--split]
//
// Four times per query and engine, in ms, the sequence repeated 3 times, the median reported:
//   first   the first 100 rows, not counted (BaseCraft: pageQuerySource count:false; Access: OpenRecordset dynaset + GetRows(100))
//   count   the total (BaseCraft: pageQuerySource limit:0; Access: MoveLast + RecordCount)
//   middle  100 rows at offset floor(total / 2), after first and count (as a user moving in an opened query)
//   last    the last 100 rows
// A query that has a `sort` in queries.json is measured twice: plain, then as `<id>+sort` with the sort a datasheet applies.
// BaseCraft's write counter moves at each repetition, so each starts with no cached count, as after a write.
//
// --split: the same data and queries on a SPLIT base, as most applications are. BaseCraft: the tables are in a back-end .basecraft, a front-end
// .basecraft links every one of them (addLinks, kind 'basecraft') and holds the saved queries, and each query is paged by Session.pageSource on the
// front-end (the application's own path: the session's QueryConn, dbOf, the links' data versions); each repetition starts with a commit by another
// connection to the back-end (an insert into an unlinked table), as another user's write would move the write sequence. Access: back.accdb holds the tables, the front-end links them (DAO CreateTableDef,
// Connect ";DATABASE=<back>") and holds the saved queries. Reports: query-battery-split.md / .json, so a local run is not overwritten.
//
// Every engine is one long-lived child process: the parent writes one query id per line on its stdin, the child answers one JSON line.
// For each query the parent asks every engine in turn and waits, so all engines measure it within the same minute. No answer within
// the limit (60 s): the child is killed, the query is `timeout`, and a new child starts for the next query.
// A `--also` version is extracted with `git archive <ref> src` into test-results/battery-src/<hash>/ (inside this worktree, so packages
// resolve here) and loaded by the child with dynamic imports; it builds its own .basecraft with its own code.
// Results: test-results/query-battery.json and .md (and query-battery-showplan.out when ACE's JETSHOWPLAN is on, see access.ps1).
import { type ChildProcess, spawn, spawnSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { accessSchema, csv, generate, schemaIni } from './data';
import list from './queries.json';

const ROOT = fileURLToPath(new URL('../../..', import.meta.url)).replace(/[\\/]$/, '');
const HERE = join(ROOT, 'tests/bench/battery');
const QUERIES = join(HERE, 'queries.json');
type Q = { id: string; family: string; sql: string; sort?: { field: string; dir: 'asc' | 'desc' } };
const queries = list.queries as Q[];
const REPS = 3;
const median = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const flag = (a: string[], k: string) => { const i = a.indexOf(k); return i < 0 ? undefined : a[i + 1]; };
const reply = (o: object) => process.stdout.write(JSON.stringify(o) + '\n');
const msg = (e: unknown) => String((e as Error)?.message ?? e).replace(/\s+/g, ' ').slice(0, 300);
/** The items of a run: a query id, then `<id>+sort` when it has a sort. */
const items = (only?: string) => queries.filter((q) => !only || q.id === only || q.family === only).flatMap((q) => (q.sort ? [q.id, `${q.id}+sort`] : [q.id]));
const resolveItem = (item: string) => { const q = queries.find((x) => x.id === item.replace(/\+sort$/, ''))!; return { sql: q.sql, sort: item.endsWith('+sort') ? q.sort : undefined }; };

// ---------------------------------------------------------------------------------------------------------------- BaseCraft child
async function childBaseCraft(a: string[]): Promise<number> {
  const src = (flag(a, '--src') ?? ROOT).replace(/\\/g, '/'), file = flag(a, '--file')!, limit = Number(flag(a, '--limit')) * 1000;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const load = (p: string): Promise<any> => import(/* @vite-ignore */ `/@fs/${src}/src/${p}.ts`);
  try {
    const split = a.includes('--split'), front = file.replace(/\.basecraft$/, '-front.basecraft');
    const [ff, schema, source, objects, locale, fx, links, sess] = await Promise.all(['main/db/file-format', 'main/db/schema', 'main/query/source', 'main/db/objects', 'shared/locale-format', 'shared/test-fixtures', 'main/links/store', 'main/session'].map(load));
    if (!existsSync(file)) {
      ff.createBaseFile(file, '0.0.0');
      const { db } = ff.openBaseFile(file, 'write', '0.0.0');
      const tables = generate();
      for (const t of tables) schema.createTable(db, fx.t(t.name, t.cols.map((c) => fx.f(c.name, c.type, { ...(c.numberSize && { numberSize: c.numberSize }), ...(c.size && { size: c.size }), ...(c.indexed && { indexed: c.indexed }) }))));
      db.exec('BEGIN');
      for (const t of tables) {
        const ins = db.prepare(`INSERT INTO "${t.name}" (${t.cols.map((c) => `"${c.name}"`).join(', ')}) VALUES (${t.cols.map(() => '?').join(', ')})`);
        const dates = t.cols.map((c) => c.type === 'dateTime');
        for (const r of t.rows) ins.run(...r.map((v, i) => (dates[i] ? `${v} 00:00:00` : v)));
      }
      db.exec('COMMIT');
      const saveQueries = (d: typeof db) => { for (const s of list.saved) { const r = objects.saveObject(d, 'query', s.name, { formatVersion: '1.0', sql: s.sql }, null); if (!r.ok) throw new Error(`saved query ${s.name}: ${r.reason}`); } };
      if (!split) saveQueries(db);
      for (const t of tables) { const n = Number(db.prepare(`SELECT count(*) AS n FROM "${t.name}"`).get().n); if (n !== t.rows.length) throw new Error(`${t.name}: ${n} rows, expected ${t.rows.length}`); }
      db.close();
      if (split) { // the front-end: a link to every table of the back-end, and the saved queries
        ff.createBaseFile(front, '0.0.0');
        const f = ff.openBaseFile(front, 'write', '0.0.0').db;
        links.addLinks(f, front, 'basecraft', file, tables.map((t) => t.name));
        saveQueries(f);
        f.close();
      }
    }
    // split: the session over the front-end pages every query; the back-end is written between repetitions by another connection
    const probe = { platform: 'win32', env: {}, homedir: 'C:/home', windowsDriveType: () => 3 };
    const session = split ? sess.Session.open(front, { appVersion: '0.0.0', region: 'en-US', probe }) : undefined, back = split ? new DatabaseSync(file) : undefined;
    back?.exec('CREATE TABLE IF NOT EXISTS bench_tick (n INTEGER)'); // an unlinked table of the back-end: a real commit moves its data version (an UPDATE that changes nothing commits nothing)
    const { db } = ff.openBaseFile(split ? front : file, 'readOnly', '0.0.0');
    let seq = 0;
    const ctx = { info: locale.localeInfo('en-US'), writeSeq: () => seq };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const page = (ref: object, req: any) => (session ? session.pageSource(ref, req) : Promise.resolve(source.pageQuerySource(db, ref, req, ctx)));
    if (session) await session.pageSource({ kind: 'table', name: 'Products' }, { offset: 0, limit: 1 }); // opens the link before the first measure
    reply({ ready: true });
    const rl = createInterface({ input: process.stdin });
    for await (const line of rl) {
      const item = line.trim();
      if (!item || item === 'quit') break;
      try {
        const { sql, sort } = resolveItem(item), ref = { kind: 'sql', sql }, s = sort ? { sort: [sort] } : {};
        const t = { first: [] as number[], count: [] as number[], middle: [] as number[], last: [] as number[] };
        let rows = 0;
        for (let rep = 0; rep < REPS; rep++) {
          seq++;
          back?.exec('INSERT INTO bench_tick VALUES (1)');
          const t0 = performance.now();
          const run = async (key: keyof typeof t, req: object) => { const c = performance.now(); const p = await page(ref, { limit: 100, ...s, ...req }); t[key].push(performance.now() - c); return p; };
          await run('first', { offset: 0, count: false });
          const total: number = (await run('count', { offset: 0, limit: 0 })).total;
          rows = total;
          if (total) { await run('middle', { offset: Math.floor(total / 2), count: false }); await run('last', { offset: Math.max(0, total - 100), count: false }); } else { t.middle.push(0); t.last.push(0); }
          if (performance.now() - t0 > limit / 4) break; // slow query: fewer repetitions, to answer within the limit
        }
        reply({ item, first: median(t.first), count: median(t.count), middle: median(t.middle), last: median(t.last), rows, reps: t.first.length });
      } catch (e) { reply({ item, error: msg(e) }); }
    }
    db.close(); session?.close(); back?.close();
    return 0;
  } catch (e) { reply({ fatal: msg(e) }); return 1; }
}

// ------------------------------------------------------------------------------------------------------------------- supervisor
interface Engine { name: string; spawn: () => ChildProcess; startMs: number; child?: ChildProcess; next?: (ms: number) => Promise<string | null>; dead?: string; info?: Record<string, unknown> }
type Result = { first: number; count: number; middle: number; last: number; rows: number } | { error: string } | { timeout: true };

function lineReader(child: ChildProcess) {
  const q: (string | null)[] = [];
  let wake: (() => void) | undefined;
  createInterface({ input: child.stdout! }).on('line', (l) => { q.push(l); wake?.(); });
  child.on('exit', () => { q.push(null); wake?.(); });
  return (ms: number) => new Promise<string | null>((res) => {
    const t = setTimeout(() => { wake = undefined; res('timeout'); }, ms);
    const take = () => { if (q.length) { clearTimeout(t); wake = undefined; res(q.shift()!); } };
    wake = take; take();
  });
}
/** The next JSON object the engine prints (other lines are noise); 'timeout' or null (process ended) otherwise. */
async function nextJson(e: Engine, ms: number): Promise<Record<string, unknown> | 'timeout' | null> {
  const end = Date.now() + ms;
  for (;;) {
    const l = await e.next!(Math.max(1, end - Date.now()));
    if (l === null || l === 'timeout') return l;
    try { const o = JSON.parse(l); if (o && typeof o === 'object') return o; } catch { /* noise */ }
  }
}
const kill = (e: Engine) => { e.child?.kill(); e.child = undefined; };

/** Asks one engine one item, starting (or restarting) its child; the same function serves every engine. */
async function ask(e: Engine, item: string, limitMs: number): Promise<Result> {
  if (e.dead) return { error: e.dead };
  if (!e.child) {
    e.child = e.spawn(); e.next = lineReader(e.child);
    const r = await nextJson(e, e.startMs);
    if (r === null || r === 'timeout' || r.fatal !== undefined) { e.dead = r === null ? 'engine process ended at start' : r === 'timeout' ? 'engine did not start in time' : String(r.fatal); kill(e); return { error: e.dead }; }
    e.info = r;
  }
  e.child!.stdin!.write(item + '\n');
  const r = await nextJson(e, limitMs);
  if (r === 'timeout') { kill(e); return { timeout: true }; }
  if (r === null) { e.child = undefined; return { error: 'engine process ended' }; }
  return r as unknown as Result;
}

// ----------------------------------------------------------------------------------------------------------------------- report
const git = (...a: string[]) => spawnSync('git', a, { cwd: ROOT, encoding: 'utf8' }).stdout.trim();
const num = (r: Result): r is Extract<Result, { first: number }> => 'first' in r;
const total = (r: Result) => (num(r) ? r.first + r.count + r.middle + r.last : NaN);
const fmt = (n: number) => (n >= 100 ? n.toFixed(0) : n >= 10 ? n.toFixed(1) : n.toFixed(2));
const cell = (r: Result) => (num(r) ? [r.first, r.count, r.middle, r.last].map(fmt).join(' / ') : 'timeout' in r ? 'timeout' : 'error');

function accessUsable(): string | undefined {
  if (process.platform !== 'win32') return 'not on Windows';
  const r = spawnSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', 'try { [void](New-Object -ComObject DAO.DBEngine.120); "ok" } catch { "no" }'], { encoding: 'utf8' });
  return r.stdout.trim() === 'ok' ? undefined : 'DAO.DBEngine.120 is not installed';
}

export default async function main(a: string[]): Promise<number> {
  const keep = a.includes('--keep'), split = a.includes('--split'), mode = split ? '-split' : '', limit = Number(flag(a, '--limit') ?? 60), only = flag(a, '--only'), engineArg = flag(a, '--engine');
  const also = a.flatMap((x, i) => (x === '--also' ? [a[i + 1]] : []));
  if (a.includes('--child')) return childBaseCraft(a);
  const todo = items(only);
  if (!todo.length) { console.error(`no query matches --only ${only}`); return 2; }

  const dir = mkdtempSync(join(tmpdir(), 'basecraft-battery-')), out = join(ROOT, 'test-results');
  const srcRoot = join(out, 'battery-src');
  const engines: Engine[] = [];
  let aceVersion = '', counts = '';
  try {
    mkdirSync(out, { recursive: true });
    const head = git('rev-parse', '--short', 'HEAD'), run = (extra: string[]) => [join(ROOT, 'scripts/run-ts.mjs'), 'tests/bench/battery/run.ts', '--child', 'basecraft', '--queries', QUERIES, '--limit', String(limit), ...(split ? ['--split'] : []), ...extra];
    const bc = (name: string, src: string, n: number): Engine => ({ name, startMs: 20 * 60_000,
      spawn: () => spawn(process.execPath, run(['--src', src, '--file', join(dir, `bc${n}.basecraft`)]), { cwd: ROOT, stdio: ['pipe', 'pipe', 'inherit'] }) });
    if (engineArg !== 'access') {
      engines.push(bc(`${git('rev-parse', '--abbrev-ref', 'HEAD')}@${head}`, ROOT, 0));
      also.forEach((ref, i) => {
        const hash = git('rev-parse', '--short', ref), to = join(srcRoot, hash);
        if (!hash) throw new Error(`unknown git ref ${ref}`);
        mkdirSync(to, { recursive: true });
        const ar = spawnSync('git', ['archive', ref, 'src'], { cwd: ROOT, maxBuffer: 1 << 29 });
        const tar = spawnSync('tar', ['-x'], { cwd: to, input: ar.stdout });
        if (ar.status || tar.status) throw new Error(`cannot extract ${ref}: ${ar.stderr}${tar.stderr}`);
        engines.push(bc(`${ref}@${hash}`, to, i + 1));
      });
    }
    const noAccess = engineArg === 'basecraft' ? 'not asked' : accessUsable();
    if (noAccess) console.log(`Access side skipped: ${noAccess}`);
    const tables = generate();
    counts = tables.map((t) => `${t.name} ${t.rows.length}`).join(', ');
    if (!noAccess) {
      mkdirSync(join(dir, 'csv'));
      for (const t of tables) writeFileSync(join(dir, 'csv', `${t.name}.csv`), csv(t), 'utf8');
      writeFileSync(join(dir, 'csv', 'schema.ini'), schemaIni(tables), 'utf8');
      writeFileSync(join(dir, 'schema.json'), JSON.stringify(accessSchema(tables)));
      engines.push({ name: 'Access', startMs: 30 * 60_000, spawn: () => spawn('powershell', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', join(HERE, 'access.ps1'), '-Dir', dir, '-Queries', QUERIES, '-Limit', String(limit), ...(split ? ['-Split'] : [])], { stdio: ['pipe', 'pipe', 'inherit'] }) });
    }
    tables.length = 0;
    console.log(`Battery: ${todo.length} measures, engines: ${engines.map((e) => e.name).join(', ')} (first build of each base takes a few minutes)`);

    const results = new Map<string, Result[]>();
    for (const item of todo) {
      const rs: Result[] = [];
      for (const e of engines) rs.push(await ask(e, item, limit * 1000));
      results.set(item, rs);
      console.log(`${item.padEnd(24)} ${rs.map(cell).join(' | ')}`);
    }
    aceVersion = String(engines.find((e) => e.name === 'Access')?.info?.ace ?? '');
    for (const e of engines) if (e.child) { e.child.stdin!.write('quit\n'); await new Promise((r) => { e.child!.once('exit', r); setTimeout(() => { kill(e); r(0); }, 15_000); }); }

    // ---- report
    const bcN = engines.filter((e) => e.name !== 'Access').length, ai = engines.findIndex((e) => e.name === 'Access');
    const rows = todo.map((item) => {
      const rs = results.get(item)!, q = queries.find((x) => x.id === item.replace(/\+sort$/, ''))!;
      const counted = rs.filter(num).map((r) => r.rows), differ = new Set(counted).size > 1;
      const ratios = rs.slice(0, bcN).map((r) => (ai >= 0 ? total(r) / total(rs[ai]) : NaN));
      return { item, family: q.family, rs, differ, ratios, rowsText: counted.length ? (differ ? counted.join(' vs ') : String(counted[0])) : '' };
    });
    const names = engines.map((e) => e.name), r2 = (n: number) => (Number.isNaN(n) ? '' : n.toFixed(2));
    const worst = rows.filter((r) => r.ratios.length && !Number.isNaN(r.ratios[0])).sort((x, y) => y.ratios[0] - x.ratios[0]).slice(0, 15);
    const md = [
      `# BaseCraft query battery${split ? ' (split: back-end tables, front-end links and queries)' : ''}`, '',
      '_Timings taken on a PC under load from other test runs are indicative._', '',
      `- Date: ${new Date().toISOString()}`, `- Commit: ${head}`, `- Node: ${process.version}`, `- Access engine (ACE): ${aceVersion || 'not measured'}`,
      `- Rows: ${counts}`, `- Cells: first / count / middle / last, in ms (median of ${REPS}); ratio = BaseCraft total / Access total`, '',
      `| id | family | rows | ${names.join(' | ')} | ${names.slice(0, bcN).map((n) => `ratio ${n}`).join(' | ')} | flag |`,
      `|${'---|'.repeat(4 + names.length + bcN)}`,
      ...rows.map((r) => `| ${r.item} | ${r.family} | ${r.rowsText} | ${r.rs.map(cell).join(' | ')} | ${r.ratios.map(r2).join(' | ')} | ${[r.differ && 'rows differ', r.rs.some((x) => 'timeout' in x) && 'timeout', r.rs.some((x) => 'error' in x) && 'error'].filter(Boolean).join(', ')} |`),
      '', `## 15 worst ratios (${names[0]})`, '', ...worst.map((r) => `- ${r.item}: ${r2(r.ratios[0])}`),
      '', '## Rows differ', '', ...(rows.filter((r) => r.differ).map((r) => `- ${r.item}: ${r.rowsText} (${names.join(' / ')})`)), ...(rows.some((r) => r.differ) ? [] : ['none']),
      '', '## Errors and timeouts', '', ...rows.flatMap((r) => r.rs.flatMap((x, i) => ('error' in x ? [`- ${r.item} on ${names[i]}: error: ${x.error}`] : 'timeout' in x ? [`- ${r.item} on ${names[i]}: timeout (over ${limit} s)`] : []))), '',
    ];
    if (!rows.some((r) => r.rs.some((x) => 'error' in x || 'timeout' in x))) md.splice(md.length - 1, 0, 'none');
    writeFileSync(join(out, `query-battery${mode}.md`), md.join('\n'));
    writeFileSync(join(out, `query-battery${mode}.json`), JSON.stringify({ date: new Date().toISOString(), commit: head, node: process.version, ace: aceVersion, counts, engines: names, limit, results: rows.map((r) => ({ item: r.item, family: r.family, rows: r.rowsText, engines: Object.fromEntries(names.map((n, i) => [n, r.rs[i]])), ratios: r.ratios })) }, null, 1));
    if (existsSync(join(dir, 'showplan.out'))) copyFileSync(join(dir, 'showplan.out'), join(out, `query-battery${mode}-showplan.out`));
    console.log(`\n15 worst ratios (${names[0]}):\n${worst.map((r) => `  ${r.item.padEnd(24)} ${r2(r.ratios[0])}`).join('\n')}\nReport: ${join(out, `query-battery${mode}.md`)}`);
    return 0;
  } finally {
    engines.forEach(kill);
    await new Promise((r) => setTimeout(r, 500));
    if (keep) console.log(`Kept: ${dir} and ${srcRoot}`);
    else { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }); rmSync(srcRoot, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }); }
  }
}
