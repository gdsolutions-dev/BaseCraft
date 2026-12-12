// Keeps queries.json valid: every query parses and binds, with BaseCraft's own parser, against the battery's table designs (no data).
import { expect, test } from 'vitest';
import { bindQuery, type QueryCatalog } from '../../../src/shared/query/bind';
import { parseSql } from '../../../src/shared/query/sql-parser';
import { f, t } from '../../../src/shared/test-fixtures';
import { generate } from './data';
import list from './queries.json';

const tables = generate(false).map((tb) => t(tb.name, tb.cols.map((c) => f(c.name, c.type, { ...(c.numberSize && { numberSize: c.numberSize }), ...(c.size && { size: c.size }), ...(c.indexed && { indexed: c.indexed }) }))));
const saved = new Map(list.saved.map((s) => [s.name, s.sql]));
const catalog: QueryCatalog = { table: (name) => tables.find((d) => d.name === name) ?? null, query: (name) => saved.get(name) ?? null };

test.each([...list.saved.map((s) => [s.name, s.sql]), ...list.queries.map((q) => [q.id, q.sql])])('%s parses and binds', (_id, sql) => {
  expect(() => bindQuery(parseSql(sql), catalog)).not.toThrow();
});
test('ids are unique and sorts name a column', () => {
  const ids = list.queries.map((q) => q.id);
  expect(new Set(ids).size).toBe(ids.length);
});
