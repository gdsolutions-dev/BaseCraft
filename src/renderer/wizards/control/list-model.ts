// Combo Box and List Box wizards: what the answers become on the control (pure module). The Row Source is a SELECT with the names
// bracketed, as the existing wizards do; the hidden key column is written as Access does (Column Widths 0;...).
import { bracket } from '../../../shared/expr/lexer';
import { DEFAULT_COLUMN_WIDTH, joinValueList, sameName } from '../../../shared/field-types';
import type { MacroDef } from '../../../shared/macro/model';
import type { DesignerAction } from '../../designer/designer-model';
import { matchCondition, type KeyKind } from './where-model';

export type ListKind = 'comboBox' | 'listBox';
export type ListMode = 'source' | 'values' | 'find';
export const MAX_SORTS = 4;
export const MAX_VALUE_COLUMNS = 10;

export interface ListAnswers {
  mode: ListMode;
  source: string;                          // the table or query
  fields: string[];                        // chosen, in order
  key: string | null;                      // the source's primary key (a table), null when it has none
  keyKind: KeyKind;                        // how the key (or the first column) is written in the find macro's condition
  sorts: { field: string; desc: boolean }[];
  hideKey: boolean;
  widths: number[];                        // twips, one per shown column
  columns: number;                         // typed values: the number of columns
  rows: string[][];                        // typed values, row by row
  store: string | null;                    // « Store that value in this field », null: remember it for later use
  findField: string | null;                // « Find a record »: the form's field that the chosen key is compared with
  label: string;
}

/** The primary key of a table, when it is one field: a composite key is no single key (null), the user picks the bound column. */
export const singleKey = (fields: { name: string; props: { primaryKey?: boolean } }[]): string | null => {
  const keys = fields.filter((f) => f.props.primaryKey);
  return keys.length === 1 ? keys[0]!.name : null;
};

/** The columns of the list, the key first: the primary key is added when it was not chosen (as Access does). */
export function listColumns(a: Pick<ListAnswers, 'fields' | 'key'>): string[] {
  const rest = a.fields.filter((f) => !(a.key && sameName(f, a.key)));
  return a.key ? [a.key, ...rest] : rest;
}

/** The Row Source: `SELECT [T].[A], [T].[B] FROM [T] ORDER BY [T].[B] DESC;` */
export function listSelect(a: Pick<ListAnswers, 'source' | 'fields' | 'key' | 'sorts'>): string {
  const cols = listColumns(a).map((f) => `${bracket(a.source)}.${bracket(f)}`).join(', ');
  const order = a.sorts.filter((s) => s.field !== '').slice(0, MAX_SORTS).map((s) => `${bracket(a.source)}.${bracket(s.field)}${s.desc ? ' DESC' : ''}`);
  return `SELECT ${cols} FROM ${bracket(a.source)}${order.length ? ` ORDER BY ${order.join(', ')}` : ''};`;
}

/** The typed values, row by row, as one Row Source text: empty rows dropped. */
export function listValues(rows: string[][], columns: number): string {
  const kept = rows.map((r) => Array.from({ length: columns }, (_, i) => (r[i] ?? '').trim())).filter((r) => r.some((c) => c !== ''));
  return joinValueList(kept.flat());
}

/** The Column Widths of a list: the hidden key is 0, then the widths of the shown columns. */
export function listWidths(count: number, hideKey: boolean, widths: number[]): string {
  const shown = Array.from({ length: count - (hideKey ? 1 : 0) }, (_, i) => Math.max(0, Math.round(widths[i] ?? DEFAULT_COLUMN_WIDTH)));
  return (hideKey ? [0, ...shown] : shown).join(';');
}

/** The After Update of « Find a record on my form based on the value I selected »: SearchForRecord with the chosen key. */
export function findMacro(field: string, kind: KeyKind): MacroDef {
  const where = matchCondition(field, kind, '[Screen]![ActiveControl]');
  return { formatVersion: '1.0', items: [{ k: 'action', action: 'SearchForRecord', args: { Record: 'first', WhereCondition: where } }] };
}

/** The properties the wizard sets on the control (undefined: removed). */
export function listProps(kind: ListKind, a: ListAnswers): Record<string, unknown> {
  const p: Record<string, unknown> = { ControlSource: a.mode === 'find' ? undefined : a.store ?? undefined, BoundColumn: 1, AfterUpdate: undefined };
  if (kind === 'comboBox') p.LimitToList = true;
  if (a.mode === 'values') {
    const columns = Math.min(Math.max(1, Math.round(a.columns)), MAX_VALUE_COLUMNS);
    Object.assign(p, { RowSourceType: 'valueList', RowSource: listValues(a.rows, columns), ColumnCount: columns, ColumnWidths: undefined });
    return p;
  }
  const count = listColumns(a).length;
  const hide = a.hideKey && !!a.key && count > 1;
  Object.assign(p, { RowSourceType: 'tableQuery', RowSource: listSelect(a), ColumnCount: count, ColumnWidths: count > 1 ? listWidths(count, hide, a.widths) : undefined });
  if (a.mode === 'find' && a.findField) p.AfterUpdate = { embedded: findMacro(a.findField, a.keyKind) };
  return p;
}

/** The designer actions of the wizard: one `setProp` per property, then the attached label's caption. */
export function listActions(kind: ListKind, name: string, labelName: string | null, a: ListAnswers): DesignerAction[] {
  const targets = [{ kind: 'control' as const, name }];
  const actions: DesignerAction[] = Object.entries(listProps(kind, a)).map(([n, value]) => ({ type: 'setProp', targets, name: n, value }));
  if (labelName && a.label.trim() !== '') actions.push({ type: 'setProp', targets: [{ kind: 'control', name: labelName }], name: 'Caption', value: a.label });
  return actions;
}
