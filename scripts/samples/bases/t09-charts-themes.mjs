// T09 "Charts, themes and formatting" (theme: the monthly KPIs of a small coffee roaster). English and French from one structure: t(en, fr) picks the text.
// Each example lacks the feature its exercise asks for; the solution has it. The last lesson shows the ten styles of the kit side by side.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { cm, kit, STYLES, themeOf, builtinTheme, rng, today, run, act, table, auto, text, int, dbl, money, date } from '../lib.mjs';
import { tutorial } from '../tutorial.mjs';
import { commonTexts, lessonNames } from '../data/tutorial-texts.mjs';
import { solName, ex } from '../data/helpers.mjs';

export const meta = {
  id: 't09', series: 'tutorial', order: 9, style: 'studio', icon: 'ChartColumn',
  category: { en: 'Tutorials', fr: 'Tutoriels' },
  title: { en: 'Charts, themes and formatting', fr: 'Graphiques, thèmes et mise en forme' },
  description: { en: 'Nine short lessons on chart types, combo charts, charts in reports, conditional formatting, data bars, themes and dark mode, fonts and weights, rounded corners and images, with the ten styles side by side. The example is the monthly KPIs of a small coffee roaster.',
    fr: 'Neuf courtes leçons sur les types de graphiques, les graphiques combinés, les graphiques dans les états, la mise en forme conditionnelle, les barres de données, les thèmes et le mode sombre, les polices et les épaisseurs, les coins arrondis et les images, avec les dix styles côte à côte. L\'exemple : les indicateurs mensuels d\'une petite torréfaction.' },
  tags: { en: ['tutorial', 'charts', 'themes', 'dark mode', 'conditional formatting', 'fonts', 'styles'], fr: ['tutoriel', 'graphiques', 'thèmes', 'mode sombre', 'mise en forme conditionnelle', 'polices', 'styles'] },
};

/** A 96 x 96 PNG: a rounded tile with a diagonal gradient and a cup-like ring (deterministic bytes), written once per build to the temp folder. */
function markPng(file) {
  const n = 96, raw = Buffer.alloc((n * 4 + 1) * n);
  for (let y = 0; y < n; y++) {
    raw[y * (n * 4 + 1)] = 0;
    for (let x = 0; x < n; x++) {
      const o = y * (n * 4 + 1) + 1 + x * 4, cx = x - 47.5, cy = y - 47.5, r = Math.hypot(cx, cy);
      const corner = Math.max(Math.abs(cx), Math.abs(cy)) > 38 && Math.hypot(Math.max(Math.abs(cx) - 38, 0), Math.max(Math.abs(cy) - 38, 0)) > 10;
      const ring = r > 20 && r < 30, g = (x + y) / (2 * n);
      const px = corner ? [0, 0, 0, 0] : ring ? [255, 248, 235, 255] : [Math.round(92 + 80 * g), Math.round(54 + 40 * g), Math.round(40 + 20 * g), 255];
      raw.set(px, o);
    }
  }
  const chunk = (type, body) => { const len = Buffer.alloc(4); len.writeUInt32BE(body.length); const td = Buffer.concat([Buffer.from(type), body]); const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(td)); return Buffer.concat([len, td, crc]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(n, 0); ihdr.writeUInt32BE(n, 4); ihdr[8] = 8; ihdr[9] = 6;
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}

export function build(lang) {
  const t = (en, fr) => (lang === 'fr' ? fr : en);
  const k = kit(STYLES[meta.style]);
  const S = k.S, sol = solName(t);
  const th = themeOf(S).colors.light;
  const names = lessonNames(t);

  // --- Data: twelve months of KPIs, and the revenue by sales channel ---
  const T = { kpi: t('MonthlyKpis', 'IndicateursMensuels'), chan: t('ChannelSales', 'VentesParCanal') };
  const F = { id: t('KpiID', 'IndicateurID'), month: t('Month', 'Mois'), label: t('Label', 'Libellé'), revenue: t('Revenue', 'CA'), costs: t('Costs', 'Coûts'), orders: t('Orders', 'Commandes'),
    newc: t('NewCustomers', 'NouveauxClients'), sat: 'Satisfaction', chId: t('SaleID', 'VenteID'), channel: t('Channel', 'Canal') };
  const Q = { top: t('qryBestMonths', 'qryMeilleursMois') };
  const monthNames = [t('Jan', 'janv.'), t('Feb', 'févr.'), t('Mar', 'mars'), t('Apr', 'avr.'), t('May', 'mai'), t('Jun', 'juin'), t('Jul', 'juil.'), t('Aug', 'août'), t('Sep', 'sept.'), t('Oct', 'oct.'), t('Nov', 'nov.'), t('Dec', 'déc.')];
  const channels = [[t('Web shop', 'Boutique en ligne'), 0.38], [t('Cafes', 'Cafés'), 0.27], [t('Retail', 'Épiceries'), 0.2], [t('Subscriptions', 'Abonnements'), 0.15]];
  const r = rng(1009), now = new Date(today()), season = [0.92, 0.9, 0.96, 1, 1.02, 0.98, 0.94, 0.9, 1.04, 1.08, 1.16, 1.28];
  const kpi = [], chan = [];
  let sat;
  for (let i = 0; i < 12; i++) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 12 + i, 1)), mo = d.getUTCMonth();
    const revenue = Math.round(46000 * (1 + 0.014 * i) * season[mo] * (0.97 + r.rand() * 0.06) / 10) * 10;
    const costs = Math.round(revenue * (0.64 + r.rand() * 0.15) / 10) * 10;
    sat = Math.min(4.9, Math.max(3.4, Math.round((4.15 + 0.6 * Math.sin(i * 1.15 + 0.4) + (r.rand() - 0.5) * 0.5) * 10) / 10));
    const day = d.toISOString().slice(0, 10);
    kpi.push({ [F.month]: day, [F.label]: `${monthNames[mo]} ${d.getUTCFullYear()}`, [F.revenue]: revenue, [F.costs]: costs, [F.orders]: Math.round(revenue / (112 + r.between(0, 14))), [F.newc]: r.between(38, 112), [F.sat]: sat });
    let left = revenue;
    channels.forEach(([c, share], j) => { const v = j === channels.length - 1 ? left : Math.round(revenue * share * (0.95 + r.rand() * 0.1) / 10) * 10; left -= v; chan.push({ [F.month]: day, [F.channel]: c, [F.revenue]: v }); });
  }
  const cur = t('$', '€');
  const ops = [
    { op: 'table.create', name: T.kpi, description: t('One row per month: revenue, costs, orders, new customers and customer satisfaction (1 to 5).', 'Une ligne par mois : chiffre d\'affaires, coûts, commandes, nouveaux clients et satisfaction client (1 à 5).'),
      fields: [auto(F.id), date(F.month, { required: true }), text(F.label, 20), money(F.revenue, { format: 'Currency' }), money(F.costs, { format: 'Currency' }), int(F.orders), int(F.newc), dbl(F.sat, { decimalPlaces: 1 })] },
    { op: 'table.create', name: T.chan, description: t('Revenue of each month by sales channel.', 'Chiffre d\'affaires de chaque mois par canal de vente.'),
      fields: [auto(F.chId), date(F.month, { required: true }), text(F.channel, 30), money(F.revenue, { format: 'Currency' })] },
    { op: 'rows.insert', table: T.kpi, rows: kpi }, { op: 'rows.insert', table: T.chan, rows: chan },
    { op: 'query.create', name: Q.top, description: t('The three best months by revenue (source of the dashboards list).', 'Les trois meilleurs mois par chiffre d\'affaires (source de la liste des tableaux de bord).'),
      sql: `SELECT TOP 3 [${F.label}], [${F.orders}] FROM [${T.kpi}] ORDER BY [${F.revenue}] DESC` },
  ];
  const mark = path.join(os.tmpdir(), `bc-t09-mark-${lang}.png`);
  markPng(mark);
  ops.push({ op: 'resource.add', file: mark, name: 'roaster-mark' });

  // --- Names ---
  const N = { chart: t('frmRevenueChart', 'frmGraphiqueCA'), combo: t('frmRevenueSatisfaction', 'frmCASatisfaction'), report: t('rptKpiMonthly', 'rptIndicateursMensuels'), table: t('frmKpiTable', 'frmTableIndicateurs'),
    bars: t('frmKpiBars', 'frmBarresIndicateurs'), theme: t('frmThemeCheck', 'frmVerifThème'), type: t('frmTypeSpecimen', 'frmSpécimenPolices'), cards: t('frmPlainCards', 'frmCartesSimples'), dash: t('frmDashboard', 'frmTableauDeBord') };
  const styleForm = (id) => (id === 'studio' ? N.dash : `frmStyle${STYLES[id].themeName}`);
  const W = 24, g = S.gutter, close = t('Close', 'Fermer');

  // --- Form building blocks ---
  const closeBtn = k.button('btnClose', W - g - 3, 0.3, 3, close, run(act('CloseWindow')), { secondary: true });
  /** A page: title, one detail band of height h, a footer with Close. `c` recolors it for the theme lesson. */
  const page = (name, description, title, sub, controls, h, { source = null, props = {}, back = S.page, ink, close: closeCtl = closeBtn } = {}) => ({ op: 'form.create', name, layout: 'doc', description, doc: k.formDoc(source, W, [
    { ...k.header(2.5, k.title(title, W, sub).map((c) => (ink && c.props.ForeColor ? { ...c, props: { ...c.props, ForeColor: c.name === 'lblTitle' ? ink.ink : ink.muted, ...(ink.fonts ? { FontName: c.name === 'lblTitle' ? '(Headings)' : '(Body)' } : {}) } } : c))), props: { Visible: true, BackColor: back } },
    { ...k.detail(h, controls, back) }, { ...k.footer(1.6, [closeCtl]), props: { Visible: true, BackColor: back } }], { NavigationButtons: false, AllowAdditions: false, AllowDeletions: false, Caption: title, ...props }) });
  const ser = (field, name, color, more = {}) => ({ field, name, color, ...more });
  const colors = [th.accent1, th.accent2, th.accent3, th.accent4];
  /** A chart; o = { type, source, axis, values, series, group, title, legend, extra } */
  const chart = (name, left, top, w, h, o) => k.ctl('chart', name, left, top, w, h, {
    ChartType: o.type, ChartSource: o.source ?? table(T.kpi), ChartAxis: [o.axis ?? F.month], ChartDateGroup: o.group ?? 'month', ChartValues: o.values.map((field) => ({ field, agg: 'sum' })),
    HasTitle: true, ChartTitle: o.title, HasLegend: o.values.length > 1 || !!o.legend, HasAxisTitles: false, ChartBackStyle: 'normal', ChartBackColor: o.back ?? S.panel, ChartBorderStyle: 'solid', ChartBorderColor: o.border ?? S.panelBorder,
    TitleFontName: S.fontHead, TitleFontSize: 12, TitleFontColor: o.ink ?? S.ink, ...(o.series ? { ChartSeries: o.series } : {}), ...o.extra });

  // L1: one chart (example), four chart types (solution)
  const cRevenue = (name = 'chtRevenue', l = g, tp = 0.3, w = W - 2 * g, h = 9) => chart(name, l, tp, w, h, { type: 'columnClustered', values: [F.revenue], title: t('Revenue per month', 'CA par mois'), series: [ser(F.revenue, t('Revenue', 'CA'), colors[0])] });
  const chartExample = page(N.chart, t('One chart: revenue per month as columns', 'Un graphique : le CA par mois en histogramme'), t('Revenue', 'Chiffre d\'affaires'), t('One chart, clustered columns', 'Un seul graphique, en histogramme groupé'), [cRevenue()], 9.6);
  const hw = (W - 2 * g - 0.4) / 2;
  const chartSolution = page(sol(1), t('Solution of lesson 1: column, line, pie and area charts', 'Solution de la leçon 1 : histogramme, courbe, secteurs et zone'), t('Four chart types', 'Quatre types de graphiques'), t('Each type answers a different question', 'Chaque type répond à une autre question'), [
    cRevenue('chtColumn', g, 0.3, hw, 7.2),
    chart('chtLine', g + hw + 0.4, 0.3, hw, 7.2, { type: 'line', values: [F.newc], title: t('New customers per month', 'Nouveaux clients par mois'), series: [ser(F.newc, t('New customers', 'Nouveaux clients'), colors[1], { marker: true })] }),
    chart('chtPie', g, 7.8, hw, 7.2, { type: 'pie', source: table(T.chan), axis: F.channel, group: 'none', values: [F.revenue], title: t('Revenue by channel', 'CA par canal') }),
    chart('chtArea', g + hw + 0.4, 7.8, hw, 7.2, { type: 'area', values: [F.orders], title: t('Orders per month', 'Commandes par mois'), series: [ser(F.orders, t('Orders', 'Commandes'), colors[2])] })], 15.6);

  // L2: two columns (example), a combo with a secondary axis (solution)
  const comboChart = (name, combo) => chart(name, g, 0.3, W - 2 * g, 9, { type: combo ? 'combo' : 'columnClustered', values: [F.revenue, F.sat], title: t('Revenue and satisfaction', 'CA et satisfaction'),
    series: [ser(F.revenue, t('Revenue', 'CA'), colors[0], combo ? { type: 'column' } : {}), ser(F.sat, t('Satisfaction', 'Satisfaction'), colors[1], combo ? { type: 'line', secondary: true, marker: true } : {})] });
  const comboExample = page(N.combo, t('Revenue and satisfaction as two columns: satisfaction is flat', 'CA et satisfaction en deux histogrammes : la satisfaction est plate'), t('Revenue and satisfaction', 'CA et satisfaction'), t('Both series are columns on one axis', 'Les deux séries sont des histogrammes sur un seul axe'), [comboChart('chtCombo', false)], 9.6);
  const comboSolution = page(sol(2), t('Solution of lesson 2: a combo chart, revenue as columns and satisfaction as a line on a second axis', 'Solution de la leçon 2 : un graphique combiné, le CA en histogramme et la satisfaction en courbe sur un second axe'),
    t('Revenue and satisfaction', 'CA et satisfaction'), t('Columns for the money, a line on a second axis for the score', 'Des histogrammes pour l\'argent, une courbe sur un second axe pour la note'), [comboChart('chtCombo', true)], 9.6);

  // L3: a report with the monthly rows, with or without a chart in its header
  const RW = 18.95, rf = { FontName: S.fontBody };
  const rlab = (name, left, top, width, caption, extra = {}) => k.ctl('label', name, left, top, width, 0.5, { Caption: caption, ...rf, FontSize: 9, FontWeight: 'bold', ForeColor: S.muted, ...extra });
  const rbox = (name, src, left, top, width, extra = {}) => k.ctl('textBox', name, left, top, width, 0.5, { ControlSource: src, ...rf, FontSize: 9, ForeColor: S.ink, BorderStyle: 'transparent', BackStyle: 'transparent', ...extra });
  const band = (kind, h, controls, props = {}) => ({ kind, height: cm(h), props, controls });
  const rpt = (name, description, withChart) => ({ op: 'report.create', name, layout: 'doc', description, doc: { formatVersion: '1.0', recordSource: table(T.kpi),
    props: { Width: cm(RW), grouping: [], OrderBy: F.month, pageSetup: { orientation: 'portrait', paper: 'a4', margins: { top: 567, right: 567, bottom: 567, left: 567 } } }, sections: [
      band('reportHeader', withChart ? 9.2 : 2.1, [k.ctl('label', 'lblTitle', 0, 0.1, 14, 0.9, { Caption: t('Monthly KPIs', 'Indicateurs mensuels'), ...rf, FontSize: 18, FontWeight: 'bold', ForeColor: S.ink }),
        k.ctl('label', 'lblSub', 0, 1.0, 14, 0.5, { Caption: t('Twelve months of a small coffee roaster', 'Douze mois d\'une petite torréfaction'), ...rf, FontSize: 9, ForeColor: S.muted }),
        k.ctl('rectangle', 'linTitle', 0, 1.7, RW, 0.05, { BackColor: S.accent, BackStyle: 'normal', BorderStyle: 'transparent' }),
        ...(withChart ? [chart('chtMonthly', 0, 2.2, RW, 6.7, { type: 'columnClustered', values: [F.revenue, F.costs], title: t('Revenue and costs per month', 'CA et coûts par mois'), border: S.panel,
          series: [ser(F.revenue, t('Revenue', 'CA'), colors[0]), ser(F.costs, t('Costs', 'Coûts'), colors[1])], extra: { ChartBorderStyle: 'transparent', ChartBackColor: '#ffffff' } })] : [])]),
      band('pageHeader', 0.8, [rlab('hMonth', 0.3, 0.1, 3, t('Month', 'Mois')), rlab('hRev', 4, 0.1, 3.4, t('Revenue', 'CA'), { TextAlign: 'right' }), rlab('hCost', 7.8, 0.1, 3.4, t('Costs', 'Coûts'), { TextAlign: 'right' }),
        rlab('hOrd', 11.6, 0.1, 2.4, t('Orders', 'Commandes'), { TextAlign: 'right' }), rlab('hSat', 14.6, 0.1, 3.4, t('Satisfaction', 'Satisfaction'), { TextAlign: 'right' })]),
      band('detail', 0.55, [rbox('txtLabel', F.label, 0.3, 0.02, 3, { FontWeight: 'bold' }), rbox('txtRev', F.revenue, 4, 0.02, 3.4, { Format: 'currency', TextAlign: 'right' }), rbox('txtCost', F.costs, 7.8, 0.02, 3.4, { Format: 'currency', TextAlign: 'right' }),
        rbox('txtOrd', F.orders, 11.6, 0.02, 2.4, { TextAlign: 'right' }), rbox('txtSat', F.sat, 14.6, 0.02, 3.4, { Format: 'fixed', DecimalPlaces: '1', TextAlign: 'right' })]),
      band('pageFooter', 0.8, [rbox('txtFootDate', '=Date()', 0, 0.25, 5, { Format: 'shortDate', FontSize: 8, ForeColor: S.muted })])] } });

  // L4 / L5: a continuous list of the months, plain or formatted
  const fc = (...rules) => JSON.stringify(rules);
  const lst = (name, description, title, sub, cols) => {
    let x = g; const heads = [], cells = [];
    cols.forEach(([cap, src, w, p = {}], i) => { heads.push(k.label(`hdr${i}`, x, 2.35, w, cap, { FontWeight: 'bold', ...(p.TextAlign ? { TextAlign: p.TextAlign } : {}) })); cells.push(k.text(`txt${i}`, src, x, 0.08, w, 0.62, p)); x += w + 0.2; });
    const detail = k.detail(0.8, cells, S.panel); detail.props.AlternateBackColor = S.page;
    return { op: 'form.create', name, layout: 'doc', description, doc: k.formDoc(table(T.kpi), x - 0.2 + g, [
      k.header(3.1, [...k.title(title, x + g, sub), ...heads]), detail, k.footer(1.6, [k.button('btnClose', x - 3 - 0.2 + g, 0.3, 3, close, run(act('CloseWindow')), { secondary: true })])],
      { DefaultView: 'continuous', NavigationButtons: false, AllowAdditions: false, AllowDeletions: false, Caption: title }) };
  };
  const num = { TextAlign: 'right' };
  const green = '#1a7f4b', red = '#c62d2d', paleG = '#e5f5ec', paleR = '#fdeaea';
  const tableForm = (name, description, formatted) => lst(name, description, t('Monthly KPIs', 'Indicateurs mensuels'), formatted ? t('Good scores in green, poor ones and heavy costs in red', 'Bonnes notes en vert, mauvaises notes et coûts élevés en rouge') : t('A plain list: nothing stands out', 'Une liste sans mise en forme : rien ne ressort'), [
    [t('Month', 'Mois'), F.label, 3, { FontWeight: 'bold' }], [t('Revenue', 'CA'), F.revenue, 3.4, { ...num, Format: 'currency' }],
    [t('Costs', 'Coûts'), F.costs, 3.4, { ...num, Format: 'currency', ...(formatted ? { FormatConditions: fc({ op: 'expression', a: `[${F.costs}]/[${F.revenue}]>0.74`, fore: red, bold: true }) } : {}) }],
    [t('Orders', 'Commandes'), F.orders, 2.6, num],
    [t('Satisfaction', 'Satisfaction'), F.sat, 3.2, { ...num, Format: 'fixed', DecimalPlaces: '1', ...(formatted ? { FormatConditions: fc({ op: 'greaterEqual', a: '4.5', fore: green, back: paleG, bold: true }, { op: 'lessEqual', a: '3.8', fore: red, back: paleR, bold: true }) } : {}) }]]);
  const barForm = (name, description, withBars) => lst(name, description, t('Revenue and orders', 'CA et commandes'), withBars ? t('A data bar compares each month with the others', 'Une barre de données compare chaque mois aux autres') : t('Numbers only: you have to read them one by one', 'Des nombres seulement : il faut les lire un par un'), [
    [t('Month', 'Mois'), F.label, 3, { FontWeight: 'bold' }],
    [t('Revenue', 'CA'), F.revenue, 6.4, { ...num, Format: 'currency', ...(withBars ? { FormatConditions: fc({ op: 'dataBar', a: '', fore: '#c4cbf7' }) } : {}) }],
    [t('Orders', 'Commandes'), F.orders, 6.4, { ...num, ...(withBars ? { FormatConditions: fc({ op: 'dataBar', a: '', fore: '#b9e3f7' }) } : {}) }]]);

  // L6: a form with fixed colors (example) or with theme colors and a theme (solution)
  const themeDemo = (name, description, themed) => {
    const c = themed ? { bg: 'theme:lt1', card: 'theme:lt2', ink: 'theme:dk1', muted: 'theme:dk2', a1: 'theme:accent1', a2: 'theme:accent2' } : { bg: '#ffffff', card: '#f2f3f5', ink: '#1b1f27', muted: '#5f6775', a1: '#3e63dd', a2: '#e5484d' };
    const fh = themed ? '(Headings)' : S.fontHead, fb = themed ? '(Body)' : S.fontBody;   // the theme fonts follow the theme too
    const closeCtl = themed ? { ...closeBtn, props: { ...closeBtn.props, FontName: fb, BackColor: 'theme:lt1', ForeColor: 'theme:dk1', HoverColor: 'theme:lt2', PressedColor: 'theme:lt2@-10', BorderStyle: 'solid', BorderColor: 'theme:lt2@-10' } } : closeBtn;
    const tiles = [[t('Revenue', 'CA'), `=Format(DSum("${F.revenue}","${T.kpi}"),"#,##0") & " ${cur}"`, c.a1], [t('Orders', 'Commandes'), `=DSum("${F.orders}","${T.kpi}")`, c.ink], [t('Satisfaction', 'Satisfaction'), `=Format(DAvg("${F.sat}","${T.kpi}"),"0.0") & " / 5"`, c.a2]];
    const tw = (W - 2 * g - 0.8) / 3;
    const controls = tiles.flatMap(([cap, expr, col], i) => [k.ctl('rectangle', `pnl${i}`, g + i * (tw + 0.4), 0.3, tw, 2.6, { BackColor: c.card, BackStyle: 'normal', BorderStyle: 'transparent' }),
      k.ctl('label', `lblK${i}`, g + i * (tw + 0.4) + 0.4, 0.5, tw - 0.8, 0.6, { Caption: cap, FontName: fb, FontSize: 10, ForeColor: c.muted, BackStyle: 'transparent' }),
      k.ctl('textBox', `txtK${i}`, g + i * (tw + 0.4) + 0.4, 1.2, tw - 0.8, 1.2, { ControlSource: expr, FontName: fh, FontSize: 24, FontWeight: 'bold', ForeColor: col, BorderStyle: 'transparent', BackStyle: 'transparent', Locked: true, TabStop: false })]);
    controls.push(chart('chtTheme', g, 3.3, W - 2 * g, 7.4, { type: 'combo', values: [F.revenue, F.costs], title: t('Revenue and costs', 'CA et coûts'), back: c.card, border: c.card, ink: c.ink,
      series: [ser(F.revenue, t('Revenue', 'CA'), c.a1, { type: 'column' }), ser(F.costs, t('Costs', 'Coûts'), c.a2, { type: 'line', marker: true })], extra: { ChartBackColor: c.card, TitleFontName: fh } }));
    return page(name, description, t('Theme check', 'Test du thème'), themed ? t('Theme colors follow the theme and the dark mode', 'Les couleurs du thème suivent le thème et le mode sombre') : t('Fixed colors: nothing changes in dark mode', 'Couleurs fixes : rien ne change en mode sombre'), controls, 11.2,
      { back: c.bg, close: closeCtl, ink: themed ? { ink: 'theme:dk1', muted: 'theme:dk2', fonts: true } : { ink: c.ink, muted: c.muted }, props: { Theme: themed ? builtinTheme('Papier') : undefined } });
  };

  // L7: a type specimen, all Arial Normal (example) or with weights (solution)
  const specimen = (name, description, styled) => {
    const f = (face, size, weight, color, extra = {}) => ({ FontName: styled ? face : 'Arial', FontSize: size, ...(styled && weight ? { FontWeight: weight } : {}), ForeColor: color, BorderStyle: 'transparent', BackStyle: 'transparent', ...extra });
    const tw = (W - 2 * g - 0.8) / 3;
    const items = [[t('Revenue', 'CA'), `=Format(DSum("${F.revenue}","${T.kpi}"),"#,##0")`, t('over twelve months', 'sur douze mois')], [t('Orders', 'Commandes'), `=DSum("${F.orders}","${T.kpi}")`, t('bags shipped', 'sachets expédiés')], [t('New customers', 'Nouveaux clients'), `=DSum("${F.newc}","${T.kpi}")`, t('first orders', 'premières commandes')]];
    const controls = [k.ctl('label', 'lblBig', g, 0.2, W - 2 * g, 1.6, { Caption: t('Twelve good months', 'Douze bons mois'), ...f(S.fontHead, 30, 'extra-bold', S.ink) }),
      k.ctl('label', 'lblLead', g, 1.9, W - 2 * g, 0.9, { Caption: t('A light line under a heavy title: the weight does the work of hierarchy.', 'Une ligne légère sous un titre lourd : l\'épaisseur crée la hiérarchie.'), ...f(S.fontBody, 14, 'light', S.muted) }),
      ...items.flatMap(([cap, expr, note], i) => [k.ctl('label', `lblCap${i}`, g + i * (tw + 0.4), 3.4, tw, 0.6, { Caption: cap, ...f(S.fontBody, 9, 'medium', S.muted) }),
        k.ctl('textBox', `txtNum${i}`, g + i * (tw + 0.4), 4.0, tw, 1.6, { ControlSource: expr, ...f(S.fontHead, 36, 'heavy', S.accent, { Locked: true, TabStop: false }) }),
        k.ctl('label', `lblNote${i}`, g + i * (tw + 0.4), 5.7, tw, 0.6, { Caption: note, ...f(S.fontBody, 10, 'normal', S.muted) })])];
    return page(name, description, t('Fonts and weights', 'Polices et épaisseurs'), styled ? t('Extra Bold, Medium, Light and Heavy, in the theme fonts', 'Extra-gras, Moyen, Léger et Noir, dans les polices du thème') : t('Everything in Arial, Normal', 'Tout en Arial, Standard'), controls, 6.8);
  };

  // L8: square cards (example) or rounded cards, pill buttons and a picture (solution)
  const cardsForm = (name, description, rounded) => {
    const tw = (W - 2 * g - 0.8) / 3, rr = (px) => (rounded ? { CornerRadius: px * 15 } : {});
    const items = [[t('Revenue', 'CA'), `=Format(DSum("${F.revenue}","${T.kpi}"),"#,##0") & " ${cur}"`], [t('Orders', 'Commandes'), `=DSum("${F.orders}","${T.kpi}")`], [t('Satisfaction', 'Satisfaction'), `=Format(DAvg("${F.sat}","${T.kpi}"),"0.0") & " / 5"`]];
    const controls = [...(rounded ? [k.ctl('image', 'imgMark', g, 0.2, 2.4, 2.4, { PictureType: 'shared', Picture: 'roaster-mark', SizeMode: 'zoom', ...rr(16) })] : []),
      ...items.flatMap(([cap, expr], i) => [k.ctl('rectangle', `card${i}`, g + i * (tw + 0.4), 3, tw, 3.4, { BackColor: S.panel, BackStyle: 'normal', BorderStyle: 'solid', BorderColor: S.panelBorder, BorderWidth: 1, ...rr(18) }),
        k.ctl('label', `lblCard${i}`, g + i * (tw + 0.4) + 0.5, 3.3, tw - 1, 0.6, { Caption: cap, FontName: S.fontBody, FontSize: 10, ForeColor: S.muted, BackStyle: 'transparent' }),
        k.ctl('textBox', `txtCard${i}`, g + i * (tw + 0.4) + 0.5, 4.1, tw - 1, 1.4, { ControlSource: expr, FontName: S.fontHead, FontSize: 24, FontWeight: 'bold', ForeColor: S.ink, BorderStyle: 'transparent', BackStyle: 'transparent', Locked: true, TabStop: false })]),
      k.ctl('commandButton', 'btnPrimary', g, 7, 5, 1, { Caption: t('Order beans', 'Commander du café'), FontName: S.fontBody, FontSize: 10, FontWeight: 'bold', ForeColor: S.onAccent, BackColor: S.accent, BorderStyle: 'transparent', ...(rounded ? { CornerRadius: 700 } : { Shape: 'rectangle' }), OnClick: run(act('Beep')) }),
      k.ctl('commandButton', 'btnSecond', g + 5.4, 7, 5, 1, { Caption: t('See the report', 'Voir l\'état'), FontName: S.fontBody, FontSize: 10, FontWeight: 'bold', ForeColor: S.onSecondary, BackColor: S.secondary, BorderStyle: 'solid', BorderColor: S.panelBorder, BorderWidth: 1, ...(rounded ? { CornerRadius: 700 } : { Shape: 'rectangle' }), OnClick: run(act('OpenReport', { ReportName: N.reportName, View: 'preview' })) })];
    return page(name, description, t('Corners and images', 'Coins arrondis et images'), rounded ? t('Corner Radius on the cards, round buttons and a shared picture', 'Rayon des coins sur les cartes, boutons ronds et image partagée') : t('Square cards, square buttons, no picture', 'Cartes carrées, boutons carrés, pas d\'image'), controls, 8.4);
  };
  N.reportName = sol(3);

  // L9: the dashboard in the ten styles, and the gallery that opens them
  const dash = (id) => {
    const kk = kit(STYLES[id]);
    const open = (form) => run(act('OpenForm', { FormName: form }));
    return kk.dashboardHome({ themed: id === 'studio', name: styleForm(id), description: t(`The KPI dashboard in the ${STYLES[id].themeName} style`, `Le tableau de bord des indicateurs dans le style ${STYLES[id].themeName}`), appTitle: 'Brightside Roasters',
      sub: `="${t('Twelve months', 'Douze mois')} · " & DSum("${F.orders}","${T.kpi}") & " ${t('orders', 'commandes')}"`,
      nav: [[t('Overview', 'Vue d\'ensemble'), null], [t('Revenue', 'CA'), open(sol(1))], [t('Satisfaction', 'Satisfaction'), open(sol(2))], [t('Orders', 'Commandes'), open(sol(5))],
        [t('Report', 'État'), run(act('OpenReport', { ReportName: sol(3), View: 'preview' }))], [t('Styles', 'Styles'), open(sol(9))]],
      kpis: [[t(`Revenue, 12 mo. (${cur})`, `CA 12 mois (${cur})`), `=Format(DSum("${F.revenue}","${T.kpi}"),"#,##0")`], [t('Orders', 'Commandes'), `=DSum("${F.orders}","${T.kpi}")`],
        [t('Satisfaction', 'Satisfaction'), `=Format(DAvg("${F.sat}","${T.kpi}"),"0.0") & " / 5"`]],
      list: { source: Q.top, name: F.label, qty: F.orders, unit: t('orders', 'cmd'), qtyWidth: 64, caption: t('Best months by revenue', 'Meilleurs mois par CA') }, buttons: [[t('+ New month', '+ Nouveau mois'), run(act('Beep'))], [t('Revenue chart', 'Graphique du CA'), open(sol(1))]] });
  };
  const ids = Object.keys(STYLES);
  const dashOps = ids.flatMap((id) => dash(id));
  const cw = 4.4, ch = 5.4, gap = 0.25;
  const gallery = page(sol(9), t('Solution of lesson 9: the ten styles, each opening the same dashboard in its look', 'Solution de la leçon 9 : les dix styles, chacun ouvre le même tableau de bord dans son aspect'), t('The ten styles', 'Les dix styles'),
    t('The same dashboard, ten looks. Click Open on a card.', 'Le même tableau de bord, dix aspects. Cliquez sur Ouvrir sur une carte.'),
    ids.flatMap((id, i) => {
      const s = STYLES[id], col = i % 5, row = Math.floor(i / 5), x = g + col * (cw + gap), y = 0.3 + row * (ch + gap);
      return [k.ctl('rectangle', `pnl${i}`, x, y, cw, ch, { BackColor: s.page, BackStyle: 'normal', BorderStyle: 'solid', BorderColor: s.panelBorder === s.page ? s.ink : s.panelBorder, BorderWidth: 1, CornerRadius: Math.min(s.radius.card, 14) * 15 }),
        k.ctl('label', `lblName${i}`, x + 0.4, y + 0.3, cw - 0.8, 0.8, { Caption: s.themeName, FontName: s.fontHead, FontSize: 14, FontWeight: s.wTitle, ForeColor: s.ink, BackStyle: 'transparent' }),
        ...[s.accent, s.ink, s.panel, s.tint].map((c, j) => k.ctl('rectangle', `sw${i}_${j}`, x + 0.4 + j * 1.0, y + 1.4, 0.8, 0.8, { BackColor: c, BackStyle: 'normal', BorderStyle: 'solid', BorderColor: s.panelBorder === s.page ? s.ink : s.panelBorder, BorderWidth: 1, CornerRadius: Math.min(s.radius.tile || 4, 8) * 15 })),
        k.ctl('label', `lblFont${i}`, x + 0.4, y + 2.5, cw - 0.8, 0.7, { Caption: s.fontHead.split(',')[0], FontName: s.fontBody, FontSize: 9, ForeColor: s.muted, BackStyle: 'transparent' }),
        k.ctl('label', `lblRad${i}`, x + 0.4, y + 3.2, cw - 0.8, 0.7, { Caption: `${s.wTitle} · ${s.radius.card}px${s.shadow ? ` · ${t('shadow', 'ombre')}` : ''}`, FontName: s.fontBody, FontSize: 9, ForeColor: s.muted, BackStyle: 'transparent' }),
        k.ctl('commandButton', `btnOpen${i}`, x + 0.4, y + 4.1, cw - 0.8, 0.9, { Caption: t('Open', 'Ouvrir'), FontName: s.fontBody, FontSize: 10, FontWeight: s.wButton, ForeColor: s.onAccent, BackColor: s.accent, BorderStyle: 'transparent', CornerRadius: s.radius.btn >= 99 ? 700 : Math.max(s.radius.btn, 4) * 15, OnClick: run(act('OpenForm', { FormName: styleForm(id) })) })];
    }), 12.4, { back: S.page });

  // --- Lessons ---
  const gal = t('Themes', 'Thèmes');
  const lessons = [
    { title: t('Choosing a chart type', 'Choisir un type de graphique'), example: ex('form', N.chart), solution: ex('form', sol(1)),
      explanation: t('A chart turns rows into a picture, and the type answers a question: columns compare months, a line shows a trend, a pie shows the shares of a whole, an area shows a volume that grows. On the Form Design tab, Insert Modern Chart offers the types. The type can be changed later in the Property Sheet (Chart type) without losing the data settings.',
        'Un graphique transforme des lignes en image, et son type répond à une question : l\'histogramme compare des mois, la courbe montre une tendance, les secteurs montrent les parts d\'un tout, la zone montre un volume qui grandit. Dans l\'onglet Conception de formulaires, Insérer un graphique moderne propose les types. Le type se change ensuite dans la Feuille de propriétés (Type de graphique) sans perdre les réglages des données.'),
      exercise: t(`The example has one chart (Clustered column). Add three more with Insert Modern Chart: Line for ${F.newc}, Pie for ${F.revenue} by ${F.channel} (Data Source: table ${T.chan}, Axis (Category): ${F.channel}) and Clustered area for ${F.orders}.`,
        `L'exemple a un graphique. Ajoutez-en trois avec Insérer un graphique moderne : Courbe (${F.newc}), Secteurs (${F.revenue} par ${F.channel}, source ${T.chan}, Axe (abscisses) : ${F.channel}) et Zone groupée (${F.orders}).`) },
    { title: t('Combo chart', 'Graphique combiné'), example: ex('form', N.combo), solution: ex('form', sol(2)),
      explanation: t('A combo chart gives each series its own style. When two series have very different scales (dollars and a score out of 5), the small one is flat. Put it on a second axis: in Chart Settings, Format tab, choose the series, then set Series type and Plot series on.',
        'Un graphique combiné donne à chaque série son propre style. Quand deux séries ont des échelles très différentes (des euros et une note sur 5), la petite est plate. Placez-la sur un second axe : dans Paramètres du graphique, onglet Mise en forme, choisissez la série, puis réglez Type de série et Tracer la série sur.'),
      exercise: t(`In the example, ${F.revenue} and ${F.sat} are both columns on one axis. Set Chart type to Combo; in Chart Settings, Format tab, give ${F.sat} the Series type Line and Plot series on Secondary.`,
        `Dans l'exemple, ${F.revenue} et ${F.sat} sont deux histogrammes. Choisissez Graphique combiné ; dans Paramètres du graphique, onglet Mise en forme, réglez ${F.sat} : Type de série Courbe, Tracer la série sur Secondaire.`) },
    { title: t('Charts in a report', 'Graphiques dans un état'), example: ex('report', N.report), solution: ex('report', sol(3)),
      explanation: t('A chart is a control: it can sit in a report section like a text box. In the Report Header it opens the report with the picture, and the rows follow. Its data comes from its own Data Source, or from the record source of the report when that is left empty.',
        'Un graphique est un contrôle : il peut se placer dans une section d\'état comme une zone de texte. Dans l\'En-tête d\'état, il ouvre l\'état par l\'image, et les lignes suivent. Ses données viennent de sa propre Source de données, ou de la source d\'enregistrement de l\'état si elle est vide.'),
      exercise: t(`The example prints the rows only. Open it in design view and add a chart in the Report Header (Insert Modern Chart on the Report Design tab): Clustered column, Axis (Category) ${F.month}, Date grouping Month, Values ${F.revenue} and ${F.costs}.`,
        `L'exemple n'imprime que les lignes. Ajoutez dans l'En-tête d'état un graphique (Insérer un graphique moderne) : Histogramme groupé, Axe (abscisses) ${F.month}, Regroupement des dates Mois, Valeurs ${F.revenue} et ${F.costs}.`) },
    { title: t('Conditional formatting', 'Mise en forme conditionnelle'), example: ex('form', N.table), solution: ex('form', sol(4)),
      explanation: t('Conditional Formatting changes the look of a text box from its value, record by record. Select the text box, click Conditional Formatting (Format tab) and New Rule, then choose the test (for example Field value is greater than or equal to), type the value and pick the colors. The first rule that holds applies; Expression is lets a rule compare several fields.',
        'La mise en forme conditionnelle change l\'aspect d\'une zone de texte selon sa valeur, enregistrement par enregistrement. Sélectionnez la zone de texte, cliquez sur Mise en forme conditionnelle (onglet Format) puis sur Nouvelle règle, choisissez le test (par exemple La valeur du champ est supérieure ou égale à), saisissez la valeur et choisissez les couleurs. La première règle qui s\'applique l\'emporte ; L\'expression est permet de comparer plusieurs champs.'),
      exercise: t(`Select the ${F.sat} text box and add two rules: Field value is greater than or equal to 4.5 (bold, green) and Field value is less than or equal to 3.8 (bold, red). On ${F.costs}, add Expression is [${F.costs}]/[${F.revenue}]>0.74 with a red font.`,
        `Sur la zone de texte ${F.sat}, ajoutez : La valeur du champ est supérieure ou égale à 4,5 (gras, vert) puis inférieure ou égale à 3,8 (gras, rouge). Sur ${F.costs} : L'expression est [${F.costs}]/[${F.revenue}]>0.74, police rouge.`) },
    { title: t('Data bars', 'Barres de données'), example: ex('form', N.bars), solution: ex('form', sol(5)),
      explanation: t('A data bar draws a bar inside the text box, as long as the value is large compared with the other records: a chart without a chart. In Conditional Formatting choose Compare to other records, then Shortest bar and Longest bar (Automatic uses the lowest and the highest value), the bar color, and Show bar only to hide the number.',
        'Une barre de données dessine une barre dans la zone de texte, d\'autant plus longue que la valeur est grande par rapport aux autres enregistrements : un graphique sans graphique. Dans Mise en forme conditionnelle, choisissez Comparer aux autres enregistrements, puis Barre la plus courte et Barre la plus longue (Automatique prend la plus petite et la plus grande valeur), Couleur de la barre, et Afficher la barre uniquement pour masquer le nombre.'),
      exercise: t(`The example shows numbers only. On ${F.revenue} and on ${F.orders} add a rule Compare to other records with a bar color and the limits left on Automatic. Then try Show bar only on ${F.orders}.`,
        `L'exemple n'affiche que des nombres. Sur ${F.revenue} et ${F.orders}, ajoutez Comparer aux autres enregistrements (une couleur de barre, limites Automatique). Essayez Afficher la barre uniquement sur ${F.orders}.`) },
    { title: t('Themes and dark mode', 'Thèmes et mode sombre'), example: ex('form', N.theme), solution: ex('form', sol(6)),
      explanation: t('A theme is twelve colors (each with a Light and a Dark version) and two fonts. On the Form Design tab, Themes applies a whole theme to the form; Colors and Fonts change one half. A color chosen in the palette (Background 1, Text 1, Accent 1...) follows the theme and the dark mode; a color typed as #rrggbb never changes. Options has the application Theme: Light or Dark.',
        'Un thème, ce sont douze couleurs (chacune en version Clair et Sombre) et deux polices. Dans l\'onglet Conception de formulaires, Thèmes applique un thème entier au formulaire ; Couleurs et Polices en changent une moitié. Une couleur choisie dans la palette (Arrière-plan 1, Texte 1, Accent 1...) suit le thème et le mode sombre ; une couleur saisie en #rrggbb ne change jamais. Options propose le Thème de l\'application : Clair ou Sombre.'),
      exercise: t('The example uses fixed #rrggbb colors, so it stays light in the Dark theme. Apply the Papier theme with Themes, then give the panels Background 2, the texts Text 1 and Text 2, and the chart series Accent 1 and Accent 2.',
        'L\'exemple utilise des couleurs #rrggbb fixes : il reste clair en mode Sombre. Appliquez le thème Papier avec Thèmes, puis donnez aux panneaux Arrière-plan 2, aux textes Texte 1 et Texte 2, aux séries Accent 1 et Accent 2.') },
    { title: t('Fonts and weights', 'Polices et épaisseurs'), example: ex('form', N.type), solution: ex('form', sol(7)),
      explanation: t('Hierarchy comes from contrast. Font Weight goes from Thin to Heavy: Extra Light and Light for a quiet line, Medium for a caption, Bold, Extra Bold and Heavy for a title or a big figure. Use the theme fonts (Fonts on the Form Design tab) so the whole form changes together.',
        'La hiérarchie vient du contraste. Épaisseur police va de Fin à Noir : Extra-léger et Léger pour une ligne discrète, Moyen pour une légende, Gras, Extra-gras et Noir pour un titre ou un gros chiffre. Utilisez les polices du thème (Polices dans l\'onglet Conception de formulaires) pour que tout le formulaire change ensemble.'),
      exercise: t('The example is all Arial, Normal. Set the title to Extra Bold, the line under it to Light, the captions to Medium and the three figures to Heavy, in the heading font of the theme.',
        'L\'exemple est tout en Arial, Standard. Réglez le titre en Extra-gras, la ligne dessous en Léger, les légendes en Moyen et les trois chiffres en Noir, avec la police de titres du thème.') },
    { title: t('Corners and images', 'Coins arrondis et images'), example: ex('form', N.cards), solution: ex('form', sol(8)),
      explanation: t('Corner Radius rounds a rectangle, a label, a text box, an image or a button; a large value makes a pill. Insert Image opens the Image gallery: click a thumbnail, then draw the control. A shared picture lives once in the database and every control that uses it follows its changes. Size Mode Zoom keeps the proportions.',
        'Rayon des coins arrondit un rectangle, une étiquette, une zone de texte, une image ou un bouton ; une grande valeur donne une pastille. Insérer une image ouvre la galerie d\'images : cliquez sur une vignette, puis dessinez le contrôle. Une image partagée n\'existe qu\'une fois dans la base et chaque contrôle qui l\'utilise suit ses changements. Mode affichage Zoom garde les proportions.'),
      exercise: t('The example has square cards and buttons and no picture. Give the three cards a Corner Radius of 270, the buttons a Corner Radius of 700, then Insert Image, pick roaster-mark and draw it top left (Size Mode Zoom).',
        'Donnez aux trois cartes un Rayon des coins de 270 et aux boutons 700. Puis Insérer une image, choisissez roaster-mark et dessinez-la en haut à gauche (Mode affichage Zoom).') },
    { title: t('The ten styles', 'Les dix styles'), example: ex('form', N.dash), solution: ex('form', sol(9)),
      explanation: t('BaseCraft ships ten styles as themes: Studio, Nocturne, Brut, Papier, Dragée, Console, Grille, Bento, Guichet and Encre. A style is a bundle of choices: colors, fonts, weights, corner radius, borders, and sometimes a hard shadow. Every form of this tutorial is drawn from one style, and the gallery shows the same dashboard in all ten.',
        'BaseCraft propose dix styles sous forme de thèmes : Studio, Nocturne, Brut, Papier, Dragée, Console, Grille, Bento, Guichet et Encre. Un style est un ensemble de choix : couleurs, polices, épaisseurs, rayon des coins, bordures, et parfois une ombre franche. Chaque formulaire de ce tutoriel est dessiné dans un style, et la galerie montre le même tableau de bord dans les dix.'),
      exercise: t(`Open the dashboard (Studio). Choose the Brut theme in Themes: the fonts and palette change, but the corners and the borders stay, because they are set on the controls. Then open the gallery and compare it with the Brut card.`,
        `Ouvrez le tableau de bord (Studio). Appliquez le thème Brut avec ${gal} : polices et palette changent, mais coins et bordures restent, car ils sont réglés sur les contrôles. Comparez avec la carte Brut de la galerie.`) },
  ];
  for (const l of lessons) if (l.title.length > 30) throw new Error(`T09 lesson title too long (${l.title.length}): ${l.title}`);

  const texts = commonTexts(t, meta.title[lang], t('Monthly KPIs of a coffee roaster: charts, formatting, themes and the ten styles', 'Indicateurs mensuels d\'une torréfaction : graphiques, mise en forme, thèmes et les dix styles'));
  const tut = tutorial(k, names, texts, lessons);
  ops.push(chartExample, chartSolution, comboExample, comboSolution, rpt(N.report, t('The monthly rows, with no chart', 'Les lignes mensuelles, sans graphique'), false), rpt(sol(3), t('Solution of lesson 3: a chart in the Report Header', 'Solution de la leçon 3 : un graphique dans l\'en-tête d\'état'), true),
    tableForm(N.table, t('The monthly KPIs without conditional formatting', 'Les indicateurs mensuels sans mise en forme conditionnelle'), false), tableForm(sol(4), t('Solution of lesson 4: conditional formatting on Satisfaction and Costs', 'Solution de la leçon 4 : mise en forme conditionnelle sur Satisfaction et Coûts'), true),
    barForm(N.bars, t('Revenue and orders as plain numbers', 'CA et commandes en simples nombres'), false), barForm(sol(5), t('Solution of lesson 5: data bars on Revenue and Orders', 'Solution de la leçon 5 : barres de données sur CA et Commandes'), true),
    themeDemo(N.theme, t('A KPI form with fixed colors', 'Un formulaire d\'indicateurs avec des couleurs fixes'), false), themeDemo(sol(6), t('Solution of lesson 6: the Papier theme and theme colors', 'Solution de la leçon 6 : le thème Papier et des couleurs du thème'), true),
    specimen(N.type, t('A type specimen in Arial, Normal', 'Un spécimen de polices en Arial, Standard'), false), specimen(sol(7), t('Solution of lesson 7: Extra Bold, Light, Medium and Heavy', 'Solution de la leçon 7 : Extra-gras, Léger, Moyen et Noir'), true),
    cardsForm(N.cards, t('Square cards and buttons, no picture', 'Cartes et boutons carrés, sans image'), false), cardsForm(sol(8), t('Solution of lesson 8: Corner Radius and a shared picture', 'Solution de la leçon 8 : Rayon des coins et une image partagée'), true),
    ...dashOps, gallery, ...tut.ops, tut.home);
  const styleForms = ids.map((id) => `form:${styleForm(id)}`);
  const nav = [
    [t('Start here', 'Pour commencer'), [`form:${names.form}`, `table:${names.table}`]],
    [t('Examples', 'Exemples'), [`form:${N.chart}`, `form:${N.combo}`, `report:${N.report}`, `form:${N.table}`, `form:${N.bars}`, `form:${N.theme}`, `form:${N.type}`, `form:${N.cards}`, `form:${N.dash}`]],
    [t('Solutions', 'Solutions'), [...[1, 2].map((i) => `form:${sol(i)}`), `report:${sol(3)}`, ...[4, 5, 6, 7, 8, 9].map((i) => `form:${sol(i)}`)]],
    [t('The ten styles', 'Les dix styles'), styleForms.filter((x) => x !== `form:${N.dash}`)],
    [t('Data', 'Données'), [T.kpi, T.chan].map((x) => `table:${x}`)],
    [t('Behind the scenes', 'Dans les coulisses'), [...ids.map((id) => `form:${styleForm(id)}List`), `query:${Q.top}`, `query:${names.query}`, `macro:${names.macroExample}`, `macro:${names.macroSolution}`, `module:${names.module}`]],
  ];
  return { title: meta.title[lang], ops, startup: { appTitle: meta.title[lang], startupForm: names.form }, nav, relationsLayout: { [T.kpi]: { x: 24, y: 24 }, [T.chan]: { x: 290, y: 24 } } };
}
