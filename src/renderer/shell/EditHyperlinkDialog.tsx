// Edit Hyperlink (Access's Ctrl+K): Text to display, Address, ScreenTip and Sub-address of a Hyperlink field's value, and Remove Link.
// Also Insert Hyperlink of the designers (web only: a label's address is http:, https: or mailto:).
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { safeUrl, type LinkValue } from '../../shared/hyperlink';
import type { ModalApi } from './Modal';

const NONE: LinkValue = { text: '', address: '', sub: '', tip: '' };

/** The link the user made; NONE (all parts empty) when Remove Link was pressed; null: cancelled. `webOnly` (a label's link in a designer): the address must be http:, https: or mailto:, and only the text and the address are asked. */
export function editHyperlink(modal: ModalApi, initial: LinkValue, o: { titleKey?: string; webOnly?: boolean } = {}): Promise<LinkValue | null> {
  return modal.custom<LinkValue>((close) => <EditHyperlink initial={initial} webOnly={!!o.webOnly} onDone={close} />, { titleKey: o.titleKey ?? 'hyperlink.editTitle' });
}

function EditHyperlink({ initial, webOnly, onDone }: { initial: LinkValue; webOnly: boolean; onDone(v: LinkValue | null): void }) {
  const { t } = useTranslation();
  const [v, setV] = useState(initial);
  const set = (patch: Partial<LinkValue>) => setV({ ...v, ...patch });
  const bad = webOnly && safeUrl(v.address) === null;
  const empty = v.address.trim() === '' && v.sub.trim() === '';
  const field = (key: keyof LinkValue, label: string, focus = false) => (
    <label className="modal-field">{label}
      <input data-testid={`hyperlink-${key}`} data-autofocus={focus ? '' : undefined} autoComplete="off" spellCheck={false} value={v[key]} aria-invalid={key === 'address' && bad}
        onChange={(e) => set({ [key]: e.target.value })}
        onKeyDown={(e) => { if (e.key === 'Enter' && !bad && !empty) { e.preventDefault(); onDone(webOnly ? { ...v, address: safeUrl(v.address)! } : v); } }} />
    </label>
  );
  return (
    <div data-testid="hyperlink-dialog">
      {field('text', t('hyperlink.text'))}
      {field('address', t('hyperlink.addr'), true)}
      {bad && v.address.trim() !== '' && <span className="modal-error" role="alert" data-testid="modal-error">{t('hyperlink.invalid')}</span>}
      {!webOnly && field('tip', t('hyperlink.tip'))}
      {!webOnly && field('sub', t('hyperlink.sub'))}
      <div className="modal-buttons">
        <button type="button" className="btn btn-primary" data-testid="hyperlink-ok" disabled={bad || empty}
          onClick={() => onDone(webOnly ? { ...v, address: safeUrl(v.address)! } : v)}>{t('dialog.button.ok')}</button>
        {!webOnly && <button type="button" className="btn" data-testid="hyperlink-remove" onClick={() => onDone(NONE)}>{t('hyperlink.removeLink')}</button>}
        <button type="button" className="btn" data-testid="hyperlink-cancel" onClick={() => onDone(null)}>{t('dialog.button.cancel')}</button>
      </div>
    </div>
  );
}
