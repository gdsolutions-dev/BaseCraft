// ColumnHistory(table, column, condition): the versions of an Append Only field of one row, as Access prints them (spec 6.2).
// This module is pure: it maps the call to a domain request and formats the versions; the data engine finds them (main/query/history-answer.ts).
import { ExprRuntimeError } from './ast';
import { generalDateOf } from './format';
import { toSerial } from './library';
import type { LocaleInfo } from '../locale-format';
import { richToPlain } from '../rich-text';
import { catalogs } from '../i18n/catalogs';

const bad = (detail: string): never => { throw new ExprRuntimeError('badArgument', detail); };

/** The three texts of a call, as the request the engine runs (`expr` is the column, `domain` the table). Null or empty: an error, as in Access. */
export function historyRequest(args: readonly unknown[]): { fn: 'ColumnHistory'; expr: string; domain: string; criteria: string } {
  const [table, column, condition] = args;
  if (typeof table !== 'string' || table === '' || typeof column !== 'string' || column === '') bad('domain');
  if (typeof condition !== 'string' || condition === '') bad('criteria');
  return { fn: 'ColumnHistory', expr: column as string, domain: table as string, criteria: condition as string };
}

/** `[<header> <General Date> ] <text>` per version, oldest first, joined by CRLF (a rich text version without its tags). */
export function formatHistory(versions: { at: string; v: string; rich: boolean }[], locale: LocaleInfo, header: string): string {
  return versions.map((x) => `[${header} ${generalDateOf(toSerial(x.at), locale.locale)} ] ${x.rich ? richToPlain(x.v) : x.v}`).join('\r\n');
}

/** D4: the « Version » label in the UI language of the evaluating side (a locale such as fr-FR is read by its language; English when none fits). */
export function historyHeader(lang: string | undefined): string {
  const l = (lang ?? '').toLowerCase();
  const c = (catalogs as Record<string, typeof catalogs.en | undefined>)[l] ?? (catalogs as Record<string, typeof catalogs.en | undefined>)[l.split(/[-_]/)[0]!] ?? catalogs.en;
  return c.columnHistory.header;
}
