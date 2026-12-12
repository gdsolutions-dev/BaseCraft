import { describe, expect, it, vi } from 'vitest';

const tables = vi.hoisted(() => ({ list: [] as { name: string; link?: { kind: string } }[] }));
vi.mock('../bridge', () => ({ api: { tables: { list: async () => tables.list, design: async () => ({ name: 'T', fields: [{ name: 'a', props: { type: 'shortText', indexed: 'no' } }] }) }, objects: { get: async () => ({ definition: {} }) } } }));
vi.mock('../shell/startup', () => ({ currentBaseOptions: () => ({ filterListIndexed: true, filterListNonIndexed: true, filterListOdbc: false, filterListMax: 1000 }) }));
import { listRule } from './filter-menu-data';

describe('the Filter menu list rule of a linked table', () => {
  it('a text file, an Excel sheet, a BaseCraft or SQLite or Access file is read locally; a server table is not', async () => {
    for (const kind of ['text', 'excel', 'basecraft', 'sqlite', 'access', 'odbc']) {
      tables.list = [{ name: 'T', link: { kind } }];
      expect((await listRule({ kind: 'table', name: 'T' } as never, 'a')).local, kind).toBe(true);
    }
    for (const kind of ['postgresql', 'sqlserver']) {
      tables.list = [{ name: 'T', link: { kind } }];
      expect((await listRule({ kind: 'table', name: 'T' } as never, 'a')).local, kind).toBe(false);
    }
  });
});
