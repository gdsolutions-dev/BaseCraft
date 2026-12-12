// « Show column history »: the dated versions of one Append Only cell, read only, oldest first (the newest at the bottom), in the
// shell's modal. Esc closes (the modal); Enter closes through the focused Close button. The look of Access's own box was not observed.
import { useTranslation } from 'react-i18next';
import { generalDateOf } from '../../shared/expr/format';
import { toSerial } from '../../shared/expr/library';
import { api } from '../bridge';
import type { ModalApi } from '../shell/Modal';
import './datasheet.css';

type Version = { at: string; text: string };

function ColumnHistoryBox({ table, field, versions, locale, onClose }: { table: string; field: string; versions: Version[]; locale: string; onClose(): void }) {
  const { t } = useTranslation();
  return (
    <div className="ch-box" onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); onClose(); } }}>   {/* Enter closes wherever the focus is in the box */}
      <p className="modal-message" data-testid="column-history-subject">{table} - {field}</p>
      <div data-testid="column-history-list" style={{ maxHeight: '50vh', overflow: 'auto', userSelect: 'text', margin: '0 0 var(--bc-space-4)' }}>
        {versions.length === 0 ? <p>{t('columnHistory.empty')}</p> : versions.map((v, i) => (
          <div key={i} style={{ display: 'flex', gap: 12, padding: '2px 0' }}>
            <span style={{ whiteSpace: 'nowrap' }}>{generalDateOf(toSerial(v.at), locale)}</span>
            <span style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{v.text}</span>
          </div>
        ))}
      </div>
      <div className="modal-buttons"><button className="btn btn-primary" data-autofocus data-testid="column-history-close" onClick={onClose}>{t('dialog.button.ok')}</button></div>
    </div>
  );
}

/** The browser has no history channel (historyList is LATER in the server's channels): its cell menu gets no « Show column history ». */
export const noColumnHistory = (): boolean => !!(api as { web?: boolean }).web;

/** A query's column that maps to a field of its key table: is that field Append Only? (a table's own field says so in its design) */
export async function isAppendOnly(o: { table: string; field: string }): Promise<boolean> {
  try { return (await api.tables.design(o.table)).fields.some((x) => x.name === o.field && x.props.type === 'longText' && !!x.props.appendOnly); } catch { return false; }
}

/** Reads the versions of a saved record's field, then shows them. `locale`: the base's region (its General Date). */
export async function showColumnHistory(modal: ModalApi, o: { table: string; field: string; rowid: number; locale: string }): Promise<void> {
  const versions = await api.history.list(o.table, o.field, o.rowid);
  await modal.custom<true>((close) => <ColumnHistoryBox table={o.table} field={o.field} versions={versions} locale={o.locale} onClose={() => close(true)} />, { titleKey: 'columnHistory.title' });
}
