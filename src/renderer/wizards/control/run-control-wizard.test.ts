import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ControlDef, DesignDoc } from '../../../shared/design/model';
import { designerReducer, findControl, initDesigner } from '../../designer/designer-model';
import { buttonActions } from './button-model';
import { listActions, singleKey, type ListAnswers } from './list-model';
import { optionActions } from './option-model';
import { formContext, stillPending, whenReady } from './when-ready';

const kid = (kind: ControlDef['kind'], name: string, extra: Partial<ControlDef> = {}): ControlDef => ({ kind, name, left: 200, top: 600, width: 1500, height: 400, props: { Page: 0 }, ...extra });
const doc = (...children: ControlDef[]): DesignDoc => ({ formatVersion: '1.0', recordSource: null, props: { Width: 9000 }, sections: [{ kind: 'detail', height: 4000, props: {}, controls: [
  { kind: 'tabControl', name: 'Tabs', left: 100, top: 100, width: 6000, height: 3000, props: { Pages: ['A', 'B'] }, children }] }] });
const list: ListAnswers = { mode: 'values', source: '', fields: [], key: null, keyKind: 'text', sorts: [], hideKey: false, widths: [], columns: 1, rows: [['x'], ['y']], store: null, findField: null, label: 'L:' };

describe('wizards on a tab control page', () => {
  it('the option group result is kept: the group is found inside the tab control', () => {
    const s0 = initDesigner(doc(kid('optionGroup', 'Frame1', { height: 500 })), 'form');
    const e = findControl(s0.doc, 'Frame1')!;
    expect(e.parent).toBe('Tabs');
    const s1 = designerReducer(s0, { type: 'amend', actions: optionActions(e.control, e.section, { labels: ['a', 'b'], values: [], defaultIndex: 0, store: null, type: 'optionButton', caption: 'C' }) });
    expect(findControl(s1.doc, 'Frame1')!.control.children!.map((k) => k.name)).toEqual(['Option1', 'Option2']);
    expect(findControl(s1.doc, 'Frame1')!.control.props.Caption).toBe('C');
  });
  it('the combo box and the command button results are kept too', () => {
    const s0 = initDesigner(doc(kid('comboBox', 'Combo1', { children: [kid('label', 'Label2')] }), kid('commandButton', 'Command3')), 'form');
    const s1 = designerReducer(s0, { type: 'amend', actions: [...listActions('comboBox', 'Combo1', 'Label2', list), ...buttonActions('Command3', { action: 'nextRecord', object: '', text: 'Next', name: 'cmdNext' })] });
    expect(findControl(s1.doc, 'Combo1')!.control.props).toMatchObject({ RowSourceType: 'valueList', RowSource: 'x;y' });
    expect(findControl(s1.doc, 'cmdNext')!.control.props.Caption).toBe('Next');
  });
});

describe('undo and redo of a whole wizard', () => {
  it('draw, wizard, undo removes both, redo brings both back with the properties', () => {
    const s0 = initDesigner(doc(), 'form');
    const combo = kid('comboBox', 'Combo1', { children: [kid('label', 'Label2')] });
    const s1 = designerReducer(s0, { type: 'insert', section: 0, controls: [combo], parent: 'Tabs' });
    const s2 = designerReducer(s1, { type: 'amend', actions: listActions('comboBox', 'Combo1', 'Label2', list) });
    const s3 = designerReducer(s2, { type: 'undo' });
    expect(findControl(s3.doc, 'Combo1')).toBeNull();
    const s4 = designerReducer(s3, { type: 'redo' });
    expect(findControl(s4.doc, 'Combo1')!.control.props).toMatchObject({ RowSourceType: 'valueList', RowSource: 'x;y', BoundColumn: 1, LimitToList: true });
    expect(findControl(s4.doc, 'Label2')!.control.props.Caption).toBe('L:');
  });
});

describe('singleKey', () => {
  it('one primary key field is the key; a composite key or none is no key', () => {
    const f = (name: string, primaryKey?: boolean) => ({ name, props: { primaryKey } });
    expect(singleKey([f('Id', true), f('Nom')])).toBe('Id');
    expect(singleKey([f('A', true), f('B', true)])).toBeNull();
    expect(singleKey([f('A')])).toBeNull();
  });
});

describe('whenReady', () => {
  afterEach(() => vi.useRealTimers());
  it('waits for a field list that arrives late, and gives up after the timeout', async () => {
    vi.useFakeTimers();
    let loaded = false, done = false;
    void whenReady(() => loaded, 5000).then(() => { done = true; });
    await vi.advanceTimersByTimeAsync(1000);
    expect(done).toBe(false);
    loaded = true;
    await vi.advanceTimersByTimeAsync(100);
    expect(done).toBe(true);
    let late = false;
    void whenReady(() => false, 300).then(() => { late = true; });
    await vi.advanceTimersByTimeAsync(400);
    expect(late).toBe(true);
  });
});

describe('formContext', () => {
  it('bound means bound and the fields are known; a bound form without fields (cap reached, load error) has unknown fields', () => {
    expect(formContext({ kind: 'table', name: 'T' }, 3)).toEqual({ bound: true, fieldsUnknown: false });
    expect(formContext({ kind: 'table', name: 'T' }, 0)).toEqual({ bound: false, fieldsUnknown: true });
    expect(formContext(null, 0)).toEqual({ bound: false, fieldsUnknown: false });
  });
});

describe('stillPending: the wizard of a drawing that is no longer the last thing done is dropped', () => {
  const combo = kid('comboBox', 'Combo1');
  const drawn = () => { const s = designerReducer(initDesigner(doc(), 'form'), { type: 'insert', section: 0, controls: [combo], parent: 'Tabs' }); return s; };
  const ok = (s: ReturnType<typeof drawn>, at: { past: unknown }, open = true) => stillPending(at, { past: s.past, doc: s.doc, open }, 'Combo1');
  it('still pending when nothing happened', () => { const s = drawn(); expect(ok(s, { past: s.past })).toBe(true); });
  it('control deleted', () => {
    const s = drawn(); const at = { past: s.past };
    const d = designerReducer(designerReducer(s, { type: 'select', selection: { kind: 'controls', names: ['Combo1'] } }), { type: 'deleteSelection' });
    expect(ok(d, at)).toBe(false);
  });
  it('drawing undone', () => { const s = drawn(); const at = { past: s.past }; expect(ok(designerReducer(s, { type: 'undo' }), at)).toBe(false); });
  it('another edit made', () => {
    const s = drawn(); const at = { past: s.past };
    const e = designerReducer(s, { type: 'setProp', targets: [{ kind: 'control', name: 'Combo1' }], name: 'Width', value: 2000 });
    expect(ok(e, at)).toBe(false);
  });
  it('designer closed', () => { const s = drawn(); expect(ok(s, { past: s.past }, false)).toBe(false); });
});
