// A published base with a local table holding an Append Only field and a report that prints its history with ColumnHistory (no database needed):
//   node scripts/run-ts.mjs tests/e2e-web/make-history-base.ts <folder>
import fs from 'node:fs';
import { join } from 'node:path';
import { createBaseFile, openBaseFile } from '../../src/main/db/file-format';
import { saveObject } from '../../src/main/db/objects';
import { createTable, tableDesign } from '../../src/main/db/schema';
import { saveWebApp } from '../../src/main/db/web-app';
import { insertRow, updateRow } from '../../src/main/db/write-layer';
import type { ControlDef, DesignDoc, SectionDef } from '../../src/shared/design/model';
import { localeInfo } from '../../src/shared/locale-format';
import { f, t } from '../../src/shared/test-fixtures';
import { emptyWebApp } from '../../src/shared/web-app';

const FONT = { FontName: 'Liberation Sans', FontSize: 10, BorderStyle: 'transparent' };
const box = (kind: 'label' | 'textBox', name: string, left: number, top: number, width: number, height: number, props: Record<string, unknown>): ControlDef => ({ kind, name, left, top, width, height, props: { ...FONT, ...props } });
const section = (kind: SectionDef['kind'], height: number, controls: ControlDef[]): SectionDef => ({ kind, height, props: {}, controls });
const REPORT: DesignDoc = {
  formatVersion: '1.0', recordSource: { kind: 'table', name: 'Notes' },
  props: { Width: 10772, pageSetup: { orientation: 'portrait', margins: { top: 567, right: 567, bottom: 567, left: 567 } } },
  sections: [section('detail', 1700, [box('textBox', 'History', 0, 0, 10000, 1500, { ControlSource: '=ColumnHistory("Notes","Remarks","[ID]=" & [ID]) & "|END"' })])],
};

export default async function main([folder]: string[]) {
  fs.mkdirSync(folder!, { recursive: true });
  const base = join(folder!, 'hist.basecraftr');
  fs.rmSync(base, { force: true });
  createBaseFile(base, '0.0.0');
  const db = openBaseFile(base, 'write', '0.0.0').db;
  const info = localeInfo('en-US');
  createTable(db, t('Notes', [f('ID', 'autoNumber', { primaryKey: true }), f('Remarks', 'longText', { appendOnly: true })]));
  const d = tableDesign(db, 'Notes');
  await insertRow(db, d, { Remarks: 'first' }, info);
  await updateRow(db, d, 1, { Remarks: 'second' }, info);
  await updateRow(db, d, 1, { Remarks: 'third' }, info);
  saveObject(db, 'report', 'R_Notes', REPORT, null);
  saveWebApp(db, { ...emptyWebApp(), title: 'history', reports: [{ name: 'R_Notes', roles: ['*'], export: [] }], tables: [{ name: 'Notes', read: ['*'], insert: [], update: [], delete: [] }] });
  db.close();
}
