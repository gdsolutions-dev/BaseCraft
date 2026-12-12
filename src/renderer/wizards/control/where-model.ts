// A WhereCondition that matches a field of a form against the value of a control: built as a text formula (`="..." & value`) so the value
// is put in as the engine reads it: a number as is, a text between double quotes (quotes in the value doubled), a date between #...# with its time (a Null date matches nothing).
import { bracket } from '../../../shared/expr/lexer';

export type KeyKind = 'number' | 'text' | 'date';
const NUMBER = ['autoNumber', 'number', 'currency'];
/** Whether a field of this type can hold or be compared with a control's value: a Hyperlink (four-part string) and an Attachment (files) cannot. */
export const usableKey = (type: string | undefined): boolean => type !== 'hyperlink' && type !== 'attachment';
/** The kind of a field type: what decides how a value is written in a condition. */
export const keyKindOf = (type: string | undefined): KeyKind => (type && NUMBER.includes(type) ? 'number' : type === 'dateTime' ? 'date' : 'text');

/** `="[Field] = " & ...value...`: `value` is an expression text such as `[Screen]![ActiveControl]`. */
export function matchCondition(field: string, kind: KeyKind, value: string): string {
  const name = bracket(field).replace(/"/g, '""');   // a double quote in the name would end the formula's text
  if (kind === 'number') return `="${name} = " & Str(Nz(${value}, 0))`;
  if (kind === 'date') return `=IIf(IsNull(${value}), "1 = 0", "${name} = #" & Format(${value}, "yyyy-mm-dd hh:nn:ss") & "#")`;   // the time part is kept; a Null matches nothing
  return `="${name} = """ & Replace(${value}, """", """""") & """"`;
}
