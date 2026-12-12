// Chargement d'un état enregistré (définition, données, mise en page), pour l'aperçu, l'impression et l'export PDF ; zoom.
import { defaultProps, sameName } from '../../shared/field-types';
import type { SqlValue } from '../../shared/coerce';
import { heldInOrder, isLookupControl, isMultiValues, keyOf, multiField, sameValue, shownValues, type MultiValues } from '../../shared/multi-values';
import { MultiStore } from '../form/multi-store';
import { loadRowSource } from '../form/row-source';
import { MAX_PRINT_HTML_CHARS, type RowRef, type BasecraftApi, type CellInput, type PrintRequest, type RecordSourceRef } from '../../shared/api';
import { flattenControls, validateDesignDoc, type DesignDoc } from '../../shared/design/model';
import { DEFAULT_THEME, effectiveTheme } from '../../shared/design/theme';
import type { SourceInfo } from '../../shared/record-source';
import { layoutReport } from '../../shared/report/layout';
import { usedPictureKeys, type ResourceMap } from '../../shared/pictures';
import { chartFailure, chartRequest, type ChartData, type ChartDataMap } from '../../shared/chart/query';
import { readChartSpec } from '../../shared/chart/spec';
import { readReport } from '../../shared/report/model';
import { fieldRefs, parseCanonical } from '../../shared/expr/parser';
import { renderDocumentHtml } from '../../shared/report/render';
import { ReportLoadError, type LaidOutReport, type LayoutEnv, type ReportData, type SubreportSource } from '../../shared/report/types';
import type { ReportEvents } from './report-events';

/** Rows per sources.page call: main's cap (MAX_PAGE_ROWS); 500 at a time made 200,000 rows 400 round trips (7 s). */
export const DATA_PAGE = 10_000;

const aborted = () => Object.assign(new Error('Report loading aborted'), { name: 'AbortError' });
/** On Open or On No Data cancelled: an AbortError (print and export stop silently) that OpenReport tells apart by its message. */
export const reportCancelled = () => Object.assign(new Error('bc:actionCancelled'), { name: 'AbortError' });

/** An opening's condition names the fields of the source it reads: the one it does not have is told (Access asks for a value of that
 *  name, a parameter; the open then fails), instead of a refusal of the whole request (reports-09). */
export function checkWhere(fields: SourceInfo['fields'], where: string): void {
  let names: string[];
  try { names = fieldRefs(parseCanonical(where)); } catch { throw new ReportLoadError('badWhere', [where]); }
  const unknown = names.find((n) => !n.startsWith('\x00') && !fields.some((f) => sameName(f.name, n)));
  if (unknown !== undefined) throw new ReportLoadError('unknownWhereField', [unknown, where]);
}

/** Every row of the source, read DATA_PAGE at a time up to `total`; rejects with name 'AbortError' once `signal` is aborted.
 *  `where`: the opening's Where Condition (OpenReport, R8): only the rows it keeps. `max`: at most that many rows (Layout view). */
export async function loadReportData(api: Pick<BasecraftApi, 'sources'> & { attachments?: Pick<BasecraftApi['attachments'], 'faces'> }, ref: RecordSourceRef, params?: Record<string, CellInput>,
  signal?: AbortSignal, where?: string, max = Infinity, onRows?: (read: number) => void): Promise<ReportData> {
  const info = await api.sources.describe(ref);
  const { fields } = info;
  if (where !== undefined) checkWhere(fields, where);
  const rows: ReportData['rows'] = [], rowids: (RowRef | null)[] = [];
  /** The first file of each row of every Attachment column of the key table (a table, or an updatable query's own column). */
  const done = async (): Promise<ReportData> => {
    const attachments: NonNullable<ReportData['attachments']> = {};
    for (const f of fields) {
      const at = f.type !== 'attachment' ? undefined : ref.kind === 'table' ? { table: ref.name, field: f.name }
        : info.updatable && f.origin && info.keyTable !== undefined && sameName(f.origin.table, info.keyTable) ? f.origin : undefined;
      if (!at || !api.attachments || !rowids.length) continue;
      const faces = await api.attachments.faces(at.table, at.field, rowids.map((r) => (typeof r === 'number' ? r : 0))).catch(() => null);   // a refused call: no files printed
      if (faces?.some(Boolean)) attachments[f.name] = faces;
    }
    return Object.keys(attachments).length ? { fields, rows, attachments } : { fields, rows };
  };
  for (let offset = 0; ; offset += DATA_PAGE) {
    if (signal?.aborted) throw aborted();
    const p = await api.sources.page(ref, { offset, limit: Math.min(DATA_PAGE, max - offset), ...(params ? { params } : {}), ...(where !== undefined ? { where } : {}), ...(offset === 0 ? { fresh: true } : {}) });
    if (signal?.aborted) throw aborted();
    rows.push(...p.rows); rowids.push(...p.rowids);
    onRows?.(rows.length);
    if (rows.length > max) { rows.length = max; rowids.length = max; }
    if (!p.rows.length || offset + DATA_PAGE >= p.total || rows.length >= max) {
      const all = await done();
      return p.total > rows.length ? { ...all, total: p.total } : all;
    }
  }
}

export { ReportLoadError };

/** Steps 1 and 2: the saved definition, checked. objects.get's rejections (bc:notFound, bc:corruptObject…) pass through. */
export async function loadReportDoc(api: Pick<BasecraftApi, 'objects'>, name: string): Promise<DesignDoc> {
  const def = (await api.objects.get('report', name)).definition;
  const errors = validateDesignDoc(def);
  if (errors.length) throw new ReportLoadError('invalidDefinition', errors);
  return def as DesignDoc;
}

/** Les images partagées que le document utilise ({} s'il n'en utilise aucune ; un appel refusé se lit {}). */
export async function loadDocResources(api: Pick<BasecraftApi, 'resources'>, doc: DesignDoc): Promise<ResourceMap> {
  const names = usedPictureKeys(doc);
  if (!names.length) return {};
  try { return await api.resources.get(names); } catch { return {}; }
}

/** The chart controls of a document (name and props), wherever they sit. */
export function chartControls(doc: DesignDoc): { name: string; props: Record<string, unknown> }[] {
  const found: { name: string; props: Record<string, unknown> }[] = [];
  const walk = (list: unknown): void => {
    if (!Array.isArray(list)) return;
    for (const c of list as { kind?: unknown; name?: unknown; props?: unknown; children?: unknown }[]) {
      if (c?.kind === 'chart' && typeof c.name === 'string') found.push({ name: c.name, props: (c.props ?? {}) as Record<string, unknown> });
      walk(c?.children);
    }
  };
  for (const s of doc.sections ?? []) walk((s as { controls?: unknown }).controls);
  return found;
}

/** Les données de chaque graphique du document, par nom de contrôle : un appel `charts.data` par graphique dont la demande n'est pas
 *  nulle ({} s'il n'y en a pas ; un appel refusé laisse ce graphique sans données, il se dessine vide). */
export async function loadDocCharts(api: Pick<BasecraftApi, 'charts'>, doc: DesignDoc, params?: Record<string, CellInput>, cache?: Map<string, Promise<ChartData | null>>,
  link?: { master: string[]; child: string[]; values: CellInput[] | null }): Promise<ChartDataMap> {
  const found = chartControls(doc);
  const out: Record<string, ChartData> = {};
  await Promise.all(found.map(async ({ name, props }) => {
    const req = chartRequest(readChartSpec(props), doc.recordSource ?? null, params, link);
    if (!req) return;
    // `cache` (mode Page : une remise en page à chaque modification) : une demande identique ne rappelle pas charts.data
    const key = JSON.stringify(req);
    let p = cache?.get(key);
    if (!p) { p = api.charts.data(req).catch(chartFailure); cache?.set(key, p); }   // a failure is data too: the print says why the chart is empty
    const got = await p;
    if (got) out[name] = got;
  }));
  return out;
}

/** « Entrer une valeur de paramètre » (promptParameters, C3): the values typed, null on Cancel. */
export type AskParameters = (params: SourceInfo['parameters']) => Promise<Record<string, CellInput> | null>;

/** The values of the record source's parameters (a PARAMETERS clause, or a parameterized query), asked before any row is read;
 *  undefined when it has none. Cancel rejects with name 'AbortError': the caller stops without a message. */
export async function docParameters(api: Pick<BasecraftApi, 'sources'>, doc: DesignDoc, ask: AskParameters): Promise<Record<string, CellInput> | undefined> {
  if (!doc.recordSource) return undefined;
  const { parameters } = await api.sources.describe(doc.recordSource);
  if (!parameters.length) return undefined;
  const values = await ask(parameters);
  if (values === null) throw aborted();
  return values;
}

/** The condition a report opens with: OpenReport's Where Condition, which replaces the report's own Filter (Filter On Load Yes), as Access (measured). */
export function reportWhere(doc: DesignDoc, where?: string): string | undefined {
  const f = doc.props.FilterOnLoad === true && typeof doc.props.Filter === 'string' ? doc.props.Filter.trim() : '';
  return where || f || undefined;
}

/** D9: LayoutEnv's `recordSource`: the name of a table or query, the SQL text of an sql source (none: absent). */
const recordSourceText = (doc: DesignDoc): string | undefined => { const s = doc.recordSource; return s ? (s.kind === 'sql' ? s.sql : s.name) : undefined; };

/** LayoutEnv's `filter`: the report's [Report].[Filter] (none: absent). */
export const reportFilter = (doc: DesignDoc, where?: string): { filter: string | undefined; recordSource: string | undefined } => ({ filter: reportWhere(doc, where), recordSource: recordSourceText(doc) });   // always set: a subreport never inherits its parent's

/** Step 3: every row of the record source (none without one), with the parameter values (docParameters) and the Where
 *  Condition on every page read; `max`: at most that many rows. */
export async function loadDocData(api: Pick<BasecraftApi, 'sources'> & { attachments?: Pick<BasecraftApi['attachments'], 'faces'> }, doc: DesignDoc, params?: Record<string, CellInput>, signal?: AbortSignal,
  where?: string, max?: number, onRows?: (read: number) => void): Promise<ReportData> {
  if (!doc.recordSource) return { fields: [], rows: [] };
  return addLookups(api, doc, await addMultiValues(api, doc, await loadReportData(api, doc.recordSource, params, signal, reportWhere(doc, where), max, onRows)));
}

/** A combo box or list box bound to a field prints its list's text, as a form shows it (loadRowSource: the first visible column of the row whose bound column
 *  is the value), as a column of the data the control reads (multiField). A value the list does not hold, or a list that cannot be read: the value itself. */
async function addLookups(api: Pick<BasecraftApi, 'sources'> & Partial<Pick<BasecraftApi, 'tables' | 'objects'>>, doc: DesignDoc, data: ReportData): Promise<ReportData> {
  const controls = doc.sections.flatMap((s) => flattenControls(s.controls)).filter((c) => (c.kind === 'comboBox' || c.kind === 'listBox') && isLookupControl(c.props));
  if (!controls.length) return data;
  let tables: string[] = [], queries: string[] = [];
  try {
    const [ts, os] = await Promise.all([api.tables!.list(), api.objects!.list()]);
    tables = ts.map((x) => x.name);
    queries = os.filter((o) => o.kind === 'query').map((o) => o.name);
  } catch { /* every table source then says it is unknown: the values are printed */ }
  const fields = [...data.fields], columns: string[][] = [];
  for (const c of controls) {
    fields.push({ name: multiField(c.name), type: 'shortText', props: defaultProps('shortText') });
    const at = data.fields.findIndex((x) => sameName(x.name, String(c.props.ControlSource).trim()));
    let list: { value: SqlValue; display: string[] }[] = [];
    try { list = (await loadRowSource(c, null, api.sources, { locale: 'en-US', lang: 'en', tables, queries })).data.rows; } catch { /* unreadable: the values */ }
    const seen = new Map<SqlValue, string>();   // a report repeats its values: one search of the list per distinct value
    const text = (v: SqlValue): string => { let t = seen.get(v); if (t === undefined) { t = list.find((x) => sameValue(x.value, v))?.display[0] ?? String(v); seen.set(v, t); } return t; };
    columns.push(data.rows.map((r) => { const v = at < 0 ? null : r[at] ?? null; return v === null ? '' : text(v); }));
  }
  return { ...data, fields, rows: data.rows.map((r, i) => [...r, ...columns.map((c) => c[i]!)]) };
}

/** A report prints a multivalued control as « b; d »: for each such control, the text of every row (read from the table of values in a few calls, in the order of the
 *  control's list) becomes a column of the data, which the control reads (multiField). A table that cannot be read leaves its column empty. */
async function addMultiValues(api: Pick<BasecraftApi, 'sources'>, doc: DesignDoc, data: ReportData): Promise<ReportData> {
  const controls = doc.sections.flatMap((s) => flattenControls(s.controls)).filter((c) => (c.kind === 'comboBox' || c.kind === 'listBox') && isMultiValues(c.props.MultiValues));
  if (!controls.length) return data;
  const store = new MultiStore(api.sources);
  const fields = [...data.fields], columns: string[][] = [];
  for (const c of controls) {
    const spec = c.props.MultiValues as MultiValues;
    fields.push({ name: multiField(c.name), type: 'shortText', props: defaultProps('shortText') });
    const at = spec.keys.map((k) => data.fields.findIndex((x) => sameName(x.name, k.parent)));
    const keys = data.rows.map((r) => at.map((i) => (i < 0 ? null : r[i] ?? null)));
    const list = (await loadRowSource(c, null, api.sources, { locale: 'en-US', lang: 'en', tables: [], queries: [] })).data.rows;   // a value list; another row source: the values as they are
    const label = (v: SqlValue) => list.find((r) => sameValue(r.value, v))?.display[0] ?? String(v);
    let got = new Map<string, SqlValue[]>();
    try { got = await store.read(spec, keys.filter((k) => keyOf(k) !== null)); } catch { /* unreadable: nothing printed */ }
    columns.push(keys.map((k) => { const v = keyOf(k) === null ? undefined : got.get(MultiStore.key(k)); return v ? shownValues(heldInOrder(list.map((r) => r.value), v), label) : ''; }));
  }
  return { ...data, fields, rows: data.rows.map((r, i) => [...r, ...columns.map((c) => c[i]!)]) };
}

/** LayoutEnv.subreport: a saved report and every row of its source, read once per loader (one per layout); null when it
 *  cannot be read (not found, corrupt, a source that asks for parameters). */
export function subreportLoader(api: Pick<BasecraftApi, 'objects' | 'sources'> & { attachments?: Pick<BasecraftApi['attachments'], 'faces'>; charts?: Pick<BasecraftApi['charts'], 'data'> },
  chartLabels?: LayoutEnv['chartLabels']): NonNullable<LayoutEnv['subreport']> {
  const read = new Map<string, Promise<SubreportSource | null>>();
  return (name, signal) => {
    const key = name.toLowerCase();
    let p = read.get(key);
    if (!p) read.set(key, p = (async () => {
      try {
        const doc = await loadReportDoc(api, name), data = await loadDocData(api, doc, undefined, signal);
        const labels = chartLabels ? { chartLabels } : {};
        // charts of a subreport are read per master record (its link), when the layout asks: withCharts
        const withCharts = api.charts && chartControls(doc).length ? async (link: { master: string[]; child: string[]; values: CellInput[] | null }) => readReport(doc, data.fields, { ...labels, charts: await loadDocCharts({ charts: api.charts! }, doc, undefined, undefined, link) }) : undefined;
        return { spec: readReport(doc, data.fields, labels), data, recordSource: recordSourceText(doc), ...(withCharts ? { withCharts } : {}) };
      } catch (e) {
        if ((e as Error | null)?.name === 'AbortError') throw e;
        return null;
      }
    })());
    return p;
  };
}

/** Steps 1 to 5 for a report that is not open (the Navigation Pane's Print and Export items); rejects with the step's bc: code.
 *  `ready`: the parameters are asked, the long part begins (the progress box). `events`: the report's events (On Open before
 *  the parameters, On No Data, On Format / On Print); one cancelling rejects with reportCancelled(). */
export async function layoutSavedReport(api: Pick<BasecraftApi, 'objects' | 'sources'> & { attachments?: Pick<BasecraftApi['attachments'], 'faces'>; charts?: Pick<BasecraftApi['charts'], 'data'>; resources?: Pick<BasecraftApi['resources'], 'get'>; theme?: Pick<BasecraftApi['theme'], 'get'> }, name: string, env: LayoutEnv, ask: AskParameters, signal?: AbortSignal,
  ready?: () => void, where?: string, events?: (doc: DesignDoc) => ReportEvents): Promise<LaidOutReport> {
  const doc = await loadReportDoc(api, name);
  const ev = events?.(doc), release = ev?.register();
  try {
    if (await ev?.open()) throw reportCancelled();
    const params = await docParameters(api, doc, ask);
    // ponytail: a report with On No Data / On Format / On Print macros shows no progress box (their message boxes would wait
    // behind it: one dialog queue), so it cannot be cancelled while laid out; a box that steps aside for them when that matters
    if (!ev?.layoutMacros) ready?.();
    const data = await loadDocData(api, doc, params, signal, where);
    if (!data.rows.length && await ev?.noData()) throw reportCancelled();
    const theme = effectiveTheme(doc.props, await api.theme?.get().catch(() => DEFAULT_THEME) ?? DEFAULT_THEME);
    const resources = api.resources ? await loadDocResources({ resources: api.resources } as Pick<BasecraftApi, 'resources'>, doc) : {};
    const charts = api.charts ? await loadDocCharts({ charts: api.charts }, doc, params) : {};
    return await layoutReport(readReport(doc, data.fields, { theme, resources, charts, ...(env.chartLabels ? { chartLabels: env.chartLabels } : {}) }), data, { ...env, ...reportFilter(doc, where), signal, subPath: [name], ...(ev ? { hooks: ev.hooks } : {}) });
  } finally { release?.(); }
}

/** What print and export send to main; a document past main's cap rejects with tooLarge before anything is sent (`max`: tests). */
export function printRequestFor(r: LaidOutReport, name: string, max = MAX_PRINT_HTML_CHARS): PrintRequest {
  const html = renderDocumentHtml(r);
  if (html.length > max) throw new ReportLoadError('tooLarge');
  return { html, name, landscape: r.width > r.height };
}

/** Scale of a page (or a spread of pages) in the viewport, both in px; a hidden viewport (0 × 0) keeps a usable scale. */
export function zoomFor(mode: 'fitPage' | 'actual', page: { w: number; h: number }, viewport: { w: number; h: number }): number {
  if (mode === 'actual') return 1;
  const z = Math.min(viewport.w / page.w, viewport.h / page.h);
  return z > 0 ? z : 1;
}
