import { describe, expect, it } from 'vitest';
import { DEFAULT_NAV_OPTIONS, type NavOptions } from '../../shared/nav-view';
import { addTargets, dropOnGroup, addToGroup, hideInGroup, removeFromGroup, setHidden, unhideInGroup, type NavCtx } from './nav-group-items';

const opts: NavOptions = { ...DEFAULT_NAV_OPTIONS, category: 'c1', categories: [{ id: 'c1', name: 'V', groups: [
  { id: 'a', name: 'A', items: ['form:F'] }, { id: 'b', name: 'B', items: [] }] }] };
const nav = (group: string, o = opts): NavCtx => ({ opts: o, category: 'c1', group, set: () => {} });
const F = { kind: 'form', name: 'F' };

describe('nav group items', () => {
  it('addTargets excludes groups holding the item; addToGroup refuses those', () => {
    expect(addTargets(nav('a'), F).map((g) => g.id)).toEqual(['b']);
    expect(addToGroup(nav('a'), F, 'a')).toBeNull();
    expect(addToGroup(nav('a'), F, 'b')!.categories![0]!.groups[1]!.items).toEqual(['form:F']);
  });
  it('removeFromGroup only in a real group holding it', () => {
    expect(removeFromGroup(nav('a'), F)!.categories![0]!.groups[0]!.items).toEqual([]);
    expect(removeFromGroup(nav('unassigned'), F)).toBeNull();
    expect(removeFromGroup(nav('b'), F)).toBeNull();
  });
  it('hide / unhide in this group', () => {
    const p = hideInGroup(nav('a'), F)!;
    expect(p.hiddenIn).toEqual(['c1|a|form:F']);
    expect(hideInGroup(nav('a', { ...opts, ...p }), F)).toBeNull();
    expect(unhideInGroup(nav('a', { ...opts, ...p }), F)).toEqual({ hiddenIn: [] });
    expect(unhideInGroup(nav('a'), F)).toBeNull();
  });
  it('setHidden toggles the global attribute', () => {
    const on = setHidden(opts, F, true);
    expect(on.hidden).toEqual(['form:F']);
    expect(setHidden({ ...opts, ...on }, F, false).hidden).toEqual([]);
  });
});

describe('dropOnGroup', () => {
  const o: NavOptions = { ...DEFAULT_NAV_OPTIONS, categories: [{ id: 'c', name: 'C', groups: [{ id: 'a', name: 'A', items: ['table:T'] }, { id: 'b', name: 'B', items: ['form:F'] }, { id: 'd', name: 'D', items: [] }] }] };
  const items = (p: Partial<NavOptions> | null, g: string) => p?.categories?.[0]?.groups.find((x) => x.id === g)?.items;
  const T = { kind: 'table', name: 'T', from: 'a' }, F = { kind: 'form', name: 'F', from: 'b' };
  it('group to group moves, unassigned to group adds, group to unassigned removes from its group', () => {
    const moved = dropOnGroup(o, 'c', 'b', [T]);
    expect([items(moved, 'a'), items(moved, 'b')]).toEqual([[], ['form:F', 'table:T']]);
    expect(items(dropOnGroup(o, 'c', 'd', [{ kind: 'form', name: 'G', from: 'unassigned' }]), 'd')).toEqual(['form:G']);
    expect(items(dropOnGroup(o, 'c', 'unassigned', [T]), 'a')).toEqual([]);
  });
  it('a selection spanning several groups: each object leaves its own group', () => {
    const p = dropOnGroup(o, 'c', 'd', [T, F]);
    expect([items(p, 'a'), items(p, 'b'), items(p, 'd')]).toEqual([[], [], ['table:T', 'form:F']]);
    const u = dropOnGroup(o, 'c', 'unassigned', [T, F]);
    expect([items(u, 'a'), items(u, 'b')]).toEqual([[], []]);
  });
  it('an object in two groups leaves only the group it was dragged from', () => {
    const two = { ...o, categories: [{ ...o.categories[0]!, groups: o.categories[0]!.groups.map((g) => (g.id === 'd' ? { ...g, items: ['table:T'] } : g)) }] };
    const p = dropOnGroup(two, 'c', 'b', [T]);
    expect([items(p, 'a'), items(p, 'd'), items(p, 'b')]).toEqual([[], ['table:T'], ['form:F', 'table:T']]);
  });
  it('nothing to do: same group, already there, unknown category', () => {
    expect(dropOnGroup(o, 'c', 'a', [T])).toBeNull();
    expect(dropOnGroup(o, 'c', 'a', [{ ...T, from: 'unassigned' }])).toBeNull();
    expect(dropOnGroup(o, 'type', 'b', [T])).toBeNull();
  });
});
