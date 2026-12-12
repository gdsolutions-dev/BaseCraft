import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { DEFAULT_NAV_OPTIONS } from '../../shared/nav-view';
import { createBaseFile, openBaseFile, readOptions, updateOptions } from './file-format';
import { navForget, navOptions, navRename, saveNavOptions } from './navigation';
import { deleteObject, renameObject, saveObject } from './objects';
import { createTable, dropTable, listTables, renameTable, writeTableMetadata, tableDesign } from './schema';
import { defaultProps } from '../../shared/field-types';


let dir: string;
let db: DatabaseSync;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bcnav-'));
  const p = path.join(dir, 'test.basecraft');
  createBaseFile(p, '0.0.0');
  db = openBaseFile(p, 'write', '0.0.0').db;
});
afterEach(() => {
  try { db.close(); } catch { /* already closed */ }
  fs.rmSync(dir, { recursive: true, force: true });
});

it('saving then reading gives the same options', () => {
  expect(navOptions(db)).toEqual(DEFAULT_NAV_OPTIONS);
  const o = { ...DEFAULT_NAV_OPTIONS, category: 'created', viewBy: 'icon' as const, singleClick: true };
  saveNavOptions(db, o);
  expect(navOptions(db)).toEqual(o);
});

it('save keeps other options keys and unknown navigation keys', () => {
  updateOptions(db, (o) => { o.startup = { appTitle: 'x' }; o.navigation = { future: 1 }; });
  saveNavOptions(db, { ...DEFAULT_NAV_OPTIONS, searchBar: false });
  const opts = readOptions(db);
  expect(opts.startup).toEqual({ appTitle: 'x' });
  expect((opts.navigation as Record<string, unknown>).future).toBe(1);
  expect(navOptions(db).searchBar).toBe(false);
});

const design = () => ({ name: 'T', fields: [{ name: 'a', props: defaultProps('shortText') }] });

it('createTable dates the table, a later metadata write moves only modified', async () => {
  vi.useFakeTimers();
  try {
    vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'));
    createTable(db, design());
    expect(listTables(db)[0]).toMatchObject({ created: '2026-01-01T00:00:00.000Z', modified: '2026-01-01T00:00:00.000Z' });
    vi.setSystemTime(new Date('2026-02-01T00:00:00.000Z'));
    const d = tableDesign(db, 'T');
    writeTableMetadata(db, { ...d, extra: { ...d.extra, created: '1999-01-01T00:00:00.000Z', modified: '1999-01-01T00:00:00.000Z' } });
    expect(listTables(db)[0]).toMatchObject({ created: '2026-01-01T00:00:00.000Z', modified: '2026-02-01T00:00:00.000Z' });
  } finally { vi.useRealTimers(); }
});

it('a legacy table without the keys has no dates', () => {
  createTable(db, design());
  db.prepare("UPDATE bc_tables SET props = '{}' WHERE name = 'T'").run();
  const t = listTables(db)[0];
  expect(t.created).toBeUndefined();
  expect(t.modified).toBeUndefined();
});

it('rename and drop keep groups in step', () => {
  createTable(db, { name: 'Clients', fields: [{ name: 'a', props: defaultProps('shortText') }] });
  saveObject(db, 'form', 'FCli', {}, null);
  saveObject(db, 'form', 'Clients', {}, null);
  const keys = ['table:Clients', 'form:FCli', 'form:Clients'];
  saveNavOptions(db, { ...DEFAULT_NAV_OPTIONS, categories: [{ id: 'k', name: 'K', groups: [{ id: 'g', name: 'G', items: keys }] }], hidden: keys, hiddenIn: keys.map((k) => `k|g|${k}`) });
  const all = () => { const o = navOptions(db); return [o.categories[0].groups[0].items, o.hidden, o.hiddenIn.map((k) => k.slice(4))]; };
  renameTable(db, 'Clients', 'Clients2');
  renameObject(db, 'form', 'FCli', 'FCli2');
  for (const l of all()) expect(l).toEqual(['table:Clients2', 'form:FCli2', 'form:Clients']);
  renameTable(db, 'Clients2', 'CLIENTS2'); // case only
  expect(all()[0][0]).toBe('table:CLIENTS2');
  dropTable(db, 'CLIENTS2');
  deleteObject(db, 'form', 'FCli2');
  for (const l of all()) expect(l).toEqual(['form:Clients']);
});

it('a designer save that renames keeps groups in step', () => {
  saveObject(db, 'form', 'FCli', {}, null);
  const keys = ['form:FCli'];
  saveNavOptions(db, { ...DEFAULT_NAV_OPTIONS, categories: [{ id: 'k', name: 'K', groups: [{ id: 'g', name: 'G', items: keys }] }], hidden: keys, hiddenIn: ['k|g|form:FCli'] });
  expect(saveObject(db, 'form', 'FCli2', {}, 'FCli')).toEqual({ ok: true });
  const o = navOptions(db);
  expect([o.categories[0].groups[0].items, o.hidden, o.hiddenIn]).toEqual([['form:FCli2'], ['form:FCli2'], ['k|g|form:FCli2']]);
});

it('navRename and navForget do not create nor rewrite the section', () => {
  navRename(db, 'table', 'A', 'B');
  navForget(db, 'table', 'A');
  expect(readOptions(db).navigation).toBeUndefined();
  updateOptions(db, (o) => { o.navigation = { future: 1 }; });
  const before = JSON.stringify(readOptions(db));
  navRename(db, 'table', 'A', 'B');
  expect(JSON.stringify(readOptions(db))).toBe(before);
});

// ----- two workstations on one shared base: each save merges its changes into what the file holds -----
const cat = (groups: { id: string; name: string; items?: string[] }[]) => ({ id: 'c1', name: 'Mine', groups: groups.map((g) => ({ items: [], ...g })) });
const withCats = (categories: ReturnType<typeof cat>[], more: Partial<typeof DEFAULT_NAV_OPTIONS> = {}) => ({ ...DEFAULT_NAV_OPTIONS, categories, ...more });
/** Both workstations loaded `start`; `a` and `b` edit it; they save in the given order. Returns the file at the end. */
function interleave(start: typeof DEFAULT_NAV_OPTIONS, a: (o: typeof start) => typeof start, b: (o: typeof start) => typeof start, order: 'ab' | 'ba') {
  saveNavOptions(db, start);
  const loadA = navOptions(db), loadB = navOptions(db);
  const edits = { a: () => saveNavOptions(db, a(loadA), loadA), b: () => saveNavOptions(db, b(loadB), loadB) };
  for (const w of order) edits[w as 'a' | 'b']();
  return navOptions(db);
}
const both = ['ab', 'ba'] as const;

it.each(both)('add + add: both categories and groups stay (%s)', (order) => {
  const start = withCats([cat([{ id: 'g1', name: 'G1' }])]);
  const r = interleave(start,
    (o) => ({ ...o, categories: [...o.categories, { id: 'ca', name: 'A', groups: [] }] }),
    (o) => ({ ...o, categories: o.categories.map((c) => ({ ...c, groups: [...c.groups, { id: 'gb', name: 'B', items: [] }] })) }), order);
  expect(r.categories.map((c) => c.id).sort()).toEqual(['c1', 'ca']);
  expect(r.categories.find((c) => c.id === 'c1')!.groups.map((g) => g.id).sort()).toEqual(['g1', 'gb']);
});

it.each(both)('add + add of an object in the same group keeps both (%s)', (order) => {
  const r = interleave(withCats([cat([{ id: 'g1', name: 'G1', items: ['table:T0'] }])]),
    (o) => withCats([cat([{ id: 'g1', name: 'G1', items: [...o.categories[0]!.groups[0]!.items, 'table:A'] }])]),
    (o) => withCats([cat([{ id: 'g1', name: 'G1', items: [...o.categories[0]!.groups[0]!.items, 'table:B'] }])]), order);
  expect(r.categories[0]!.groups[0]!.items.sort()).toEqual(['table:A', 'table:B', 'table:T0']);
});

it.each(both)('add + delete: the added group stays, the deleted one is gone, its neighbour is untouched (%s)', (order) => {
  const r = interleave(withCats([cat([{ id: 'g1', name: 'G1' }, { id: 'g2', name: 'G2', items: ['table:T'] }])]),
    (o) => ({ ...o, categories: o.categories.map((c) => ({ ...c, groups: [...c.groups, { id: 'ga', name: 'A', items: [] }] })) }),
    (o) => ({ ...o, categories: o.categories.map((c) => ({ ...c, groups: c.groups.filter((g) => g.id !== 'g1') })) }), order);
  expect(r.categories[0]!.groups.map((g) => g.id).sort()).toEqual(['g2', 'ga']);
  expect(r.categories[0]!.groups.find((g) => g.id === 'g2')!.items).toEqual(['table:T']);
});

it.each(both)('rename + add into the renamed group: the new name and the added object both stay (%s)', (order) => {
  const r = interleave(withCats([cat([{ id: 'g1', name: 'Old' }])]),
    (o) => ({ ...o, categories: o.categories.map((c) => ({ ...c, groups: c.groups.map((g) => ({ ...g, name: 'New' })) })) }),
    (o) => ({ ...o, categories: o.categories.map((c) => ({ ...c, groups: c.groups.map((g) => ({ ...g, items: ['form:F'] })) })) }), order);
  expect(r.categories[0]!.groups).toEqual([{ id: 'g1', name: 'New', items: ['form:F'] }]);
});

it.each(both)('hide + unhide in a group and everywhere merge per key (%s)', (order) => {
  const r = interleave(withCats([cat([{ id: 'g1', name: 'G' }])], { hiddenIn: ['c1|g1|table:X'], hidden: ['table:Y'] }),
    (o) => ({ ...o, hiddenIn: [...o.hiddenIn, 'c1|g1|table:Z'], hidden: [] }),
    (o) => ({ ...o, hiddenIn: [], hidden: [...o.hidden, 'table:W'] }), order);
  expect(r.hiddenIn).toEqual(['c1|g1|table:Z']);   // X unhidden by B, Z hidden by A
  expect(r.hidden).toEqual(['table:W']);           // Y unhidden by A, W hidden by B
});

it('a scalar changed by one side only is kept, the same key changed by both: the last save wins', () => {
  const r = interleave(withCats([cat([{ id: 'g1', name: 'G' }])]), (o) => ({ ...o, viewBy: 'icon' }), (o) => ({ ...o, singleClick: true }), 'ab');
  expect(r).toMatchObject({ viewBy: 'icon', singleClick: true });
});

it('an unmoved category order follows the file; a reorder by this workstation is kept', () => {
  const start = withCats([{ id: 'c1', name: 'One', groups: [] }, { id: 'c2', name: 'Two', groups: [] }]);
  const r = interleave(start, (o) => ({ ...o, categories: [...o.categories].reverse() }), (o) => ({ ...o, categories: [...o.categories, { id: 'c3', name: 'Three', groups: [] }] }), 'ab');
  expect(r.categories.map((c) => c.id)).toEqual(['c2', 'c1', 'c3']);
});

it('the hiddenIn keys of a deleted custom category or group are dropped', () => {
  const start = withCats([cat([{ id: 'g1', name: 'G1' }, { id: 'g2', name: 'G2' }])], { hiddenIn: ['c1|g1|table:X', 'c1|g2|table:X', 'type|table|table:X', 'c1|unassigned|table:X'] });
  const r = interleave(start, (o) => ({ ...o, categories: o.categories.map((c) => ({ ...c, groups: c.groups.filter((g) => g.id !== 'g1') })) }), (o) => o, 'ab');
  expect(r.hiddenIn).toEqual(['c1|g2|table:X', 'type|table|table:X', 'c1|unassigned|table:X']);
});

// ----- risky merge cases -----
const g = (id: string, items: string[] = []) => ({ id, name: id.toUpperCase(), items });
const groupsOf = (r: ReturnType<typeof navOptions>, c = 'c1') => r.categories.find((x) => x.id === c)?.groups.map((x) => x.id).sort();

it.each(both)('a group deleted here and filled there: the deletion wins (%s)', (order) => {
  const r = interleave(withCats([cat([g('g1'), g('g2', ['table:K'])])]),
    (o) => withCats([cat(o.categories[0]!.groups.filter((x) => x.id !== 'g1'))]),
    (o) => withCats([cat(o.categories[0]!.groups.map((x) => (x.id === 'g1' ? { ...x, items: ['table:N'] } : x)))]), order);
  expect(groupsOf(r)).toEqual(['g2']);
  expect(r.categories[0]!.groups[0]!.items).toEqual(['table:K']);
});

it.each(both)('a category deleted here while another workstation adds a group in it: the category goes (%s)', (order) => {
  const r = interleave(withCats([cat([g('g1')]), { id: 'c2', name: 'Two', groups: [g('x')] }]),
    (o) => withCats(o.categories.filter((c) => c.id !== 'c2')),
    (o) => withCats(o.categories.map((c) => (c.id === 'c2' ? { ...c, groups: [...c.groups, g('y')] } : c))), order);
  expect(r.categories.map((c) => c.id)).toEqual(['c1']);
});

it.each(both)('rename here + delete there: deleted (%s)', (order) => {
  const r = interleave(withCats([cat([g('g1'), g('g2')])]),
    (o) => withCats([cat(o.categories[0]!.groups.map((x) => (x.id === 'g1' ? { ...x, name: 'Renamed' } : x)))]),
    (o) => withCats([cat(o.categories[0]!.groups.filter((x) => x.id !== 'g1'))]), order);
  expect(groupsOf(r)).toEqual(['g2']);
});

it('a base stale by several saves: only this workstation\'s own difference is applied', () => {
  const start = withCats([cat([g('g1')])]);
  saveNavOptions(db, start);
  const stale = navOptions(db);   // loaded, then three saves by others
  for (const id of ['g2', 'g3', 'g4']) { const cur = navOptions(db); saveNavOptions(db, withCats([cat([...cur.categories[0]!.groups, g(id)])]), cur); }
  saveNavOptions(db, withCats([cat([{ ...stale.categories[0]!.groups[0]!, items: ['table:Mine'] }])]), stale);
  const r = navOptions(db);
  expect(groupsOf(r)).toEqual(['g1', 'g2', 'g3', 'g4']);
  expect(r.categories[0]!.groups.find((x) => x.id === 'g1')!.items).toEqual(['table:Mine']);
});

it('a save with no base replaces the known keys, and returns what it saved', () => {
  saveNavOptions(db, withCats([cat([g('g1'), g('g2')])]));
  const out = saveNavOptions(db, withCats([cat([g('g3')])]));
  expect(groupsOf(navOptions(db))).toEqual(['g3']);
  expect(groupsOf(out)).toEqual(['g3']);
});
