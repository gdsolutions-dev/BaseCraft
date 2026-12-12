import { describe, expect, it } from 'vitest';
import { validateMacro } from '../../../shared/macro/model';
import type { DesignDoc } from '../../../shared/design/model';
import { designerReducer, findControl, initDesigner } from '../../designer/designer-model';
import { findMacro, listActions, listColumns, listProps, listSelect, listValues, listWidths, type ListAnswers } from './list-model';

const base: ListAnswers = { mode: 'source', source: 'Clients', fields: ['Nom', 'Ville'], key: 'N°', keyKind: 'number', sorts: [{ field: 'Nom', desc: false }], hideKey: true,
  widths: [2000, 1500], columns: 1, rows: [], store: null, findField: null, label: 'Client:' };

describe('listSelect', () => {
  it('brackets every name, adds the key first and the ORDER BY in the order asked', () => {
    expect(listColumns(base)).toEqual(['N°', 'Nom', 'Ville']);
    expect(listSelect(base)).toBe('SELECT [Clients].[N°], [Clients].[Nom], [Clients].[Ville] FROM [Clients] ORDER BY [Clients].[Nom];');
    expect(listSelect({ ...base, sorts: [{ field: 'Ville', desc: true }, { field: 'Nom', desc: false }, { field: '', desc: false }] }))
      .toBe('SELECT [Clients].[N°], [Clients].[Nom], [Clients].[Ville] FROM [Clients] ORDER BY [Clients].[Ville] DESC, [Clients].[Nom];');
  });
  it('keeps the key where it is chosen once, escapes a closing bracket and has no ORDER BY without a sort field', () => {
    expect(listSelect({ source: 'T]x', fields: ['a', 'N°', 'b]c'], key: 'N°', sorts: [] })).toBe('SELECT [T]]x].[N°], [T]]x].[a], [T]]x].[b]]c] FROM [T]]x];');
    expect(listSelect({ source: 'Q', fields: ['x'], key: null, sorts: [] })).toBe('SELECT [Q].[x] FROM [Q];');
  });
});

describe('listWidths and listValues', () => {
  it('writes 0 for the hidden key then the widths of the shown columns', () => {
    expect(listWidths(3, true, [2000, 1500])).toBe('0;2000;1500');
    expect(listWidths(3, false, [2000, 1500, 100])).toBe('2000;1500;100');
    expect(listWidths(2, true, [])).toBe('0;1440');
  });
  it('joins the typed rows as a value list, columns padded, empty rows dropped, items with a separator quoted', () => {
    expect(listValues([['a', '1'], ['', ''], ['b;c', '2']], 2)).toBe('a;1;"b;c";2');
    expect(listValues([['x'], ['y']], 2)).toBe('x;;y;');
  });
});

describe('listProps', () => {
  it('a table or query: Row Source, columns, bound column 1, hidden key, limit to list on a combo box only', () => {
    expect(listProps('comboBox', { ...base, store: 'Client' })).toEqual({ ControlSource: 'Client', BoundColumn: 1, AfterUpdate: undefined, LimitToList: true, RowSourceType: 'tableQuery',
      RowSource: 'SELECT [Clients].[N°], [Clients].[Nom], [Clients].[Ville] FROM [Clients] ORDER BY [Clients].[Nom];', ColumnCount: 3, ColumnWidths: '0;2000;1500' });
    const list = listProps('listBox', { ...base, hideKey: false, fields: ['Nom'], key: null });
    expect(list).toMatchObject({ ColumnCount: 1, ColumnWidths: undefined, ControlSource: undefined });
    expect('LimitToList' in list).toBe(false);
  });
  it('typed values: a value list with its columns', () => {
    expect(listProps('listBox', { ...base, mode: 'values', columns: 2, rows: [['a', '1'], ['b', '2']], store: 'Code' })).toEqual({ ControlSource: 'Code', BoundColumn: 1, AfterUpdate: undefined,
      RowSourceType: 'valueList', RowSource: 'a;1;b;2', ColumnCount: 2, ColumnWidths: undefined });
  });
  it('find a record: unbound, with the SearchForRecord After Update, a valid macro', () => {
    const p = listProps('comboBox', { ...base, mode: 'find', findField: 'N°', store: 'ignored' });
    expect(p.ControlSource).toBeUndefined();
    expect(p.AfterUpdate).toEqual({ embedded: { formatVersion: '1.0', items: [{ k: 'action', action: 'SearchForRecord',
      args: { Record: 'first', WhereCondition: '="[N°] = " & Str(Nz([Screen]![ActiveControl], 0))' } }] } });
    expect(validateMacro(findMacro('N°', 'number'))).toEqual([]);
    expect(findMacro('Code', 'text').items[0]).toMatchObject({ args: { WhereCondition: '="[Code] = """ & Replace([Screen]![ActiveControl], """", """""") & """"' } });
    for (const k of ['text', 'date'] as const) expect(validateMacro(findMacro('Co"de', k)), k).toEqual([]);
  });
});

describe('listActions in the designer', () => {
  const doc: DesignDoc = { formatVersion: '1.0', recordSource: null, props: { Width: 9000 }, sections: [{ kind: 'detail', height: 3000, props: {}, controls: [
    { kind: 'comboBox', name: 'Combo1', left: 1500, top: 100, width: 2000, height: 300, props: {}, children: [{ kind: 'label', name: 'Label2', left: 0, top: 100, width: 1400, height: 300, props: { Caption: 'Combo1:' } }] }] }] };
  it('sets the properties and the label caption, as one undo step with the amend action', () => {
    const s0 = initDesigner(doc, 'form');
    const s1 = designerReducer(s0, { type: 'amend', actions: listActions('comboBox', 'Combo1', 'Label2', base) });
    const c = findControl(s1.doc, 'Combo1')!.control;
    expect(c.props).toMatchObject({ RowSourceType: 'tableQuery', ColumnCount: 3, ColumnWidths: '0;2000;1500', BoundColumn: 1, LimitToList: true });
    expect(c.children![0].props.Caption).toBe('Client:');
    expect(s1.dirty).toBe(true);
    expect(s1.past).toEqual(s0.past);   // no history entry of its own
  });
});
