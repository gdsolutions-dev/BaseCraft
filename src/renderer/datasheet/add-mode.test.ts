import { describe, expect, it } from 'vitest';
import { MAX_AMONG, MAX_AMONG_CHARS, WEB_AMONG } from '../../shared/record-source';
import { keepKey, keyChars, probeByKey } from './add-mode';

describe('the records an Add-mode sheet lists', () => {
  it('keeps the keys up to MAX_AMONG records, then says no (the caller tells the user once)', () => {
    const list: number[] = [];
    let chars = 0;
    for (let i = 0; i < MAX_AMONG; i++) chars = keepKey(list, chars, i + 1)!;
    expect(list).toHaveLength(MAX_AMONG);
    expect(keepKey(list, chars, MAX_AMONG + 1)).toBeNull();
    expect(list).toHaveLength(MAX_AMONG);
    expect(chars).toBeLessThan(MAX_AMONG_CHARS);   // 30 000 integers fit the size bound
  });
  it('on the web the ceiling is the web bound, the one the server accepts', () => {
    const list: number[] = [];
    let chars = 0;
    for (let i = 0; i < WEB_AMONG; i++) chars = keepKey(list, chars, i + 1, WEB_AMONG)!;
    expect(keepKey(list, chars, 1, WEB_AMONG)).toBeNull();
    expect(list).toHaveLength(WEB_AMONG);
  });
  it('long text keys stop earlier, at the size bound of the request', () => {
    const list: string[] = [];
    let chars = 0, n = 0;
    for (;;) { const next = keepKey(list, chars, `~1:${String(n).padStart(30, '0')}`); if (next === null) break; chars = next; n++; }
    expect(n).toBeLessThan(MAX_AMONG);
    expect(chars + keyChars('~1:' + '0'.repeat(30))).toBeGreaterThan(MAX_AMONG_CHARS);
    expect(chars).toBeLessThanOrEqual(MAX_AMONG_CHARS);
  });
});

describe('the by-key probe of an Add-mode opening', () => {
  it('refuses a source not readable by key with the Add-mode message, lets other errors through', async () => {
    await expect(probeByKey(async () => { throw new Error('bc:invalidArgument'); })).rejects.toThrow('bc:addModeUnavailable');
    await expect(probeByKey(async () => { throw new Error('bc:serverError'); })).rejects.toThrow('bc:serverError');
    await expect(probeByKey(async () => 1)).resolves.toBeUndefined();
  });
});
