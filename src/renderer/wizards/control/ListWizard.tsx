// Combo Box Wizard and List Box Wizard (one set of pages): where the values come from, the table or query and its fields, the sort,
// the column widths and the hidden key, or the typed values; then what to do with the chosen value, and the label.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TWIPS_PER_CM } from '../../../shared/design/model';
import { DEFAULT_COLUMN_WIDTH, sameName } from '../../../shared/field-types';
import type { RecordSourceRef } from '../../../shared/record-source';
import type { ModalApi } from '../../shell/Modal';
import { FieldPicker, refName, SourceSelect, useInfo, useSources, WizardShell } from '../WizardShell';
import { keyKindOf } from './where-model';
import { singleKey, listColumns, MAX_SORTS, MAX_VALUE_COLUMNS, type ListAnswers, type ListKind, type ListMode } from './list-model';

export interface ListContext { kind: ListKind; formFields: string[]; fieldTypes: Record<string, string>; bound: boolean; fieldsUnknown: boolean; label: string }
const ROWS = 6;

export const listWizard = (modal: ModalApi, ctx: ListContext): Promise<ListAnswers | null> =>
  modal.custom<ListAnswers>((close) => <ListWizard ctx={ctx} onClose={close} />, { titleKey: ctx.kind === 'comboBox' ? 'controlWizard.title.comboBox' : 'controlWizard.title.listBox' });

function ListWizard({ ctx, onClose }: { ctx: ListContext; onClose(v: ListAnswers | null): void }) {
  const { t } = useTranslation();
  const all = useSources();
  const [step, setStep] = useState(0);
  const [mode, setMode] = useState<ListMode>('source');
  const [kinds, setKinds] = useState<'table' | 'query' | 'both'>('both');
  const [src, setSrc] = useState<RecordSourceRef | undefined>();
  const [chosen, setChosen] = useState<string[]>([]);
  const [sorts, setSorts] = useState(Array.from({ length: MAX_SORTS }, () => ({ field: '', desc: false })));
  const [hideKey, setHideKey] = useState(true);
  const [widths, setWidths] = useState<number[]>([]);
  const [columns, setColumns] = useState(1);
  const [rows, setRows] = useState<string[][]>(() => Array.from({ length: ROWS }, () => []));
  const [store, setStore] = useState<string | null>(null);
  const [findField, setFindField] = useState('');
  const [label, setLabel] = useState<string | null>(null);

  const sources = all.filter((r) => kinds === 'both' || r.kind === kinds);
  const a = src && sources.some((r) => refName(r) === refName(src)) ? src : sources[0];
  const info = useInfo(a);
  const names = info?.fields.map((f) => f.name) ?? [];
  const key = a?.kind === 'table' && info ? singleKey(info.fields) : null;   // a composite key is no single key: no hidden key column, the user picks the bound column
  const fields = chosen.filter((c) => names.some((n) => sameName(n, c)));
  const cols = listColumns({ fields, key });
  const shown = key && hideKey && cols.length > 1 ? cols.slice(1) : cols;
  const first = info?.fields.find((f) => cols[0] && sameName(f.name, cols[0]));
  const remember = ctx.formFields.length > 0 && mode !== 'find';
  const pages = mode === 'values' ? ['mode', 'values', ...(remember ? ['remember'] : []), 'label']
    : ['mode', 'source', 'fields', 'sort', 'widths', ...(mode === 'find' ? ['find'] : remember ? ['remember'] : []), 'label'];
  const page = pages[step]!;
  const named = store ?? (mode === 'values' ? null : shown[0] ?? null);   // the stored field, else the column shown
  const defaultLabel = named ? `${named}:` : ctx.label;
  const labelText = label ?? defaultLabel;
  const find = findField || ctx.formFields.find((f) => cols[0] && sameName(f, cols[0])) || ctx.formFields[0] || '';
  const typed = rows.some((r) => r.some((c) => c.trim() !== ''));
  const ready = page === 'mode' ? true : page === 'source' ? !!info : page === 'fields' ? fields.length > 0 : page === 'values' ? typed : page === 'find' ? find !== '' : true;

  const finish = () => onClose({
    mode, source: refName(a), fields, key, keyKind: keyKindOf(mode === 'find' ? ctx.fieldTypes[find] ?? first?.type : first?.type), sorts: sorts.filter((s) => s.field && names.includes(s.field)), hideKey, columns,
    widths: shown.map((_, i) => widths[i] ?? DEFAULT_COLUMN_WIDTH), rows, store: remember ? store : null, findField: mode === 'find' ? find : null, label: labelText,
  });
  const radio = (id: string, text: string, checked: boolean, on: () => void, name: string) =>
    <label key={id}><input type="radio" name={name} data-testid={`wiz-list-${id}`} checked={checked} onChange={on} />{text}</label>;
  const setSort = (i: number, v: Partial<{ field: string; desc: boolean }>) => setSorts(sorts.map((s, j) => (j === i ? { ...s, ...v } : s)));
  const setCell = (r: number, c: number, v: string) => setRows(rows.map((row, i) => (i === r ? Object.assign(Array.from({ length: columns }, (_, k) => row[k] ?? ''), { [c]: v }) : row)));

  return (
    <WizardShell testId="list-wizard" step={step} steps={pages.length} canNext={ready} canFinish={labelText.trim() !== ''}
      onBack={() => setStep(step - 1)} onNext={() => setStep(step + 1)} onFinish={finish} onCancel={() => onClose(null)}>
      {page === 'mode' && (
        <>
          {ctx.fieldsUnknown && <p role="status" data-testid="wiz-fields-unknown">{t('controlWizard.fieldsUnknown')}</p>}
          <p>{t('controlWizard.list.mode.question')}</p>
          <div className="wiz-radios" role="radiogroup" aria-label={t('controlWizard.list.groupLabel')}>
            {radio('mode-source', t('controlWizard.list.mode.source'), mode === 'source', () => { setMode('source'); setStep(0); }, 'wiz-list-mode')}
            {radio('mode-values', t('controlWizard.list.mode.values'), mode === 'values', () => setMode('values'), 'wiz-list-mode')}
            {ctx.bound && radio('mode-find', t('controlWizard.list.mode.find'), mode === 'find', () => setMode('find'), 'wiz-list-mode')}
          </div>
        </>
      )}
      {page === 'source' && (
        <>
          <p>{t('controlWizard.list.sourceQuestion')}</p>
          <div className="wiz-radios" role="radiogroup" aria-label={t('controlWizard.list.groupLabel')}>
            {radio('kind-table', t('controlWizard.list.kind.table'), kinds === 'table', () => setKinds('table'), 'wiz-list-kind')}
            {radio('kind-query', t('controlWizard.list.kind.query'), kinds === 'query', () => setKinds('query'), 'wiz-list-kind')}
            {radio('kind-both', t('controlWizard.list.kind.both'), kinds === 'both', () => setKinds('both'), 'wiz-list-kind')}
          </div>
          <SourceSelect sources={sources} value={a} onChange={(r) => { setSrc(r); setChosen([]); setSorts(sorts.map(() => ({ field: '', desc: false }))); setWidths([]); }} />
        </>
      )}
      {page === 'fields' && (
        <>
          <p>{t('controlWizard.list.fieldsQuestion')}</p>
          <FieldPicker all={names} chosen={fields} onChange={setChosen} testId="wiz-list-fields" />
        </>
      )}
      {page === 'sort' && (
        <>
          <p>{t('controlWizard.list.sortQuestion')}</p>
          {sorts.map((s, i) => (
            <div className="wiz-row" key={i}>
              <select className="modal-field" data-testid={`wiz-list-sort-${i}`} aria-label={t('controlWizard.list.sortField', { n: i + 1 })} value={s.field} onChange={(e) => setSort(i, { field: e.target.value })}>
                <option value="" />
                {cols.map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
              <label><input type="checkbox" data-testid={`wiz-list-desc-${i}`} checked={s.desc} disabled={!s.field} onChange={(e) => setSort(i, { desc: e.target.checked })} />{t('controlWizard.list.descending')}</label>
            </div>
          ))}
        </>
      )}
      {page === 'widths' && (
        <>
          <p>{t('controlWizard.list.widthsQuestion')}</p>
          {shown.map((n, i) => (
            <label className="modal-field" key={n}><span>{t('controlWizard.list.width', { field: n })}</span>
              <input type="number" min={0} step="0.1" data-testid={`wiz-list-width-${i}`} value={Math.round(((widths[i] ?? DEFAULT_COLUMN_WIDTH) / TWIPS_PER_CM) * 100) / 100}
                onChange={(e) => { const v = Number(e.target.value); if (Number.isFinite(v) && v >= 0) setWidths(shown.map((_, k) => (k === i ? Math.round(v * TWIPS_PER_CM) : widths[k] ?? DEFAULT_COLUMN_WIDTH))); }} /></label>
          ))}
          {key && cols.length > 1 && (
            <label><input type="checkbox" data-testid="wiz-list-hidekey" checked={hideKey} onChange={(e) => { setHideKey(e.target.checked); setWidths([]); }} />{t('controlWizard.list.hideKey')}</label>
          )}
        </>
      )}
      {page === 'values' && (
        <>
          <p>{t('controlWizard.list.valuesQuestion')}</p>
          <label className="modal-field"><span>{t('controlWizard.list.columns')}</span>
            <input type="number" min={1} max={MAX_VALUE_COLUMNS} data-testid="wiz-list-columns" value={columns}
              onChange={(e) => setColumns(Math.min(Math.max(1, Math.round(Number(e.target.value)) || 1), MAX_VALUE_COLUMNS))} /></label>
          <div style={{ maxHeight: '45vh', overflow: 'auto' }}>
          {rows.map((row, r) => (
            <div className="wiz-row" key={r}>
              {Array.from({ length: columns }, (_, c) => (
                <input key={c} className="modal-field" style={{ minWidth: "7em" }} data-testid={`wiz-list-cell-${r}-${c}`} aria-label={t('controlWizard.list.cell', { row: r + 1, column: c + 1 })}
                  autoComplete="off" spellCheck={false} value={row[c] ?? ''} onChange={(e) => setCell(r, c, e.target.value)} />
              ))}
            </div>
          ))}
          </div>
          <div><button type="button" className="btn" data-testid="wiz-list-addrow" onClick={() => setRows([...rows, []])}>{t('controlWizard.list.addRow')}</button></div>
        </>
      )}
      {page === 'remember' && (
        <>
          <p>{t('controlWizard.list.rememberQuestion')}</p>
          <div className="wiz-radios" role="radiogroup" aria-label={t('controlWizard.list.groupLabel')}>
            {radio('remember-later', t('controlWizard.list.rememberLater'), store === null, () => setStore(null), 'wiz-list-remember')}
            {radio('remember-store', t('controlWizard.list.rememberStore'), store !== null, () => setStore(store ?? ctx.formFields[0] ?? null), 'wiz-list-remember')}
          </div>
          <select className="modal-field" data-testid="wiz-list-store" aria-label={t('controlWizard.list.rememberStore')} disabled={store === null} value={store ?? ''}
            onChange={(e) => setStore(e.target.value)}>
            {ctx.formFields.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </>
      )}
      {page === 'find' && (
        <>
          <p>{t('controlWizard.list.findQuestion', { column: cols[0] ?? '' })}</p>
          <select className="modal-field" data-testid="wiz-list-find" aria-label={t('controlWizard.list.findQuestion', { column: cols[0] ?? '' })} value={find} onChange={(e) => setFindField(e.target.value)}>
            {ctx.formFields.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </>
      )}
      {page === 'label' && (
        <label className="modal-field"><span>{t('controlWizard.list.labelQuestion')}</span>
          <input data-testid="wiz-list-label" autoComplete="off" value={labelText} onChange={(e) => setLabel(e.target.value)} /></label>
      )}
    </WizardShell>
  );
}
