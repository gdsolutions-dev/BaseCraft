// Small builders every tutorial base shares: the name of a solution, an example/solution reference, a lookup, a foreign key and a relationship.
import { long } from '../lib.mjs';

/** sol(i): the name of the object holding the solution of lesson i. */
export const solName = (t) => (i) => t(`Solution – lesson ${i}`, `Solution – leçon ${i}`);
/** The object a lesson opens: kind form | table | query | report | macro, with an optional view ('design' for an action query, which would otherwise run). */
export const ex = (kind, name, view) => ({ kind, name, ...(view ? { view } : {}) });
/** A lookup that shows the second column of `sql` (a two-column SELECT) and stores the first; widths are the column widths in twips. */
export const lk = (sql, widths) => ({ kind: 'table', table: sql, limitToList: true, boundColumn: 1, columnCount: widths.length, columnWidths: widths, displayControl: 'comboBox' });
/** A foreign key: Long Integer, indexed with duplicates, required unless `more` says otherwise (more: { lookup, required... }). */
export const fk = (name, more = {}) => long(name, { indexed: 'yesDuplicates', required: true, ...more });
/** A relationship (name and options such as { cascadeDelete: true } are optional). */
export const rel = (parent, pf, child, cf, name, more = {}) => ({ op: 'relation.create', parentTable: parent, parentFields: [pf], childTable: child, childFields: [cf], ...(name ? { name } : {}), ...more });
