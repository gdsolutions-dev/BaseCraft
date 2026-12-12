import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { fileTimes, listTemplates } from './backstage-files';

describe('backstage files', () => {
  it('lists the .basecraft files of a folder by name, none for an absent folder', () => {
    const d = mkdtempSync(join(tmpdir(), 'bc-tpl-'));
    for (const f of ['b.basecraft', 'A.BASECRAFT', 'notes.txt', 'c.basecraftr']) writeFileSync(join(d, f), '');
    expect(listTemplates(d)).toEqual([{ name: 'A', path: join(d, 'A.BASECRAFT') }, { name: 'b', path: join(d, 'b.basecraft') }]);
    expect(listTemplates(join(d, 'nope'))).toEqual([]);
  });
  it('gives a time for the allowed paths only, null for a missing file, and refuses a bad argument', async () => {
    const stat = (p: string) => (p === 'gone' ? Promise.reject(new Error('ENOENT')) : Promise.resolve(42));
    expect(await fileTimes(['a', 'gone', 'x'], (p) => p !== 'x', stat)).toEqual([42, null, null]);
    expect(() => fileTimes('a', () => true)).toThrow('bc:invalidArgument');
    expect(() => fileTimes([], () => true, stat)).not.toThrow();
  });
});
