// Deterministic data of the query battery. Pure and version-independent: no product import, so each BaseCraft version
// builds its own base from the same rows and the Access side imports the same rows as CSV.
export type ColType = 'autoNumber' | 'shortText' | 'longText' | 'yesNo' | 'number' | 'currency' | 'dateTime';
export interface Col { name: string; type: ColType; numberSize?: 'integer' | 'longInteger' | 'double'; size?: number; indexed?: 'yesDuplicates' | 'yesNoDuplicates' }
export interface Table { name: string; cols: Col[]; rows: (string | number | null)[][] }

const WORDS = 170_000;
const CUSTOMERS = 10_000, PRODUCTS = 1_000, ORDERS = 100_000, LINES = 300_000;
const DOCUMENTS = 200_000, WIDE = 50_000;
const CITIES = ['Lyon', 'LYON', 'Paris', 'Lyôn', 'Marseille', 'lyon', 'Nantes', 'Lille'];

/** Small LCG (as tests/bench/query.bench.ts): fixed seed, same sequence everywhere. */
function rng(seed: number) {
  let s = seed >>> 0;
  const next = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
  return { next, int: (n: number) => Math.floor(next() * n), pick: <T>(a: readonly T[]) => a[Math.floor(next() * a.length)] };
}

const LETTERS = 'eeeeeeaaaaaiiiiooooutttnnnrrrsssllddccmmhhppggbbffyywkvxzjq'; // skewed: few words start with z
const LEN_W = [[2, 1], [3, 3], [4, 8], [5, 12], [6, 18], [7, 20], [8, 20], [9, 16], [11, 12], [12, 8], [13, 5], [14, 3], [15, 2]] as const; // 10 is added apart

const day = (n: number) => new Date(Date.UTC(2024, 0, 1 + n)).toISOString().slice(0, 10);

function words(): string[] {
  const r = rng(7), set = new Set<string>(['zebra', 'monkey', 'quiz']);
  const word = (n: number) => { let w = ''; for (let i = 0; i < n; i++) w += LETTERS[r.int(LETTERS.length)]; return w; };
  const ten = Math.round(WORDS * 0.12);
  for (let i = 0, got = 0; got < ten; i++) {
    const w = word(10);
    if (set.has(w)) continue;
    set.add(w); got++;
    if (i % 5 < 2) { set.add(w.slice(0, 5)); set.add(w.slice(-5)); } // 40 % of the 10-letter words have both parts as words
  }
  const total = LEN_W.reduce((a, [, k]) => a + k, 0);
  while (set.size < WORDS) {
    let k = r.int(total), n = 2;
    for (const [len, w] of LEN_W) { if (k < w) { n = len; break; } k -= w; }
    set.add(word(n));
  }
  return [...set].sort();
}

/** 100 fields beside the key, the types alternating along the row: T.. text, N.. whole number, M.. currency, X.. double, D.. date. N01 is indexed. */
const WIDE_COLS: Col[] = Array.from({ length: 100 }, (_, i) => {
  const [letter, type, more] = ([['T', 'shortText', { size: 50 }], ['N', 'number', { numberSize: 'longInteger' }], ['M', 'currency', {}], ['X', 'number', { numberSize: 'double' }], ['D', 'dateTime', {}]] as const)[i % 5]!;
  const name = `${letter}${String(1 + Math.floor(i / 5)).padStart(2, '0')}`;
  return { name, type, ...more, ...(name === 'N01' ? { indexed: 'yesDuplicates' as const } : {}) };
});

function build(): Table['rows'][] {
  const r = rng(42);
  const ws = words(), id = new Map(ws.map((w, i) => [w, i + 1]));
  const tags = ['noun', 'verb', 'adjective', 'adverb', 'name', 'plural', 'slang', 'old'];
  const wordRows = ws.map((w, i) => [i + 1, w, r.pick(tags), w.length, w.slice(0, 5), w.slice(-5), id.get(w.slice(0, 5)) ?? null, id.get(w.slice(-5)) ?? null]);
  const customers = Array.from({ length: CUSTOMERS }, (_, i) => [i + 1, `Customer ${i + 1}`, CITIES[i % CITIES.length], r.pick(['France', 'Spain', 'Italy', 'Germany', 'Belgium']), day(r.int(1000))]);
  const cats = ['Bikes', 'Helmets', 'Tires', 'Pedals', 'Lights', 'Bags', 'Tools', 'Clothing', 'Locks', 'Parts'];
  const products = Array.from({ length: PRODUCTS }, (_, i) => [i + 1, `Product ${i + 1}`, cats[i % cats.length], Math.round(r.next() * 50000) / 100]);
  const orders = Array.from({ length: ORDERS }, (_, i) => [i + 1, r.next() < 0.02 ? null : 1 + r.int(CUSTOMERS), day(r.int(1096)),
    r.pick(['Shipped', 'Pending', 'Cancelled', 'Returned', 'Paid']), Math.round(r.next() * 10000) / 100]);
  const lines = Array.from({ length: LINES }, (_, i) => [i + 1, 1 + r.int(ORDERS), 1 + r.int(PRODUCTS), 1 + r.int(10),
    Math.round(r.next() * 20000) / 100, r.int(4) * 0.05]);
  // A generator of their own, so the five tables above keep the rows of the earlier runs. Codes share a 9-character beginning with every other one.
  const w = rng(2026), SAID = ['asked for a refund', 'paid late', 'called twice', 'new address', 'nothing to report', 'price discussed', 'delivery delayed', 'to be checked'];
  const documents = Array.from({ length: DOCUMENTS }, (_, i) => [i + 1, `FAC-2025-${String(i + 1).padStart(6, '0')}`, 1 + w.int(CUSTOMERS), day(w.int(1096)), w.int(5_000_000) / 100,
    `${w.pick(['Dupont', 'Martin', 'durand', 'Élise', 'Garcia', 'Smith', 'Weber', 'Rossi'])} order ${w.int(20_000)}`, `The customer ${w.pick(SAID)}, then ${w.pick(SAID)}; file ${w.int(1e6)}.`, w.int(2)]);
  const wide = Array.from({ length: WIDE }, (_, i) => [i + 1, ...WIDE_COLS.map(({ type, numberSize }) => (type === 'shortText' ? `${w.pick(cats)} ${w.int(5000)}` : type === 'dateTime' ? day(w.int(1096))
    : type === 'currency' ? w.int(1_000_000) / 100 : numberSize === 'double' ? w.int(1e8) / 1e4 : w.int(1_000_000)))]);
  return [wordRows, customers, products, orders, lines, documents, wide];
}

/** The tables; `withRows: false` gives their designs only (no data, instant). */
export function generate(withRows = true): Table[] {
  const rows = withRows ? build() : [[], [], [], [], [], [], []];
  const c = (name: string, type: ColType, o: Partial<Col> = {}): Col => ({ name, type, ...o });
  return [
    { name: 'Words', cols: [c('ID', 'autoNumber'), c('Word', 'shortText', { size: 20, indexed: 'yesNoDuplicates' }), c('Tag', 'shortText', { size: 20 }),
      c('WordLen', 'number', { numberSize: 'longInteger', indexed: 'yesDuplicates' }), c('First5', 'shortText', { size: 5 }), c('Last5', 'shortText', { size: 5 }),
      c('IDFirst5', 'number', { numberSize: 'longInteger', indexed: 'yesDuplicates' }), c('IDLast5', 'number', { numberSize: 'longInteger', indexed: 'yesDuplicates' })], rows: rows[0] },
    { name: 'Customers', cols: [c('ID', 'autoNumber'), c('Name', 'shortText', { size: 50 }), c('City', 'shortText', { size: 30 }), c('Country', 'shortText', { size: 30 }), c('Since', 'dateTime')], rows: rows[1] },
    { name: 'Products', cols: [c('ID', 'autoNumber'), c('Name', 'shortText', { size: 50 }), c('Category', 'shortText', { size: 30 }), c('Price', 'currency')], rows: rows[2] },
    { name: 'Orders', cols: [c('ID', 'autoNumber'), c('Customer', 'number', { numberSize: 'longInteger', indexed: 'yesDuplicates' }), c('OrderDate', 'dateTime', { indexed: 'yesDuplicates' }),
      c('Status', 'shortText', { size: 20 }), c('Freight', 'currency')], rows: rows[3] },
    { name: 'OrderLines', cols: [c('ID', 'autoNumber'), c('Order', 'number', { numberSize: 'longInteger', indexed: 'yesDuplicates' }), c('Product', 'number', { numberSize: 'longInteger', indexed: 'yesDuplicates' }),
      c('Qty', 'number', { numberSize: 'integer' }), c('UnitPrice', 'currency'), c('Discount', 'number', { numberSize: 'double' })], rows: rows[4] },
    { name: 'Documents', cols: [c('ID', 'autoNumber'), c('Code', 'shortText', { size: 20, indexed: 'yesNoDuplicates' }), c('Customer', 'number', { numberSize: 'longInteger', indexed: 'yesDuplicates' }),
      c('DocDate', 'dateTime', { indexed: 'yesDuplicates' }), c('Amount', 'currency', { indexed: 'yesDuplicates' }), c('Label', 'shortText', { size: 50, indexed: 'yesDuplicates' }), c('Notes', 'longText'), c('Done', 'yesNo')], rows: rows[5] },
    { name: 'Wide', cols: [c('ID', 'autoNumber'), ...WIDE_COLS], rows: rows[6] },
  ];
}

/** schema.ini type of a column (Access text import). */
const iniType = (c: Col) => c.type === 'shortText' ? `Text Width ${c.size}` : c.type === 'longText' ? 'Memo' : c.type === 'yesNo' ? 'Bit' : c.type === 'currency' ? 'Currency' : c.type === 'dateTime' ? 'DateTime'
  : c.type === 'autoNumber' ? 'Long' : c.numberSize === 'double' ? 'Double' : c.numberSize === 'integer' ? 'Short' : 'Long';

export const schemaIni = (tables: Table[]) => tables.map((t) => [`[${t.name}.csv]`, 'Format=CSVDelimited', 'ColNameHeader=True', 'CharacterSet=65001',
  'DateTimeFormat=yyyy-mm-dd', 'DecimalSymbol=.', ...t.cols.map((c, i) => `Col${i + 1}="${c.name}" ${iniType(c)}`)].join('\r\n')).join('\r\n\r\n') + '\r\n';

const q = (v: string | number | null) => v === null ? '' : typeof v === 'number' ? String(v) : /[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
export const csv = (t: Table) => [t.cols.map((c) => c.name).join(','), ...t.rows.map((r) => r.map(q).join(','))].join('\r\n') + '\r\n';

/** What access.ps1 needs to build the same tables: row counts and indexes (the primary key is the AutoNumber). */
export const accessSchema = (tables: Table[]) => tables.map((t) => ({ name: t.name, rows: t.rows.length,
  indexes: t.cols.filter((c) => c.indexed).map((c) => ({ field: c.name, unique: c.indexed === 'yesNoDuplicates' })) }));
