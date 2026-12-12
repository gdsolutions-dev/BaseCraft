// The byte ranges of a stored text that hold EVERY text the engine's `=` (compareText: engineKey equal) or `Like` (likeMatch) can accept for a given
// literal or pattern. An index of the column is in SQLite's byte order (UTF-8: code point order), the engine's comparison is not, so the ranges only
// give a SUPERSET: the index reads them, the engine's own condition still decides. Pure, no I/O. Proof (checked by text-prefix-ranges.test.ts, which
// compares every sort order of the program with the engine over generated texts near the literal):
//
// Let p be the first m characters of the literal, all plain ASCII (printable, none that the rule or a Like pattern treats specially), and s a stored text.
// - engineKey(s) is built character by character on ASCII: an ASCII character (not NUL) becomes its lower case (Turkish: I is ı, which only means
//   the two cases of I and i are both kept below), spaces count except at the end, and nothing but a non-ASCII character or a NUL can change the key
//   of an ASCII character before it (NFD never composes; the one context rule, Turkish I + U+0307, only turns I into i). Everything that merges a
//   different text into p (ß for ss, æ, œ, þ, ligatures, wide and compatibility forms, the Kelvin and Angstrom signs, İ, ignored characters...) is
//   a NON-ASCII character; the characters the engine ignores are non-ASCII or NUL. Sort orders only add or remove equalities between such characters
//   (Turkish: i / İ and I / ı; the Nordic and Icelandic ones, the letters of their own: only remove), never between ASCII ones.
// - So if the key of s is that of the literal, read s from the left, t = the number of its leading plain ASCII characters (not NUL):
//   t >= m: its first m characters have the same lower case as p: a case variant of p: the range of that variant.
//   t < m, and the next character is non-ASCII: the first t characters are a case variant of p's first t: that variant followed by anything from U+0080.
//   t < m, and the next one is NUL (the engine drops it; Like does not, a NUL matches no plain character): that variant followed by NUL: [variant, variant + \x01).
// - Trailing spaces of the literal are dropped first (the engine ignores them, a stored text without them is equal): a prefix range holds a stored
//   text that has them. Leading and inner spaces count and are plain.
// - Like: the value and the pattern are NFC-normalized first (the pattern here too), a literal token matches a character of the value whose lower case
//   is its own: an ASCII variant, or a non-ASCII character (the Kelvin sign for k). NFC only composes an ASCII character with a following mark (the
//   composed character matches no plain token) or maps a non-ASCII singleton to an ASCII one (Kelvin to K: it is a non-ASCII character of s, in the range above).
// - A stored BLOB sorts after every text: the range "from U+0080 on" at position 0 has no upper end, it holds them. (Which the engine reads as an error: nothing to keep.)
//
// Not given (null): an empty literal, one that starts with a character that is not plain, any `<>`, Not In, Not Like, ordering comparison (the engine's order is not byte order).

/**
 * The most leading characters of a literal the ranges ever look at (the compiler takes fewer when the range budget asks for it, see maxPrefix). 20: a business code (« FAC-2025-0042 ») is 13 to 17
 * characters, and a literal of digits costs 2m + 1 ranges; past 20 characters the rows left are those of one value anyway. See maxPrefix for what the compiler really takes.
 */
export const PREFIX_CHARS = 20;

export type TextRange = readonly [lo: string, hi: string | null];

const SPECIAL_LIKE = '*?#[';
const plain = (c: string, like: boolean): boolean => c >= ' ' && c <= '~' && !(like && SPECIAL_LIKE.includes(c));
/** The string just after every text that starts with `v` (v is plain ASCII, not empty). */
export const after = (v: string): string => v.slice(0, -1) + String.fromCharCode(v.charCodeAt(v.length - 1) + 1);

/**
 * The head of `text`: its leading plain characters, at most `m`, once the trailing spaces are dropped (a Like pattern: once NFC-normalized); '' when it has none.
 * The ranges depend on the head and on nothing else of the text, so two literals with the same head have the same ranges: the compiler builds them once
 * for a list of thousands of literals that share their beginning. Linear in the text: the trailing spaces go by a loop, not by / +$/, which tries every
 * space of a long run that is not at the end (32,000 spaces then a letter: a second; a megabyte: minutes).
 */
export function rangeHead(text: string, like: boolean, m: number = PREFIX_CHARS): string {
  const t = like ? text.normalize('NFC') : text;
  let end = t.length;
  if (!like) while (end > 0 && t.charCodeAt(end - 1) === 32) end--;
  let n = 0;
  while (n < m && n < end && plain(t[n]!, like)) n++;
  return t.slice(0, n);
}

/** The most letters of a literal the ranges look at: a letter doubles the case variants (22 ranges at 3 letters, 46 at 4, 94 at 5) and every range costs the planner about 7 microseconds, so a word is looked at as before (3 letters
 *  select it); the characters after the third letter are only looked at up to the next letter: the digits and punctuation of a code (« CMD000123 », « FAC-2025-0042 »), which cost 2V ranges each, V the variants. */
export const LETTERS_MAX = 3;

/**
 * The largest m (1 to PREFIX_CHARS) at which the compiler looks at `text`: `textRanges(text, like, m)` holds at most `budget` ranges, and m stops before the letter after the third (LETTERS_MAX).
 * PREFIX_CHARS when the whole head qualifies, null when there is no head (textRanges is null). Counted, never built (2^20 variants): with a head of n characters and V_j the case variants of its
 * first j, the ranges are per * (V_0 + ... + V_(n-1)) + V_n, per = 2 for `=` (NUL and non-ASCII at each position), 1 for Like. The count only grows with m: an upper bound of what the compiler's deduplicated ranges hold.
 */
export function maxPrefix(text: string, like: boolean, budget: number): number | null {
  const head = rangeHead(text, like);
  if (!head) return null;
  const per = like ? 1 : 2;
  let v = 1, sum = 0, letters = 0;
  for (let m = 1; m <= head.length; m++) {
    const c = head[m - 1]!, letter = c.toLowerCase() !== c.toUpperCase();
    if (letter && ++letters > LETTERS_MAX) return m - 1;
    sum += v;
    if (letter) v *= 2;
    if (per * sum + v > budget) return m - 1;
  }
  return PREFIX_CHARS;
}

/** The ranges for `text` looking at its first `m` characters, or null when there is no plain one. `like`: `text` is a Like pattern. */
export function textRanges(text: string, like: boolean, m: number = PREFIX_CHARS): TextRange[] | null {
  const head = rangeHead(text, like, m);
  return head ? headRanges(head, like) : null;
}

/** The ranges of a head (rangeHead: never empty), taken as it is: a space at its end is a space INSIDE the literal ('ab  cd' at 3 characters: 'ab '), and counts. */
export function headRanges(t: string, like: boolean): TextRange[] {
  const n = t.length;
  const out: TextRange[] = [];
  let variants = [''];
  for (let j = 0; j < n; j++) {
    for (const v of variants) {
      if (!like) out.push([v, v + '\x01']); // a NUL after j characters, which the engine drops
      out.push([v + '\u0080', j ? after(v) : null]); // a non-ASCII character after j characters
    }
    const c = t[j]!, lo = c.toLowerCase(), up = c.toUpperCase();
    variants = variants.flatMap((v) => (lo === up ? [v + c] : [v + lo, v + up]));
  }
  for (const v of variants) out.push([v, after(v)]);
  return out;
}
