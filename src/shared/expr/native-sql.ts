// Native SQLite form of an expression that ends a condition (WHERE, HAVING, ON) or a result column: arithmetic, comparisons, And/Or/Not,
// Is Null, In, Between, concatenation and a few text and date functions, over columns and literals.
//
// Exactness by construction: the native form is never used alone. It is `CASE WHEN <guards> THEN <native> ELSE <the JavaScript form> END`, and the
// guards of a row hold only when the row's values are the plain ones the native form is proved for (the class of each stored value, its range, its
// shape: ASCII text, a canonical date), and when no step can fail or leave the range where SQLite and the evaluator compute the same double. Every
// other row, a Null included where a guard would be Null, takes the JavaScript form as before: the same rows, order, values, types and Nulls.
// The proofs sit beside each construct. Differential test: native-sql.test.ts (random data, every shape, native against JavaScript).
//
// ponytail: refused (null) rather than approximated: Single, Decimal (any literal with a point), Yes/No columns, text order comparisons, Like, anything
// with a locale (a number or a date turned into text), functions not listed. Add a shape here only with its differential case.
import type { Expr, BinOp } from './ast';
import { canonicalSerial, numLiteral } from './library';
import { quoteIdent, sameName } from '../field-types';
import type { SqlCompileCtx } from './sql';

type Kind = 'long' | 'int' | 'dbl' | 'cur' | 'wl' | 'unk';
/** `wl`: a Long when its value fits one (typedResult's rule), else a Double: `longG` are the guards that make it a Long. `unk`: the kind depends on the row (IIf). */
type NV =
  | { c: 'num'; sql: string; kind: Kind; mag: number; longG?: string[] }
  | { c: 'bool'; sql: string }
  | { c: 'text'; sql: string; ascii: string[]; parts: number }
  | { c: 'date'; sql: string }
  | { c: 'nil' };
export interface Native { sql: string; guard: string }

const MAX_SQL = 6000, MAX_NODES = 40, MAX_MAG = 300, LEAF_MAG = 38, LONG = 2147483647, TEXT_CAP = 65536, MAX_PARTS = 16;
const DBL_MAX = '1.7976931348623157e308';
class Refuse extends Error {}
const no = (): never => { throw new Refuse(); };

const lit = (n: number): string => { const s = Number.isInteger(n) && Math.abs(n) < 1e15 ? `${n}.0` : String(n); return n < 0 ? `(${s})` : s; };
const quoted = (s: string): string => `'${s.replace(/'/g, "''")}'`;
const PRINTABLE = /^[ -~]*$/, SAFE = /^[ -&(-~]*$/; // SAFE: printable, no single quote (a literal with one is the parameter's job)
const CANON_SHAPE = "'[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9] [0-9][0-9]:[0-9][0-9]:[0-9][0-9]'";
const COMPARE: Partial<Record<BinOp, string>> = { '=': '=', '<>': '<>', '<': '<', '<=': '<=', '>': '>', '>=': '>=' };
const WHOLE = (k: Kind): boolean => k === 'long' || k === 'int';

/** The native form of `e` as a condition (1, 0 or NULL) or a column value, or null when no native form is proved for it. */
export function nativeOf(e: Expr, ctx: SqlCompileCtx, as: 'truth' | 'value'): Native | null {
  const guards = new Set<string>();
  let nodes = 0;
  const g = (s: string): void => { guards.add(s); };
  const leaf = (x: Expr & { k: 'id' | 'subject' }): { sql: string; type: string; size?: string } => {
    const r = x.k === 'subject' ? (ctx.subject === undefined ? no() : { name: ctx.subject }) : x;
    const ref = ctx.ref?.(r);
    if (ref) return ref.type === null || ref.params.length > 0 ? no() : { sql: ref.sql, type: ref.type, ...(ref.size && { size: ref.size }) };
    if ((r as { table?: string }).table !== undefined) no();
    const f = ctx.fields.find((y) => sameName(y.name, r.name)) ?? no();
    return { sql: quoteIdent(f.name), type: f.type, ...(f.numberSize && { size: f.numberSize }) };
  };
  const num = (sql: string, kind: Kind, mag = LEAF_MAG, longG?: string[]): NV => ({ c: 'num', sql, kind, mag, ...(longG && { longG }) });
  const needLong = (v: Extract<NV, { c: 'num' }>): void => { if (v.kind === 'wl') v.longG!.forEach(g); else if (v.kind === 'unk' || v.kind === 'dbl' || v.kind === 'cur') no(); };

  const column = (x: Expr & { k: 'id' | 'subject' }): NV => {
    const { sql: s, type, size } = leaf(x);
    switch (type) {
      case 'autoNumber': case 'number': case 'currency': {
        if (type === 'number' && (size === 'single' || size === 'decimal')) return no();
        // fromStored: a stored integer or double is that number (Number(bigint) and CAST(.. AS REAL) round alike); anything else (text, BLOB, an infinity) is not this plain case.
        // A stored 1.5 in an Integer or Long column (INTEGER affinity keeps a REAL) is not a whole number: only a SQLite integer is native there. A Long Integer, Byte or AutoNumber has no explicit kind: its kind is read from the value (a whole number within a Long), so only such an integer is native.
        const own = type === 'currency' ? 'cur' : type === 'number' && size === 'integer' ? 'int' : type === 'number' && size === 'double' ? 'dbl' : 'long';
        g(own === 'long' || own === 'int' ? `(${s} IS NULL OR (typeof(${s}) = 'integer' AND ${s} BETWEEN -${LONG} AND ${LONG}))`
          : `(${s} IS NULL OR (typeof(${s}) IN ('integer', 'real') AND ${s} BETWEEN -1e${LEAF_MAG} AND 1e${LEAF_MAG}))`);
        return num(`CAST(${s} AS REAL)`, own);
      }
      case 'shortText': case 'longText': {
        g(`(${s} IS NULL OR (typeof(${s}) = 'text' AND octet_length(${s}) <= ${TEXT_CAP}))`);
        return { c: 'text', sql: s, ascii: [`(${s} IS NULL OR (${s} NOT GLOB '*[^ -~]*' AND length(${s}) = length(CAST(${s} AS BLOB))))`], parts: 1 };
      }
      case 'dateTime': {
        // the stored shape and a real date (datetime() renormalizes an impossible one, and hour 24 only with a modifier: '2025-03-05 24:00:00' is no date for the evaluator), from 1899-12-30: there a serial grows with the instant, so the order of the texts is the order of the dates
        g(`(${s} IS NULL OR (typeof(${s}) = 'text' AND ${s} >= '1899-12-30 00:00:00' AND ${s} GLOB ${CANON_SHAPE} AND datetime(${s}, '+0 seconds') = ${s}))`);
        return { c: 'date', sql: s };
      }
      default: return no();
    }
  };
  const ascii = (v: Extract<NV, { c: 'text' }>): void => v.ascii.forEach(g);
  const text = (v: NV): Extract<NV, { c: 'text' }> => (v.c === 'text' ? v : no());
  const date = (v: NV): Extract<NV, { c: 'date' }> => (v.c === 'date' ? v : no());
  const numeric = (v: NV): Extract<NV, { c: 'num' }> => (v.c === 'num' ? v : no());
  /** A literal whole number written in the expression (a count, a start, a number of days). */
  const intLit = (x: Expr, lo: number, hi: number): number => {
    const neg = x.k === 'un' && x.op === '-', y = neg ? (x as { e: Expr }).e : x;
    if (y.k !== 'num' || !/^\d+$/.test(y.v)) return no();
    const n = (neg ? -1 : 1) * Number(y.v);
    return n >= lo && n <= hi ? n : no();
  };
  const strLit = (x: Expr): string => (x.k === 'str' && SAFE.test(x.v) && x.v.length <= 100 ? x.v : no());

  const arith = (op: '+' | '-' | '*', a: Extract<NV, { c: 'num' }>, b: Extract<NV, { c: 'num' }>): NV => {
    if (a.kind === 'unk' || b.kind === 'unk') return no();
    // typedResult (evaluate.ts): Currency in * with a Currency or a whole number, in + and - beside anything but a Decimal (none here); Integer with Integer; Double unless both are whole
    const curRule = op === '*' ? (a.kind === 'cur' && (b.kind === 'cur' || b.kind === 'wl' || WHOLE(b.kind))) || (b.kind === 'cur' && (a.kind === 'wl' || WHOLE(a.kind))) : a.kind === 'cur' || b.kind === 'cur';
    const raw = `(${a.sql} ${op} ${b.sql})`;
    const mag = op === '*' ? a.mag + b.mag : Math.max(a.mag, b.mag) + 1;
    if (mag > MAX_MAG) no();
    if (curRule) {
      for (const v of [a, b]) if (v.kind === 'wl') needLong(v); // the rule asks whether the other side is a Long
      const x = `(${raw} * 10000.0)`;
      // toCurrency: round(x) / 10000 when x is within 1e9 and not near a tie; else the text rounding (the JavaScript form)
      g(`(${raw} IS NULL OR (abs(${x}) < 1e9 AND abs(${x} - round(${x})) < 0.499999))`);
      return num(`(round(${x}) / 10000.0)`, 'cur', mag);
    }
    if (a.kind === 'int' && b.kind === 'int') return num(raw, 'int', mag);
    if (!(a.kind === 'wl' || WHOLE(a.kind)) || !(b.kind === 'wl' || WHOLE(b.kind))) return num(raw, 'dbl', mag);
    return num(raw, 'wl', mag, [...(a.longG ?? []), ...(b.longG ?? []), `(${raw} IS NULL OR ${raw} BETWEEN -${LONG} AND ${LONG})`]);
  };

  const call = (x: Expr & { k: 'call' }): NV => {
    const a = x.args;
    switch (x.name) {
      case 'Len': { if (a.length !== 1) return no(); const s = text(val(a[0]!)); ascii(s); return num(`CAST(length(${s.sql}) AS REAL)`, 'long', 10); }
      case 'UCase': case 'LCase': {
        if (a.length !== 1) return no();
        const s = text(val(a[0]!)); ascii(s);
        return { c: 'text', sql: `${x.name === 'UCase' ? 'upper' : 'lower'}(${s.sql})`, ascii: s.ascii, parts: s.parts };
      }
      case 'Left': case 'Right': {
        if (a.length !== 2) return no();
        const n = intLit(a[1]!, 0, 1_000_000), s = text(val(a[0]!)); ascii(s);
        return { c: 'text', sql: x.name === 'Left' || n === 0 ? `substr(${s.sql}, 1, ${n})` : `substr(${s.sql}, -${n})`, ascii: s.ascii, parts: s.parts };
      }
      case 'Mid': {
        if (a.length !== 2 && a.length !== 3) return no();
        const start = intLit(a[1]!, 1, 1_000_000), len = a.length === 3 ? intLit(a[2]!, 0, 1_000_000) : undefined, s = text(val(a[0]!)); ascii(s);
        return { c: 'text', sql: `substr(${s.sql}, ${start}${len === undefined ? '' : `, ${len}`})`, ascii: s.ascii, parts: s.parts };
      }
      case 'InStr': {
        // InStr(text, literal): the first place of the literal, case ignored (the text mode); both ASCII, so one position is one character
        if (a.length !== 2) return no();
        const needle = strLit(a[1]!), s = text(val(a[0]!));
        if (needle === '') return no();
        ascii(s);
        return num(`CAST(instr(lower(${s.sql}), ${quoted(needle.toLowerCase())}) AS REAL)`, 'long', 10);
      }
      case 'Year': case 'Month': case 'Day': case 'Hour': case 'Minute': case 'Second': {
        if (a.length !== 1) return no();
        const d = date(val(a[0]!)), at = { Year: [1, 4], Month: [6, 2], Day: [9, 2], Hour: [12, 2], Minute: [15, 2], Second: [18, 2] }[x.name]!;
        return num(`CAST(substr(${d.sql}, ${at[0]}, ${at[1]}) AS REAL)`, 'int', 10);
      }
      case 'DateDiff': {
        if (a.length !== 3) return no();
        const iv = strLit(a[0]!).toLowerCase(), p = date(val(a[1]!)), q = date(val(a[2]!));
        const ym = (d: string): string => `(CAST(substr(${d}, 1, 4) AS REAL) * 12 + CAST(substr(${d}, 6, 2) AS REAL))`;
        // 'd' counts the days between the two calendar dates: both noon-free Julian days are x.5, so the difference is whole and exact
        const sql = iv === 'd' || iv === 'y' ? `(julianday(substr(${q.sql}, 1, 10)) - julianday(substr(${p.sql}, 1, 10)))`
          : iv === 'yyyy' ? `(CAST(substr(${q.sql}, 1, 4) AS REAL) - CAST(substr(${p.sql}, 1, 4) AS REAL))`
            : iv === 'm' ? `(${ym(q.sql)} - ${ym(p.sql)})` : no();
        return num(sql, 'long', 10);
      }
      case 'DateAdd': {
        // DateAdd('d', n, date): the same wall clock n days later; the result must itself stay a canonical date from 1899-12-30 (a year beyond 9999 or a negative serial: the JavaScript form)
        if (a.length !== 3 || strLit(a[0]!).toLowerCase() !== 'd') return no();
        const k = intLit(a[1]!, -100_000, 100_000), d = date(val(a[2]!));
        const sql = `datetime(${d.sql}, '${k < 0 ? '-' : '+'}${Math.abs(k)} days')`;
        g(`(${d.sql} IS NULL OR (${sql} IS NOT NULL AND ${sql} >= '1899-12-30 00:00:00'))`);
        return { c: 'date', sql };
      }
      case 'Format': {
        if (a.length !== 2) return no();
        const d = date(val(a[0]!)), f = strLit(a[1]!), s = d.sql;
        const parts: Record<string, string> = { 'yyyy-mm': `substr(${s}, 1, 7)`, 'yyyy-mm-dd': `substr(${s}, 1, 10)`, yyyy: `substr(${s}, 1, 4)`, mm: `substr(${s}, 6, 2)`, dd: `substr(${s}, 9, 2)`,
          yyyymm: `(substr(${s}, 1, 4) || substr(${s}, 6, 2))` };
        const sql = parts[f] ?? no();
        g(`${s} IS NOT NULL`); // Format(Null, ...) is not Null: the JavaScript form
        return { c: 'text', sql, ascii: [], parts: 1 };
      }
      case 'IIf': {
        if (a.length !== 3) return no();
        const c = val(a[0]!), p = val(a[1]!), q = val(a[2]!);
        if (c.c !== 'bool') return no();
        // only a condition that is a truth value (a comparison, And, Or, Not, Is Null): a Null is false, so ELSE
        const cls = p.c === 'nil' ? q.c : p.c;
        if (cls === 'nil' || (p.c !== 'nil' && q.c !== 'nil' && p.c !== q.c)) return no();
        const sql = `CASE WHEN ${c.sql} THEN ${p.c === 'nil' ? 'NULL' : p.sql} ELSE ${q.c === 'nil' ? 'NULL' : q.sql} END`;
        if (cls === 'num') return num(sql, 'unk', Math.max(p.c === 'num' ? p.mag : 0, q.c === 'num' ? q.mag : 0));
        if (cls === 'bool') return { c: 'bool', sql };
        if (cls === 'date') return { c: 'date', sql };
        const tp = [p, q].filter((v): v is Extract<NV, { c: 'text' }> => v.c === 'text');
        return { c: 'text', sql, ascii: tp.flatMap((v) => v.ascii), parts: Math.max(...tp.map((v) => v.parts)) };
      }
      default: return no();
    }
  };

  const val = (x: Expr): NV => {
    if (++nodes > MAX_NODES) no();
    switch (x.k) {
      case 'num': { const v = numLiteral(x.v); if (v === null || v.t !== 'num' || v.d !== undefined || !/^\d+$/.test(x.v) || Number(x.v) > LONG) return no(); return num(lit(Number(x.v)), 'long', Math.ceil(Math.log10(Number(x.v) + 1)) + 1); }
      case 'str': return { c: 'text', sql: SAFE.test(x.v) && x.v.length <= 1000 ? quoted(x.v) : no(), ascii: [], parts: 1 };
      case 'date': { const n = canonicalSerial(x.v); return n !== null && n >= 0 ? { c: 'date', sql: quoted(x.v) } : no(); }
      case 'bool': return { c: 'bool', sql: x.v ? '1' : '0' };
      case 'null': return { c: 'nil' };
      case 'id': case 'subject': return column(x);
      case 'un': {
        const v = val(x.e);
        if (x.op === 'Not') return v.c === 'bool' ? { c: 'bool', sql: `(NOT ${v.sql})` } : no();
        // -v keeps the kind (unary: num(-v, v.k)); a literal's sign is part of the number
        const n = numeric(v);
        return num(`(-${n.sql})`, n.kind, n.mag, n.longG);
      }
      case 'bin': {
        if ((x.op === '=' || x.op === '<>') && (x.l.k === 'bool' || x.r.k === 'bool')) return no(); // x = True asks for truth, not equality
        const l = val(x.l), r = val(x.r);
        const cmp = COMPARE[x.op];
        if (cmp) {
          if (l.c === 'num' && r.c === 'num') return { c: 'bool', sql: `(${l.sql} ${cmp} ${r.sql})` };
          if (l.c === 'date' && r.c === 'date') return { c: 'bool', sql: `(${l.sql} ${cmp} ${r.sql})` };
          if (l.c === 'text' && r.c === 'text' && (x.op === '=' || x.op === '<>')) {
            // text equality is the engine's key (text-equality.ts): for printable ASCII, the lower case without the end spaces, in every order but Turkish (I is a dotless i there: the constant test)
            ascii(l); ascii(r);
            g("bc_gkey('I') = 'i'");
            return { c: 'bool', sql: `(lower(rtrim(${l.sql}, ' ')) ${cmp} lower(rtrim(${r.sql}, ' ')))` };
          }
          return no();
        }
        if (x.op === 'And' || x.op === 'Or') return l.c === 'bool' && r.c === 'bool' ? { c: 'bool', sql: `(${l.sql} ${x.op === 'And' ? 'AND' : 'OR'} ${r.sql})` } : no();
        if (x.op === '&' || (x.op === '+' && l.c === 'text')) {
          // & reads a Null as the empty text, but Null & Null is Null; + of two texts is Null with a Null. The text built may not pass MAX_BUILT_TEXT (each part is at most TEXT_CAP, at most MAX_PARTS parts)
          if (l.c !== 'text' || r.c !== 'text') return no();
          const parts = l.parts + r.parts;
          if (parts > MAX_PARTS) no();
          const sql = x.op === '+' ? `(${l.sql} || ${r.sql})` : `CASE WHEN ${l.sql} IS NULL AND ${r.sql} IS NULL THEN NULL ELSE COALESCE(${l.sql}, '') || COALESCE(${r.sql}, '') END`;
          return { c: 'text', sql, ascii: [...l.ascii, ...r.ascii], parts };
        }
        if (x.op === '+' || x.op === '-' || x.op === '*') return arith(x.op, numeric(l), numeric(r));
        if (x.op === '/') {
          const a = numeric(l), b = numeric(r);
          if (a.kind === 'unk' || b.kind === 'unk') return no();
          const sql = `(${a.sql} / ${b.sql})`;
          g(`(${b.sql} IS NULL OR ${b.sql} <> 0)`);
          g(`(${sql} IS NULL OR ${sql} BETWEEN -1e${LEAF_MAG} AND 1e${LEAF_MAG})`);
          return num(sql, 'dbl', LEAF_MAG);
        }
        return no();
      }
      case 'isnull': {
        const v = val(x.e);
        return v.c === 'nil' ? no() : { c: 'bool', sql: `(${v.sql} IS ${x.not ? 'NOT ' : ''}NULL)` };
      }
      case 'in': {
        const v = numeric(val(x.e));
        if (x.list.length === 0 || x.list.length > 50) return no();
        const items = x.list.map((y) => { const i = numeric(val(y)); return /^\(?-?[0-9.e+]+\)?$/.test(i.sql) ? i.sql : no(); }); // literals only
        return { c: 'bool', sql: `(${v.sql} ${x.not ? 'NOT ' : ''}IN (${items.join(', ')}))` };
      }
      case 'between': {
        // literal bounds, so their order is known here (Between takes them in either order); a number or a date, as the value
        const v = val(x.e), lo = val(x.lo), hi = val(x.hi);
        const lit2 = (n: NV): string | undefined => ((n.c === 'num' && /^\(?-?[0-9.e+]+\)?$/.test(n.sql)) || (n.c === 'date' && n.sql.startsWith("'")) ? n.sql : undefined);
        const [p, q] = [lit2(lo), lit2(hi)];
        if (p === undefined || q === undefined || lo.c !== hi.c || v.c !== lo.c || (v.c !== 'num' && v.c !== 'date')) return no();
        const swap = lo.c === 'num' ? Number(p.replace(/[()]/g, '')) > Number(q.replace(/[()]/g, '')) : p > q;
        return { c: 'bool', sql: `(${v.sql} ${x.not ? 'NOT ' : ''}BETWEEN ${swap ? q : p} AND ${swap ? p : q})` };
      }
      case 'call': return call(x);
      default: return no();
    }
  };

  try {
    const v = val(e);
    let sql: string;
    if (as === 'truth') { if (v.c !== 'bool') return null; sql = v.sql; }
    else if (v.c === 'num') sql = `(${v.sql} + 0.0)`; // never -0, as num()
    else if (v.c === 'bool') sql = `(${v.sql} + 0.0)`; // a Yes/No is 1.0 or 0.0 (a REAL, as outSql gives it)
    else if (v.c === 'text' || v.c === 'date') sql = v.sql; // a date is its canonical text
    else return null;
    const guard = [...guards].join(' AND ');
    if (guard.length === 0 || sql.length + guard.length > MAX_SQL) return null;
    return { sql, guard };
  } catch (x) { if (x instanceof Refuse) return null; throw x; }
}
