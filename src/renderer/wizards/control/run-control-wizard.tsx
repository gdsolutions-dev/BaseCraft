// The form designer's control wizards: after a control is drawn, the wizard of its kind asks its questions and answers with the designer
// actions that configure it (run as one `amend`: the drawing's undo step covers them). Cancel leaves the plain control.
import { findControl } from '../../../shared/design/control-tree';
import type { ControlDef, ControlKind, DesignDoc } from '../../../shared/design/model';
import type { DesignerAction } from '../../designer/designer-model';
import type { ModalApi } from '../../shell/Modal';
import { buttonActions } from './button-model';
import { buttonWizard } from './ButtonWizard';
import { listActions } from './list-model';
import { listWizard } from './ListWizard';
import { optionActions } from './option-model';
import { usableKey } from './where-model';
import { optionWizard } from './OptionWizard';
export { formContext, stillPending, whenReady } from './when-ready';

export const WIZARD_KINDS: readonly ControlKind[] = ['comboBox', 'listBox', 'commandButton', 'optionGroup'];
export interface WizardForm { name: string; doc(): DesignDoc; fields: { name: string; type: string }[]; bound: boolean; fieldsUnknown: boolean }

const labelOf = (c: ControlDef): ControlDef | undefined => c.children?.find((k) => k.kind === 'label');
const namesIn = (cs: ControlDef[]): string[] => cs.flatMap((c) => [c.name, ...namesIn(c.children ?? [])]);

/** The actions of the wizard of `c`'s kind, or null when it is cancelled (or the kind has none). `form` is read when the wizard opens. */
export async function controlWizardActions(modal: ModalApi, c: ControlDef, form: () => WizardForm): Promise<DesignerAction[] | null> {
  const f = form();
  const fields = f.fields.filter((x) => usableKey(x.type));   // a Hyperlink or an Attachment field is offered nowhere: not as a key, a find field nor a place to store a value
  const formFields = fields.map((x) => x.name), fieldTypes = Object.fromEntries(fields.map((x) => [x.name, x.type]));
  if (c.kind === 'comboBox' || c.kind === 'listBox') {
    const a = await listWizard(modal, { kind: c.kind, formFields, fieldTypes, bound: f.bound, fieldsUnknown: f.fieldsUnknown, label: String(labelOf(c)?.props.Caption ?? '') });
    return a && listActions(c.kind, c.name, labelOf(c)?.name ?? null, a);
  }
  if (c.kind === 'commandButton') {
    const a = await buttonWizard(modal, { current: c.name, taken: namesIn(f.doc().sections.flatMap((s) => s.controls)), formName: f.name, fields, fieldsUnknown: f.fieldsUnknown });
    return a && buttonActions(c.name, a);
  }
  if (c.kind === 'optionGroup') {
    const a = await optionWizard(modal, { formFields, fieldsUnknown: f.fieldsUnknown, caption: String(c.props.Caption ?? '') });
    const section = findControl(form().doc(), c.name)?.section ?? -1;   // read after the wizard; a group on a tab page is not a top-level control
    return a && section >= 0 ? optionActions(c, section, a) : null;
  }
  return null;
}
