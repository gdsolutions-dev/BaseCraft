// Option Group Wizard: what the answers become (pure module): the group's Caption, Control Source and Default Value, and its option
// buttons (check boxes or toggle buttons), one per label, each with an Option Value. Children are placed in section coordinates.
import type { ControlDef } from '../../../shared/design/model';
import type { DesignerAction } from '../../designer/designer-model';

export type OptionType = 'optionButton' | 'checkBox' | 'toggleButton';
export const MAX_OPTIONS = 5;
export interface OptionAnswers {
  labels: string[];                // typed labels, in order (blank rows are dropped by `optionRows`)
  values: (number | undefined)[];  // the Option Value typed for each row (same index as `labels`); undefined: its place among the kept labels, 1, 2, 3...
  defaultIndex: number | null;     // index in `labels` of the default choice, null: none
  store: string | null;            // the field the value is stored in, null: remembered for later use
  type: OptionType;
  caption: string;
}

const BOX = 284, PITCH = 340, TOP = 300, SIDE = 200, GAP = 57;

/** The kept rows (non-blank label), with their value. */
export function optionRows(a: Pick<OptionAnswers, 'labels' | 'values'>): { label: string; value: number; index: number }[] {
  return a.labels.slice(0, MAX_OPTIONS).map((l, index) => ({ label: l.trim(), index })).filter((r) => r.label !== '').map((r, place) => ({ ...r, value: a.values[r.index] ?? place + 1 }));
}

/** The children of the group at `g`: an option per row, with its label to the right (a toggle button carries its own caption). */
export function optionChildren(g: Pick<ControlDef, 'left' | 'top' | 'width'>, a: OptionAnswers): ControlDef[] {
  return optionRows(a).map((r, i): ControlDef => {
    const top = g.top + TOP + i * PITCH, left = g.left + SIDE;
    const name = `Option${i + 1}`;
    if (a.type === 'toggleButton') return { kind: 'toggleButton', name, left, top, width: Math.max(g.width - 2 * SIDE, 600), height: PITCH - 40, props: { OptionValue: r.value, Caption: r.label } };
    const text = left + BOX + GAP;
    return { kind: a.type, name, left, top, width: BOX, height: BOX, props: { OptionValue: r.value },
      children: [{ kind: 'label', name: `OptionLabel${i + 1}`, left: text, top, width: Math.max(g.width - SIDE - BOX - GAP - 100, 600), height: BOX, props: { Caption: r.label } }] };
  });
}

/** The designer actions: group properties, its height when the options do not fit, then the options inside it. */
export function optionActions(g: ControlDef, section: number, a: OptionAnswers): DesignerAction[] {
  const targets = [{ kind: 'control' as const, name: g.name }];
  const rows = optionRows(a);
  const set = (name: string, value: unknown): DesignerAction => ({ type: 'setProp', targets, name, value });
  const def = a.defaultIndex === null ? undefined : rows.find((r) => r.index === a.defaultIndex);
  const need = TOP + rows.length * PITCH + 100;
  return [
    set('Caption', a.caption), set('ControlSource', a.store ?? undefined), set('DefaultValue', def ? String(def.value) : undefined),
    ...(g.height < need ? [set('Height', need)] : []),
    { type: 'insert', section, parent: g.name, controls: optionChildren(g, a) },
    { type: 'select', selection: { kind: 'controls', names: [g.name] } }];
}
