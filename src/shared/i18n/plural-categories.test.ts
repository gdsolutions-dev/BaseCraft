import { expect, it } from 'vitest';
import { catalogs } from './catalogs';
import { UI_LANGUAGES } from './index';

const flat = (o: object, p = ''): Record<string, unknown> =>
  Object.entries(o).reduce((a, [k, v]) => (v !== null && typeof v === 'object' ? { ...a, ...flat(v, `${p}${k}.`) } : { ...a, [`${p}${k}`]: v }), {});

// i18next picks `key_<category>` from Intl.PluralRules, else the bare key; with neither it falls back to English (« 1000000 records exported »).
it.each(UI_LANGUAGES)('%s: every pluralised key has every plural category of the language', (lng) => {
  const keys = Object.keys(flat(catalogs[lng]));
  const bases = new Set(keys.filter((k) => /_(zero|one|two|few|many|other)$/.test(k)).map((k) => k.replace(/_[a-z]+$/, '')));
  const cats = new Intl.PluralRules(lng).resolvedOptions().pluralCategories;
  const missing = [...bases].flatMap((b) => cats.filter((c) => !keys.includes(`${b}_${c}`) && !keys.includes(b)).map((c) => `${b}_${c}`));
  expect(missing).toEqual([]);
});
