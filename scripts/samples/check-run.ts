// Acceptance check of built sample bases, run through Vite's loader by scripts/samples/check.mjs (it imports the application's own code):
//   node scripts/run-ts.mjs scripts/samples/check-run.ts FILE.basecraft...
// Prints one line per failure: FILE | kind name | message. Exit code 1 when there is any failure.
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { openBaseFile } from '../../src/main/db/file-format';
import { getObject, listObjects } from '../../src/main/db/objects';
import { navOptions } from '../../src/main/db/navigation';
import { tableDesign, listTables } from '../../src/main/db/schema';
import { describeQuerySource, pageQuerySource, resolve, rowSourceRef, sourceLookupRows, type QueryRef } from '../../src/main/query/source';
import { localeInfo } from '../../src/shared/locale-format';
import { checkDesign } from '../../src/shared/design/error-check';
import { flattenControls, validateDesignDoc, type DesignDoc } from '../../src/shared/design/model';
import { domainValue } from '../../src/main/query/domain';
import { FUNCTIONS } from '../../src/shared/expr/catalog';
import { setUserFunctions } from '../../src/shared/expr/user-functions';
import { checkEventBindings } from '../../src/cli/ops-macro';
import { scanExports } from '../../src/cli/ops-module';

const info = localeInfo('en-US');
const ctx = { info, writeSeq: () => 0 };
// Domain aggregates written in a control source (=Format(DSum("Revenue","Kpis"),"#,##0") ...) are evaluated once: a wrong field or table name fails here, not on the owner's screen
const DOMAIN_NAME = new Map(FUNCTIONS.filter((f) => f.category === 'domain').flatMap((f) => [[f.name.toLowerCase(), f.name], [f.fr.toLowerCase(), f.name]] as const));
const DOMAIN_CALL = /\b([A-Za-zÀ-ÿ]+)\(\s*"([^"]*)"\s*,\s*"([^"]*)"(?:\s*,\s*"([^"]*)")?\s*\)/g;
const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));
const requirePython = process.argv.includes('--require-python');
// The Python that parses the modules: BASECRAFT_PYTHON, python3, python. A stub that exits non-zero (the Windows Store one) counts as absent.
const python = [process.env.BASECRAFT_PYTHON, 'python3', 'python'].filter((p): p is string => !!p).find((p) => {
  try { execFileSync(p, ['-I', '-c', 'pass'], { stdio: 'ignore' }); return true; } catch { return false; }
});
if (!python && !requirePython) console.warn('warning: no Python found (BASECRAFT_PYTHON, python3, python): the modules are not parsed. Pass --require-python to make this an error.');

// Queries that may legitimately return no row (alerts: overdue, unbalanced...): build-all passes { absolute file path: [query names] } in SAMPLE_ALLOW_EMPTY (from the generators' `allowEmpty`).
const ALLOW_EMPTY: Record<string, string[]> = (() => { try { return JSON.parse(process.env.SAMPLE_ALLOW_EMPTY ?? '{}'); } catch { return {}; } })();

type Fail = { kind: string; name: string; message: string };

function checkFile(file: string): Fail[] {
  const fails: Fail[] = [];
  const mayBeEmpty = new Set((ALLOW_EMPTY[path.resolve(file)] ?? []).map((n) => n.toLowerCase()));
  const bad = (kind: string, name: string, e: unknown) => fails.push({ kind, name, message: msg(e) });
  const opened = openBaseFile(file, 'readOnly', '0.0.0');
  const db: DatabaseSync = opened.db;
  try {
    const exists = (kind: 'form' | 'report' | 'query' | 'macro' | 'module', name: string) => getObject(db, kind, name) !== null;
    const tables = listTables(db).map((t) => t.name);
    const has = (name: string) => tables.some((t) => t.toLowerCase() === name.toLowerCase());

    // Python modules: the source parses, and their functions are known to the forms' expressions.
    const functions: string[] = [];
    for (const { name } of listObjects(db, 'module')) {
      const def = getObject(db, 'module', name)?.definition as { source?: string } | null;
      if (typeof def?.source !== 'string') { bad('module', name, 'no source'); continue; }
      functions.push(...scanExports(def.source).map((e) => e.name));
      if (python) try { execFileSync(python, ['-I', '-c', 'import ast,sys; ast.parse(sys.stdin.read())'], { input: def.source, stdio: ['pipe', 'pipe', 'pipe'] }); }
      catch (e) { bad('module', name, `Python does not parse it: ${String((e as { stderr?: Buffer }).stderr ?? e).trim().split('\n').pop()}`); }
    }
    setUserFunctions(functions);

    // Saved queries run (an action query is only bound: running it would change the data)
    for (const { name } of listObjects(db, 'query')) {
      const ref: QueryRef = { kind: 'query', name };
      try { resolve(db, ref); if (!pageQuerySource(db, ref, { offset: 0, limit: 500 }, ctx).rows.length && !mayBeEmpty.has(name.toLowerCase())) bad('query', name, 'returns no row (a query that may be empty goes in the generator allowEmpty)'); }
      catch (e) { if (msg(e).startsWith('bc:missingParameter')) continue;   // a parameter query is bound, not run (it asks for its values)
        if (msg(e) !== 'bc:notSelectQuery') { bad('query', name, e); continue; }
        try { resolve(db, ref, true); } catch (e2) { bad('query', name, e2); } }
    }

    // Macros: structure, and every object an action opens exists
    const openers: Record<string, [Parameters<typeof exists>[0] | 'table', string]> = { OpenForm: ['form', 'FormName'], OpenReport: ['report', 'ReportName'], OpenQuery: ['query', 'QueryName'], OpenTable: ['table', 'TableName'], RunMacro: ['macro', 'MacroName'] };
    const walk = (items: unknown, macro: string) => {
      for (const it of Array.isArray(items) ? items : []) {
        const i = it as { k?: string; action?: string; args?: Record<string, unknown>; branches?: { items?: unknown }[]; else?: unknown; items?: unknown };
        const o = i.action && openers[i.action];
        if (o) { const n = String(i.args?.[o[1]] ?? ''); if (!(o[0] === 'table' ? has(n) : exists(o[0], n))) bad('macro', macro, `${i.action} opens ${o[0]} "${n}", which does not exist`); }
        for (const b of i.branches ?? []) walk(b.items, macro);
        walk(i.else, macro); walk(i.items, macro);
      }
    };
    for (const { name } of listObjects(db, 'macro')) walk((getObject(db, 'macro', name)?.definition as { items?: unknown })?.items, name);

    // Tutorial bases: the Lessons table (title length, spelling, every example and solution exists and sits in a navigation group)
    // A tutorial's table (by its lesson-number column), not any template table that happens to be called Lessons
    const lessonsTable = tables.find((t) => (t === 'Lessons' || t === 'Leçons')
      && (db.prepare(`SELECT name FROM pragma_table_info(?)`).all(t) as { name: string }[]).some((c) => c.name === 'LessonNo' || c.name === 'NoLeçon'));
    if (lessonsTable) {
      const rows = (db.prepare(`SELECT * FROM "${lessonsTable}" ORDER BY 1`).all() as Record<string, unknown>[]).map((r) => Object.values(r));   // no, title, explanation, example, exercise, solution, done
      const grouped = new Set(navOptions(db).categories.flatMap((c) => c.groups.flatMap((g) => g.items)));
      const objects = [...listObjects(db).map((o) => `${o.kind}:${o.name}`), ...tables.map((t) => `table:${t}`)];
      if (rows.length < 1 || rows.some((r, i) => r[0] !== i + 1)) bad('lessons', lessonsTable, `${rows.length} rows, numbered ${rows.map((r) => r[0]).join(',')}: expected 1..n with no gap`);
      for (const [no, title, explanation, example, exercise, solution] of rows) {
        const where = `lesson ${no}`;
        if (String(title).length > 30) bad('lessons', where, `title "${title}" is ${String(title).length} characters (30 at most)`);
        const british = /\b(enrol(?!l)|organis|colour|cancell(ed|ing)|centre|favour)/i.exec(`${title} ${explanation} ${exercise}`);
        if (lessonsTable === 'Lessons' && british) bad('lessons', where, `British spelling "${british[0]}"`);
        for (const name of [example, solution].map(String)) {
          const key = objects.find((k) => k.slice(k.indexOf(':') + 1).toLowerCase() === name.toLowerCase());
          if (!key) bad('lessons', where, `"${name}" does not exist`);
          else if (!grouped.has(key)) bad('lessons', where, `"${name}" is in no navigation group`);
        }
      }
    }

    // Forms and reports: record source, every control source, row sources, subforms, events
    for (const kind of ['form', 'report'] as const) for (const { name } of listObjects(db, kind)) {
      try {
        const doc = getObject(db, kind, name)!.definition as DesignDoc & { recordSource?: QueryRef | { kind: 'table'; name: string } | null };
        const problems = validateDesignDoc(doc);
        if (problems.length) { bad(kind, name, problems.join('; ')); continue; }
        let fields: string[] = [];
        const src = doc.recordSource;
        if (src) {
          if (src.kind === 'table') fields = tableDesign(db, src.name).fields.map((f) => f.name);
          else fields = describeQuerySource(db, src, info).fields.map((f) => f.name);
        }
        for (const i of checkDesign(doc, kind, fields, { property: true, report: kind === 'report', unassociated: false, newLabel: false, shortcut: false }))
          bad(kind, name, `${i.control ?? 'document'}: ${i.code} ${i.detail ?? ''}`);
        for (const m of checkEventBindings(db, kind, doc)) bad(kind, name, m);
        for (const c of flattenControls(doc.sections.flatMap((s) => s.controls))) {
          const p = c.props as Record<string, unknown>;
          if ((c.kind === 'comboBox' || c.kind === 'listBox') && p.RowSourceType !== 'valueList' && typeof p.RowSource === 'string' && p.RowSource.trim()) {
            const ref = rowSourceRef(db, p.RowSource);
            if (!ref || ref.kind === 'table') { if (!ref) bad(kind, name, `${c.name}: row source "${p.RowSource}" is no table, query or SQL`); continue; }
            try { sourceLookupRows(db, ref, 50, info); } catch (e) { bad(kind, name, `${c.name}: row source: ${msg(e)}`); }
          }
          if (typeof p.ControlSource === 'string' && p.ControlSource.startsWith('=')) for (const [, fn0, expr, domain, criteria] of p.ControlSource.matchAll(DOMAIN_CALL)) {
            const fn = DOMAIN_NAME.get(fn0!.toLowerCase());
            if (!fn) continue;
            try { domainValue(db, { fn, expr: expr!, domain: domain!, criteria: criteria ?? null, locale: 'en-US' }); } catch (e) { bad(kind, name, `${c.name}: ${fn0}("${expr}", "${domain}"): ${msg(e)}`); }
          }
          if (c.kind === 'subform' && typeof p.SourceObject === 'string' && !exists(kind, p.SourceObject) && !exists('form', p.SourceObject)) bad(kind, name, `${c.name}: subform "${p.SourceObject}" does not exist`);
        }
      } catch (e) { bad(kind, name, e); }
    }
  } finally { setUserFunctions([]); db.close(); }
  return fails;
}

export default function main(args: string[]): number {
  const files = args.filter((a) => a !== '--require-python');
  if (requirePython && !python) { console.log('FAIL no Python found (BASECRAFT_PYTHON, python3, python) and --require-python was given'); return 1; }
  let n = 0;
  for (const file of files) {
    let fails: Fail[];
    try { fails = checkFile(file); } catch (e) { fails = [{ kind: 'file', name: '', message: msg(e) }]; }
    for (const f of fails) console.log(`FAIL ${file} | ${f.kind} ${f.name} | ${f.message}`);
    if (!fails.length) console.log(`ok   ${file}`);
    n += fails.length;
  }
  return n ? 1 : 0;
}
