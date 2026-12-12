import { afterEach, describe, expect, it } from 'vitest';
import { FACTURES_FIELDS, FACTURES_ROWS } from '../../shared/report/fixtures/factures';
import { instantReport } from '../../shared/report/instant';
import { layoutReport, MAX_PAGES } from '../../shared/report/layout';
import { readReport } from '../../shared/report/model';
import type { LaidOutBand, LayoutEnv } from '../../shared/report/types';
import type { DesignDoc } from '../../shared/design/model';
import { afterCancel, canLayHead, HEAD_ROWS, headRowsFor, needsEveryRow, readsAllRows, tooLong } from './head';

const env: LayoutEnv = { locale: 'fr-FR', lang: 'fr', now: () => new Date(Date.UTC(2026, 9, 22)), errorText: { error: '#Erreur', name: '#Nom?' } };
const spec = () => readReport(instantReport({ kind: 'table', name: 'Factures' }, { fields: FACTURES_FIELDS, updatable: true, parameters: [] }, { lang: 'fr' }), FACTURES_FIELDS);
const texts = (b: LaidOutBand) => b.items.flatMap((i) => (i.kind === 'text' ? [i.lines.map((l) => l.text).join('\n')] : []));

describe('the head path: when it is taken', () => {
  it('not for a report with Grouping or Order By (every row is needed first)', () => {
    expect(canLayHead({ grouping: [], orderBy: [] })).toBe(true);
    expect(canLayHead({ grouping: [{}] as never, orderBy: [] })).toBe(false);
    expect(canLayHead({ grouping: [], orderBy: [{ field: 'A', desc: false }] })).toBe(false);
  });
  it('not for a report with layout macros: no head is read (On Format would run twice on its rows)', () => {
    expect(headRowsFor(true)).toBeUndefined();
    expect(headRowsFor(false)).toBe(HEAD_ROWS);
  });
  it('no head is read for a definition with Grouping or Order By (before any row is known)', () => {
    const doc = (props: Record<string, unknown>) => ({ props } as unknown as DesignDoc);
    expect(needsEveryRow(doc({}))).toBe(false);
    expect(needsEveryRow(doc({ grouping: [] }))).toBe(false);
    expect(needsEveryRow(doc({ grouping: [{ expression: 'Client' }] }))).toBe(true);
    expect(needsEveryRow(doc({ OrderByOnLoad: true, OrderBy: 'Client' }))).toBe(true);
    expect(needsEveryRow(doc({ OrderByOnLoad: false, OrderBy: 'Client' }))).toBe(false);
  });
  it('not for a value outside the Report Footer that reads every row (a total, a domain function, a data bar)', () => {
    const withDetail = (c: Record<string, unknown>) => ({ ...spec(), detail: { ...spec().detail!, controls: [c as never] } });
    const expr = (text: string) => ({ source: { kind: 'expr', expr: JSON.parse(text), aggs: [], usesPage: false, usesPages: false } });
    expect(readsAllRows(spec())).toBe(false);   // the instant report: totals only in its Report Footer
    expect(readsAllRows(withDetail({ source: { kind: 'expr', expr: { k: 'id', name: 'x' }, aggs: [{ fn: 'Sum', arg: { k: 'id', name: 'Montant' }, id: 'a' }], usesPage: false, usesPages: false } }))).toBe(true);
    expect(readsAllRows(withDetail(expr('{"k":"call","name":"DSum","args":[]}')))).toBe(true);
    expect(readsAllRows(withDetail({ source: { kind: 'field', name: 'Montant' }, dataBars: [{}] }))).toBe(true);
    // a control read from the Report Footer (dropped from a head layout), by an expression or a Format Condition; a condition calling a domain function
    expect(readsAllRows(withDetail(expr('{"k":"bin","op":"/","l":{"k":"id","name":"Montant"},"r":{"k":"id","name":"Nombre"}}')))).toBe(true);
    expect(readsAllRows(withDetail({ source: { kind: 'field', name: 'Montant' }, conditions: [{ expr: JSON.parse('{"k":"id","name":"nombre"}'), fmt: {} }] }))).toBe(true);
    expect(readsAllRows(withDetail({ source: { kind: 'field', name: 'Montant' }, conditions: [{ expr: JSON.parse('{"k":"call","name":"DCount","args":[]}'), fmt: {} }] }))).toBe(true);
    expect(readsAllRows(withDetail({ source: { kind: 'field', name: 'Montant' }, conditions: [{ expr: JSON.parse('{"k":"id","name":"Montant"}'), fmt: {} }] }))).toBe(false);
    // member forms naming a Report Footer control, in a source and in a Format Condition
    for (const path of [['Reports', 'Factures', 'Nombre'], ['Report', 'Nombre'], ['Parent', 'nombre']]) {
      const e = JSON.stringify({ k: 'member', path });
      expect(readsAllRows(withDetail(expr(e)))).toBe(true);
      expect(readsAllRows(withDetail({ source: { kind: 'field', name: 'Montant' }, conditions: [{ expr: JSON.parse(e), fmt: {} }] }))).toBe(true);
    }
    expect(readsAllRows(withDetail(expr('{"k":"member","path":["Report","Filter"]}')))).toBe(false);
  });
  it('stops only on a clear excess: the head pages less the Report Header page, projected, over 1.2x the limit', () => {
    expect(tooLong(100, 400, 400)).toBe(false);   // the head is the whole source
    expect(tooLong(200, 400, 500_000)).toBe(true);   // 250,000 pages
    const rows = (pages: number) => 400 * pages / (MAX_PAGES / 1); // total rows for which (pages - 1) head pages project to `pages` x the limit
    expect(tooLong(11, 400, 400 * MAX_PAGES / 10)).toBe(false);   // exactly the limit
    expect(tooLong(11, 400, rows(1.1) * 10 / 10 + 400 * MAX_PAGES / 10 * 0.1)).toBe(false);   // 1.1x: inside the margin
    expect(tooLong(11, 400, 400 * MAX_PAGES / 10 * 1.3)).toBe(true);   // 1.3x
    expect(tooLong(1, 400, 1e9)).toBe(false);   // one page: only the fixed one
  });
});

describe('Cancel', () => {
  const partial = { k: 'ready' as const, report: {} as never, partial: true as const };
  it('keeps the pages laid out so far and marks them cancelled', () => {
    expect(afterCancel(partial, 'Cancelled')).toEqual({ ...partial, stopped: 'Cancelled' });
  });
  it('leaves nothing to keep while loading (the preview closes), or once the layout is final', () => {
    expect(afterCancel({ k: 'loading' }, 'x')).toBeNull();
    expect(afterCancel({ k: 'ready', report: {} as never }, 'x')).toBeNull();
  });
});

describe('the head layout and the report footer', () => {
  afterEach(() => { delete (globalThis as { __BC_MAX_PAGES?: number }).__BC_MAX_PAGES; });
  it('the head pages carry no Report Footer (no false total); the final layout of all rows shows Count(*) = 75 on its last page', async () => {
    const s = spec(), data = { fields: FACTURES_FIELDS, rows: FACTURES_ROWS };
    const head = await layoutReport({ ...s, reportFooter: undefined }, { ...data, rows: FACTURES_ROWS.slice(0, 20) }, env, { head: true });
    expect(head.pages.flatMap((p) => p.bands).some((b) => b.section === 'reportFooter')).toBe(false);
    const full = await layoutReport(s, data, env);
    const last = full.pages.at(-1)!.bands.find((b) => b.section === 'reportFooter')!;
    expect(texts(last)).toContain('75');
  });
  it('the page limit can be lowered for a test (globalThis.__BC_MAX_PAGES)', async () => {
    (globalThis as { __BC_MAX_PAGES?: number }).__BC_MAX_PAGES = 1;
    await expect(layoutReport(spec(), { fields: FACTURES_FIELDS, rows: FACTURES_ROWS }, env)).rejects.toMatchObject({ code: 'tooManyPages' });
  });
});
