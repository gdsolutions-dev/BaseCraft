// Shared scaffolding of the templates M11 to M20 (own file of this batch; the shared generator files are not touched).
//   const A = app(meta, lang)        t, k, S, h (form helpers), th (theme colors), and the collectors below
//   A.table(name, desc, fields, rows, more)   table.create + rows.insert        A.rel(parent, pf, child, cf, name, more)
//   A.query(group, name, desc, sql)   A.direct(group, name, desc, sql) (crosstab and action queries)   A.module / A.macro
//   A.form(group, op) / A.report(group, op)   A.list(...) / A.card(...) / A.sub(...) / A.report(...) / A.chartPage(...)
//   A.dashboard(group, c)             the style's home form (c as k.dashboardHome, `nav` items given as [caption, kind, name])
//   A.result()                        { title, ops, directQueries, startup, nav, relationsLayout }  (what a base's build(lang) returns)
import { kit, STYLES, themeOf, cm, run, act, table, query } from '../lib.mjs';
import { formHelpers } from './forms.mjs';
import { listForm } from './subforms.mjs';

export const J = JSON.stringify;
export const sq = (s) => String(s).replace(/'/g, "''");

export function app(meta, lang) {
  const t = (en, fr) => (lang === 'fr' ? fr : en);
  const k = kit(STYLES[meta.style]), S = k.S, h = formHelpers(k, t), th = themeOf(S).colors.light;
  const objs = [], direct = [], tableNames = [];
  let startup = null, groupOrder = [];
  const kindOf = { 'table.create': 'table', 'form.create': 'form', 'report.create': 'report', 'query.create': 'query', 'macro.create': 'macro', 'module.create': 'module' };
  const prio = { table: 0, rows: 1, rel: 2, query: 3, module: 4, macro: 5, form: 6, report: 7, late: 8 };
  const A = { t, k, S, h, th, close: t('Close', 'Fermer') };
  const push = (group, op, p) => { objs.push({ group, op, p: p ?? prio[kindOf[op.op] ?? 'rel'], i: objs.length }); if (group && !groupOrder.includes(group)) groupOrder.push(group); return op; };
  A.order = (...groups) => { groupOrder = [...groups]; };

  A.table = (group, name, description, fields, rows, more = {}) => {
    tableNames.push(name);
    push(group, { op: 'table.create', name, description, fields, ...more });
    if (rows?.length) push(null, { op: 'rows.insert', table: name, rows }, prio.rows);
  };
  A.rel = (parent, pf, child, cf, name, more = {}) => push(null, { op: 'relation.create', parentTable: parent, parentFields: [pf], childTable: child, childFields: [cf], ...(name ? { name } : {}), ...more }, prio.rel);
  A.query = (group, name, description, sql) => push(group, { op: 'query.create', name, description, sql });
  A.direct = (group, name, description, sql) => { direct.push({ name, sql, description }); objs.push({ group, op: { op: 'query.create', name }, p: -1, i: objs.length, virtual: true }); if (!groupOrder.includes(group)) groupOrder.push(group); };
  A.module = (group, name, description, code) => push(group, { op: 'module.create', name, description, code: `${J(description)}\n${code}` });
  A.macro = (group, name, description, items) => push(group, { op: 'macro.create', name, description, items });
  A.form = (group, op, late) => push(group, op, late ? prio.late : undefined);
  A.report = (group, op) => push(group, op);
  A.add = A.form;

  // --- generic forms ---
  const { fld, chk, combo, shortDate, card, list, sub, kick } = h;
  A.list = (group, name, description, source, title, subtitle, cols, o = {}) => A.form(group, list(name, description, source, title, subtitle, cols, o));
  A.card = (group, name, description, source, title, subtitle, items, extra, props) => A.form(group, card(name, description, source, title, subtitle, items, extra, props));
  /** A continuous subform (columns [[caption, src, width, props]]). */
  A.subForm = (group, name, description, source, cols, props = {}) => A.form(group, listForm(k, name, description, source, cols, props));
  /** extra() for a card: a heading and a subform linked on `link`. */
  A.withSub = (heading, subForm, link, height = 4.4, id = 'subMain') => (y) => ({ height: height + 1.2, controls: [kick(`lbl${id}`, y + 0.2, heading), sub(id, 1.2, y + 0.9, 17.4, height, subForm, link)] });
  const money = { Format: 'currency', TextAlign: 'right' }, right = { TextAlign: 'right' };
  A.money = money; A.right = right; A.date = shortDate;

  // --- reports (A4, 1 cm margins) ---
  const f = { FontName: S.fontBody };
  const lab = (name, left, top, width, caption, extra = {}) => k.ctl('label', name, left, top, width, 0.5, { Caption: caption, ...f, FontSize: 9, FontWeight: 'bold', ForeColor: S.muted, ...extra });
  const box = (name, src, left, top, width, extra = {}) => k.ctl('textBox', name, left, top, width, 0.5, { ControlSource: src, ...f, FontSize: 9, ForeColor: S.ink, BorderStyle: 'transparent', BackStyle: 'transparent', ...extra });
  const line = (name, top, w, color = S.panelBorder) => k.ctl('line', name, 0, top, w, 0, { BorderColor: color, BorderWidth: 1 });
  const band = (kind, hh, controls, props = {}, groupLevel) => ({ kind, height: cm(hh), props, controls, ...(groupLevel === undefined ? {} : { groupLevel }) });
  A.rbox = box; A.rlab = lab; A.rband = band;
  const pageNo = t('="Page " & [Page] & " of " & [Pages]', '="Page " & [Page] & " sur " & [Pages]');
  /** cols [[caption, field, width, props]]; o: { group (a field), groupLabel, sum: [column indexes], orderBy, landscape, grand: caption, subtitle } */
  A.reportOf = (name, description, source, title, cols, o = {}) => {
    const RW = o.landscape ? 27.7 : 18.95;
    let x = 0.3; const pos = cols.map(([, , w]) => { const l = x; x += w + 0.2; return l; });
    if (x - 0.2 > RW + 0.01) throw new Error(`report ${name}: columns are ${(x - 0.2).toFixed(2)} cm wide, the page ${RW}`);
    const sum = o.sum ?? [];
    const head = band('reportHeader', 2.1, [k.ctl('label', 'lblTitle', 0, 0.1, RW - 6, 0.9, { Caption: title, ...f, FontSize: 18, FontWeight: 'bold', ForeColor: S.ink }),
      k.ctl('label', 'lblSub', 0, 1.0, RW - 6, 0.5, { Caption: o.subtitle ?? meta.title[lang], ...f, FontSize: 9, ForeColor: S.muted }),
      box('txtToday', '=Date()', RW - 5, 0.2, 5, { Format: 'longDate', TextAlign: 'right', ForeColor: S.muted }), line('linTitle', 1.75, RW, S.accent)]);
    const pageHead = band('pageHeader', 0.8, [...cols.map(([c, , w, p = {}], i) => lab(`hdr${i}`, pos[i], 0.1, w, c, p.TextAlign ? { TextAlign: p.TextAlign } : {})), line('linHead', 0.7, RW)]);
    const cell = (i, extra = {}) => { const [, src, w, p = {}] = cols[i]; return box(`txt${i}`, src, pos[i], 0.02, w, { ...p, ...extra }); };
    const detail = band('detail', 0.55, cols.map((c, i) => cell(i, i === 0 && !o.noBold ? { FontWeight: 'bold' } : {})), o.detailProps ?? {});
    const sections = [head, pageHead];
    const grouping = [];
    if (o.group) {
      grouping.push({ expression: o.group, order: 'asc', header: true, footer: sum.length > 0, keepTogether: 'withFirstDetail' });
      // o.groupExtra: [[expression, left, top, width, props]] extra lines under the group bar; o.groupH their band height; o.newPage: one group per page
      sections.push(band('groupHeader', o.groupH ?? 1, [k.ctl('rectangle', 'boxGroup', 0, 0.15, RW, 0.75, { BackColor: S.tint, BackStyle: 'normal', BorderStyle: 'transparent' }),
        box('txtGroup', o.groupExpr ?? o.group, 0.3, 0.25, RW - 1, { FontSize: 11, FontWeight: 'bold', ForeColor: S.accent }),
        ...(o.groupExtra ?? []).map(([src, l, tp, w, p = {}], i) => box(`txtGroupX${i}`, src, l, tp, w, p))], {}, 0));
    }
    sections.push(detail);
    if (o.group && sum.length) sections.push(band('groupFooter', 0.9, [line('linGroupFoot', 0.1, RW), box('txtGroupLabel', `="${t('Total', 'Total')} " & [${o.group}]`, 0.3, 0.25, Math.max(3, cols[sum[0]] ? pos[sum[0]] - 0.5 : 6), { FontWeight: 'bold', ForeColor: S.accent }),
      ...sum.map((i, n) => box(`txtSum${n}`, `=Sum([${cols[i][1]}])`, pos[i], 0.25, cols[i][2], { ...(cols[i][3] ?? {}), FontWeight: 'bold' }))], o.newPage ? { ForceNewPage: 'after' } : {}, 0));
    sections.push(band('pageFooter', 0.8, [line('linFoot', 0.1, RW), box('txtFootDate', '=Date()', 0, 0.25, 5, { Format: 'shortDate', FontSize: 8, ForeColor: S.muted }), box('txtPageNo', pageNo, RW - 5, 0.25, 5, { TextAlign: 'right', FontSize: 8, ForeColor: S.muted })]));
    if (sum.length) sections.push(band('reportFooter', 1.2, [k.ctl('rectangle', 'boxGrand', 0, 0.2, RW, 0.8, { BackColor: S.accent, BackStyle: 'normal', BorderStyle: 'transparent' }),
      k.ctl('label', 'lblGrand', 0.3, 0.33, Math.max(3, pos[sum[0]] - 0.5), 0.5, { Caption: o.grand ?? t('Grand total', 'Total général'), ...f, FontSize: 10, FontWeight: 'bold', ForeColor: S.onAccent }),
      ...sum.map((i, n) => box(`txtGrand${n}`, `=Sum([${cols[i][1]}])`, pos[i], 0.33, cols[i][2], { ...(cols[i][3] ?? {}), FontWeight: 'bold', ForeColor: S.onAccent }))]));
    return { op: 'report.create', name, layout: 'doc', description, doc: { formatVersion: '1.0', recordSource: source, props: { Width: cm(RW), grouping, ...(o.orderBy ? { OrderBy: o.orderBy } : {}),
      pageSetup: { orientation: o.landscape ? 'landscape' : 'portrait', paper: 'a4', margins: { top: 567, right: 567, bottom: 567, left: 567 } } }, sections } };
  };
  A.reportAdd = (group, name, description, source, title, cols, o) => A.report(group, A.reportOf(name, description, source, title, cols, o));
  /** Mailing labels, `across` columns: lines = [[expression, props]] (up to 5). */
  A.labels = (group, name, description, source, lines, across = 3, orderBy) => A.report(group, { op: 'report.create', name, layout: 'doc', description, doc: { formatVersion: '1.0', recordSource: source,
    props: { Width: cm(18.95), grouping: [], ...(orderBy ? { OrderBy: orderBy } : {}), columns: { count: across, spacing: cm(0.4), across: true }, pageSetup: { orientation: 'portrait', paper: 'a4', margins: { top: 567, right: 567, bottom: 567, left: 567 } } },
    sections: [band('detail', 3.2, [k.ctl('rectangle', 'boxLabel', 0.05, 0.1, 5.8, 2.9, { BackStyle: 'transparent', BorderStyle: 'dashed', BorderColor: S.panelBorder }),
      ...lines.map(([expr, p = {}], i) => box(`txtL${i}`, expr, 0.3, 0.3 + i * 0.52, 5.4, p))], { KeepTogether: true })] } });

  // --- charts ---
  const colors = [th.accent1, th.accent2, th.accent3, th.accent4];
  A.colors = colors;
  A.ser = (field, name, color, more = {}) => ({ field, name, color, ...more });
  /** o = { type, source (table(...)/query(...)), axis, values: [field], series, group, title, legend, extra } */
  A.chart = (name, left, top, w, hh, o) => k.ctl('chart', name, left, top, w, hh, {
    ChartType: o.type, ChartSource: o.source, ChartAxis: [o.axis], ...(o.date === false ? {} : o.group !== undefined ? { ChartDateGroup: o.group } : {}), ChartValues: o.values.map((field) => ({ field, agg: o.agg ?? 'sum' })),
    HasTitle: true, ChartTitle: o.title, HasLegend: o.values.length > 1 || !!o.legend, HasAxisTitles: false, ChartBackStyle: 'normal', ChartBackColor: S.panel, ChartBorderStyle: 'solid', ChartBorderColor: S.panelBorder,
    TitleFontName: S.fontHead, TitleFontSize: 12, TitleFontColor: S.ink, ...(o.series ? { ChartSeries: o.series.map((s, i) => ({ ...s, color: s.color ?? colors[i % 4] })) } : {}), ...(o.legend ? { ChartLegend: o.legend } : {}), ...o.extra });
  /** A form made of charts (each [name, w, h, o], two per row). */
  A.chartPage = (group, name, description, title, subtitle, charts) => {
    const W = 24, g = S.gutter, cw = (W - 2 * g - 0.4) / 2; let y = 0.3, controls = [];
    charts.forEach(([cname, o], i) => { const full = o.full || i === charts.length - 1 && i % 2 === 0; const x = full ? g : g + (i % 2) * (cw + 0.4); const wd = full ? W - 2 * g : cw;
      controls.push(A.chart(cname, x, y, wd, o.h ?? 7.2, o)); if (full || i % 2 === 1) y += (o.h ?? 7.2) + 0.4; });
    return A.form(group, { op: 'form.create', name, layout: 'doc', description, doc: k.formDoc(null, W, [
      k.header(2.5, k.title(title, W, subtitle)), k.detail(y + 0.2, controls), k.footer(1.6, [k.button('btnClose', W - g - 3, 0.3, 3, A.close, run(act('CloseWindow')), { secondary: true })])],
      { NavigationButtons: false, AllowAdditions: false, AllowDeletions: false, Caption: title }) });
  };

  // --- macros and navigation helpers ---
  A.openForm = (name, more = {}) => run(act('OpenForm', { FormName: name, ...more }));
  A.openReport = (name) => run(act('OpenReport', { ReportName: name, View: 'preview' }));
  A.openQuery = (name) => run(act('OpenQuery', { QueryName: name }));
  A.fc = (...rules) => J(rules);
  A.red = '#c62d2d'; A.green = '#1a7f4b'; A.paleR = '#fdeaea'; A.paleG = '#e5f5ec'; A.amber = '#b26a00'; A.paleA = '#fff4d6';

  /** The home dashboard (kit.dashboardHome): returns nothing; adds the companion list form and the home form (startup). c.nav = [[caption, onClick]]. */
  A.dashboard = (group, c) => { const ops = k.dashboardHome(c); ops.slice(0, -1).forEach((o) => push('·hidden', o, prio.late - 1)); push(group, ops.at(-1), prio.late); startup = { appTitle: c.appTitle, startupForm: c.name }; };
  A.hidden = '·hidden';

  A.result = (more = {}) => {
    const sorted = [...objs].sort((a, b) => a.p - b.p || a.i - b.i);
    const ops = sorted.filter((o) => !o.virtual).map((o) => o.op);
    const groups = groupOrder.map((g) => [g, objs.filter((o) => o.group === g).sort((a, b) => a.i - b.i).map((o) => {
      const kd = kindOf[o.op.op]; return `${kd}:${o.op.name}`; })]).filter(([, items]) => items.length);
    const nav = groups.map(([g, items]) => [g === A.hidden ? t('Behind the scenes', 'Dans les coulisses') : g, items]);
    const relationsLayout = Object.fromEntries(tableNames.map((n, i) => [n, { x: 24 + (i % 4) * 250, y: 24 + Math.floor(i / 4) * 200 }]));
    return { title: meta.title[lang], ops, directQueries: direct, startup, nav, relationsLayout, ...more };
  };
  return A;
}

// --- Invented people and places (no real persons or addresses) ---
const EN = { first: ['Ava', 'Noah', 'Mia', 'Liam', 'Zoe', 'Ethan', 'Nora', 'Owen', 'Ruby', 'Caleb', 'Iris', 'Felix', 'Maya', 'Jonas', 'Elsa', 'Theo', 'Lena', 'Oscar', 'Ivy', 'Hugo', 'Clara', 'Silas', 'June', 'Miles', 'Tess', 'Declan', 'Wren', 'Arlo', 'Nell', 'Gus'],
  last: ['Hartley', 'Brennan', 'Okafor', 'Lindqvist', 'Marsh', 'Delacroix', 'Whitfield', 'Novak', 'Castillo', 'Pemberton', 'Ashby', 'Reyes', 'Holloway', 'Tanaka', 'Sorensen', 'Calloway', 'Brightwell', 'Moretti', 'Fairchild', 'Kowalski', 'Thornton', 'Vasquez', 'Eddington', 'Larkin'],
  city: [['Brookfield', 'OH', '44012'], ['Maple Ridge', 'MN', '55304'], ['Fairhaven', 'WA', '98225'], ['Cedar Falls', 'IA', '50613'], ['Lakewood', 'CO', '80215'], ['Ashford', 'CT', '06278']],
  street: ['Orchard Lane', 'Mill Street', 'Willow Court', 'Harbor Road', 'Linden Avenue', 'Chapel Hill Drive', 'Canal Street', 'Birch Way'], phone: (n) => `(555) 555-01${String(n % 100).padStart(2, '0')}` };
const FR = { first: ['Léa', 'Hugo', 'Manon', 'Jules', 'Camille', 'Louis', 'Inès', 'Arthur', 'Chloé', 'Gabin', 'Zoé', 'Raphaël', 'Alice', 'Noé', 'Jade', 'Paul', 'Lina', 'Tom', 'Anaïs', 'Théo', 'Sarah', 'Maël', 'Élise', 'Victor', 'Margaux', 'Basile', 'Océane', 'Antoine', 'Marion', 'Lucas'],
  last: ['Marchand', 'Delorme', 'Bouvier', 'Lefèvre', 'Garnier', 'Roussel', 'Maillard', 'Perrot', 'Colin', 'Vidal', 'Blanchet', 'Guérin', 'Hamon', 'Leclerc', 'Fournier', 'Mercier', 'Brunet', 'Charrier', 'Aubry', 'Lemaire', 'Tessier', 'Gauthier', 'Poulain', 'Rivière'],
  city: [['Vauclair', '', '35120'], ['Saint-Aubin-les-Prés', '', '49310'], ['Montbrun', '', '31450'], ['Beauval', '', '80630'], ['Les Cormiers', '', '85200'], ['Rochemaure', '', '07400']],
  street: ['rue des Tilleuls', 'chemin du Moulin', 'impasse des Lilas', 'avenue de la Gare', 'rue du Lavoir', 'place de l\'Église', 'rue des Vergers', 'allée des Peupliers'], phone: (n) => `06 12 ${String(10 + n % 90).padStart(2, '0')} ${String(10 + (n * 7) % 90)} ${String(10 + (n * 13) % 90)}` };
/** n distinct people: { first, last, email, phone, street, postal, city, state }. */
export function people(r, lang, n) {
  const P = lang === 'fr' ? FR : EN, seen = new Set(), out = [];
  const flat = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z]/gi, '').toLowerCase();
  while (out.length < n) {
    const first = r.pick(P.first), last = r.pick(P.last); if (seen.has(first + last)) continue; seen.add(first + last);
    const c = r.pick(P.city), i = out.length;
    out.push({ first, last, email: `${flat(first)}.${flat(last)}@example.${lang === 'fr' ? 'fr' : 'com'}`, phone: P.phone(i + 3), street: `${r.between(2, 98)} ${r.pick(P.street)}`, postal: c[2], city: c[0], state: c[1] });
  }
  return out;
}
