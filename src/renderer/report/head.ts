// The preview's head path: page 1 from the first rows of a long source while the rest is read behind. Pure decisions, tested alone.
import { maxPages } from '../../shared/report/layout';
import { DOMAIN_FUNCTIONS } from '../../shared/expr/catalog';
import type { DesignDoc } from '../../shared/design/model';
import type { ReportSpec } from '../../shared/report/model';

/** Rows read before the first page is laid out. */
export const HEAD_ROWS = 400;

/** The rows to read first, none when the report has layout macros (On Format / On Print would run twice on them). */
export const headRowsFor = (layoutMacros: boolean): number | undefined => (layoutMacros ? undefined : HEAD_ROWS);

/** The source's order is the report's only without Grouping and Order By (those need every row first). */
export const canLayHead = (spec: Pick<ReportSpec, 'grouping' | 'orderBy'>): boolean => !spec.grouping.length && !spec.orderBy.length;

/** Grouping or Order By in the definition, before any row is read (the fields are not known yet): no head is read. */
export function needsEveryRow(doc: DesignDoc): boolean {
  const p = doc.props as Record<string, unknown>;
  return (Array.isArray(p.grouping) && p.grouping.length > 0) || (p.OrderByOnLoad === true && typeof p.OrderBy === 'string' && p.OrderBy.trim() !== '');
}

const callsDomain = (x: unknown): boolean => !!x && typeof x === 'object'
  && ((x as { k?: unknown; name?: unknown }).k === 'call' && DOMAIN_FUNCTIONS.has(String((x as { name: unknown }).name)) || Object.values(x).some(callsDomain));

const names = (x: unknown, out: string[] = []): string[] => {
  if (x && typeof x === 'object') {
    if ((x as { k?: unknown }).k === 'id') out.push(String((x as { name: unknown }).name));
    if ((x as { k?: unknown }).k === 'member') out.push(String((x as { path: string[] }).path.at(-1)));   // [Reports]![R]![ctl], [Report].[ctl], [Parent]![ctl]
    for (const v of Object.values(x)) names(v, out);
  }
  return out;
};

/** A value outside the Report Footer that reads every row (a total, a domain function, a data bar's extent), or reads a Report Footer control
 *  (dropped from a head layout): the first rows would show it wrong. Format Conditions expressions count as the control's own. */
export function readsAllRows(spec: ReportSpec): boolean {
  const sections = [spec.reportHeader, spec.pageHeader, ...spec.groupHeaders, spec.detail, ...spec.groupFooters, spec.pageFooter];
  const footer = (spec.reportFooter?.controls ?? []).map((c) => c.name.toLowerCase());
  const reads = (x: unknown) => callsDomain(x) || names(x).some((n) => footer.includes(n.toLowerCase()));
  return sections.some((s) => s?.controls.some((c) => !!c.dataBars?.length || (c.source.kind === 'field' && footer.includes(c.source.name.toLowerCase()))
    || (c.source.kind === 'expr' && (c.source.aggs.length > 0 || reads(c.source.expr))) || (c.conditions ?? []).some((r) => reads(r.expr))));
}

/** The pages of the whole report would pass the limit by a margin (1.2x), as projected from the head's pages less the fixed one (Report Header):
 *  Can Grow rows vary, so only a clear excess stops; the layout itself still enforces the real limit. */
export const tooLong = (headPages: number, headRows: number, total: number): boolean => Math.max(0, headPages - 1) * total / headRows > 1.2 * maxPages();

/** What a Cancel leaves: the pages laid out so far, marked cancelled; null when there are none (the preview closes). */
export function afterCancel<P extends { k: string; partial?: true; stopped?: string }>(phase: P, message: string): P | null {
  return phase.k === 'ready' && phase.partial ? { ...phase, stopped: message } : null;
}
