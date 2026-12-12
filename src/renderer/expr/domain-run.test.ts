import { describe, expect, it, vi } from 'vitest';
import { str } from '../../shared/expr/library';
import { callDomain } from '../../shared/expr/domain';

const run = vi.fn(async (req: { lang?: string }) => ({ value: str(`[${req.lang}]`), keep: true }));
const i18n = { language: 'fr' };
vi.mock('../bridge', () => ({ api: { domain: { run: (r: { lang?: string }) => run(r) } } }));
vi.mock('../i18n', () => ({ i18n }));

describe('the renderer domain runner', () => {
  it('a kept answer never survives a switch of the UI language', async () => {
    const { withDomainCache } = await import('./domain-cache');
    await import('./domain-run');
    const ask = () => callDomain('ColumnHistory', [str('T'), str('Note'), str('Id = 1')], { locale: 'en-US' });
    await withDomainCache(async () => {
      expect(await ask()).toEqual(str('[fr]'));
      i18n.language = 'en';
      expect(await ask()).toEqual(str('[en]'));
    });
    expect(run).toHaveBeenCalledTimes(2);
  });
});
