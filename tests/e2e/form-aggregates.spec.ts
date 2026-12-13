// Form header and footer aggregates (Sum, Count, Avg…) compute over the form's records: a table, a query's computed column, a filtered form.
import { test, expect } from '@playwright/test';
import { createTable } from '../../src/main/db/schema';
import { saveObject } from '../../src/main/db/objects';
import type { ControlDef, DesignDoc } from '../../src/shared/design/model';
import { f, t } from '../../src/shared/test-fixtures';
import { launchApp, seedBase, seedForm } from './helpers';

const box = (kind: ControlDef['kind'], name: string, left: number, props: Record<string, unknown> = {}): ControlDef => ({ kind, name, left, top: 60, width: 1500, height: 340, props });
const form = (source: DesignDoc['recordSource'], props: Record<string, unknown>, footer: ControlDef[]): DesignDoc => ({
  formatVersion: '1.0', recordSource: source, props: { Width: 8000, DefaultView: 'continuous', ...props },
  sections: [{ kind: 'formHeader', height: 0, props: { Visible: false }, controls: [] },
    { kind: 'detail', height: 400, props: {}, controls: [box('textBox', 'Name', 100, { ControlSource: 'Name' }), box('textBox', 'Qty', 1700, { ControlSource: 'Qty' })] },
    { kind: 'formFooter', height: 500, props: {}, controls: footer }],
});
const foot = (field: string): ControlDef[] => [box('textBox', 'tSum', 100, { ControlSource: `=Sum([${field}])` }), box('textBox', 'tCount', 1700, { ControlSource: '=Count(*)' }), box('textBox', 'tAvg', 3300, { ControlSource: `=Avg([${field}])` })];
const seed = () => seedBase('fx-form-aggregates', (db) => {
  createTable(db, t('Stock', [f('Id', 'autoNumber'), f('Name', 'shortText'), f('Qty', 'number', { numberSize: 'longInteger' }), f('Price', 'number')]));
  db.exec(`INSERT INTO "Stock"("Name","Qty","Price") VALUES ('a',1,10),('b',2,10),('c',3,10),('d',4,10)`);
  saveObject(db, 'query', 'QStock', { formatVersion: '1.0', sql: 'SELECT Id, Name, Qty, Qty * Price AS Total FROM Stock;' }, null);
  seedForm(db, 'FTable', form({ kind: 'table', name: 'Stock' }, {}, foot('Qty')));
  seedForm(db, 'FQuery', form({ kind: 'query', name: 'QStock' }, {}, foot('Total')));
  seedForm(db, 'FFilter', form({ kind: 'table', name: 'Stock' }, { Filter: 'Qty > 1', FilterOnLoad: true }, foot('Qty')));
});

test('footer Sum, Count and Avg compute over the records of a table, a query column and a filtered form', async () => {
  const { app, page } = await launchApp({ args: [await seed()] });
  try {
    const shown = (id: string) => page.getByTestId(id).filter({ visible: true });
    const want = async (form: string, sum: string, count: string, avg: string) => {
      await page.getByTestId(`nav-item-form-${form}`).dblclick();
      await expect(shown('form-ctl-tCount')).toHaveValue(count);
      await expect(shown('form-ctl-tSum')).toHaveValue(sum);
      await expect(shown('form-ctl-tAvg')).toHaveValue(new RegExp(`^${avg.replace('.', '[.,]')}$`));
    };
    await want('FTable', '10', '4', '2.5');
    await want('FQuery', '100', '4', '25');
    await want('FFilter', '9', '3', '3');
  } finally { await app.close(); }
});
