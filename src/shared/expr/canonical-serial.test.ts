// canonicalSerial (library.ts) gives, bit for bit, the number the general path gives (parseDateTime, then toSerial) for every stored date-time, and null for what it does not take.
import { describe, expect, it } from 'vitest';
import { canonicalSerial, toSerial } from './library';
import { parseDateTime } from '../locale-format';
import { fromStored } from './evaluate';
import { f } from '../test-fixtures';

const POINT = { locale: 'en-US', decimalSep: '.', groupSep: '', dateOrder: 'MDY' as const, dateSep: '/' };
const general = (s: string): number | null => { const iso = parseDateTime(s, POINT); return iso === null ? null : toSerial(iso); };
const p = (n: number, w: number): string => String(n).padStart(w, '0');
const same = (a: number | null, b: number | null): boolean => (a === null ? b === null : b !== null && Object.is(a, b));

describe('canonicalSerial', () => {
  it('gives the general path\'s number for every canonical shape', () => {
    let seen = 0;
    const rnd = (n: number): number => Math.floor(Math.random() * n);
    for (let i = 0; i < 2_000_000; i++) {
      const s = `${p(100 + rnd(9900), 4)}-${p(1 + rnd(12), 2)}-${p(1 + rnd(31), 2)} ${p(rnd(24), 2)}:${p(rnd(60), 2)}:${p(rnd(60), 2)}`;
      const g = general(s), c = canonicalSerial(s);
      if (!same(c, g)) expect(c, s).toBe(g);
      if (c !== null) seen++;
    }
    expect(seen).toBeGreaterThan(1_900_000);
  });
  it('every day of every year 0100-9999 at the edges of the day, leap days included', () => {
    for (let y = 100; y <= 9999; y++) for (let mo = 1; mo <= 12; mo++) for (const d of [1, 28, 29, 30, 31]) for (const t of ['00:00:00', '23:59:59', '12:00:01']) {
      const s = `${p(y, 4)}-${p(mo, 2)}-${p(d, 2)} ${t}`;
      const g = general(s), c = canonicalSerial(s);
      if (!same(c, g)) expect(c, s).toBe(g);
    }
  });
  it('around 1899-12-30, before it counts the time backwards', () => {
    for (const s of ['1899-12-30 00:00:00', '1899-12-30 06:00:00', '1899-12-29 18:00:00', '1899-12-29 23:59:59', '1899-12-31 00:00:00', '1900-02-28 00:00:00', '1900-03-01 00:00:00', '0100-01-01 00:00:00', '9999-12-31 23:59:59', '1850-06-01 12:00:00']) expect(same(canonicalSerial(s), general(s)), s).toBe(true);
    expect(canonicalSerial('1899-12-29 18:00:00')).toBe(-1.75);
  });
  it('what it does not take goes to the general path', () => {
    for (const s of ['2023-02-29 10:00:00', '2025-13-01 00:00:00', '2025-00-10 00:00:00', '2025-03-00 00:00:00', '2025-03-05 24:00:00', '2025-03-05 10:60:00', '2025-03-05 10:00:60', '0099-01-01 00:00:00', '0000-01-01 00:00:00',
      '2025-03-05T10:20:30', '2025-03-05 10:20:30.5', '2025-3-5 1:2:3', '2025-03-05', ' 2025-03-05 10:20:30', '2025-03-05 10:20:3x', '２０２５-03-05 10:20:30', '', 'hello', '2025-03-05 10:20:30\n', '+025-03-05 10:20:30', '2025-02-30 00:00:00']) {
      expect(canonicalSerial(s), s).toBeNull();
    }
  });
  it('fromStored of a date-time column is unchanged', () => {
    const field = f('D', 'dateTime');
    for (const s of ['2025-03-05 10:20:30', '1899-12-29 18:00:00', '2025-03-05', '2025-3-5', 'hello', '2023-02-29 10:00:00', '0050-01-01 00:00:00']) {
      const v = fromStored(field, s);
      const iso = parseDateTime(s, POINT);
      expect(JSON.stringify(v), s).toBe(JSON.stringify(iso === null ? { t: 'str', v: s } : { t: 'date', v: toSerial(iso) }));
    }
  });
});
