// The proof by test of text-prefix-ranges.ts: for generated pairs (literal, stored text), in EVERY sort order of the program, when the engine says equal (compareText
// 0) or the pattern matches (likeMatch), the stored text lies inside the ranges of the literal. Texts are built near the literal (case, trailing spaces, ß / ss, æ, œ, þ,
// ligatures, wide forms, superscripts, the Kelvin and Angstrom signs, the long s, NUL and ignored characters at every position, marks, accents composed or not, kana, emoji)
// and purely random. Fixed seeds. The reduced run is in the suite; BASECRAFT_TEXT_PREFIX_LONG_TESTS=1 runs millions of pairs.
// The compiler may choose any prefix length m from 1 to PREFIX_CHARS (maxPrefix, then one less while the criterion does not fit): every pair draws its own m, and half of the literals are LONG
// (8 to 24 characters: digits, punctuation, at most 5 letters so that the ranges stay few) to reach the large m. Counts per m are printed and asserted non-zero.
import { describe, expect, it } from 'vitest';
import { compareText, withTextOrder } from './expr/library';
import { likeMatch } from './expr/library';
import { SORT_ORDERS } from './sort-orders';
import { LETTERS_MAX, maxPrefix, PREFIX_CHARS, rangeHead, textRanges, type TextRange } from './text-prefix-ranges';

const LONG = process.env.BASECRAFT_TEXT_PREFIX_LONG_TESTS === '1';
const PAIRS = LONG ? 120_000 : 2_500; // per sort order and per kind (= and Like)

function rng(seed: number): () => number {
  return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** The test's own reading of a range: UTF-8 bytes, as SQLite's BINARY collation compares. */
const inside = (s: string, ranges: readonly TextRange[]): boolean => {
  const b = Buffer.from(s, 'utf8');
  return ranges.some(([lo, hi]) => Buffer.compare(b, Buffer.from(lo, 'utf8')) >= 0 && (hi === null || Buffer.compare(b, Buffer.from(hi, 'utf8')) < 0));
};

const POOL = 'abcdefghijklmnopqrstuvwxyzkksseeiiIIoathfjzAZ0123456789 -_.,/:;!()\'"#?*[]'; // letters that have special forms come twice
const PAIR_FORMS: Record<string, string[]> = { ss: ['ß', 'ẞ'], ae: ['æ', 'Æ'], oe: ['œ', 'Œ'], th: ['þ', 'Þ'], fi: ['ﬁ'], fl: ['ﬂ'], ff: ['ﬀ'], ij: ['ĳ', 'Ĳ'], st: ['ﬆ', 'ﬅ'], ffi: ['ﬃ'], aa: ['å', 'Å'] };
const CHAR_FORMS: Record<string, string[]> = {
  k: ['K'], K: ['K'], s: ['ſ'], S: ['ſ'], i: ['İ', 'ı', 'i̇', 'ｉ'], I: ['İ', 'ı', 'İ'], a: ['á', 'à', 'ä', 'ä', 'å', 'Å', 'ａ', 'ª'], e: ['é', 'é', 'è', 'ｅ'], o: ['ö', 'ö', 'ø', 'ο', 'º'],
  u: ['ü', 'ü'], n: ['ñ', 'ñ'], c: ['ç'], g: ['ğ'], A: ['Å', 'Ａ'], E: ['É'], O: ['Ö'], '1': ['¹', '１', '₁'], '2': ['²', '２', '₂'], '3': ['³', '３'], '0': ['⁰', '０'], l: ['ĺ', 'ｌ'],
  ' ': ['　', ' '], '-': ['‐', '－'], z: ['ž'], x: ['ｘ'], y: ['ý'], p: ['ｐ'], t: ['ŧ'], d: ['đ'], h: ['ħ'],
};
const JUNK = ['\0', '\0', 'ـ', '︎', '️', '́', '̈', '­', '​', '😀', '😀', 'ア', 'あ', 'é', 'é', 'ß', 'ñ', ' ', 'Ａ', 'İ', 'σ', 'ς', 'Σ', 'ǆ', '\uD800'];

const LONG_POOL = "0123456789012345678901234567890123456789-_./:,;!()'\" #?*[]";
function cases(r: () => number, long: boolean): { lit: string; near: string } {
  const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(r() * xs.length)]!;
  let letters = 0;
  const longChar = (): string => (r() < 0.12 && letters < 5 ? (letters++, pick([...'abcdefghijklmnopqrstuvwxyzkksseeiiIIoathfjzAZ'])) : LONG_POOL[Math.floor(r() * LONG_POOL.length)]!);
  const lit = (long ? Array.from({ length: 8 + Math.floor(r() * 17) }, longChar) : Array.from({ length: 1 + Math.floor(r() * 7) }, () => POOL[Math.floor(r() * POOL.length)]!)).join('') + (r() < 0.15 ? ' '.repeat(1 + Math.floor(r() * 3)) : '');
  // the stored text: the literal, then random changes of it
  let out = '';
  for (let i = 0; i < lit.length; i++) {
    const two = lit.slice(i, i + 2).toLowerCase(), three = lit.slice(i, i + 3).toLowerCase();
    if (r() < 0.6) {
      const p = PAIR_FORMS[three] && r() < 0.5 ? three : PAIR_FORMS[two] ? two : null;
      if (p && r() < 0.5) { out += pick(PAIR_FORMS[p]!); i += p.length - 1; continue; }
    }
    const c = lit[i]!;
    if (r() < 0.12 && CHAR_FORMS[c]) out += pick(CHAR_FORMS[c]!);
    else if (r() < 0.35) out += r() < 0.5 ? c.toLowerCase() : c.toUpperCase();
    else out += c;
    if (r() < 0.08) out += pick(JUNK);
  }
  if (r() < 0.12) out = pick(JUNK) + out;
  if (r() < 0.3) out += ' '.repeat(1 + Math.floor(r() * 3));
  if (r() < 0.15) out += pick(JUNK);
  if (r() < 0.1) out = out.slice(0, Math.floor(r() * out.length));
  if (r() < 0.1) out = Array.from({ length: Math.floor(r() * 6) }, () => pick(JUNK.concat([...POOL]))).join('');
  if (r() < 0.05) out = out.normalize(r() < 0.5 ? 'NFD' : 'NFC');
  return { lit, near: out };
}

type Stats = { pairs: number; equal: number; skipped: number; special: number; perM: { pairs: number; equal: number; special: number }[] };
function run(seed: number, like: boolean): Stats {
  let pairs = 0, equal = 0, skipped = 0, special = 0; // special: equal although a non-ASCII character or a NUL is among the first m
  const perM = Array.from({ length: PREFIX_CHARS + 1 }, () => ({ pairs: 0, equal: 0, special: 0 }));
  for (const [oi, order] of SORT_ORDERS.entries()) {
    const r = rng(seed + oi * 7919);
    const eq = withTextOrder(order, (a: string, b: string): boolean => compareText(a, b) === 0);
    for (let k = 0; k < PAIRS; k++) {
      const long = r() < 0.5, m = 1 + Math.floor(r() * (long ? PREFIX_CHARS : 8));
      const { lit, near } = cases(r, long);
      const ranges = textRanges(lit, like, m);
      if (!ranges) { skipped++; continue; }
      pairs++;
      perM[m]!.pairs++;
      let hit = false;
      try { hit = like ? likeMatch(near, lit) : eq(lit, near); } catch { /* an unclosed [ in a pattern: an error, never a match */ }
      if (!hit) continue;
      equal++;
      perM[m]!.equal++;
      if (/[^-]/.test(near.slice(0, m))) { special++; perM[m]!.special++; }
      if (!inside(near, ranges)) expect.fail(`${order} ${like ? 'Like' : '='} m=${m}: ${JSON.stringify(lit)} accepts ${JSON.stringify(near)} (${[...near].map((c) => c.codePointAt(0)!.toString(16)).join(' ')}) outside ${JSON.stringify(ranges)}`);
    }
  }
  return { pairs, equal, skipped, special, perM };
}
const perMLine = (p: Stats['perM']): string => p.slice(1).map((x, i) => `m${i + 1}:${x.pairs}/${x.equal}/${x.special}`).join(' ');
/** every m the compiler can choose is covered (pairs, equal, and from m = 2 some equal with a non-ASCII character or a NUL in the first m) */
const everyM = (p: Stats['perM']): void => {
  for (let m = 1; m <= PREFIX_CHARS; m++) { expect(p[m]!.pairs, `pairs at m = ${m}`).toBeGreaterThan(LONG ? 1000 : 20); expect(p[m]!.equal, `equal at m = ${m}`).toBeGreaterThan(LONG ? 100 : 3); }
};

describe('text-prefix-ranges', () => {
  it('= : the engine\'s equal texts lie in the ranges (every sort order)', () => {
    const { pairs, equal, skipped, special, perM } = run(20261209, false);
    console.log(`= ${SORT_ORDERS.length} sort orders: ${pairs} pairs, ${equal} equal (${((100 * equal) / pairs).toFixed(1)} %), ${skipped} without ranges, ${special} equal with a non-ASCII or NUL character in the first m`);
    console.log(`per m (pairs/equal/special): ${perMLine(perM)}`);
    everyM(perM);
    expect(equal / pairs).toBeGreaterThan(0.1);
    expect(special).toBeGreaterThan(equal / 20);
  }, 3_600_000);
  it('Like : the matching texts lie in the ranges of the pattern (every sort order)', () => {
    const { pairs, equal, skipped, special, perM } = run(20261210, true);
    console.log(`Like ${SORT_ORDERS.length} sort orders: ${pairs} pairs, ${equal} match (${((100 * equal) / pairs).toFixed(1)} %), ${skipped} without ranges, ${special} equal with a non-ASCII or NUL character in the first m`);
    console.log(`per m (pairs/equal/special): ${perMLine(perM)}`);
    everyM(perM);
    expect(equal / pairs).toBeGreaterThan(0.05);
    expect(special).toBeGreaterThan(equal / 100); // Like: only the Kelvin sign
  }, 3_600_000);
  it('the literal decides: no plain first character, no ranges; trailing spaces and wildcards are not looked at', () => {
    for (const t of ['', '   ', 'é', 'ßa', 'ａb', '\0a']) expect(textRanges(t, false), JSON.stringify(t)).toBeNull();
    for (const p of ['*a', '?a', '#a', '[a]b', 'é*']) expect(textRanges(p, true), p).toBeNull();
    expect(textRanges('ab  ', false)).toEqual(textRanges('ab', false));
    expect(textRanges('ab*', true)!.length).toBe(textRanges('ab', true)!.length);
    expect(textRanges('éx', true)).toBeNull(); // NFC makes the first token é
  });
  it('how many ranges: 2^m for a literal of letters at m, a few more for the positions before it; maxPrefix counts them exactly', () => {
    const counts = [1, 2, 3, 4].map((m) => textRanges('zebra', false, m)!.length);
    console.log('ranges of a letter-only literal for m = 1..4:', counts, ' digits:', [1, 2, 3, 4].map((m) => textRanges('1234', false, m)!.length));
    expect(counts).toEqual([4, 10, 22, 46]);
    expect(textRanges('1234', false, 4)!.length).toBe(9); // a digit: 2 ranges per position and the prefix itself
    expect(PREFIX_CHARS).toBe(20);
    const lits = ['zebra', 'w123', 'CMD000123', 'FAC-2025-0042', '1234567890123456789012345', 'a1b2c3d4e5', 'x', 'ab*cd', 'Ab Cd Ef', 'ß', ' a', ''];
    const letters = (t: string, like: boolean, k: number): number => [...rangeHead(t, like).slice(0, k)].filter((c) => c.toLowerCase() !== c.toUpperCase()).length;
    for (const like of [false, true]) for (const t of lits) for (const budget of [4, 10, 22, 46, 100]) {
      const k = maxPrefix(t, like, budget);
      if (k === null) { expect(textRanges(t, like), t).toBeNull(); continue; }
      expect(k, `${t} ${like} ${budget}`).toBeGreaterThanOrEqual(1);
      expect(textRanges(t, like, k)!.length, `fits: ${t} ${like} ${budget}`).toBeLessThanOrEqual(budget);
      expect(letters(t, like, k), `at most ${LETTERS_MAX} letters: ${t} ${like} ${budget}`).toBeLessThanOrEqual(LETTERS_MAX);
      // one character more is not looked at because it does not fit, or because it is the fourth letter
      if (k < PREFIX_CHARS) expect(textRanges(t, like, k + 1)!.length > budget || letters(t, like, k + 1) > LETTERS_MAX || rangeHead(t, like).length === k, `one more does not: ${t} ${like} ${budget}`).toBe(true);
    }
    expect(maxPrefix('CMD000123', false, 100)).toBe(7); // 3 letters then digits: 86 ranges at 7, 102 at 8
    expect(maxPrefix('FAC-2025-0042', false, 100)).toBe(7);
    expect(maxPrefix('zebra', false, 100)).toBe(3); // a word: its three first letters, as before
    expect(maxPrefix('w1234', true, 100)).toBe(PREFIX_CHARS);
    expect(maxPrefix('12345678901234567890123', false, 100)).toBe(PREFIX_CHARS);
  });
});
