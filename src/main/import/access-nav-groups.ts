// Access import: the custom categories of the Navigation Pane (MSysNavPaneGroupCategories, MSysNavPaneGroups, MSysNavPaneGroupToObjects, MSysNavPaneObjectIDs)
// become BaseCraft's custom categories, groups and shortcuts. What the files hold is written down in docs/analyse-access/nav-pane-groups.md.
// The tables come from an untrusted file: every count and length is bounded as navSaveArgs bounds them (its constants), and anything odd is skipped, never thrown.
import type MDBReader from 'mdb-reader';
import { isFileFault } from '../links/access-guard';
import { MAX_NAV_CATEGORIES as MAX_CATEGORIES, MAX_NAV_GROUPS as MAX_GROUPS, MAX_NAV_KEYS as MAX_KEYS, MAX_NAV_NAME as MAX_NAME, navSaveArgs } from '../ipc-validate';
import { DEFAULT_NAV_OPTIONS, fold, refKey, type CustomCategory, type NavKind, type NavOptions } from '../../shared/nav-view';
import { readProperties } from './access-file-structure';

const CUSTOM_TYPE = 4;     // MSysNavPaneGroupCategories.Type of a custom category (0: Object Type, 1: Tables and Related Views)
const UNASSIGNED = 4;      // MSysNavPaneGroups.Flags bit of the « Unassigned Objects » group
const ROWS = { categories: 2 * MAX_CATEGORIES, groups: 4 * MAX_CATEGORIES * MAX_GROUPS, links: 2 * MAX_KEYS, objects: 4 * MAX_KEYS };   // rows read per table: the rest of a huge table is never looked at

type Row = Record<string, unknown>;
export interface NavPaneTables { categories: Iterable<Row>; groups: Iterable<Row>; links: Iterable<Row>; objects: Iterable<Row> }
/** `shown`: the pane's « NavPane Category » (the Type of the category it showed), `cut`: rows of the tables not read (over the caps). */
export interface NavPaneRead { tables: NavPaneTables; shown?: number; cut: number }

const NAMES = ['MSysNavPaneGroupCategories', 'MSysNavPaneGroups', 'MSysNavPaneGroupToObjects', 'MSysNavPaneObjectIDs'] as const;
/** The four tables, null when the file lacks one, 'damaged' when a page cannot be read. */
export function readNavPane(r: MDBReader): NavPaneRead | null | 'damaged' {
  try {
    const have = r.getTableNames({ normalTables: false, systemTables: true });
    if (!NAMES.every((n) => have.includes(n))) return null;
    let cut = 0;
    const [categories, groups, links, objects] = NAMES.map((n, i) => {
      const t = r.getTable(n), cap = Object.values(ROWS)[i]!;
      cut += Math.max(0, t.rowCount - cap);
      return t.getData({ rowLimit: cap }) as Row[];
    });
    let shown: number | undefined;
    try {
      const db = r.getTable('MSysObjects').getData({ columns: ['Name', 'Type', 'LvProp'], rowLimit: ROWS.objects }).find((x) => x.Name === 'MSysDb' && x.Type === 2);
      const v = readProperties(db?.LvProp as Buffer | undefined)?.table.get('NavPane Category');
      if (typeof v === 'number') shown = v;
    } catch (e) { if (isFileFault(e)) return 'damaged'; }
    return { tables: { categories: categories!, groups: groups!, links: links!, objects: objects! }, cut, ...(shown !== undefined ? { shown } : {}) };
  } catch (e) { return isFileFault(e) ? 'damaged' : null; }
}

/** Does the file hold a named group in a custom category (what a whole-file import would bring)? Never throws. */
export function hasCustomNavGroups(r: MDBReader): boolean {
  const p = readNavPane(r);
  if (!p || p === 'damaged') return false;
  const cats = new Set([...p.tables.categories].filter((c) => int(c.Type) === CUSTOM_TYPE).map((c) => int(c.Id)));
  return [...p.tables.groups].some((g) => cats.has(int(g.GroupCategoryID)) && !((int(g.Flags) ?? 0) & UNASSIGNED) && cleanName(g.Name) !== '');
}

const same = (a: string, b: string) => fold(a.trim()) === fold(b.trim());   // two names are the same as the pane's own « add group » takes them
const int = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
/** A name as BaseCraft keeps it: no control character, trimmed, cut to the pane's limit on a character boundary. */
export function cleanName(v: unknown): string {
  if (typeof v !== 'string') return '';
  let s = v.replace(/[\u0000-\u001f\u007f-\u009f]/g, '').trim();
  if (s.length > MAX_NAME) { s = s.slice(0, MAX_NAME); if (/[\ud800-\udbff]$/.test(s)) s = s.slice(0, -1); s = s.trim(); }
  return s;
}
const byPosition = (a: { pos: number; id: number }, b: { pos: number; id: number }) => a.pos - b.pos || a.id - b.id;
/** Rows with a numeric Id, the first of a duplicated Id kept. */
function withId(rows: Iterable<Row>): Map<number, Row> {
  const out = new Map<number, Row>();
  for (const x of rows) { const id = int(x.Id); if (id !== undefined && !out.has(id)) out.set(id, x); }
  return out;
}
/** Objects Access lists that no import carries: its own system tables, and the hidden tables of multi-value fields. They are no shortcut a user placed. */
const isInternal = (name: string): boolean => /^(MSys|f_[0-9a-f]{32}_)/i.test(name);

/** The kind of an object of MSysNavPaneObjectIDs (its Type is MSysObjects's, as an unsigned 16-bit number: 1, 4 and 6 tables, 5 a query, 32768 form, 32772 report, 32770 macro, 32775 module). */
export function navKind(type: unknown): NavKind | undefined {
  const t = int(type);
  if (t === undefined) return undefined;
  switch (t & 0xffff) {
    case 1: case 4: case 6: return 'table'; case 5: return 'query'; case 0x8000: return 'form'; case 0x8004: return 'report'; case 0x8002: return 'macro'; case 0x8007: return 'module';
    default: return undefined;
  }
}

export interface NavMapping { categories: CustomCategory[]; /** the ids of the base's categories that the import replaced */ removed: string[]; shownCategory?: string;
  /** categories the file's pane matched or added; `imported`, `groups`, `shortcuts`: what was added (not what the base already had) */ touched: number; imported: number; groups: number; shortcuts: number; dropped: number;
  /** groups and shortcuts whose Flags are none of the established plain values: they may have been hidden in Access, and are shown here */ flagged: number; /** categories, groups, shortcuts and rows that a limit left out */ leftOut: number }

const sameJson = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** `local`: `kind:lower-case Access name` → the name here (what the import created). `existing`: the base's own categories, which stay: the pristine default is replaced,
 *  a category (and a group) of the same name is completed, never duplicated, so an import done twice leaves the same pane. `shown`: the file's « NavPane Category ». */
export function mapNavPane(t: NavPaneTables, local: ReadonlyMap<string, string>, existing: CustomCategory[], shown?: number, cut = 0): NavMapping {
  const cats = [...withId(t.categories).values()].filter((c) => int(c.Type) === CUSTOM_TYPE)
    .map((c) => ({ id: int(c.Id)!, pos: int(c.Position) ?? 0, name: cleanName(c.Name), selected: int(c.SelectedObjectID) !== undefined })).sort(byPosition);
  const groupRows = [...withId(t.groups).values()].map((g) => ({ id: int(g.Id)!, cat: int(g.GroupCategoryID), pos: int(g.Position) ?? 0, name: cleanName(g.Name), flags: int(g.Flags) ?? 0 })).sort(byPosition);
  const objects = withId(t.objects);
  let leftOut = cut;
  const itemsOf = new Map<number, { id: number; pos: number; object: number; flags: number }[]>();
  let rows = 0;
  for (const l of t.links) {
    if (++rows > ROWS.links) { leftOut++; break; }   // a generator that never ends is read no further
    const group = int(l.GroupID), object = int(l.ObjectID);
    if (group === undefined || object === undefined) continue;
    const list = itemsOf.get(group) ?? itemsOf.set(group, []).get(group)!;
    if (list.length < MAX_KEYS) list.push({ id: int(l.Id) ?? 0, pos: int(l.Position) ?? 0, object, flags: int(l.Flags) ?? 0 }); else leftOut++;
  }
  const pristine = sameJson(existing, DEFAULT_NAV_OPTIONS.categories);
  const kept: CustomCategory[] = pristine ? [] : existing.map((c) => ({ ...c, groups: c.groups.map((g) => ({ ...g, items: [...g.items] })) }));
  const taken = new Set(kept.flatMap((c) => [c.id, ...c.groups.map((g) => g.id)]));
  const fresh = (base: string): string => { let id = base, n = 2; while (taken.has(id)) id = `${base}-${n++}`; taken.add(id); return id; };
  const made = new Map<number, string>();   // Access category id → the id here
  let groups = 0, shortcuts = 0, dropped = 0, imported = 0, touched = 0, flagged = 0;
  for (const c of cats) {
    let target = kept.find((k) => same(k.name, c.name));   // an earlier import, the user's own, or another of this file, of the same name: completed
    if (!target) {
      if (kept.length >= MAX_CATEGORIES) { leftOut++; continue; }
      target = { id: fresh(`access-c${c.id}`), name: c.name, groups: [] };
      kept.push(target); imported++;
    }
    made.set(c.id, target.id); touched++;
    for (const g of groupRows.filter((x) => x.cat === c.id && !(x.flags & UNASSIGNED))) {
      const items: string[] = []; let odd = !g.flags ? 0 : 1;
      for (const row of (itemsOf.get(g.id) ?? []).sort(byPosition)) {
        if (row.flags) odd++;
        const o = objects.get(row.object), name = o && typeof o.Name === 'string' ? o.Name : undefined;
        if (name === undefined || isInternal(name)) { if (name === undefined) dropped++; continue; }
        const kind = navKind(o!.Type), mine = kind ? local.get(`${kind}:${name.toLowerCase()}`) : undefined;
        if (mine === undefined) dropped++; else if (!items.includes(refKey({ kind: kind!, name: mine }))) items.push(refKey({ kind: kind!, name: mine })); // a repeated shortcut is one
      }
      // a group without a name (only the system ones have none) has nothing to show it by: left out, its shortcuts dropped
      if (!g.name) { dropped += items.length; continue; }
      let into = target.groups.find((x) => same(x.name, g.name));
      if (!into) {
        if (target.groups.length >= MAX_GROUPS) { leftOut++; dropped += items.length; continue; }
        into = { id: fresh(`access-g${g.id}`), name: g.name, items: [] };
        target.groups.push(into); groups++;
      }
      flagged += odd;
      for (const k of items) {
        if (into.items.includes(k)) continue;
        if (into.items.length >= MAX_KEYS) { leftOut++; continue; }
        into.items.push(k); shortcuts++;
      }
    }
  }
  // the category the file showed: a built-in one by its Type; a custom one when it is the only one, or the only one with an object selected
  let shownCategory: string | undefined;
  if (touched) {
    if (shown === 0) shownCategory = 'type'; else if (shown === 1) shownCategory = 'related'; else if (shown === 2) shownCategory = 'modified'; else if (shown === 3) shownCategory = 'created';
    else if (shown === CUSTOM_TYPE) { const sel = cats.length === 1 ? cats : cats.filter((c) => c.selected); if (sel.length === 1) shownCategory = made.get(sel[0]!.id); }
  }
  return { categories: touched ? kept : existing, removed: pristine && touched ? existing.map((c) => c.id) : [], ...(shownCategory ? { shownCategory } : {}), touched, imported, groups, shortcuts, dropped, flagged, leftOut };
}

/** The base's options with the mapping applied (the removed categories' own hidden keys go with them), checked as the pane's save checks them: throws when a limit is passed. */
export function withNavMapping(o: NavOptions, m: NavMapping): NavOptions {
  const gone = new Set(m.removed);
  const next: NavOptions = { ...o, categories: m.categories,
    hiddenGroups: Object.fromEntries(Object.entries(o.hiddenGroups).filter(([k]) => !gone.has(k))),
    hiddenIn: o.hiddenIn.filter((k) => !gone.has(k.split('|', 1)[0]!)), hiddenCategories: o.hiddenCategories.filter((k) => !gone.has(k)),
    category: gone.has(o.category) ? 'type' : o.category, filterGroup: gone.has(o.category) ? null : o.filterGroup };
  if (m.shownCategory) { next.category = m.shownCategory; next.filterGroup = null; }
  return navSaveArgs(next, undefined)[0];
}
