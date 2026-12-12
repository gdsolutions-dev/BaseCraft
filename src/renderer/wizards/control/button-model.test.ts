import { describe, expect, it } from 'vitest';
import { validateMacro } from '../../../shared/macro/model';
import { convertAccessMacro } from '../../../shared/access-macro';
import type { DesignDoc } from '../../../shared/design/model';
import { designerReducer, findControl, initDesigner } from '../../designer/designer-model';
import { BUTTON_CATEGORIES, buttonActions, buttonMacro, buttonRows, type ButtonAction } from './button-model';

const ALL = Object.values(BUTTON_CATEGORIES).flat() as ButtonAction[];
const kinds = (a: ButtonAction, object = 'X') => buttonMacro({ action: a, object }).items.map((i) => (i.k === 'action' ? i.action : i.k));

describe('buttonMacro', () => {
  it('every offered action converts without a note and gives a valid macro', () => {
    for (const a of ALL) {
      expect(convertAccessMacro(buttonRows({ action: a, object: 'X' })).notes, a).toEqual([]);
      expect(validateMacro(buttonMacro({ action: a, object: 'X' })), a).toEqual([]);
    }
  });
  it('navigation: OnError next, the move, a message when it failed', () => {
    const m = buttonMacro({ action: 'nextRecord', object: '' });
    expect(m.items[0]).toEqual({ k: 'action', action: 'OnError', args: { GoTo: 'next' } });
    expect(m.items[1]).toEqual({ k: 'action', action: 'GoToRecord', args: { Record: 'next' } });
    expect(kinds('firstRecord')).toEqual(['OnError', 'GoToRecord', 'if']);
  });
  it('delete is the macro of the imported Access wizard button', () => {
    expect(kinds('deleteRecord')).toEqual(['OnError', 'GoToControl', 'ClearMacroError', 'if', 'if', 'if', 'if']);
  });
  it('objects: open form, report, macro, query, quit, close, save, undo', () => {
    expect(buttonMacro({ action: 'openForm', object: 'Fiche' }).items).toEqual([{ k: 'action', action: 'OpenForm', args: expect.objectContaining({ FormName: 'Fiche', View: 'form' }) }]);
    expect(buttonMacro({ action: 'previewReport', object: 'R' }).items[0]).toMatchObject({ action: 'OpenReport', args: { ReportName: 'R', View: 'preview' } });
    expect(buttonMacro({ action: 'printReport', object: 'R' }).items[0]).toMatchObject({ action: 'OpenReport', args: { ReportName: 'R', View: 'print' } });
    expect(buttonMacro({ action: 'runMacro', object: 'M' }).items[0]).toMatchObject({ action: 'RunMacro', args: { MacroName: 'M' } });
    expect(buttonMacro({ action: 'runQuery', object: 'Q' }).items[0]).toMatchObject({ action: 'OpenQuery', args: { QueryName: 'Q' } });
    expect(kinds('quit')).toEqual(['Quit']);
    expect(kinds('closeForm')).toEqual(['CloseWindow']);
    expect(kinds('saveRecord')).toEqual(['OnError', 'SaveRecord', 'if']);
    expect(kinds('undoRecord')).toEqual(['OnError', 'UndoRecord', 'if']);
  });
});

describe('buttonActions in the designer', () => {
  const doc: DesignDoc = { formatVersion: '1.0', recordSource: null, props: { Width: 9000 }, sections: [{ kind: 'detail', height: 3000, props: {}, controls: [
    { kind: 'commandButton', name: 'Command1', left: 100, top: 100, width: 1500, height: 400, props: {} }] }] };
  it('sets the caption, On Click and name, as one undo step with the amend action', () => {
    const s0 = initDesigner(doc, 'form');
    const s1 = designerReducer(s0, { type: 'amend', actions: buttonActions('Command1', { action: 'nextRecord', object: '', text: 'Next', name: 'cmdNext' }) });
    const c = findControl(s1.doc, 'cmdNext')!.control;
    expect(c.props.Caption).toBe('Next');
    expect(c.props.OnClick).toEqual({ embedded: buttonMacro({ action: 'nextRecord', object: '' }) });
    expect(s1.past).toEqual(s0.past);
    expect(s1.dirty).toBe(true);
  });
});

describe('more actions and Open Form with linked data', () => {
  it('find next, print form, remove filter are guarded commands; refresh is a Requery', () => {
    expect(kinds('findNext')).toEqual(['OnError', 'FindNextRecord', 'if']);
    expect(kinds('printForm')).toEqual(['OnError', 'RunMenuCommand', 'if']);
    expect(kinds('removeFilter')).toEqual(['OnError', 'RemoveFilterSort', 'if']);
    expect(kinds('refreshForm')).toEqual(['Requery']);
  });
  it('Open Form with a link gets the WhereCondition: field of the opened form = reference to the field of this form, names bracketed', () => {
    const m = buttonMacro({ action: 'openForm', object: 'Orders', form: 'Clients', link: { thisField: 'Id]x', thatField: 'Client' } });
    expect(m.items[0]).toMatchObject({ args: { FormName: 'Orders', WhereCondition: '[Client] = [Forms]![Clients]![Id]]x]' } });
    expect(validateMacro(m)).toEqual([]);
    expect(buttonMacro({ action: 'openForm', object: 'Orders', form: 'Clients', link: null }).items[0]).not.toHaveProperty('args.WhereCondition');
  });
});
