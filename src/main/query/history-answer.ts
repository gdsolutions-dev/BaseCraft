// ColumnHistory(table, column, condition): the versions bc_history holds for the one row the condition finds, as text (spec 6.2).
// The condition is a domain criterion (the DLookup branch binds and compiles it); the row is found by its rowid, its key is read as stored (D5).
import { ExprRuntimeError } from '../../shared/expr/ast';
import { domainSelect, type DomainAnswer, type DomainRequest } from '../../shared/expr/domain';
import { formatHistory, historyHeader } from '../../shared/expr/column-history';
import { infoOf, LIBRARY } from '../../shared/expr/library';
import { listScope } from '../../shared/expr/sql';
import { sameName } from '../../shared/field-types';
import { bindQuery, LOCAL_SOURCE, QueryBindError } from '../../shared/query/bind';
import type { SqlValue } from '../../shared/coerce';
import { keyFields, keyText, readVersions, rowRecord } from '../db/history';
import { readRow } from '../db/write-layer';
import { authorizedPrepare, queryError } from './authorizer';
import { compileSelect } from './compile';
import { paramValues, type QueryConn } from './source';

export type DomainContext = QueryConn;
const bad = (detail: string): never => { throw new ExprRuntimeError('badArgument', detail); };

/** `req.domain` is the table (no brackets, no saved query: a name that is no local table is an error), `req.expr` the Append Only field. Zero rows: "". */
export function historyAnswer(c: DomainContext, req: DomainRequest): DomainAnswer {
  const design = c.catalog.table(req.domain);
  if (!design || (c.catalog.sourceOf?.(design.name) ?? LOCAL_SOURCE) !== LOCAL_SOURCE) return bad('domain');
  const field = design.fields.find((f) => sameName(f.name, req.expr));
  if (!field) return bad('unknownField');
  if (field.props.type !== 'longText' || !field.props.appendOnly) return bad('appendOnly');   // D2: off keeps the versions, but asking for them is an error
  const key = keyFields(design)[0];
  if (!key) return bad('appendOnly');
  const info = infoOf(req.locale ?? 'en-US');
  // the rows the condition finds: the DLookup SELECT without its TOP, two rows are enough to tell
  const { top: _, ...body } = domainSelect({ ...req, fn: 'DLookup', expr: `[${key.name}]`, domain: design.name }, (n) => Object.hasOwn(LIBRARY, n));
  let rowids: number[];
  try {
    const bound = bindQuery({ params: [], body }, c.catalog);
    const values = bound.params.length ? paramValues(bound, req.params ?? {}, info) : {};
    const compiled = compileSelect(bound, values, { locale: info.locale, tick: true });
    if (!compiled.hasRowid || bound.source !== LOCAL_SOURCE) return bad('domain');
    const stmt = authorizedPrepare(c.front, `SELECT "bcx_rowid" FROM (${compiled.sql}) LIMIT 2`);
    stmt.setReturnArrays(true);
    rowids = (listScope(() => stmt.all(...(compiled.params as SqlValue[]))) as unknown as SqlValue[][]).map((r) => Number(r[0]));
  } catch (e) {
    if (e instanceof ExprRuntimeError) throw e;
    if (e instanceof QueryBindError) return bad(e.code);
    throw queryError(e);
  }
  if (rowids.length === 0) return { value: { t: 'str', v: '' }, keep: true };
  if (rowids.length > 1) return bad('severalRows');
  const row = readRow(c.front, design, rowids[0]!)!;   // the rowid was just read on this connection
  const versions = readVersions(c.front, design.name, field.name, keyText(design, rowRecord(design, row)));
  const rich = field.props.textFormat === 'rich';
  return { value: { t: 'str', v: formatHistory(versions.map((x) => ({ ...x, rich })), info, historyHeader(req.lang ?? req.locale)) }, keep: true };
}
