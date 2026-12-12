import { describe, expect, it } from 'vitest';
import { validateMacro } from '../../../shared/macro/model';
import { keyKindOf, matchCondition, usableKey } from './where-model';

describe('matchCondition', () => {
  it('number as is, text between quotes with the value\'s quotes doubled, date between #', () => {
    expect(matchCondition('Id', 'number', '[F]![Id]')).toBe('="[Id] = " & Str(Nz([F]![Id], 0))');
    expect(matchCondition('Nom', 'text', '[F]![Nom]')).toBe('="[Nom] = """ & Replace([F]![Nom], """", """""") & """"');
    expect(matchCondition('Le', 'date', '[F]![Le]')).toBe('=IIf(IsNull([F]![Le]), "1 = 0", "[Le] = #" & Format([F]![Le], "yyyy-mm-dd hh:nn:ss") & "#")');
  });
  it('brackets the name and doubles a quote in it, and the formula parses', () => {
    expect(matchCondition('a]b"c', 'text', 'X')).toContain('[a]]b""c]');
    for (const k of ['number', 'text', 'date'] as const) {
      const def = { formatVersion: '1.0' as const, items: [{ k: 'action' as const, action: 'SearchForRecord', args: { Record: 'first', WhereCondition: matchCondition('a"b', k, '[Screen]![ActiveControl]') } }] };
      expect(validateMacro(def), k).toEqual([]);
    }
  });
  it('a Hyperlink or an Attachment field is no key, find or stored value; every other type is', () => {
    expect(['hyperlink', 'attachment'].map(usableKey)).toEqual([false, false]);
    expect(['autoNumber', 'shortText', 'longText', 'number', 'currency', 'dateTime', 'yesNo'].every(usableKey)).toBe(true);
  });
  it('kinds by field type', () => {
    expect([keyKindOf('autoNumber'), keyKindOf('currency'), keyKindOf('dateTime'), keyKindOf('shortText'), keyKindOf(undefined)]).toEqual(['number', 'number', 'date', 'text', 'text']);
  });
});
