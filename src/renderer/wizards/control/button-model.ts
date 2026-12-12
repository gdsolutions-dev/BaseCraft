// Command Button Wizard: what the answers become on the button (pure module). The macros are the ones the Access import writes for a
// wizard-made button: the same Access rows go through `convertAccessMacro`, so a button made here and an imported one are identical.
// Where the import has no mapping for Access's command, the BaseCraft action is written directly.
import { convertAccessMacro, type AccessMacroRow } from '../../../shared/access-macro';
import { bracket } from '../../../shared/expr/lexer';
import type { MacroDef } from '../../../shared/macro/model';
import type { DesignerAction } from '../../designer/designer-model';

/** The actions the macro catalogue can really do, by Access's category. Not offered: Find Record (the Find dialog), Apply Form Filter (no action runs the form's own
 *  filter), Print a Form (another form), Send Report to File, Print Table, Auto Dialer. */
export const BUTTON_CATEGORIES = {
  recordNavigation: ['firstRecord', 'lastRecord', 'nextRecord', 'previousRecord', 'findNext'],
  recordOperations: ['addRecord', 'deleteRecord', 'duplicateRecord', 'saveRecord', 'undoRecord', 'printRecord'],
  formOperations: ['closeForm', 'openForm', 'printForm', 'refreshForm', 'removeFilter'],
  reportOperations: ['previewReport', 'printReport'],
  application: ['quit'],
  miscellaneous: ['runMacro', 'runQuery'],
} as const;
export type ButtonCategory = keyof typeof BUTTON_CATEGORIES;
export type ButtonAction = (typeof BUTTON_CATEGORIES)[ButtonCategory][number];
/** The object the action needs, if any: the wizard asks for it on its own page. */
export const ACTION_OBJECT: Partial<Record<ButtonAction, 'form' | 'report' | 'macro' | 'query'>> = { openForm: 'form', previewReport: 'report', printReport: 'report', runMacro: 'macro', runQuery: 'query' };
/** « Open the form and find specific data to display »: the field of this form whose value is matched with a field of the opened form. */
export interface OpenLink { thisField: string; thatField: string }
/** The button's text (pictures are not supported: text only), its name, and for Open Form the link and the name of this form. */
export interface ButtonAnswers { action: ButtonAction; object: string; text: string; name: string; link?: OpenLink | null; form?: string }

const row = (action: string, condition: string | undefined, ...args: string[]): AccessMacroRow => ({ action, args, ...(condition ? { condition } : {}) });
const fails = '[MacroError]<>0';
const ok = '[MacroError]=0';
const message = row('MsgBox', fails, '=[MacroError].[Description]', '-1', '0');
/** Access's RunCommand numbers (AcCommand), as the import reads them. */
const COMMAND: Partial<Record<ButtonAction, string>> = { firstRecord: '67', lastRecord: '68', nextRecord: '65', previousRecord: '66', findNext: '341', addRecord: '28', saveRecord: '97', undoRecord: '292',
  printRecord: '590', printForm: '340', removeFilter: '144', closeForm: '58' };

/** The Access macro rows of an action (what the Command Button Wizard writes), before conversion. */
export function buttonRows(a: Pick<ButtonAnswers, 'action' | 'object'>): AccessMacroRow[] {
  const guarded = (...rows: AccessMacroRow[]) => [row('OnError', undefined, '0'), ...rows, message];
  switch (a.action) {
    case 'deleteRecord':
      return [row('OnError', undefined, '0'), row('GoToControl', undefined, '=[Screen].[PreviousControl].[Name]'), row('ClearMacroError', undefined), row('RunCommand', 'Not [Form].[NewRecord]', '223'),
        row('Beep', '[Form].[NewRecord] And Not [Form].[Dirty]'), row('RunCommand', '[Form].[NewRecord] And [Form].[Dirty]', '292'), message];
    case 'duplicateRecord':
      return guarded(row('RunCommand', undefined, '50'), row('RunCommand', ok, '190'), row('RunCommand', ok, '28'), row('RunCommand', ok, '50'), row('RunCommand', ok, '191'));
    case 'openForm': return [row('OpenForm', undefined, a.object, '0')];
    case 'previewReport': return [row('OpenReport', undefined, a.object, '2')];
    case 'printReport': return [row('OpenReport', undefined, a.object, '0')];
    case 'runMacro': return [row('RunMacro', undefined, a.object)];
    case 'runQuery': return [row('OpenQuery', undefined, a.object, '0')];
    case 'refreshForm': return [row('Requery', undefined)];   // Access's Refresh Form Data is DoCmd.Requery
    case 'quit': return [row('Quit', undefined)];
    case 'closeForm': return [row('RunCommand', undefined, COMMAND.closeForm!)];
    default: return guarded(row('RunCommand', undefined, COMMAND[a.action]!));
  }
}

/** The embedded macro of the button's On Click. Open Form with a link gets its WhereCondition: the opened form's field = this form's value. */
export function buttonMacro(a: Pick<ButtonAnswers, 'action' | 'object' | 'link' | 'form'>): MacroDef {
  const def = convertAccessMacro(buttonRows(a)).def;
  if (a.action !== 'openForm' || !a.link || !a.form) return def;
  const value = `${bracket('Forms')}!${bracket(a.form)}!${bracket(a.link.thisField)}`;
  const where = `${bracket(a.link.thatField)} = ${value}`;   // the engine reads the value of the reference and writes it as its type needs: text quoted, number as is, date between #
  return { ...def, items: def.items.map((i) => (i.k === 'action' && i.action === 'OpenForm' ? { ...i, args: { ...i.args, WhereCondition: where } } : i)) };
}

/** The designer actions: the caption, the embedded On Click, then the name (last, so the layout follows the rename). */
export function buttonActions(current: string, a: ButtonAnswers): DesignerAction[] {
  const targets = [{ kind: 'control' as const, name: current }];
  const actions: DesignerAction[] = [
    { type: 'setProp', targets, name: 'Caption', value: a.text },
    { type: 'setProp', targets, name: 'OnClick', value: { embedded: buttonMacro(a) } }];
  if (a.name.trim() !== '' && a.name !== current) actions.push({ type: 'setProp', targets, name: 'Name', value: a.name.trim() });
  return actions;
}
