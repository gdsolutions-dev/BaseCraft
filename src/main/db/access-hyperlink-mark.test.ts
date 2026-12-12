// The mark `accessHyperlink` of a Long Text imported from an Access Hyperlink field before Hyperlink fields were links (0.9.4 and earlier):
// such a field is read as a Hyperlink field, its values untouched; the mark is never written again.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { localeInfo } from '../../shared/locale-format';
import { defaultProps, type FieldDef } from '../../shared/field-types';
import { alterTable } from './alter';
import { createBaseFile, openBaseFile } from './file-format';
import { createTable, tableDesign } from './schema';

const fld = (name: string, type: 'autoNumber' | 'longText' | 'shortText', o: object = {}): FieldDef => ({ name, props: { ...defaultProps(type), ...o } });
const design = (hyper: FieldDef) => ({ name: 'T', fields: [fld('Id', 'autoNumber'), hyper] });
const stored = (d: DatabaseSync) => JSON.parse((d.prepare("SELECT props FROM bc_fields WHERE table_name = 'T' AND field_name = 'Site'").get() as { props: string }).props) as Record<string, unknown>;

let dir: string; let db: DatabaseSync;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bchl-'));
  createBaseFile(path.join(dir, 'a.basecraft'), '0.0.0');
  db = openBaseFile(path.join(dir, 'a.basecraft'), 'write', '0.0.0').db;
  createTable(db, design(fld('Site', 'longText')));
  db.prepare("UPDATE bc_fields SET props = ? WHERE table_name = 'T' AND field_name = 'Site'").run(JSON.stringify({ ...stored(db), accessHyperlink: true }));
  db.prepare('INSERT INTO T (Site) VALUES (?)').run('Site#https://example.org/p#sub#tip');
});
afterEach(() => { db.close(); fs.rmSync(dir, { recursive: true, force: true }); });

describe('a Long Text marked accessHyperlink', () => {
  it('is read as a Hyperlink field, the mark gone, the values unchanged', () => {
    const f = tableDesign(db, 'T').fields.find((x) => x.name === 'Site')!;
    expect(f.props.type).toBe('hyperlink');
    expect(f.props.accessHyperlink).toBeUndefined();
    expect(db.prepare('SELECT Site FROM T').get()).toEqual({ Site: 'Site#https://example.org/p#sub#tip' });
  });
  it('a design save writes it as a Hyperlink field, without the mark', async () => {
    const same = { allowDataLoss: false, info: localeInfo('fr-FR') };
    const d = tableDesign(db, 'T');
    expect((await alterTable(db, 'T', d, d.fields.map((x) => ({ name: x.name, sourceName: x.name })), same)).ok).toBe(true);
    expect(stored(db)).toMatchObject({ type: 'hyperlink' });
    expect(stored(db).accessHyperlink).toBeUndefined();
    expect(db.prepare('SELECT Site FROM T').get()).toEqual({ Site: 'Site#https://example.org/p#sub#tip' });
  });
});
