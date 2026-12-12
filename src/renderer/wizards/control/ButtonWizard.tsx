// Command Button Wizard: the category and the action, the object the action needs (for Open Form, then the fields that link the two forms),
// the button's text, then its name.
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../bridge';
import type { RecordSourceRef } from '../../../shared/record-source';
import type { ModalApi } from '../../shell/Modal';
import { nameError, WizardShell } from '../WizardShell';
import { ACTION_OBJECT, BUTTON_CATEGORIES, type ButtonAnswers, type ButtonAction, type ButtonCategory } from './button-model';
import { usableKey } from './where-model';

export interface ButtonContext { current: string; taken: string[]; formName: string; fields: { name: string; type: string }[]; fieldsUnknown: boolean }

export const buttonWizard = (modal: ModalApi, ctx: ButtonContext): Promise<ButtonAnswers | null> =>
  modal.custom<ButtonAnswers>((close) => <ButtonWizard ctx={ctx} onClose={close} />, { titleKey: 'controlWizard.title.commandButton' });

function ButtonWizard({ ctx, onClose }: { ctx: ButtonContext; onClose(v: ButtonAnswers | null): void }) {
  const { t } = useTranslation();
  const [step, setStep] = useState(0);
  const [category, setCategory] = useState<ButtonCategory>('recordNavigation');
  const [action, setAction] = useState<ButtonAction>('firstRecord');
  const [object, setObject] = useState('');
  const [names, setNames] = useState<string[] | null>(null);   // null while the list loads
  const [specific, setSpecific] = useState(false);
  const [thisField, setThisField] = useState('');
  const [thatField, setThatField] = useState('');
  const [thatFields, setThatFields] = useState<string[] | null>(null);   // null while the fields of the form to open load
  const [text, setText] = useState<string | null>(null);
  const [name, setName] = useState(ctx.current);
  const kind = ACTION_OBJECT[action];
  useEffect(() => {
    let current = true;   // a slow answer for an action left since never overwrites the list
    setNames(null); setObject('');
    if (kind) void api.objects.list(kind).then((l) => { if (current) { setNames(l.map((x) => x.name)); setObject(l[0]?.name ?? ''); } }, () => { if (current) setNames([]); });
    return () => { current = false; };
  }, [kind]);
  // the fields of the form to open: from its record source
  useEffect(() => {
    let current = true;
    setThatFields(null); setThatField('');
    if (action !== 'openForm' || !object) return;
    void api.objects.get('form', object).then((r) => {
      const src = (r.definition as { recordSource?: RecordSourceRef | null }).recordSource;
      return src ? api.sources.describe(src) : null;
    }).then((i) => { if (current) { const names = i ? i.fields.filter((f) => usableKey(f.type)).map((f) => f.name) : []; setThatFields(names); setThatField(names[0] ?? ''); } }, () => { if (current) setThatFields([]); });
    return () => { current = false; };
  }, [action, object]);
  const canLink = action === 'openForm' && ctx.fields.length > 0;   // the page is there whenever this form has fields: it does not appear later
  const linkable = thatFields !== null && thatFields.length > 0;
  const pages = ['action', ...(kind ? ['object'] : []), ...(canLink ? ['link'] : []), 'text', 'name'];
  const page = pages[Math.min(step, pages.length - 1)]!;
  const label = t(`controlWizard.button.action.${action}`);
  const shown = text ?? label;
  const error = page === 'name' ? nameError(name, ctx.taken.filter((n) => n !== ctx.current), t) : null;
  const ready = page === 'object' ? object !== '' : page === 'link' ? thatFields !== null : true;
  const pick = (c: ButtonCategory) => { setCategory(c); setAction(BUTTON_CATEGORIES[c][0]); setText(null); };
  const here = specific ? thisField || ctx.fields[0]?.name || '' : '';
  const link = canLink && linkable && specific && here && thatField ? { thisField: here, thatField } : null;

  return (
    <WizardShell testId="button-wizard" step={step} steps={pages.length} canNext={ready} canFinish={error === null && name.trim() !== '' && shown.trim() !== ''} error={error}
      onBack={() => setStep(step - 1)} onNext={() => setStep(step + 1)} onCancel={() => onClose(null)}
      onFinish={() => onClose({ action, object, text: shown, name: name.trim(), link, form: ctx.formName })}>
      {page === 'action' && (
        <>
          {ctx.fieldsUnknown && <p role="status" data-testid="wiz-fields-unknown">{t('controlWizard.fieldsUnknown')}</p>}
          <p>{t('controlWizard.button.question')}</p>
          <div className="wiz-row" style={{ alignItems: 'flex-start' }}>
            <div className="wiz-radios" role="radiogroup" aria-label={t('controlWizard.button.categories')}>
              {(Object.keys(BUTTON_CATEGORIES) as ButtonCategory[]).map((c) => (
                <label key={c}><input type="radio" name="wiz-btn-category" data-testid={`wiz-btn-category-${c}`} checked={category === c} onChange={() => pick(c)} />{t(`controlWizard.button.category.${c}`)}</label>))}
            </div>
            <div className="wiz-radios" role="radiogroup" aria-label={t('controlWizard.button.actions')}>
              {BUTTON_CATEGORIES[category].map((a) => (
                <label key={a}><input type="radio" name="wiz-btn-action" data-testid={`wiz-btn-action-${a}`} checked={action === a} onChange={() => { setAction(a); setText(null); }} />{t(`controlWizard.button.action.${a}`)}</label>))}
            </div>
          </div>
        </>
      )}
      {page === 'object' && kind && (
        <>
          <label className="modal-field"><span>{t(`controlWizard.button.object.${kind}`)}</span>
            <select data-testid="wiz-btn-object" value={object} onChange={(e) => setObject(e.target.value)}>
              {(names ?? []).map((n) => <option key={n} value={n}>{n}</option>)}
            </select></label>
          {names !== null && names.length === 0 && <p role="status" data-testid="wiz-btn-none">{t('controlWizard.button.none')}</p>}
        </>
      )}
      {page === 'link' && (
        <>
          <p>{t('controlWizard.button.link.question')}</p>
          <div className="wiz-radios" role="radiogroup" aria-label={t('controlWizard.button.link.question')}>
            <label><input type="radio" name="wiz-btn-link" data-testid="wiz-btn-link-all" checked={!specific} onChange={() => setSpecific(false)} />{t('controlWizard.button.link.all')}</label>
            <label><input type="radio" name="wiz-btn-link" data-testid="wiz-btn-link-specific" disabled={!linkable} checked={specific} onChange={() => setSpecific(true)} />{t('controlWizard.button.link.specific')}</label>
          </div>
          {thatFields !== null && !linkable && <p role="status" data-testid="wiz-btn-link-none">{t('controlWizard.button.link.none')}</p>}
          <label className="modal-field"><span>{t('controlWizard.button.link.thisField')}</span>
            <select data-testid="wiz-btn-this" disabled={!specific || !linkable} value={here} onChange={(e) => setThisField(e.target.value)}>
              {ctx.fields.map((f) => <option key={f.name} value={f.name}>{f.name}</option>)}
            </select></label>
          <label className="modal-field"><span>{t('controlWizard.button.link.thatField')}</span>
            <select data-testid="wiz-btn-that" disabled={!specific || !linkable} value={thatField} onChange={(e) => setThatField(e.target.value)}>
              {(thatFields ?? []).map((n) => <option key={n} value={n}>{n}</option>)}
            </select></label>
        </>
      )}
      {page === 'text' && (
        <label className="modal-field"><span>{t('controlWizard.button.textQuestion')}</span>
          <input data-testid="wiz-btn-text" autoComplete="off" value={shown} onChange={(e) => setText(e.target.value)} /></label>
      )}
      {page === 'name' && (
        <label className="modal-field"><span>{t('controlWizard.button.nameQuestion')}</span>
          <input data-testid="wiz-btn-name" autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} /></label>
      )}
    </WizardShell>
  );
}
