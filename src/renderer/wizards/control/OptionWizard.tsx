// Option Group Wizard: the option labels, the default choice, the value of each option, what to do with the value, the control type, the caption.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ModalApi } from '../../shell/Modal';
import { WizardShell } from '../WizardShell';
import { MAX_OPTIONS, optionRows, type OptionAnswers, type OptionType } from './option-model';

export interface OptionContext { formFields: string[]; fieldsUnknown: boolean; caption: string }
const TYPES: OptionType[] = ['optionButton', 'checkBox', 'toggleButton'];

export const optionWizard = (modal: ModalApi, ctx: OptionContext): Promise<OptionAnswers | null> =>
  modal.custom<OptionAnswers>((close) => <OptionWizard ctx={ctx} onClose={close} />, { titleKey: 'controlWizard.title.optionGroup' });

function OptionWizard({ ctx, onClose }: { ctx: OptionContext; onClose(v: OptionAnswers | null): void }) {
  const { t } = useTranslation();
  const [step, setStep] = useState(0);
  const [labels, setLabels] = useState<string[]>(Array.from({ length: MAX_OPTIONS }, () => ''));
  const [values, setValues] = useState<(number | undefined)[]>([]);
  const [defaultIndex, setDefault] = useState<number | null>(null);
  const [store, setStore] = useState<string | null>(null);
  const [type, setType] = useState<OptionType>('optionButton');
  const [caption, setCaption] = useState(ctx.caption);
  const rows = optionRows({ labels, values });
  const remember = ctx.formFields.length > 0;
  const pages = ['labels', 'default', 'values', ...(remember ? ['remember'] : []), 'type', 'caption'];
  const page = pages[step]!;
  const def = defaultIndex !== null && rows.some((r) => r.index === defaultIndex) ? defaultIndex : null;
  const distinct = new Set(rows.map((r) => r.value)).size === rows.length;
  const ready = page === 'labels' ? rows.length > 0 : page === 'values' ? distinct : true;

  return (
    <WizardShell testId="option-wizard" step={step} steps={pages.length} canNext={ready} canFinish={rows.length > 0 && distinct && caption.trim() !== ''}
      onBack={() => setStep(step - 1)} onNext={() => setStep(step + 1)} onCancel={() => onClose(null)}
      onFinish={() => onClose({ labels, values, defaultIndex: def, store: remember ? store : null, type, caption: caption.trim() })}>
      {page === 'labels' && (
        <>
          {ctx.fieldsUnknown && <p role="status" data-testid="wiz-fields-unknown">{t('controlWizard.fieldsUnknown')}</p>}
          <p>{t('controlWizard.option.labelsQuestion')}</p>
          {labels.map((l, i) => (
            <input key={i} className="modal-field" data-testid={`wiz-opt-label-${i}`} aria-label={t('controlWizard.option.labelRow', { n: i + 1 })} autoComplete="off" value={l}
              onChange={(e) => setLabels(labels.map((x, j) => (j === i ? e.target.value : x)))} />
          ))}
        </>
      )}
      {page === 'default' && (
        <>
          <p>{t('controlWizard.option.defaultQuestion')}</p>
          <div className="wiz-radios" role="radiogroup" aria-label={t('controlWizard.list.groupLabel')}>
            <label><input type="radio" name="wiz-opt-default" data-testid="wiz-opt-default-none" checked={def === null} onChange={() => setDefault(null)} />{t('controlWizard.option.defaultNone')}</label>
            {rows.map((r) => (
              <label key={r.index}><input type="radio" name="wiz-opt-default" data-testid={`wiz-opt-default-${r.index}`} checked={def === r.index} onChange={() => setDefault(r.index)} />{r.label}</label>
            ))}
          </div>
        </>
      )}
      {page === 'values' && (
        <>
          <p>{t('controlWizard.option.valuesQuestion')}</p>
          {rows.map((r) => (
            <label className="modal-field" key={r.index}><span>{r.label}</span>
              <input type="number" step={1} data-testid={`wiz-opt-value-${r.index}`} value={r.value}
                onChange={(e) => { const v = Math.round(Number(e.target.value)); if (Number.isFinite(v)) setValues(Array.from({ length: MAX_OPTIONS }, (_, j) => (j === r.index ? v : values[j]))); }} /></label>
          ))}
        </>
      )}
      {page === 'remember' && (
        <>
          <p>{t('controlWizard.list.rememberQuestion')}</p>
          <div className="wiz-radios" role="radiogroup" aria-label={t('controlWizard.list.groupLabel')}>
            <label><input type="radio" name="wiz-opt-remember" data-testid="wiz-opt-remember-later" checked={store === null} onChange={() => setStore(null)} />{t('controlWizard.list.rememberLater')}</label>
            <label><input type="radio" name="wiz-opt-remember" data-testid="wiz-opt-remember-store" checked={store !== null} onChange={() => setStore(store ?? ctx.formFields[0] ?? null)} />{t('controlWizard.list.rememberStore')}</label>
          </div>
          <select className="modal-field" data-testid="wiz-opt-store" aria-label={t('controlWizard.list.rememberStore')} disabled={store === null} value={store ?? ''} onChange={(e) => setStore(e.target.value)}>
            {ctx.formFields.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </>
      )}
      {page === 'type' && (
        <>
          <p>{t('controlWizard.option.typeQuestion')}</p>
          <div className="wiz-radios" role="radiogroup" aria-label={t('controlWizard.list.groupLabel')}>
            {TYPES.map((k) => (
              <label key={k}><input type="radio" name="wiz-opt-type" data-testid={`wiz-opt-type-${k}`} checked={type === k} onChange={() => setType(k)} />{t(`controlWizard.option.type.${k}`)}</label>
            ))}
          </div>
        </>
      )}
      {page === 'caption' && (
        <label className="modal-field"><span>{t('controlWizard.option.captionQuestion')}</span>
          <input data-testid="wiz-opt-caption" autoComplete="off" value={caption} onChange={(e) => setCaption(e.target.value)} /></label>
      )}
    </WizardShell>
  );
}
