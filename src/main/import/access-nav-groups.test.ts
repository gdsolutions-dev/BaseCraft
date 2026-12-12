import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { registerFunctions, SYSTEM_DDL } from '../db/file-format';
import { localeInfo } from '../../shared/locale-format';
import { DEFAULT_NAV_OPTIONS, type CustomCategory } from '../../shared/nav-view';
import { openAccess } from '../links/access';
import { importAccess } from './access-import';
import { cleanName, mapNavPane, navKind, readNavPane, withNavMapping, type NavPaneTables } from './access-nav-groups';
import real from '../../../tests/fixtures/access/nav-pane-groups.json';
import { navOptions } from '../db/navigation';

const FIX = join(__dirname, '../../../tests/fixtures/access/Ventes.accdb');
const DEFAULT = DEFAULT_NAV_OPTIONS.categories;
const none: NavPaneTables = { categories: [], groups: [], links: [], objects: [] };
const cat = (Id: number, Name: string | null, Position = Id, Type = 4) => ({ Id, Name, Position, Type, Flags: 0 });
const grp = (Id: number, GroupCategoryID: number, Name: string | null, Position = Id, Flags = 0) => ({ Id, GroupCategoryID, Name, Position, Flags });
const lnk = (Id: number, GroupID: number, ObjectID: number, Position = Id) => ({ Id, GroupID, ObjectID, Position });
const obj = (Id: number, Name: string, Type: number) => ({ Id, Name, Type });
const local = new Map([['table:clients', 'Clients'], ['query:qtotaux', 'QTotaux2'], ['form:fclients', 'fClients']]);

describe('the reader of the four tables', () => {
  it('reads a real file: the custom category and its named group, the unassigned group left out', () => {
    const read = readNavPane(openAccess(FIX)) as Exclude<ReturnType<typeof readNavPane>, null | 'damaged'>;
    expect([...read.tables.categories]).toHaveLength(3);
    expect(read.shown).toBe(0);   // the Object Type category
    const m = mapNavPane(read.tables, local, DEFAULT, read.shown, read.cut);
    expect(m.categories).toEqual([{ id: 'access-c3', name: 'Personnalisé', groups: [{ id: 'access-g9', name: 'Groupe personnalisé 1', items: [] }] }]);
    expect(m).toMatchObject({ imported: 1, groups: 1, shortcuts: 0, dropped: 0 });
  });
  it('a file without the tables gives null', () => {
    const r = openAccess(FIX);
    expect(readNavPane({ getTableNames: () => ['Clients'], getTable: () => { throw new Error('no'); } } as unknown as typeof r)).toBeNull();
  });
});

describe('the mapping', () => {
  const t: NavPaneTables = {
    categories: [cat(10, 'Mine', 2), cat(11, null, 1), cat(1, null, 1, 1), cat(2, null, 2, 0)],
    groups: [grp(1, 10, 'B', 2), grp(2, 10, 'A', 1), grp(3, 10, null, 3, 4), grp(4, 10, null, 4), grp(5, 11, 'Z')],
    links: [lnk(1, 1, 100), lnk(2, 1, 101), lnk(3, 2, 102, 2), lnk(4, 2, 100, 1), lnk(5, 2, 100, 3), lnk(6, 4, 100), lnk(7, 2, 999), lnk(8, 5, 103)],
    objects: [obj(100, 'CLIENTS', 1), obj(101, 'Lost', 1), obj(102, 'QTotaux', 5), obj(103, 'fClients', 32768)],
  };
  it('keeps the names and the order, maps objects through the rename map, drops and counts the rest', () => {
    const m = mapNavPane(t, local, DEFAULT);
    expect(m.categories.map((c) => [c.name, c.groups.map((g) => [g.name, g.items])])).toEqual([
      ['', [['Z', ['form:fClients']]]],
      ['Mine', [['A', ['table:Clients', 'query:QTotaux2']], ['B', ['table:Clients']]]]]);
    // dropped: Lost, the dangling id 999, the object of the unnamed group
    expect(m).toMatchObject({ imported: 2, groups: 3, shortcuts: 4, dropped: 3 });
  });
  it('keeps the base\'s own categories, replaces only the pristine default, never reuses an id', () => {
    const own: CustomCategory[] = [{ id: 'access-c10', name: 'Own', groups: [{ id: 'x', name: 'G', items: ['table:T'] }] }];
    const m = mapNavPane(t, local, own);
    expect(m.categories.map((c) => c.id)).toEqual(['access-c10', 'access-c11', 'access-c10-2']);
    // a default category the user filled with an empty group of their own is not pristine: kept
    const mine: CustomCategory[] = [{ id: 'custom', name: '', groups: [{ id: 'custom1', name: '', items: [] }, { id: 'g2', name: 'Mine', items: [] }] }];
    expect(mapNavPane({ ...none, categories: [cat(1, 'X')], groups: [grp(1, 1, 'G')] }, local, mine).categories.map((c) => c.id)).toEqual(['custom', 'access-c1']);
    expect(mapNavPane(none, local, DEFAULT).categories).toBe(DEFAULT);   // nothing imported: nothing replaced
  });
  it('is idempotent: the same pane imported twice leaves one copy, and the user\'s own groups stay', () => {
    const once = mapNavPane(t, local, DEFAULT).categories;
    const user = once.map((c) => (c.name === 'Mine' ? { ...c, groups: [...c.groups, { id: 'u', name: 'User', items: ['table:T'] }] } : c));
    const twice = mapNavPane(t, local, user);
    expect(twice.categories).toEqual(user);
    expect(mapNavPane(t, local, once).categories).toEqual(once);
  });
  it('compares names as the pane does (case, spaces), inside one file and across imports; counts only what was added', () => {
    const two: NavPaneTables = { ...none, categories: [cat(1, 'Mine'), cat(2, ' mine ')], groups: [grp(1, 1, 'A'), grp(2, 2, ' a')], links: [lnk(1, 1, 100), lnk(2, 2, 101)], objects: [obj(100, 'Clients', 1), obj(101, 'fClients', 32768)] };
    const first = mapNavPane(two, local, DEFAULT);
    expect(first.categories).toHaveLength(1); expect(first.categories[0]!.groups).toHaveLength(1);
    expect(first.categories[0]!.groups[0]!.items).toEqual(['table:Clients', 'form:fClients']);
    expect(first).toMatchObject({ touched: 2, imported: 1, groups: 1, shortcuts: 2 });
    const again = mapNavPane(two, local, first.categories);
    expect(again.categories).toEqual(first.categories);
    expect(again).toMatchObject({ touched: 2, imported: 0, groups: 0, shortcuts: 0 });
  });
  it('removes the hidden keys of the category it replaces, and opens on the category the file showed', () => {
    const m = mapNavPane(t, local, DEFAULT, 4);
    const o = withNavMapping({ ...DEFAULT_NAV_OPTIONS, category: 'custom', hiddenGroups: { custom: ['custom1'], type: ['table'] }, hiddenIn: ['custom|custom1|table:A', 'type|table|table:B'] }, m);
    expect(o.hiddenGroups).toEqual({ type: ['table'] }); expect(o.hiddenIn).toEqual(['type|table|table:B']);
    expect(o.category).toBe('type');   // the replaced category is gone; two custom categories: the file does not say which was shown
    expect(withNavMapping(DEFAULT_NAV_OPTIONS, mapNavPane({ ...none, categories: [cat(1, 'X')], groups: [grp(1, 1, 'G')] }, local, DEFAULT, 4)).category).toBe('access-c1');
    expect(withNavMapping(DEFAULT_NAV_OPTIONS, mapNavPane(t, local, DEFAULT, 3)).category).toBe('created');
  });
  it('reads a source of millions of rows in bounded time', () => {
    function* rows() { for (let i = 1; i <= 5_000_000; i++) yield lnk(i, 1, 100); }
    const t0 = Date.now();
    const m = mapNavPane({ categories: [cat(1, 'c')], groups: [grp(1, 1, 'g')], links: rows(), objects: [obj(100, 'x', 1)] }, new Map([['table:x', 'x']]), DEFAULT);
    expect(Date.now() - t0).toBeLessThan(5000);
    expect(m.shortcuts).toBe(1); expect(m.leftOut).toBeGreaterThan(0);
  });
  it('is bounded and survives hostile rows', () => {
    const many: NavPaneTables = {
      categories: Array.from({ length: 150 }, (_, i) => cat(i + 1, 'c' + i)), groups: Array.from({ length: 300 }, (_, i) => grp(i + 1, 1, String(i).padEnd(2000, 'g'))),
      links: Array.from({ length: 50000 }, (_, i) => lnk(i + 1, 1, 100)), objects: [obj(100, 'x', 1)],
    };
    const m = mapNavPane(many, new Map([['table:x', 'x']]), DEFAULT);
    expect(m.categories).toHaveLength(100);
    expect(m.categories[0]!.groups).toHaveLength(200);
    expect(m.categories[0]!.groups[0]!.name).toHaveLength(1000);
    expect(m.leftOut).toBeGreaterThan(0);   // 50 categories, 100 groups and the shortcuts over the limits are counted, not silent
    const odd = { categories: [cat(1, 'a'), cat(1, 'dup'), { Id: 'x', Type: 4 }, { Type: 4 }], groups: [{ GroupCategoryID: 1, Name: 'n' }, grp(1, 1, 'ok'), grp(1, 1, 'dup'), grp(2, 77, 'orphan')],
      links: [{ GroupID: 1 }, { ObjectID: 5 }, lnk(1, 1, 5)], objects: [{ Id: 5, Name: 7, Type: 1 }, { Id: 5, Name: 'x', Type: 1 }] } as unknown as NavPaneTables;
    expect(mapNavPane(odd, new Map(), DEFAULT).categories).toEqual([{ id: 'access-c1', name: 'a', groups: [{ id: 'access-g1', name: 'ok', items: [] }] }]);
    expect(mapNavPane(none, new Map(), DEFAULT).imported).toBe(0);
  });
  it('names: no control character, trimmed, cut on a character boundary; system objects are no dropped shortcut', () => {
    expect(cleanName('  a\u0000b\u0007 ')).toBe('ab');
    expect(cleanName('x'.repeat(999) + '\u{1F600}')).toBe('x'.repeat(999));
    expect(cleanName(7)).toBe('');
    const m = mapNavPane({ ...none, categories: [cat(1, 'C')], groups: [grp(1, 1, '   '), grp(2, 1, 'G')], links: [lnk(1, 2, 1), lnk(2, 2, 2), lnk(3, 2, 3)],
      objects: [obj(1, 'MSysObjects', 1), obj(2, 'f_0123456789ABCDEF0123456789ABCDEF_Photo', 1), obj(3, 'gone', 1)] }, local, DEFAULT);
    expect(m.dropped).toBe(1);
  });
  it('kinds of objects', () => {
    expect([1, 4, 6, 5, -32768, 32768, 32772, -32764, -32766, 32770, 32775, -32761, 3, 'x'].map(navKind)).toEqual(['table', 'table', 'table', 'query', 'form', 'form', 'report', 'report', 'macro', 'macro', 'module', 'module', undefined, undefined]);
  });
});

describe('a pane built by Microsoft Access (tests/fixtures/access/nav-pane-groups.json)', () => {
  // Produced by driving Microsoft Access hidden on a copy of Ventes.accdb: a form, a report, a macro and a module added, ImportNavigationPane with the categories
  // « Cat A » and « Second », then NavigateTo « Second »; the file's four tables were dumped, with the names of the objects only.
  const all = new Map([['table:clients', 'Clients'], ['table:commandes', 'Commandes2'], ['table:divers', 'Divers'], ['query:qtotaux', 'QTotaux'], ['form:ftest', 'fTest'], ['report:rtest', 'rTest'], ['macro:mtest', 'mTest'], ['module:modtest', 'modTest']]);
  it('carries shortcuts of every kind, an object in two groups, the shortcut of a renamed object, and the category shown', () => {
    const m = mapNavPane({ categories: real.categories, groups: real.groups, links: real.links, objects: real.objects }, all, DEFAULT, real.shown);
    const cat = (n: string) => m.categories.find((c) => c.name === n)!;
    expect(cat('Cat A').groups.map((g) => [g.name, g.items])).toEqual([
      ['Alpha', ['table:Clients', 'query:QTotaux', 'form:fTest', 'report:rTest']],
      ['Beta', ['macro:mTest', 'module:modTest', 'table:Clients', 'table:Commandes2']],   // Clients is also in Alpha; the shortcut named « Renamed shortcut » is the object Commandes
      ['HiddenTry8', ['table:Divers']], ['HiddenTry16', ['table:Divers']], ['HiddenTry2', ['table:Divers']], ['HiddenTry1', ['table:Divers']]]);
    expect(cat('Second').groups.map((g) => [g.name, g.items])).toEqual([['Gamma', ['form:fTest']]]);
    // four groups carry Flags 1, 2, 8 or 16 and two shortcuts Flags 1 or 2: Access may have hidden them, the report says so
    expect(m).toMatchObject({ imported: 2, groups: 7, shortcuts: 13, dropped: 0, leftOut: 0, flagged: 6, shownCategory: m.categories[1]!.id });
  });
  it('drops the shortcuts of objects the import did not create, and counts them', () => {
    const m = mapNavPane({ categories: real.categories, groups: real.groups, links: real.links, objects: real.objects }, new Map([['table:clients', 'Clients']]), DEFAULT, real.shown);
    expect(m.shortcuts).toBe(2); expect(m.dropped).toBe(11);
  });
});

describe('the import', () => {
  const base = () => { const db = new DatabaseSync(':memory:'); registerFunctions(db); for (const ddl of SYSTEM_DDL) db.exec(ddl); return db; };
  const run = (db: DatabaseSync, all: boolean) => importAccess({ front: db, r: openAccess(FIX), jet3: false, source: 'x.accdb', tables: ['Clients', 'Commandes', 'Divers'].map((t) => ({ remote: t, name: t })),
    linked: [], info: localeInfo('en-US'), tick: async () => {}, stopped: () => false, ...(all ? { queries: [], designs: [], macros: [] } : {}) });
  it('a whole import carries the custom category, with one report line', async () => {
    const db = base();
    const res = await run(db, true);
    expect(res.ok && res.report.lines.filter((l) => l.code === 'navGroupsImported')).toEqual([{ code: 'navGroupsImported', object: '1', part: '1', n: 0, todo: 0 }]);
    expect(navOptions(db).categories.map((c) => [c.name, c.groups.map((g) => g.name)])).toEqual([['Personnalisé', ['Groupe personnalisé 1']]]);
  });
  it('a partial import leaves the pane as it is', async () => {
    const db = base();
    const res = await run(db, false);
    expect(res.ok && res.report.lines.some((l) => l.code === 'navGroupsImported')).toBe(false);
    expect(navOptions(db).categories).toEqual(DEFAULT);
  });
});
