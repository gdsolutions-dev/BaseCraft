import { describe, expect, it } from 'vitest';
import { DEFAULT_NAV_OPTIONS, type NavOptions } from '../../shared/nav-view';
import { createNavSaver } from './nav-save';

const opts = (hidden: string[]): NavOptions => ({ ...DEFAULT_NAV_OPTIONS, hidden });
function rig() {
  let cur = opts([]);
  const calls: { mine: NavOptions; base: NavOptions; ok: (r: NavOptions) => void; ko: (e: unknown) => void }[] = [];
  const errors: unknown[] = [];
  const s = createNavSaver({ save: (mine, base) => new Promise((ok, ko) => calls.push({ mine, base, ok, ko })), get: () => cur, set: (o) => { cur = o; }, error: (e) => errors.push(e) });
  s.load(cur);
  return { s, calls, errors, get: () => cur, edit: (h: string[]) => { cur = opts(h); s.flush(); } };
}
const tick = () => new Promise((r) => setTimeout(r, 0));

describe('createNavSaver', () => {
  it('a failed save does not advance the base: the next save still carries the lost change', async () => {
    const r = rig();
    r.edit(['table:A']);
    r.calls[0]!.ko(new Error('busy')); await tick();
    expect(r.errors.length).toBe(1);
    r.edit(['table:A', 'table:B']);
    expect(r.calls[1]!.base.hidden).toEqual([]);   // still the base the file has
    expect(r.calls[1]!.mine.hidden).toEqual(['table:A', 'table:B']);
  });
  it('the base advances to what main returned', async () => {
    const r = rig();
    r.edit(['table:A']);
    r.calls[0]!.ok(opts(['table:A', 'table:Theirs'])); await tick();
    expect(r.get().hidden).toEqual(['table:A', 'table:Theirs']);
    r.edit(['table:A', 'table:Theirs', 'table:B']);
    expect(r.calls[1]!.base.hidden).toEqual(['table:A', 'table:Theirs']);
  });
  it('a change made during a save is kept on top of the merged result, and saved next', async () => {
    const r = rig();
    r.edit(['table:A']);
    r.edit(['table:A', 'table:B']);   // while the first is in flight: nothing sent yet
    expect(r.calls.length).toBe(1);
    r.calls[0]!.ok(opts(['table:A', 'table:Theirs'])); await tick();
    expect(r.get().hidden.sort()).toEqual(['table:A', 'table:B', 'table:Theirs']);
    expect(r.calls.length).toBe(2);
    expect(r.calls[1]!.base.hidden).toEqual(['table:A', 'table:Theirs']);
  });
  it('a save in flight while another base is opened: its late result and error show and send nothing', async () => {
    const r = rig();
    r.edit(['table:Old']);
    r.s.reset();   // another base opens
    r.s.load(opts(['table:New']));
    r.calls[0]!.ok(opts(['table:Old', 'table:OldTheirs'])); await tick();
    expect(r.get().hidden).toEqual(['table:New']);
    r.edit(['table:New', 'table:B']);
    expect(r.calls[1]!.base.hidden).toEqual(['table:New']);
    expect(r.calls[1]!.mine.hidden).toEqual(['table:New', 'table:B']);
  });
  it('a late error of the old base is not shown, and the base closed (reset) sends nothing until the next load', async () => {
    const r = rig();
    r.edit(['table:Old']);
    r.s.reset();
    r.calls[0]!.ko(new Error('old')); await tick();
    expect(r.errors.length).toBe(0);
    r.edit(['table:X']);   // before any load: not sent
    expect(r.calls.length).toBe(1);
  });
  it('a refusal repeated at each later change is told once, and again after a success', async () => {
    const r = rig();
    r.edit(['table:A']); r.calls[0]!.ko(new Error('too big')); await tick();
    r.edit(['table:A', 'table:B']); r.calls[1]!.ko(new Error('too big')); await tick();
    expect(r.errors.length).toBe(1);
    r.edit(['table:A']); r.calls[2]!.ok(opts(['table:A'])); await tick();
    r.edit(['table:C']); r.calls[3]!.ko(new Error('too big')); await tick();
    expect(r.errors.length).toBe(2);
  });
  it('the read of a base left meanwhile is dropped; the read of the current one loads', async () => {
    const r = rig();
    let late!: (o: NavOptions) => void;
    const p = r.s.read(new Promise<NavOptions>((ok) => { late = ok; }));
    r.s.reset();
    r.s.load(opts(['table:New']));
    late(opts(['table:Old'])); await p;
    expect(r.get().hidden).toEqual(['table:New']);
    await r.s.read(Promise.resolve(opts(['table:Again'])));
    expect(r.get().hidden).toEqual(['table:Again']);
  });
});
