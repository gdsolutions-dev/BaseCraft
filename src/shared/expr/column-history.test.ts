import { describe, expect, it } from 'vitest';
import { formatHistory, historyHeader, historyRequest } from './column-history';
import { localeInfo } from '../locale-format';

const NB = '\u00a0';
describe('ColumnHistory format and request', () => {
  it('formats oldest first, CRLF, NBSP header in fr, empty version ends with "] ", rich text stripped', () => {
    const out = formatHistory([
      { at: '2026-12-12 13:36:27', v: 'first', rich: false },
      { at: '2026-12-12 13:36:44', v: '', rich: false },
      { at: '2026-12-12 13:36:50', v: '<div>hello <b>x</b></div>', rich: true }], localeInfo('fr-FR'), `Version${NB}:`);
    expect(out).toBe(`[Version${NB}: 12/12/2026 13:36:27 ] first\r\n[Version${NB}: 12/12/2026 13:36:44 ] \r\n[Version${NB}: 12/12/2026 13:36:50 ] hello x`);
  });
  it('no version is the empty text', () => { expect(formatHistory([], localeInfo('fr-FR'), 'Version:')).toBe(''); });
  it('the label follows the language: fr has the NBSP, others and unknown languages do not', () => {
    expect(historyHeader('fr')).toBe(`Version${NB}:`);
    expect(historyHeader('fr-FR')).toBe(`Version${NB}:`);
    expect(historyHeader('en')).toBe('Version:');
    expect(historyHeader('de-DE')).toBe('Version:');
    expect(historyHeader('uz')).toBe('Version:');
    expect(historyHeader(undefined)).toBe('Version:');
  });
  it('historyRequest maps table, column, condition and refuses Null / empty', () => {
    expect(historyRequest(['T', 'Note', '[ID]=1'])).toEqual({ fn: 'ColumnHistory', expr: 'Note', domain: 'T', criteria: '[ID]=1' });
    expect(() => historyRequest(['T', 'Note', ''])).toThrow();
    expect(() => historyRequest(['T', 'Note', null])).toThrow();
    expect(() => historyRequest([null, 'Note', '[ID]=1'])).toThrow();
    expect(() => historyRequest(['T', null, '[ID]=1'])).toThrow();
  });
});
