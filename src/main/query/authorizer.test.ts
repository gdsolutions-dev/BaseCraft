import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { authorizedPrepare } from './authorizer';
import { createBaseFile, openBaseFile } from '../db/file-format';
import { createTable } from '../db/schema';
import { f, t } from '../../shared/test-fixtures';

let dir: string;
let db: DatabaseSync;
beforeAll(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bcauth-'));
  const p = path.join(dir, 'test.basecraft');
  createBaseFile(p, '0.0.0');
  db = openBaseFile(p, 'write', '0.0.0').db;
  createTable(db, t('T', [f('id', 'autoNumber'), f('s', 'shortText')]));
});
afterAll(() => {
  db.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

describe('authorizer: SQLite functions', () => {
  it.each(['upper("s")', 'substr("s", 1, 2)', 'instr("s", \'a\')', 'octet_length("s")', 'datetime("s")', 'julianday("s")', 'lower(rtrim("s", \' \'))', 'length("s")', 'typeof("s")', 'round("id")'])('allowed: %s', (e) => {
    expect(() => authorizedPrepare(db, `SELECT ${e} FROM "T"`)).not.toThrow();
  });
  // not in the list: the compiler never emits them, so a statement that does is refused
  it.each(['load_extension(\'x\')', 'load_extension(\'x\', \'y\')', 'randomblob(10)', 'randomblob(900000000)', 'random()', 'zeroblob(100000000)', 'sqlite_version()',
    'replace("s", \'a\', \'b\')', 'hex("s")', 'quote("s")', 'printf(\'%s\', "s")', 'date("s")', 'strftime(\'%Y\', "s")', 'json("s")', 'sqlite_compileoption_used(\'x\')', 'changes()', 'last_insert_rowid()', 'avg("id")', 'total("id")',
    'group_concat("s")', 'unicode("s")', 'char(65)', 'trim("s")', 'ltrim("s")'])('refused: %s', (e) => {
    expect(() => authorizedPrepare(db, `SELECT ${e} FROM "T"`)).toThrow(/bc:invalidQuery/);
  });
});
