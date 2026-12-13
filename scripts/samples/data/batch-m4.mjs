// Shared toolbox of the templates M31 to M40 (own file of batch M4): names in two languages, people and places, table and form shorthands, the
// grouped report, charts, conditional formats and the finish() that turns the pieces into what build() takes (every row is written in bulk).
//   const x = toolbox(lang, 'nocturne', 3101);   x.t(en, fr)  x.k (kit)  x.r (rng)  x.N({key:[en,fr]})  x.tb(name, desc, fields)  x.rows.<table> = [...]
//   x.entry / x.lst / x.sublist / x.page / x.chart / x.rg (grouped report) / x.dash / x.finish
import { kit, STYLES, themeOf, rng, dayOffset, today, iso, cm, run, act, table, query, auto, text, long, int, dbl, money, date, yes, memo } from '../lib.mjs';
import { formHelpers } from './forms.mjs';
import { listForm } from './subforms.mjs';
import { fk, rel, lk } from './helpers.mjs';

export { fk, rel, lk, listForm, table, query, run, act, auto, text, long, int, dbl, money, date, yes, memo, dayOffset, cm };
export const J = JSON.stringify;

const lum = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const pad2 = (n) => String(n).padStart(2, '0');
/** 'YYYY-MM-DD' plus n days */
export const addDays = (d, n) => new Date(Date.parse(d) + n * 86400000).toISOString().slice(0, 10);
export const dow = (d) => new Date(Date.parse(d)).getUTCDay();   // 0 = Sunday
/** a date moved back to the closest weekday (Saturday -> Friday, Sunday -> Friday) */
export const weekday = (d) => (dow(d) === 6 ? addDays(d, -1) : dow(d) === 0 ? addDays(d, -2) : d);
export const sqlq = (s) => String(s).replace(/'/g, "''");

// first names, surnames, companies, cities and streets, invented, per language
const POOL = {
  en: { first: ['Avery', 'Blake', 'Casey', 'Dana', 'Elliot', 'Finley', 'Gray', 'Harper', 'Indigo', 'Jordan', 'Kendall', 'Logan', 'Morgan', 'Noel', 'Oakley', 'Parker', 'Quinn', 'Riley', 'Sawyer', 'Taylor', 'Wren', 'Emerson', 'Rowan', 'Skyler', 'Tatum', 'Marlowe', 'Ellis', 'Hollis', 'Reese', 'Sage'],
    last: ['Ashford', 'Bellamy', 'Calloway', 'Dunmore', 'Everhart', 'Fairbanks', 'Garrity', 'Halloran', 'Ingram', 'Jessop', 'Kinsley', 'Langford', 'Merriweather', 'Northcott', 'Ormsby', 'Pemberton', 'Quillen', 'Rutledge', 'Sinclair', 'Thornbury', 'Underhill', 'Vandermeer', 'Whitlock', 'Yardley', 'Zeller', 'Hargrove', 'Linden', 'Prescott', 'Bannister', 'Caldwell', 'Donnelly', 'Eastman', 'Fenwick', 'Gladstone', 'Holloway', 'Kingsley', 'Lockwood', 'Mortimer', 'Nightingale', 'Oldfield'],
    cities: ['Portland', 'Austin', 'Denver', 'Madison', 'Raleigh', 'Boise', 'Tucson', 'Savannah'], streets: ['Maple Street', 'Harbor Road', 'Orchard Lane', 'Mill Avenue', 'Cedar Court', 'Station Road', 'Lantern Way', 'Willow Drive'],
    companies: ['Harborview Supply', 'Cedar & Finch', 'Northgate Trading', 'Blue Heron Works', 'Redwood Partners', 'Granite Peak Co.', 'Lantern Row Ltd', 'Summit Street Group', 'Alder Mills', 'Juniper Labs', 'Kestrel Freight', 'Fernhill Services', 'Oakridge Industries', 'Pinecone Foods', 'Silverline Metals', 'Driftwood Goods'] },
  fr: { first: ['Alma', 'Basile', 'Camille', 'Daphné', 'Élise', 'Fabien', 'Gaëlle', 'Hugo', 'Inès', 'Jules', 'Keltoum', 'Léo', 'Maëlle', 'Noé', 'Océane', 'Paul', 'Quentin', 'Romane', 'Sacha', 'Tiphaine', 'Ulysse', 'Valentin', 'Wendy', 'Yanis', 'Zoé', 'Mathis', 'Lina', 'Armand', 'Salomé', 'Gabin'],
    last: ['Aubert', 'Bellanger', 'Carpentier', 'Delaunay', 'Estève', 'Fournel', 'Gaudin', 'Hamelin', 'Imbert', 'Jacquet', 'Kerjean', 'Lefèvre', 'Mercadier', 'Noirot', 'Ollivier', 'Pellerin', 'Quéré', 'Rivoire', 'Soulier', 'Tessier', 'Urvoy', 'Vasseur', 'Weber', 'Yvon', 'Zimmer', 'Marchand', 'Le Goff', 'Dupuy', 'Beaulieu', 'Chevalier', 'Delorme', 'Fontaine', 'Giraud', 'Hoarau', 'Jourdan', 'Lacombe', 'Maillard', 'Nivelle', 'Perrot', 'Roussel'],
    cities: ['Rennes', 'Nantes', 'Angers', 'Lyon', 'Toulouse', 'Dijon', 'Tours', 'Limoges'], streets: ['rue des Tilleuls', 'avenue du Port', 'chemin des Vergers', 'rue du Moulin', 'impasse des Cèdres', 'rue de la Gare', 'allée des Lanternes', 'cours des Saules'],
    companies: ['Maison Vauban', 'Cèdre & Pinson', 'Comptoir du Nord', 'Atelier Héron Bleu', 'Sarl Séquoia', 'Granit & Cie', 'Établissements Lanterne', 'Groupe Rue Haute', 'Moulins d\'Aulne', 'Laboratoires Genièvre', 'Transports Crécerelle', 'Services Fougère', 'Industries Chêne-Vert', 'Pinède Alimentaire', 'Métaux Argentine', 'Bois Flotté & Fils'] },
};

export function toolbox(lang, styleId, seed) {
  const fr = lang === 'fr';
  const t = (en, frText) => (fr ? frText : en);
  const k = kit(STYLES[styleId]), S = k.S, r = rng(seed), h = formHelpers(k, t), pool = POOL[lang];
  const th = themeOf(S).colors.light;
  const dark = lum(S.page) < 0.35;
  /** Names: N({ key: [en, fr] }) gives { key: name in this language } (one text only: the same in both). */
  const N = (m) => Object.fromEntries(Object.entries(m).map(([key, v]) => [key, Array.isArray(v) ? t(v[0], v[1] ?? v[0]) : v]));
  /** A readable caption from a CamelCase name: UnitCost -> Unit cost, CoûtUnitaire -> Coût unitaire. */
  const cap = (n) => n.replace(/([a-zà-ÿ0-9])([A-ZÀ-Ý])/g, '$1 $2').split(' ').map((w, i) => (i ? w.toLowerCase() : w)).join(' ');
  const person = (i) => ({ first: pool.first[i % pool.first.length], last: pool.last[(i * 11 + Math.floor(i / pool.first.length) * 3) % pool.last.length] });
  const phone = (i) => (fr ? `0${2 + (i % 4)} ${pad2(10 + (i * 7) % 80)} ${pad2((i * 13) % 100)} ${pad2((i * 29) % 100)} ${pad2((i * 3) % 100)}` : `(555) 01${i % 10}-${String(1000 + (i * 37) % 9000)}`);
  const email = (first, last, dom = 'example.org') => `${first}.${last}@${dom}`.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9.@-]/g, '');
  const street = (i) => { const n = 1 + (i * 17) % 98, s = pool.streets[i % pool.streets.length]; return fr ? `${n}, ${s}` : `${n} ${s}`; };
  const city = (i) => pool.cities[i % pool.cities.length];
  const company = (i) => pool.companies[i % pool.companies.length];
  const cur = t('$', '€');

  // --- alerts: the style's own semantic colors (kit K1) ---
  /** Conditional-format rules for FormatConditions of a text box. */
  const fc = (...rules) => J(rules);
  const rule = (c, cond, extra) => ({ op: 'expression', a: cond, fore: c.fore, back: c.back, bold: c.bold ?? true, ...(c.underline ? { underline: true } : {}), ...extra });
  const bad = (cond, extra = {}) => rule(S.alert, cond, extra);
  const good = (cond, extra = {}) => rule(S.ok, cond, extra);
  const warn = (cond, extra = {}) => rule(S.warn, cond, extra);

  // --- print palette: reports go to white paper, so a dark style prints in ink on white ---
  const P = dark ? { ink: '#17181c', muted: '#5b6068', rule: '#c9ccd2', tint: '#eef0f3', accent: styleId === 'console' ? '#8a5a00' : '#0f766e', onAccent: '#ffffff', font: S.fontBody }
    : { ink: S.ink, muted: S.muted, rule: S.panelBorder, tint: S.tint, accent: S.accent, onAccent: S.onAccent, font: S.fontBody };

  // --- tables ---
  const ops = [], rows = {}, tableOps = [], objects = { forms: [], reports: [], queries: [], macros: [], modules: [] };
  /** table.create with a caption on every field whose name is made of several words. */
  const tb = (name, description, fields, more = {}) => { const op = { op: 'table.create', name, description, fields: fields.map((f) => (f.caption || cap(f.name) === f.name ? f : { ...f, caption: cap(f.name) })), ...more }; tableOps.push(op); rows[name] ??= []; return op; };
  const relations = [], rels = (parent, pf, child, cf) => relations.push(rel(parent, pf, child, cf, `${parent}${child}${cf}`.replace(/[^A-Za-z0-9À-ÿ]/g, '')));
  const queries = [], q = (name, description, sql) => { queries.push({ op: 'query.create', name, description, sql }); return name; };
  const direct = [], dq = (name, description, sql) => { direct.push({ name, description, sql }); return name; };

  // --- forms ---
  const open = (form, o = {}) => run(act('OpenForm', { FormName: form, ...o }));
  const openR = (report, where) => run(act('OpenReport', { ReportName: report, View: 'preview', ...(where ? { WhereCondition: where } : {}) }));
  const forms = [];
  const { fld, chk, combo, shortDate } = h;
  /** A one-record form (main form, optionally with a subform): items flowed in the panel, sub = (y) => ({ height, controls }). */
  const entry = (name, description, source, title, sub, items, extra, props) => { forms.push(h.card(name, description, source, title, sub, items, extra, props)); return name; };
  /** A page-wide list with columns [[caption, source, width, props]]; opts as h.list (totals, props...). */
  const lst = (name, description, source, title, sub, cols, opts) => { forms.push(h.list(name, description, source, title, sub, cols, opts)); return name; };
  /** A subform: columns [[caption, source, width, props]]. */
  const sublist = (name, description, source, cols, props) => { forms.push(listForm(k, name, description, source, cols, props)); return name; };
  const subctl = h.sub, kick = h.kick;
  const W = 24, g = S.gutter, close = t('Close', 'Fermer');
  const closeBtn = k.button('btnClose', W - g - 3, 0.3, 3, close, run(act('CloseWindow')), { secondary: true });
  /** A free page: title, one band of controls (height hh cm), a Close button. */
  const page = (name, description, title, sub, controls, hh, o = {}) => { forms.push({ op: 'form.create', name, layout: 'doc', description, doc: k.formDoc(o.source ?? null, W, [k.header(2.5, k.title(title, W, sub)), k.detail(hh, controls, S.page), k.footer(1.6, [closeBtn])],
    { NavigationButtons: false, AllowAdditions: false, AllowDeletions: false, Caption: title, ...(o.props ?? {}) }) }); return name; };
  const colors = [th.accent1, th.accent2, th.accent3, th.accent4];
  const ser = (field, name, color, more = {}) => ({ field, name, color, ...more });
  /** A chart control; o = { type, source, axis, values, series, group, title, legend, sort, top } */
  const chart = (name, left, top, w, hh, o) => k.ctl('chart', name, left, top, w, hh, {
    ChartType: o.type ?? 'columnClustered', ChartSource: o.source, ChartAxis: [].concat(o.axis), ...(o.group ? { ChartDateGroup: o.group } : {}), ChartValues: o.values.map((field) => ({ field, agg: o.agg ?? 'sum' })),
    HasTitle: true, ChartTitle: o.title, HasLegend: o.values.length > 1 || !!o.legend, HasAxisTitles: false, ChartBackStyle: 'normal', ChartBackColor: S.panel, ChartBorderStyle: 'solid', ChartBorderColor: S.panelBorder,
    TitleFontName: S.fontHead, TitleFontSize: 12, TitleFontColor: S.ink, ...(o.series ? { ChartSeries: o.series } : {}), ...(o.sort ? { ChartSort: o.sort } : {}), ...(o.top ? { ChartTop: o.top } : {}), ...o.extra });

  // --- reports (A4, 1 cm margins) ---
  const RWP = 18.95, RWL = 27.65;
  const rf = { FontName: P.font };
  const lab = (name, left, top, width, caption, extra = {}) => k.ctl('label', name, left, top, width, 0.5, { Caption: caption, ...rf, FontSize: 9, FontWeight: 'bold', ForeColor: P.muted, ...extra });
  const box = (name, src, left, top, width, extra = {}) => k.ctl('textBox', name, left, top, width, 0.5, { ControlSource: src, ...rf, FontSize: 9, ForeColor: P.ink, BorderStyle: 'transparent', BackStyle: 'transparent', ...extra });
  const rect = (name, left, top, width, height, color) => k.ctl('rectangle', name, left, top, width, height, { BackColor: color, BackStyle: 'normal', BorderStyle: 'transparent' });
  const band = (kind, hh, controls, props = {}, groupLevel) => ({ kind, height: cm(hh), props, controls, ...(groupLevel === undefined ? {} : { groupLevel }) });
  const level = (expression, header = false, footer = false, keepTogether = 'withFirstDetail') => ({ expression, order: 'asc', header, footer, keepTogether });
  const rdoc = (source, grouping, sections, more = {}, landscape = false) => ({ formatVersion: '1.0', recordSource: source, props: { Width: cm(landscape ? RWL : RWP), grouping, pageSetup: { orientation: landscape ? 'landscape' : 'portrait', paper: 'a4', margins: { top: 567, right: 567, bottom: 567, left: 567 } }, ...more }, sections });
  const reportOp = (name, description, doc) => { objects.reports.push(name); return { op: 'report.create', name, layout: 'doc', description, doc }; };
  const pageNo = t('="Page " & [Page] & " of " & [Pages]', '="Page " & [Page] & " sur " & [Pages]');
  const reportTitle = (RW, caption, sub) => band('reportHeader', 2.1, [
    k.ctl('label', 'lblTitle', 0, 0.1, RW - 6, 0.9, { Caption: caption, ...rf, FontSize: 18, FontWeight: 'bold', ForeColor: P.ink }),
    k.ctl('label', 'lblSub', 0, 1.0, RW - 6, 0.5, { Caption: sub, ...rf, FontSize: 9, ForeColor: P.muted }),
    box('txtToday', '=Date()', RW - 5, 0.2, 5, { Format: 'longDate', TextAlign: 'right', ForeColor: P.muted }), rect('linTitle', 0, 1.75, RW, 0.05, P.accent)]);
  const pageFooter = (RW, brand) => band('pageFooter', 0.8, [rect('linFoot', 0, 0.1, RW, 0.02, P.rule), k.ctl('label', 'lblBrand', 0, 0.25, RW - 6, 0.45, { Caption: brand, ...rf, FontSize: 8, ForeColor: P.muted }),
    box('txtPageNo', pageNo, RW - 5, 0.25, 5, { TextAlign: 'right', FontSize: 8, ForeColor: P.muted })]);
  /** A grouped report from columns: cols = [{ cap, src, w (cm), align, fmt, sum, avg, props }]; group = { field, label (expression of the group bar), by (OrderBy extra) }. Totals: a group footer and a grand total. */
  const rg = (o) => {
    const RW = o.landscape ? RWL : RWP, gap = 0.15; let x = 0.3; const cs = o.cols.map((c) => { const left = x; x += c.w + gap; return { ...c, left }; });
    if (x - gap > RW + 0.01) throw new Error(`report ${o.name}: columns are ${x - gap} cm wide, ${RW} fit`);
    const cellProps = (c) => ({ ...(c.align === 'right' ? { TextAlign: 'right' } : {}), ...(c.fmt ? { Format: c.fmt } : {}), ...(c.props ?? {}) });
    const heads = band('pageHeader', 0.8, [...cs.map((c, i) => lab(`hdr${i}`, c.left, 0.1, c.w, c.cap, c.align === 'right' ? { TextAlign: 'right' } : {})), rect('linHead', 0, 0.7, RW, 0.02, P.rule)]);
    const detail = band('detail', 0.55, cs.map((c, i) => box(`txt${i}`, c.src, c.left, 0.02, c.w, cellProps(c))));
    const agg = (c, fn, i, top, extra = {}) => (c[fn] ? [box(`${fn}${i}_${top > 0.3 ? 'g' : 'f'}`, `=${fn === 'sum' ? 'Sum' : 'Avg'}([${c.src}])`, c.left, top, c.w, { ...(({ FormatConditions: _f, ...rest }) => rest)(cellProps(c)), FontWeight: 'bold', ...extra })] : []);
    const first = cs[0];
    const sections = [reportTitle(RW, o.title, o.sub), heads];
    if (o.group) sections.push(band('groupHeader', 1, [rect('boxGroup', 0, 0.15, RW, 0.75, P.tint), box('txtGroup', o.group.label ?? o.group.field, 0.3, 0.25, RW - 1, { FontSize: 11, FontWeight: 'bold', ForeColor: P.accent })], {}, 0));
    sections.push(detail);
    if (o.group && (o.group.newPage || cs.some((c) => c.sum || c.avg))) sections.push(band('groupFooter', 0.9, [rect('linGrp', 0, 0.08, RW, 0.02, P.rule),
      box('txtGrpLabel', t('="Total · " & Count(*) & " rows"', '="Total · " & Count(*) & " lignes"'), first.left, 0.22, first.w + 3, { FontWeight: 'bold', ForeColor: P.accent }),
      ...cs.flatMap((c, i) => [...agg(c, 'sum', i, 0.22), ...agg(c, 'avg', i, 0.22)])], o.group.newPage ? { ForceNewPage: 'after' } : {}, 0));
    sections.push(pageFooter(RW, o.brand ?? t('Sample data', 'Données d\'exemple')));
    if (o.grand !== false && cs.some((c) => c.sum || c.avg)) sections.push(band('reportFooter', 1.2, [rect('boxGrand', 0, 0.2, RW, 0.8, P.accent),
      k.ctl('label', 'lblGrand', 0.3, 0.33, 7, 0.5, { Caption: o.grandLabel ?? t('All', 'Tout'), ...rf, FontSize: 10, FontWeight: 'bold', ForeColor: P.onAccent }),
      ...cs.flatMap((c, i) => [...agg(c, 'sum', i, 0.33, { ForeColor: P.onAccent }), ...agg(c, 'avg', i, 0.33, { ForeColor: P.onAccent })])]));
    return reportOp(o.name, o.desc, rdoc(o.source, o.group ? [level(o.group.field, true, cs.some((c) => c.sum || c.avg))] : [], sections, o.orderBy ? { OrderBy: o.orderBy } : {}, o.landscape));
  };

  // --- the dashboard home ---
  const dash = (c) => { objects.forms.push(c.name, `${c.name}List`); return k.dashboardHome({ ...c, description: c.description }); };

  // --- the pieces into build()'s input ---
  const relationsGrid = () => Object.fromEntries(tableOps.map((o, i) => [o.name, { x: 24 + (i % 4) * 280, y: 24 + Math.floor(i / 4) * 230 }]));
  /** o = { title, startupForm, nav: [[group, ['form:X', ...]]], extraOps: [objects in creation order: modules, macros, forms, reports] } */
  const finish = (o) => ({ title: o.title, ops: [...tableOps, ...relations, ...queries, ...(o.pre ?? []), ...forms, ...(o.post ?? [])], bulk: { tables: tableOps, rows }, directQueries: direct,
    startup: { appTitle: o.title, startupForm: o.startupForm }, nav: o.nav, relationsLayout: relationsGrid() });

  return { lang, fr, t, k, S, r, h, th, dark, N, cap, person, phone, email, street, city, company, cur, fc, bad, good, warn, P, tb, rels, q, dq, rows, forms, objects, open, openR, entry, lst, sublist, subctl, kick, page, chart, ser, colors,
    W, g, close, closeBtn, lab, box, rect, band, level, rdoc, reportOp, reportTitle, pageFooter, rg, RWP, RWL, rf, dash, finish, fld, chk, combo, shortDate, pageNo, tableOps };
}

/** A weighted pick: pickW(r, [[value, weight], ...]) */
export const pickW = (r, list) => { const total = list.reduce((s, [, w]) => s + w, 0); let x = r.rand() * total; for (const [v, w] of list) { x -= w; if (x < 0) return v; } return list[list.length - 1][0]; };
/** n days before the build day as 'YYYY-MM-DD' */
export const ago = (n) => dayOffset(-n);
export const round2 = (x) => Math.round(x * 100) / 100;
/** the build day as 'YYYY-MM-DD' */
export const todayIso = () => iso(today());
