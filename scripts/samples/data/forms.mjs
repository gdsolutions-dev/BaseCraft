// Form layout helpers shared by the tutorials T05 to T10: fields that flow and wrap, a one-record card, a page-wide list.
//   const h = formHelpers(k, t);   h.fld / h.chk / h.combo: items for h.card(...);  h.list(...): a continuous list;  h.W: card width in cm
//   h.stack(items): one item per row;  h.sub / h.kick: a subform control and its heading;  h.onPage(i, control): puts a control on a tab page
import { cm, run, act } from '../lib.mjs';

/** The name list() gives the text box of column i showing `src`. */
const plainName = (src) => src.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]/g, '').slice(0, 20);   // Événement -> Evenement, so a French name stays readable
export const cellName = (i, src) => `txt${i}_${plainName(src)}`;

export function formHelpers(k, t) {
  const S = k.S, W = 20, XMAX = 18.8, close = t('Close', 'Fermer');
  const shortDate = { Format: 'shortDate', ShowDatePicker: 'forDates' };
  /** Items flow left to right and wrap; each is { w, h, make(x, y) }. */
  const fld = (src, cap, w, o = {}) => ({ w, h: (o.height ? o.height + 0.6 : 1.3), make: (x, y) => k.field(src, x, y, w, o, cap) });
  const chk = (src, cap, w = 4, props = {}) => ({ w, h: 1.3, make: (x, y) => { const c = k.check(src, x, y + 0.85, cap); return { ...c, props: { ...c.props, ...props } }; } });
  const combo = (src, cap, w, sql, widths = '0;3400', props = {}) => fld(src, cap, w, { kind: 'comboBox', props: { RowSourceType: 'tableQuery', RowSource: sql, ColumnCount: 2, ColumnWidths: widths, BoundColumn: 1, LimitToList: true, ...props } });
  /** Any control placed by the flow: make(x, y) returns it. */
  const raw = (w, h, make) => ({ w, h, make });
  const flow = (items, x0 = 1.2, y0 = 0.5) => { let x = x0, y = y0, rowH = 0; const controls = [];
    for (const it of items) { if (it.brk ? x > x0 : x + it.w > XMAX + 0.01) { x = x0; y += rowH + 0.4; rowH = 0; } controls.push(it.make(x, y)); x += it.w + 0.4; rowH = Math.max(rowH, it.h); }
    return { controls, height: y + rowH + 0.4 }; };
  /** A form for one record: items flowed in the panel, then `extra(top)` more controls below (returns { controls, height }). source: a table(...) or query(...) reference, or null. */
  const card = (name, description, source, title, subtitle, items, extra, props = {}) => {
    const f = flow(items); const e = extra ? extra(f.height) : { controls: [], height: 0 };
    return k.recordForm(name, description, { source, width: W, title, sub: subtitle, height: f.height + e.height, close, fields: [...f.controls, ...e.controls], props });
  };
  /** A page-wide list: title, column heads, rows, an optional form footer of totals [[caption, expression, left, width, props]], extra detail controls (per-row buttons). */
  const list = (name, description, source, title, subtitle, cols, { totals, props = {}, rowExtra = [], alternate = true, footExtra = [], headExtra = [], titleWidth = W + 4 } = {}) => {
    const w = W + 4; let x = S.gutter + 0.2; const heads = [], cells = [];
    cols.forEach(([cap, src, cw, p = {}], i) => {
      heads.push(k.label(`hdr${i}`, x, 1.95, cw, cap, { FontWeight: 'bold', ...(p.TextAlign ? { TextAlign: p.TextAlign } : {}) }));
      cells.push(p.check ? k.ctl('checkBox', `chk${i}_${plainName(src)}`, x + 0.8, 0.14, 0.5, 0.5, { ControlSource: src }) : k.text(cellName(i, src), src, x, 0.08, cw, 0.62, p)); x += cw + 0.3; });
    const detail = k.detail(0.8, [...cells, ...rowExtra], S.panel); if (alternate) detail.props.AlternateBackColor = S.page;
    const foot = k.footer(totals ? 2.2 : 1.4, [...(totals ?? []).map(([cap, expr, left, tw, p = {}], i) => [k.label(`lblTot${i}`, left, 0.1, tw, cap, p.TextAlign ? { TextAlign: p.TextAlign } : {}), k.text(`txtTot${i}`, expr, left, 0.7, tw, 0.7, { FontWeight: 'bold', ...p })]).flat(),
      ...footExtra, k.button('btnClose', w - S.gutter - 3, totals ? 1.1 : 0.1, 3, close, run(act('CloseWindow')), { secondary: true })]);
    return { op: 'form.create', name, layout: 'doc', description, doc: k.formDoc(source, w, [k.header(2.8, [...k.title(title, titleWidth, subtitle), ...headExtra, ...heads]), detail, foot], { DefaultView: 'continuous', NavigationButtons: false, AllowAdditions: false, Caption: title, ...props }) };
  };
  const stack = (items) => items.map((i) => ({ ...i, brk: true }));
  const sub = (name, left, top, w, h, src, master) => k.ctl('subform', name, left, top, w, h, { SourceObject: src, LinkMasterFields: master, LinkChildFields: master, BorderStyle: 'solid', BorderColor: S.panelBorder });
  const kick = (name, top, caption) => k.kicker(name, 1.2, top, 10, caption);
  const onPage = (i, c) => ({ ...c, props: { ...c.props, PageIndex: i } });
  return { S, W, close, shortDate, fld, chk, combo, raw, flow, card, list, stack, sub, kick, onPage, cm };
}
