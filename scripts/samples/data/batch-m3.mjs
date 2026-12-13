// Helpers of the templates M21 to M30 (batch m3): an app builder that collects the objects of a base (tables, rows, queries, forms, reports, macros, modules),
// builds the list / card / report / chart / dashboard pieces in the style of the kit, and files every object in a Navigation Pane group.
//   const A = appBuilder(meta, lang);   A.t, A.k, A.h, A.S, A.r (seeded rng by the caller)
//   A.table(op, group) A.rows(table, rows) A.rel(...) A.query(name, desc, sql, group) A.direct(...) A.macro(op) A.module(op)
//   A.list(c) A.card(c) A.sub(c) A.report(c) A.chartForm(c) A.home(c)    each returns the op it registered
//   A.finish({ startupForm, appTitle, relationsLayout })  ->  the object a base module's build() returns
import { kit, STYLES, themeOf, run, act, iff, table, query, cm, today, dayOffset, iso, DAY, auto, text, long, int, dbl, money, date, yes, memo } from '../lib.mjs';
import { formHelpers } from './forms.mjs';
import { listForm } from './subforms.mjs';
import { fk, lk, rel } from './helpers.mjs';

export { run, act, iff, table, query, cm, today, dayOffset, iso, DAY, auto, text, long, int, dbl, money, date, yes, memo, fk, lk, rel };

// --- Fictitious names (invented people and companies; real cities only) ---
const FIRST = { en: ['Ava', 'Liam', 'Maya', 'Noah', 'Zoe', 'Ethan', 'Nora', 'Owen', 'Ivy', 'Caleb', 'Lena', 'Jonas', 'Priya', 'Mateo', 'Hana', 'Dario', 'Tessa', 'Rafael', 'Ines', 'Felix', 'Greta', 'Omar', 'Yara', 'Leo'],
  fr: ['Camille', 'Lucas', 'Manon', 'Hugo', 'Zoé', 'Étienne', 'Inès', 'Maël', 'Jade', 'Théo', 'Léna', 'Romain', 'Anaïs', 'Mathis', 'Clara', 'Baptiste', 'Éloïse', 'Axel', 'Nina', 'Félix', 'Salomé', 'Karim', 'Lou', 'Gaspard'] };
const LAST = { en: ['Harlow', 'Ketter', 'Brandt', 'Okafor', 'Lindqvist', 'Marlowe', 'Castellan', 'Voss', 'Pennick', 'Arden', 'Sato', 'Delacroix', 'Whitlock', 'Moreau', 'Ibarra', 'Fenwick', 'Rourke', 'Tanaka', 'Calloway', 'Bishop', 'Novak', 'Ellery', 'Quinn', 'Halvorsen'],
  fr: ['Lemaire', 'Vasseur', 'Brunet', 'Kerhoas', 'Delorme', 'Marchetti', 'Garnier', 'Lefort', 'Pasquier', 'Roussel', 'Tanguy', 'Mercadier', 'Ollivier', 'Berthier', 'Ferrand', 'Gaillard', 'Hamon', 'Jouanneau', 'Le Gall', 'Maillard', 'Nicolas', 'Perrot', 'Salaün', 'Vidal'] };
const CO_A = { en: ['Alder', 'Birchwood', 'Cobalt', 'Driftwood', 'Ember', 'Fernhill', 'Granite', 'Harbor', 'Ironbark', 'Juniper', 'Kestrel', 'Larkspur', 'Meridian', 'Northgate', 'Opal', 'Pinecrest', 'Quarry', 'Redwood', 'Sable', 'Tidewater'],
  fr: ['Aubépine', 'Bruyère', 'Cormoran', 'Dune', 'Émeraude', 'Falaise', 'Garance', 'Hermine', 'Iroise', 'Jonc', 'Korrigan', 'Lagune', 'Menhir', 'Nacre', 'Océane', 'Pivoine', 'Quartz', 'Rivage', 'Sillage', 'Tourmaline'] };
const CO_B = { en: ['Works', 'Partners', 'Studio', 'Supply', 'Group', 'Labs', 'Logistics', 'Trading', 'Systems', 'Foods', 'Design', 'Industries'],
  fr: ['Atelier', 'Conseil', 'Studio', 'Fournitures', 'Groupe', 'Labo', 'Logistique', 'Négoce', 'Systèmes', 'Saveurs', 'Création', 'Industries'] };
export const CITY = { en: ['Portland', 'Austin', 'Denver', 'Madison', 'Raleigh', 'Boise', 'Tucson', 'Savannah'], fr: ['Rennes', 'Nantes', 'Lille', 'Toulouse', 'Bordeaux', 'Dijon', 'Tours', 'Brest'] };
// The name pools are rotated per template (the number of the template being built), so two templates do not share the same people and companies.
let variant = 0;
const rot = (a, step) => { const n = (variant * step) % a.length; return [...a.slice(n), ...a.slice(0, n)]; };
export const personName = (lang, r) => ({ first: r.pick(rot(FIRST[lang], 5)), last: r.pick(rot(LAST[lang], 7)) });
export const companyName = (lang, r, used = new Set()) => { const a = rot(CO_A[lang], 3), b = rot(CO_B[lang], 5); for (let i = 0; i < 50; i++) { const n = `${r.pick(a)} ${r.pick(b)}`; if (!used.has(n)) { used.add(n); return n; } } return `${r.pick(a)} ${r.pick(b)} ${used.size}`; };
const slug = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.|\.$/g, '');
export const emailOf = (first, last, domain = 'example.org') => `${slug(first)}.${slug(last)}@${domain}`;
export const phoneOf = (lang, r) => (lang === 'fr' ? `0${r.pick([2, 3, 4])} ${r.between(10, 99)} ${r.between(10, 99)} ${r.between(10, 99)} ${r.between(10, 99)}` : `(555) 01${r.between(0, 9)}-${String(r.between(0, 9999)).padStart(4, '0')}`);
const STREET = { en: ['Maple', 'Cedar', 'Lake', 'Hillcrest', 'Willow', 'Harbor', 'Orchard', 'Station'], fr: ['des Lilas', 'du Moulin', 'des Écoles', 'de la Gare', 'Victor Hugo', 'du Port', 'des Tilleuls', 'de la Paix'] };
export const addressOf = (lang, r) => (lang === 'fr' ? `${r.between(1, 120)} rue ${r.pick(STREET.fr)}` : `${r.between(10, 990)} ${r.pick(STREET.en)} Street`);
/** A date n days from the build day (an ISO string) and its weekday (0 = Sunday). */
export const dow = (iso10) => new Date(`${iso10}T00:00:00Z`).getUTCDay();
export const addDays = (iso10, n) => iso(Date.parse(`${iso10}T00:00:00Z`) + n * DAY);
export const round = (x, n = 2) => Math.round(x * 10 ** n) / 10 ** n;

const capOf = (n) => n.replace(/([a-zà-ÿ0-9])([A-ZÀ-Ý])/g, '$1 $2').split(' ').map((w, i) => (i === 0 || w === w.toUpperCase() ? w : w[0].toLowerCase() + w.slice(1))).join(' ');

export function appBuilder(meta, lang) {
  variant = Number(meta.id.slice(1)) || 0;
  const t = (en, fr) => (lang === 'fr' ? fr : en);
  const k = kit(STYLES[meta.style]), h = formHelpers(k, t), S = k.S, th = themeOf(S).colors.light;
  // control names keep the base letter of an accented field name (Événement -> Evenement) instead of dropping it
  const plain = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]/g, '');
  const kitField = k.field;
  k.field = (src, left, top, width, o = {}, caption) => kitField(src, left, top, width, { ...o, name: o.name ?? `${{ comboBox: 'cbo', listBox: 'lst', attachment: 'att', checkBox: 'chk' }[o.kind] ?? 'txt'}${plain(src)}` }, caption);
  const parts = { table: [], rows: [], rel: [], query: [], module: [], macro: [], sub: [], form: [], report: [], dash: [] };
  const direct = [];
  const G = { start: 0, entry: 1, reports: 2, lists: 3, tables: 4, back: 5 };
  const groups = [t('Start', 'Pour commencer'), t('Data entry', 'Saisie'), t('Reports', 'États'), t('Lists', 'Listes'), t('Tables', 'Tables'), t('Behind the scenes', 'Dans les coulisses')].map((n) => [n, []]);
  const put = (g, kind, name) => { if (g) groups[G[g]][1].push(`${kind}:${name}`); };
  const fc = (...rules) => JSON.stringify(rules);
  /** The semantic looks of the style: alert (act on it), warn (watch it), ok (fine). */
  const { alert, warn, ok } = S;
  const yn = { Format: t('Yes/No', '"Oui";"Oui";"Non"') };   // a Yes/No column shown as words, not 1/0
  const A = { t, k, h, S, th, fc, alert, warn, ok, yn, run, act, iff, table, query, cm };

  A.table = (op, group = 'tables') => { const fields = op.fields.map((f) => ({ caption: capOf(f.name), ...f })); const o = { ...op, fields }; parts.table.push(o); put(group, 'table', op.name); return o; };
  A.rows = (tb, rows) => { for (let i = 0; i < rows.length; i += 400) parts.rows.push({ op: 'rows.insert', table: tb, rows: rows.slice(i, i + 400) }); };
  A.rel = (parent, pf, child, cf, name, more) => parts.rel.push(rel(parent, pf, child, cf, name, more));
  A.query = (name, description, sql, group = 'back') => { const o = { op: 'query.create', name, description, sql }; parts.query.push(o); put(group, 'query', name); return o; };
  /** A crosstab or action query: written straight into the file (the CLI refuses them). */
  A.direct = (name, sql, description, group = 'back') => { direct.push({ name, sql, description }); put(group, 'query', name); };
  A.macro = (op, group = 'back') => { parts.macro.push({ op: 'macro.create', ...op }); put(group, 'macro', op.name); };
  A.module = (op, group = 'back') => { parts.module.push({ op: 'module.create', ...op }); put(group, 'module', op.name); };
  A.form = (op, group = 'lists') => { parts.form.push(op); put(group, 'form', op.name); return op; };

  /** A page-wide continuous list. c = { name, desc, source, title, sub, cols: [[caption, src, width, props]], order, totals, rowExtra, props, group } */
  A.list = (c) => A.form(h.list(c.name, c.desc, c.source, c.title, c.sub, c.cols, { totals: c.totals, rowExtra: c.rowExtra, props: { OrderBy: c.order, ...(c.props ?? {}) } }), c.group ?? 'lists');
  /** A subform: a small continuous list. */
  A.sub = (c) => { const o = listForm(k, c.name, c.desc, c.source, c.cols, c.order ? { OrderBy: c.order } : {}); parts.sub.push(o); put('back', 'form', c.name); return o; };
  /** A data-entry card. c = { name, desc, tbl, title, sub, items, subform: { name, caption, height, link }, extra: (top) => ({controls, height}), props, source, group } */
  A.card = (c) => {
    const extra = c.subform ? (top) => ({ controls: [h.kick(`lblSub${c.subform.name.length}`, top + 0.1, c.subform.caption), h.sub(`sub${c.subform.name.replace(/[^A-Za-z0-9]/g, '').slice(0, 24)}`, 1.2, top + 0.8, 17.6, c.subform.height, c.subform.name, c.subform.link)], height: c.subform.height + 1.2 }) : c.extra;
    return A.form(h.card(c.name, c.desc, c.source ?? table(c.tbl), c.title, c.sub, c.items, extra, c.props), c.group ?? 'entry');
  };

  // --- Charts ---
  const ser = (field, name, color, more = {}) => ({ field, name, color, ...more });
  const colors = [th.accent1, th.accent2, th.accent3, th.accent4];
  /** o = { type, source, axis, values: [field | [field, agg]], title, group ('none'), names: [series names], legend, sort, top, extra } */
  A.chart = (name, left, top, w, ht, o) => {
    const vals = o.values.map((v) => (Array.isArray(v) ? { field: v[0], agg: v[1] } : { field: v, agg: 'sum' }));
    return k.ctl('chart', name, left, top, w, ht, { ChartType: o.type, ChartSource: o.source, ChartAxis: [o.axis], ChartDateGroup: o.group ?? 'none', ChartValues: vals, HasTitle: true, ChartTitle: o.title,
      HasLegend: vals.length > 1 || !!o.legend, HasAxisTitles: false, ChartBackStyle: 'normal', ChartBackColor: o.back ?? S.panel, ChartBorderStyle: 'solid', ChartBorderColor: S.panelBorder, TitleFontName: S.fontHead, TitleFontSize: 12, TitleFontColor: S.ink,
      ...(o.type === 'pie' || o.type === 'doughnut' || o.type === 'funnel' ? {} : { ChartSeries: vals.map((v, i) => ser(v.field, o.names?.[i] ?? capOf(v.field), colors[i % colors.length], o.seriesExtra?.[i] ?? {})) }), ...(o.sort ? { ChartSort: o.sort } : {}), ...(o.top ? { ChartTop: o.top } : {}), ...o.extra });
  };
  /** A form of charts. c = { name, desc, title, sub, charts: [{ name, o }] laid out two per row, group } */
  A.chartForm = (c) => {
    const W = 24, g = S.gutter, hw = (W - 2 * g - 0.4) / 2, rows = Math.ceil(c.charts.length / 2), single = c.charts.length === 1, ch = c.chartHeight ?? 7.4;
    const controls = c.charts.map((x, i) => A.chart(x.name, g + (i % 2) * (hw + 0.4), 0.3 + Math.floor(i / 2) * (ch + 0.3), single ? W - 2 * g : hw, ch, x.o));
    const hgt = rows * (ch + 0.3) + 0.3;
    return A.form({ op: 'form.create', name: c.name, layout: 'doc', description: c.desc, doc: k.formDoc(null, W, [k.header(2.5, k.title(c.title, W, c.sub)), k.detail(hgt, controls), k.footer(1.6, [k.button('btnClose', W - g - 3, 0.3, 3, t('Close', 'Fermer'), run(act('CloseWindow')), { secondary: true })])],
      { NavigationButtons: false, AllowAdditions: false, AllowDeletions: false, Caption: c.title }) }, c.group ?? 'reports');
  };

  // --- Reports (A4, 1 cm margins) ---
  const rf = { FontName: S.fontBody };
  const rlab = (name, left, top, width, caption, extra = {}) => k.ctl('label', name, left, top, width, 0.5, { Caption: caption, ...rf, FontSize: 9, FontWeight: 'bold', ForeColor: S.muted, ...extra });
  const rbox = (name, src, left, top, width, extra = {}) => k.ctl('textBox', name, left, top, width, 0.5, { ControlSource: src, ...rf, FontSize: 9, ForeColor: S.ink, BorderStyle: 'transparent', BackStyle: 'transparent', ...extra });
  const rrule = (name, top, width, color = S.panelBorder) => k.ctl('line', name, 0, top, width, 0, { BorderColor: color, BorderWidth: 1 });
  const band = (kind, hgt, controls, props = {}, groupLevel) => ({ kind, height: cm(hgt), props, controls, ...(groupLevel === undefined ? {} : { groupLevel }) });
  A.rk = { rlab, rbox, rrule, band, rf };
  /** A grouped, print-ready report. c = { name, desc, source, title, sub, cols: [[caption, src, width, props]] (props.sum: total it), group: { field, expr }, order, landscape, chart: {...A.chart o, height}, countWord, groupTotals (default true) } */
  A.report = (c) => {
    const RW = c.landscape ? 27.5 : 18.95, n = c.cols.length, sumW = c.cols.reduce((a, x) => a + x[2], 0), f = (RW - 0.6 - 0.15 * (n - 1)) / sumW;
    let x = 0.3; const cols = c.cols.map(([cap, src, w, p = {}]) => { const col = { cap, src, l: x, w: w * f, p }; x += w * f + 0.15; return col; });
    const numeric = (p) => ({ ...(p.TextAlign ? { TextAlign: p.TextAlign } : {}), ...(p.Format ? { Format: p.Format } : {}) });
    const sums = cols.filter((col) => col.p.sum);
    const title = band('reportHeader', 2.1 + (c.chart ? c.chart.height + 0.3 : 0), [k.ctl('label', 'lblTitle', 0, 0.1, RW - 6, 0.9, { Caption: c.title, ...rf, FontSize: 18, FontWeight: 'bold', ForeColor: S.ink }),
      k.ctl('label', 'lblSub', 0, 1.0, RW - 6, 0.5, { Caption: c.sub, ...rf, FontSize: 9, ForeColor: S.muted }), rbox('txtToday', '=Date()', RW - 5, 0.2, 5, { Format: 'longDate', TextAlign: 'right', ForeColor: S.muted }),
      k.ctl('rectangle', 'linTitle', 0, 1.7, RW, 0.05, { BackColor: S.accent, BackStyle: 'normal', BorderStyle: 'transparent' }),
      ...(c.chart ? [A.chart('chtReport', 0, 2.2, RW, c.chart.height, { ...c.chart, back: '#ffffff', extra: { ChartBorderStyle: 'transparent', ChartBackColor: '#ffffff', ...(c.chart.extra ?? {}) } })] : [])]);
    const head = band('pageHeader', 0.8, [...cols.map((col, i) => rlab(`hdr${i}`, col.l, 0.1, col.w, col.cap, col.p.TextAlign ? { TextAlign: col.p.TextAlign } : {})), rrule('linHead', 0.7, RW)]);
    const detail = band('detail', 0.55, cols.map((col, i) => rbox(`txt${i}`, col.src, col.l, 0.02, col.w, { ...col.p, sum: undefined })));
    const foot = band('pageFooter', 0.8, [rrule('linFoot', 0.1, RW), rbox('txtFootDate', '=Date()', 0, 0.25, 5, { Format: 'shortDate', FontSize: 8, ForeColor: S.muted }),
      rbox('txtPageNo', t('="Page " & [Page] & " of " & [Pages]', '="Page " & [Page] & " sur " & [Pages]'), RW - 5, 0.25, 5, { TextAlign: 'right', FontSize: 8, ForeColor: S.muted })]);
    const sections = [title, head];
    const grouping = [];
    if (c.group) {
      grouping.push({ expression: c.group.field, order: 'asc', header: true, footer: c.groupTotals !== false, keepTogether: 'withFirstDetail' });
      sections.push(band('groupHeader', 1, [k.ctl('rectangle', 'boxGroup', 0, 0.15, RW, 0.75, { BackColor: S.tint, BackStyle: 'normal', BorderStyle: 'transparent' }), rbox('txtGroup', c.group.expr ?? c.group.field, 0.3, 0.25, RW - 1, { FontSize: 11, FontWeight: 'bold', ForeColor: S.accent })], {}, 0));
    }
    sections.push(detail);
    if (c.group && c.groupTotals !== false) {
      sections.push(band('groupFooter', 0.9, [rrule('linGroup', 0.1, RW), rbox('txtGroupCount', `=Count(*) & " ${c.countWord ?? t('rows', 'lignes')}"`, 0.3, 0.25, 6, { FontWeight: 'bold', ForeColor: S.muted }),
        ...sums.map((col, i) => rbox(`txtSum${i}`, `=Sum([${col.src}])`, col.l, 0.25, col.w, { ...numeric(col.p), FontWeight: 'bold', ForeColor: S.accent }))], {}, 0));
    }
    sections.push(foot);
    if (sums.length || c.grandCount) {
      sections.push(band('reportFooter', 1.2, [k.ctl('rectangle', 'boxGrand', 0, 0.2, RW, 0.8, { BackColor: S.accent, BackStyle: 'normal', BorderStyle: 'transparent' }),
        k.ctl('label', 'lblGrand', 0.3, 0.33, 7, 0.5, { Caption: t('Grand total', 'Total général'), ...rf, FontSize: 10, FontWeight: 'bold', ForeColor: S.onAccent }),
        ...sums.map((col, i) => rbox(`txtGrand${i}`, `=Sum([${col.src}])`, col.l, 0.33, col.w, { ...numeric(col.p), FontWeight: 'bold', ForeColor: S.onAccent }))]));
    }
    const o = { op: 'report.create', name: c.name, layout: 'doc', description: c.desc, doc: { formatVersion: '1.0', recordSource: c.source, props: { Width: cm(RW), grouping, OrderBy: c.order,
      pageSetup: { orientation: c.landscape ? 'landscape' : 'portrait', paper: 'a4', margins: { top: 567, right: 567, bottom: 567, left: 567 } } }, sections } };
    parts.report.push(o); put('reports', 'report', c.name); return o;
  };
  A.rawReport = (op) => { parts.report.push(op); put('reports', 'report', op.name); return op; };

  // --- Dashboard ---
  /** The macro that opens an object: kind 'form' | 'report' | 'query' | 'table'. */
  A.open = (kind, name, more = {}) => run(kind === 'form' ? act('OpenForm', { FormName: name, ...more }) : kind === 'report' ? act('OpenReport', { ReportName: name, View: 'preview', ...more }) : kind === 'query' ? act('OpenQuery', { QueryName: name, ...more }) : act('OpenTable', { TableName: name, ...more }));
  /** c = { name, desc, appTitle, sub (expression), nav: [[caption, kind, name]] (the first is the page itself), kpis: [[caption, expr]] x 3, list: {...}, buttons: [[caption, kind, name, more]] x 2, themed } */
  A.home = (c) => {
    const ops = k.dashboardHome({ name: c.name, description: c.desc, appTitle: c.appTitle, sub: c.sub, themed: c.themed,
      nav: c.nav.map(([cap, kind, name]) => [cap, name ? A.open(kind, name) : null]), kpis: c.kpis, list: c.list, buttons: c.buttons.map(([cap, kind, name, more]) => [cap, A.open(kind, name, more)]) });
    parts.dash.push(...JSON.parse(JSON.stringify(ops).replaceAll('"subBottles"', `"sub${c.name.replace(/[^A-Za-z0-9]/g, '')}List"`))); put('start', 'form', c.name);
    for (const o of ops.slice(0, -1)) put('back', 'form', o.name);   // the list's companion form
    return ops;
  };

  A.finish = ({ startupForm, appTitle, relationsLayout, allowEmpty }) => {
    const ops = [...parts.table, ...parts.rows, ...parts.rel, ...parts.query, ...parts.module, ...parts.macro, ...parts.sub, ...parts.form, ...parts.report, ...parts.dash];
    return { title: appTitle, ops, directQueries: direct, startup: { appTitle, startupForm }, nav: groups.filter(([, items]) => items.length), ...(relationsLayout ? { relationsLayout } : {}), ...(allowEmpty ? { allowEmpty } : {}) };
  };
  return A;
}

/** Lays the table boxes of the Relationships window out in a grid (px): rows of `per` tables. */
export const gridLayout = (names, per = 4) => Object.fromEntries(names.map((n, i) => [n, { x: 24 + (i % per) * 250, y: 24 + Math.floor(i / per) * 230 }]));
