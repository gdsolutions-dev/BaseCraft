import { describe, expect, it } from 'vitest';
import type { ControlDef, DesignDoc } from '../../../shared/design/model';
import { designerReducer, findControl, initDesigner } from '../../designer/designer-model';
import { optionActions, optionChildren, optionRows, type OptionAnswers } from './option-model';

const g: ControlDef = { kind: 'optionGroup', name: 'Frame1', left: 1701, top: 1000, width: 2268, height: 500, props: { Caption: 'Frame1' } };
const a: OptionAnswers = { labels: ['Gold', '', 'Silver', 'Bronze'], values: [], defaultIndex: 2, store: 'Rank', type: 'optionButton', caption: 'Medal' };

describe('optionRows and optionChildren', () => {
  it('drops blank rows and keeps the value typed for each', () => {
    expect(optionRows(a)).toEqual([{ label: 'Gold', index: 0, value: 1 }, { label: 'Silver', index: 2, value: 2 }, { label: 'Bronze', index: 3, value: 3 }]);
    expect(optionRows({ ...a, values: [undefined, undefined, 7] }).map((r) => r.value)).toEqual([1, 7, 3]);
  });
  it('option buttons stacked in the group, each with its label to the right', () => {
    const kids = optionChildren(g, a);
    expect(kids.map((k) => [k.kind, k.name, k.left, k.top, k.props.OptionValue])).toEqual([
      ['optionButton', 'Option1', 1901, 1300, 1], ['optionButton', 'Option2', 1901, 1640, 2], ['optionButton', 'Option3', 1901, 1980, 3]]);
    expect(kids[0].children).toEqual([{ kind: 'label', name: 'OptionLabel1', left: 2242, top: 1300, width: 1627, height: 284, props: { Caption: 'Gold' } }]);
  });
  it('a toggle button carries its own caption and has no label', () => {
    const [k] = optionChildren(g, { ...a, type: 'toggleButton' });
    expect(k).toMatchObject({ kind: 'toggleButton', width: 1868, props: { OptionValue: 1, Caption: 'Gold' } });
    expect(k.children).toBeUndefined();
  });
});

describe('optionActions in the designer', () => {
  const doc: DesignDoc = { formatVersion: '1.0', recordSource: null, props: { Width: 9000 }, sections: [{ kind: 'detail', height: 3000, props: {}, controls: [g] }] };
  it('sets caption, source, default value, grows the group and adds the options, as one undo step', () => {
    const s0 = initDesigner(doc, 'form');
    const s1 = designerReducer(s0, { type: 'amend', actions: optionActions(g, 0, a) });
    const got = findControl(s1.doc, 'Frame1')!.control;
    expect(got.props).toMatchObject({ Caption: 'Medal', ControlSource: 'Rank', DefaultValue: '2' });
    expect(got.height).toBe(300 + 3 * 340 + 100);
    expect(got.children!.map((k) => [k.name, k.props.OptionValue])).toEqual([['Option1', 1], ['Option2', 2], ['Option3', 3]]);
    expect(s1.selection).toEqual({ kind: 'controls', names: ['Frame1'] });
    expect(s1.past).toEqual(s0.past);
    expect(s1.dirty).toBe(true);
  });
  it('no default and no field: those properties are removed', () => {
    const s1 = designerReducer(initDesigner(doc, 'form'), { type: 'amend', actions: optionActions(g, 0, { ...a, defaultIndex: null, store: null }) });
    const p = findControl(s1.doc, 'Frame1')!.control.props;
    expect(p.DefaultValue).toBeUndefined();
    expect(p.ControlSource).toBeUndefined();
  });
});
