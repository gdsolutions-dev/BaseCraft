// Shared builder of the templates M01 to M10: one context per base and language that collects tables, rows, queries, forms, reports, macros
// and Python modules, then returns what build-all.mjs expects. Every look decision comes from the kit of the style; nothing is colored here.
//   const c = start(lang, meta, seed)   c.t(en, fr), c.k, c.S, c.h, c.r (rng), c.cur ('$' or '€')
//   c.table / c.rel / c.query / c.direct / c.macro / c.module        data and logic
//   c.entry / c.sub / c.list / c.page / c.chart / c.report / c.dash  forms, reports and the home dashboard
//   c.finish({ relationsLayout })                                    { ops, startup, nav, directQueries, relationsLayout }
import { cm, kit, rng, STYLES, themeOf, run, act, query as qref } from '../lib.mjs';
import { formHelpers } from './forms.mjs';

/** An accent-free name part: Événement -> Evenement (the kit's own naming drops the accented letters: DatePremirchance). */
const plain = (src) => src.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]/g, '');
/** The form helpers with control names built from the accent-free field name, so ctlName() gives the name of the control. */
function readableNames(h0) {
  const pre = (kind) => ({ comboBox: 'cbo', listBox: 'lst', attachment: 'att' }[kind] ?? 'txt');
  const fld = (src, cap, w, o = {}) => h0.fld(src, cap, w, { ...o, ...(o.name || src.startsWith('=') ? {} : { name: pre(o.kind) + plain(src) }) });
  const combo = (src, cap, w, sql, widths = '0;3400', props = {}) => fld(src, cap, w, { kind: 'comboBox', props: { RowSourceType: 'tableQuery', RowSource: sql, ColumnCount: 2, ColumnWidths: widths, BoundColumn: 1, LimitToList: true, ...props } });
  const chk = (src, cap, w = 4, props = {}) => { const it = h0.chk(src, cap, w, props); return { ...it, make: (x, y) => { const c = it.make(x, y); return { ...c, name: 'chk' + plain(src), children: c.children?.map((l) => ({ ...l, name: 'lblchk' + plain(src) })) }; } }; };
  return { ...h0, fld, combo, chk };
}

const lum = (hex) => { const n = parseInt(hex.slice(1), 16); return (0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255; };

export function start(lang, meta, seed) {
  const t = (en, fr) => (lang === 'fr' ? fr : en);
  const k = kit(STYLES[meta.style]), S = k.S, h = readableNames(formHelpers(k, t));
  const bag = { tables: [], rows: [], rels: [], other: [], forms: [], reports: [], direct: [] };
  const reg = { entry: [], list: [], chart: [], hidden: [], reports: [], queries: [], tables: [], logic: [] };
  const close = t('Close', 'Fermer');
  const c = { lang, t, k, S, h, r: rng(seed), cur: t('$', '€'), close, reg };
  /** A money text for a dashboard value: EN "$10,551" (prefix), FR "10 551 €" (suffix); opts.plus shows a sign; opts.dec = decimals. */
  c.money0 = (expr, opts = {}) => {
    const pat = opts.dec ? `#,##0.${'0'.repeat(opts.dec)}` : '#,##0', num = opts.plus ? `Format(Abs(${expr}),"${pat}")` : `Format(${expr},"${pat}")`, sign = opts.plus ? `IIf(${expr}<0,"-","+") & ` : '';
    return lang === 'fr' ? `=${sign}${num} & " €"` : `=${sign}"$" & ${num}`;
  };
  /** The same as a SQL expression (a text column for a dashboard list). */
  c.fmt = (expr, dec = 0) => c.money0(expr, { dec }).slice(1);
  c.open = (f) => run(act('OpenForm', { FormName: f }));
  c.openRpt = (r) => run(act('OpenReport', { ReportName: r, View: 'preview' }));

  c.table = (name, description, fields, rows, extra = {}) => {
    bag.tables.push({ op: 'table.create', name, description, fields, ...extra }); reg.tables.push(name);
    if (rows?.length) bag.rows.push({ op: 'rows.insert', table: name, rows });
  };
  c.rel = (parent, pf, child, cf, name, more = {}) => bag.rels.push({ op: 'relation.create', parentTable: parent, parentFields: [pf], childTable: child, childFields: [cf], ...(name ? { name } : {}), ...more });
  c.query = (name, description, sql) => { bag.other.push({ op: 'query.create', name, description, sql }); reg.queries.push(name); };
  c.direct = (name, description, sql) => { bag.direct.push({ name, sql, description }); reg.queries.push(name); };
  c.macro = (name, description, items) => { bag.other.push({ op: 'macro.create', name, description, items }); reg.logic.push(`macro:${name}`); };
  c.module = (name, description, code) => { bag.other.push({ op: 'module.create', name, description, code }); reg.logic.push(`module:${name}`); };
  const push = (op, group, name) => { bag.forms.push(op); reg[group].push(name); };

  /** A one-record form. items: h.fld/h.combo/h.chk...; extra(top) -> { controls, height } (a subform below). */
  c.entry = (name, description, source, title, sub, items, extra, props) => push(h.card(name, description, source, title, sub, items, extra, props), 'entry', name);
  /** A subform: a continuous list of columns [[caption, field, width, props]]; props.check draws a check box (bound, editable). */
  c.sub = (name, description, source, cols, props) => {
    let x = 0.2; const heads = [], cells = [];
    cols.forEach(([caption, src, w, p = {}], i) => {
      heads.push(k.label(`hdr${i}`, x, 0.15, w, caption, { FontWeight: 'bold', ...(p.TextAlign ? { TextAlign: p.TextAlign } : {}) }));
      cells.push(p.check ? k.ctl('checkBox', `chk${i}`, x + (w - 0.5) / 2, 0.14, 0.5, 0.5, { ControlSource: src, ...(p.props ?? {}) }) : k.text(`txt${i}`, src, x, 0.08, w, 0.62, p));
      x += w + 0.2;
    });
    const detail = k.detail(0.8, cells, S.panel); detail.props.AlternateBackColor = S.page;
    push({ op: 'form.create', name, layout: 'doc', description, doc: k.formDoc(source, x - 0.2, [k.header(0.9, heads), detail], { DefaultView: 'continuous', NavigationButtons: false, ...props }) }, 'hidden', name);
  };
  /** A page-wide list (see formHelpers.list). */
  c.list = (name, description, source, title, sub, cols, opts) => push(h.list(name, description, source, title, sub, cols, opts), 'list', name);
  /** Below a main form's fields: a heading and a subform linked by the field `link`. */
  c.below = (heading, subName, link, rows = 5) => (top) => ({ controls: [h.kick('lblSubHead', top + 0.2, heading), h.sub('subDetail', 1.2, top + 0.9, 17.6, rows * 0.8 + 0.9, subName, link)], height: rows * 0.8 + 2 });

  // ---- chart pages ----
  const W = 24, g = S.gutter;
  const pal = () => { const x = themeOf(S).colors.light; return [x.accent1, x.accent2, x.accent3, x.accent4]; };
  /** o = { type, source (table(..) or query(..)), axis, values: [field], names: [caption], title, group, agg, series: [extra per series], extra } */
  c.chart = (name, left, top, w, hh, o) => {
    const p = pal(), round = o.type === 'pie' || o.type === 'doughnut';
    return k.ctl('chart', name, left, top, w, hh, { ChartType: o.type, ChartSource: o.source, ChartAxis: [o.axis], ChartDateGroup: o.group ?? 'none', ChartValues: o.values.map((field) => ({ field, agg: o.agg ?? 'sum' })),
      HasTitle: true, ChartTitle: o.title, HasLegend: o.values.length > 1 || round, HasAxisTitles: false, ChartBackStyle: 'normal', ChartBackColor: S.panel, ChartBorderStyle: 'solid', ChartBorderColor: S.panelBorder,
      TitleFontName: S.fontHead, TitleFontSize: 12, TitleFontColor: S.ink,
      ...(round ? {} : { ChartSeries: o.values.map((f, i) => ({ field: f, name: o.names?.[i] ?? f, color: p[i % p.length], ...(o.series?.[i] ?? {}) })) }), ...o.extra });
  };
  /** A page with a title, controls, Close. */
  c.page = (name, description, title, sub, controls, height, props = {}) => push({ op: 'form.create', name, layout: 'doc', description, doc: k.formDoc(null, W, [
    k.header(2.5, k.title(title, W, sub)), k.detail(height, controls), k.footer(1.6, [k.button('btnClose', W - g - 3, 0.3, 3, close, run(act('CloseWindow')), { secondary: true })])],
    { NavigationButtons: false, AllowAdditions: false, AllowDeletions: false, Caption: title, ...props }) }, 'chart', name);

  // ---- reports (A4, 1 cm margins; wide = landscape) ----
  const dark = lum(S.page) < 0.35;
  /** o = { name, description, source (a query name), title, sub, cols: [[caption, field, width, props]] (props.sum: total the column), group: { field, expr? }, order, wide, grand } */
  c.report = (o) => {
    const RW = o.wide ? 27.7 : 18.95, f = { FontName: S.fontBody };
    const lab = (name, left, top, width, caption, extra = {}) => k.ctl('label', name, left, top, width, 0.5, { Caption: caption, ...f, FontSize: 9, FontWeight: 'bold', ForeColor: S.muted, ...extra });
    const box = (name, src, left, top, width, extra = {}) => k.ctl('textBox', name, left, top, width, 0.5, { ControlSource: src, ...f, FontSize: 9, ForeColor: S.ink, BorderStyle: 'transparent', BackStyle: 'transparent', ...extra });
    const rule = (name, top, color = S.panelBorder) => k.ctl('line', name, 0, top, RW, 0, { BorderColor: color, BorderWidth: 1 });
    const back = dark ? { BackColor: S.page } : {};
    const band = (kind, hh, controls, props = {}, groupLevel) => ({ kind, height: cm(hh), props: { ...back, ...props }, controls, ...(groupLevel === undefined ? {} : { groupLevel }) });
    const used = o.cols.reduce((a, x) => a + x[2], 0), gap = Math.max(0.1, Math.min(0.3, (RW - 0.3 - used) / Math.max(1, o.cols.length - 1)));
    let x = 0.3; const lefts = o.cols.map((col) => { const l = x; x += col[2] + gap; return l; });
    if (x - gap > RW + 0.01) throw new Error(`${o.name}: columns are ${x - gap} cm wide for ${RW}`);
    const strip = (p = {}) => { const { sum, ...rest } = p; return rest; };
    const head = band('pageHeader', 0.8, [...o.cols.map(([cap, , w, p], i) => lab(`hdr${i}`, lefts[i], 0.1, w, cap, p?.TextAlign === 'right' ? { TextAlign: 'right' } : {})), rule('linHead', 0.7)]);
    const detail = band('detail', 0.55, o.cols.map(([, src, w, p], i) => box(`txt${i}`, src, lefts[i], 0.02, w, strip(p))));
    const pageNo = t('="Page " & [Page] & " of " & [Pages]', '="Page " & [Page] & " sur " & [Pages]');
    const foot = band('pageFooter', 0.8, [rule('linFoot', 0.1), box('txtFootDate', '=Date()', 0, 0.25, 5, { Format: 'shortDate', FontSize: 8, ForeColor: S.muted }), box('txtPageNo', pageNo, RW - 5, 0.25, 5, { TextAlign: 'right', FontSize: 8, ForeColor: S.muted })]);
    const titleBand = band('reportHeader', 2.1, [k.ctl('label', 'lblTitle', 0, 0.1, RW - 6, 0.9, { Caption: o.title, ...f, FontSize: 18, FontWeight: 'bold', ForeColor: S.ink }),
      k.ctl('label', 'lblSub', 0, 1.0, RW - 6, 0.5, { Caption: o.sub ?? '', ...f, FontSize: 9, ForeColor: S.muted }), box('txtToday', '=Date()', RW - 5, 0.2, 5, { Format: 'longDate', TextAlign: 'right', ForeColor: S.muted }), rule('linTitle', 1.75, S.accent)]);
    const sumCols = o.cols.map((col, i) => [col, i]).filter(([col]) => col[3]?.sum);
    const sections = [titleBand, head], grouping = [];
    if (o.group) {
      grouping.push({ expression: o.group.field, order: 'asc', header: true, footer: sumCols.length > 0, keepTogether: 'withFirstDetail' });
      sections.push(band('groupHeader', 1, [k.ctl('rectangle', 'boxGroup', 0, 0.15, RW, 0.75, { BackColor: S.tint, BackStyle: 'normal', BorderStyle: 'transparent' }), box('txtGroup', o.group.expr ?? o.group.field, 0.3, 0.25, RW - 1, { FontSize: 11, FontWeight: 'bold', ForeColor: S.accent })], {}, 0));
    }
    sections.push(detail);
    const totalsOf = (tag, top) => sumCols.map(([col, i]) => box(`txtSum${tag}${i}`, `=Sum([${col[1]}])`, lefts[i], top, col[2], { ...strip(col[3]), FontWeight: 'bold' }));
    if (o.group && sumCols.length) sections.push(band('groupFooter', 0.9, [rule('linGroup', 0.1), box('txtGroupLabel', `="Total " & ${o.group.expr ? o.group.expr.replace(/^=/, '') : `[${o.group.field}]`}`, 0.3, 0.25, Math.max(2, Math.min(7, lefts[sumCols[0][1]] - 0.4)), { FontWeight: 'bold', ForeColor: S.accent }), ...totalsOf('g', 0.25)], {}, 0));
    sections.push(foot);
    if (sumCols.length) sections.push(band('reportFooter', 1.2, [k.ctl('rectangle', 'boxGrand', 0, 0.2, RW, 0.8, { BackColor: S.accent, BackStyle: 'normal', BorderStyle: 'transparent' }),
      k.ctl('label', 'lblGrand', 0.3, 0.33, 4, 0.5, { Caption: o.grand ?? t('Grand total', 'Total général'), ...f, FontSize: 10, FontWeight: 'bold', ForeColor: S.onAccent }),
      ...sumCols.map(([col, i]) => box(`txtSumR${i}`, `=Sum([${col[1]}])`, lefts[i], 0.33, col[2], { ...strip(col[3]), FontWeight: 'bold', ForeColor: S.onAccent }))]));
    bag.reports.push({ op: 'report.create', name: o.name, layout: 'doc', description: o.description, doc: { formatVersion: '1.0', recordSource: qref(o.source), props: { Width: cm(RW), grouping, ...(o.order ? { OrderBy: o.order } : {}),
      pageSetup: { orientation: o.wide ? 'landscape' : 'portrait', paper: 'a4', margins: { top: 567, right: 567, bottom: 567, left: 567 } } }, sections } });
    reg.reports.push(o.name);
  };

  /** The home dashboard: see styles.mjs dashboardHome (it returns an array of ops). */
  c.dash = (d) => { d = { ...d, nav: d.nav.map(([cap, click], i) => [cap, i === 0 ? null : click]) }; for (const o of k.dashboardHome({ ...d, description: d.description ?? d.name })) bag.forms.push(o); reg.hidden.push(`${d.name}List`); c.home = d.name; c.homeTitle = d.appTitle; };

  c.finish = ({ relationsLayout, attachments, allowEmpty } = {}) => {
    const ops = [...bag.tables, ...bag.rows, ...bag.rels, ...bag.other, ...bag.forms.filter((x) => x.name !== c.home), ...bag.reports, bag.forms.find((x) => x.name === c.home)];
    const f = (n) => `form:${n}`;
    const nav = [[t('Start', 'Démarrer'), [f(c.home)]], [t('Data entry', 'Saisie'), reg.entry.map(f)], [t('Lists', 'Listes'), reg.list.map(f)], [t('Charts', 'Graphiques'), reg.chart.map(f)],
      [t('Reports', 'États'), reg.reports.map((n) => `report:${n}`)], [t('Queries', 'Requêtes'), reg.queries.map((n) => `query:${n}`)], [t('Tables', 'Tables'), reg.tables.map((n) => `table:${n}`)],
      [t('Behind the scenes', 'Dans les coulisses'), [...reg.hidden.map(f), ...reg.logic]]].filter(([, items]) => items.length);
    return { ops, directQueries: bag.direct, startup: { appTitle: c.homeTitle, startupForm: c.home }, nav, relationsLayout, ...(attachments ? { attachments } : {}), ...(allowEmpty ? { allowEmpty } : {}) };
  };
  return c;
}

/** First day of the month, `back` months before the month of the timestamp `d`, as 'YYYY-MM-DD'. */
export const monthStart = (d, back = 0) => { const x = new Date(d); return new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() - back, 1)).toISOString().slice(0, 10); };
export const J = JSON.stringify;
/** Escapes a text for a single-quoted SQL literal. */
export const q = (s) => String(s).replace(/'/g, "''");
/** A FormatConditions value: rules { op, a, fore, back, bold }. */
export const cond = (...rules) => JSON.stringify(rules);

/** The name k.field / k.check give the control of `src` (prefix txt, cbo, chk...). */
export const ctlName = (pre, src) => pre + plain(src);
