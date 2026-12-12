import { describe, expect, it } from 'vitest';
import { folderList, groupRecent } from './open-groups';

const now = new Date(2026, 11, 10, 15, 0);   // Thursday 10 December 2026
const f = (path: string, y: number, m: number, d: number, h = 9) => ({ path, mtime: new Date(y, m, d, h).getTime() });
const ids = (g: ReturnType<typeof groupRecent>) => g.map((x) => [x.id, x.files.map((y) => y.path)]);

describe('groupRecent', () => {
  it('pinned first, then today, yesterday, this week, last week, older; the newest first in a group', () => {
    const files = [f('old', 2026, 9, 1), f('lw', 2026, 11, 3), f('tw', 2026, 11, 8), f('y', 2026, 11, 9), f('t1', 2026, 11, 10, 8), f('t2', 2026, 11, 10, 14), f('p', 2026, 0, 1), { path: 'gone', mtime: null }];
    expect(ids(groupRecent(files, ['p'], now))).toEqual([['pinned', ['p']], ['today', ['t2', 't1']], ['yesterday', ['y']], ['thisWeek', ['tw']], ['lastWeek', ['lw']], ['older', ['old', 'gone']]]);
  });
  it('a week starting on Sunday puts Sunday the 6th this week, on Monday last week', () => {
    const files = [f('sun', 2026, 11, 6)];
    expect(ids(groupRecent(files, [], now, 0))).toEqual([['thisWeek', ['sun']]]);
    expect(ids(groupRecent(files, [], now, 1))).toEqual([['lastWeek', ['sun']]]);
  });
  it('keeps the pinned order and leaves empty groups out', () => {
    expect(ids(groupRecent([f('a', 2026, 11, 10), f('b', 2026, 11, 10)], ['b', 'a'], now))).toEqual([['pinned', ['b', 'a']]]);
    expect(groupRecent([], [], now)).toEqual([]);
  });
});

describe('folderList', () => {
  it('lists each parent folder once, for both separators', () => {
    expect(folderList(['C:\\a\\x.basecraft', 'C:\\a\\y.basecraft', '/home/u/z.basecraft', 'bare.basecraft'])).toEqual(['C:\\a', '/home/u']);
  });
  it('keeps the root of a file at a root', () => {
    expect(folderList(['/x.basecraft', 'C:\\y.basecraft'])).toEqual(['/', 'C:\\']);
  });
});
