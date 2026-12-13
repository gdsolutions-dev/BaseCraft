// T06 "Reports" (theme: sales by region). English and French from one structure: t(en, fr) picks the text.
// Each example report lacks the feature its exercise asks for; the solution report has it.
import { cm, kit, STYLES, run, act, query } from '../lib.mjs';
import { tutorial } from '../tutorial.mjs';
import { regionalSales } from '../data/regional-sales.mjs';
import { commonTexts, lessonNames } from '../data/tutorial-texts.mjs';
import { solName, ex } from '../data/helpers.mjs';

export const meta = {
  id: 't06', series: 'tutorial', order: 6, style: 'studio', icon: 'FileBarChart',
  category: { en: 'Tutorials', fr: 'Tutoriels' },
  title: { en: 'Reports', fr: 'États' },
  description: { en: 'Eight short lessons on grouping and sorting, group totals, running sums, page headers and footers, page numbers, mailing labels, subreports, print preview and PDF export, with sales by region as the example.',
    fr: 'Huit courtes leçons sur le regroupement et le tri, les totaux de groupe, les cumuls, les en-têtes et pieds de page, les numéros de page, les étiquettes de publipostage, les sous-états, l\'aperçu avant impression et l\'export PDF, avec les ventes par région en exemple.' },
  tags: { en: ['tutorial', 'reports', 'grouping', 'totals', 'labels', 'subreport', 'PDF'], fr: ['tutoriel', 'états', 'regroupement', 'totaux', 'étiquettes', 'sous-état', 'PDF'] },
};

export function build(lang) {
  const t = (en, fr) => (lang === 'fr' ? fr : en);
  const k = kit(STYLES[meta.style]);
  const S = k.S;
  const sol = solName(t);
  const { T, F, Q, ops } = regionalSales(t);
  const R = { list: t('rptSalesList', 'rptListeVentes'), region: t('rptRegionSales', 'rptVentesRégion'), running: t('rptRunningSales', 'rptVentesCumul'), plain: t('rptSalesNoHeader', 'rptVentesSansEntête'),
    printed: t('rptSalesPrint', 'rptVentesImpression'), labels: t('rptCustomerLabels', 'rptEtiquettesClients'), customerSales: t('rptCustomerSales', 'rptVentesParClient'), byRegion: t('rptSalesByRegion', 'rptVentesParRégion'),
    sub: t('srptCustomerSales', 'srptVentesClient') };

  // --- Report building blocks (page A4 portrait, 1 cm margins: 18.95 cm of printable width) ---
  const RW = 18.95;
  const f = { FontName: S.fontBody };
  const lab = (name, left, top, width, caption, extra = {}) => k.ctl('label', name, left, top, width, 0.5, { Caption: caption, ...f, FontSize: 9, FontWeight: 'bold', ForeColor: S.muted, ...extra });
  const box = (name, src, left, top, width, extra = {}) => k.ctl('textBox', name, left, top, width, 0.5, { ControlSource: src, ...f, FontSize: 9, ForeColor: S.ink, BorderStyle: 'transparent', BackStyle: 'transparent', ...extra });
  const rule = (name, top, color = S.panelBorder, width = RW) => k.ctl('line', name, 0, top, width, 0, { BorderColor: color, BorderWidth: 1 });
  const band = (kind, h, controls, props = {}, groupLevel) => ({ kind, height: cm(h), props, controls, ...(groupLevel === undefined ? {} : { groupLevel }) });
  const level = (expression, header = false, footer = false, keepTogether = 'no') => ({ expression, order: 'asc', header, footer, keepTogether });
  const doc = (source, grouping, sections, more = {}) => ({ formatVersion: '1.0', recordSource: source, props: { Width: cm(RW), grouping, pageSetup: { orientation: 'portrait', paper: 'a4', margins: { top: 567, right: 567, bottom: 567, left: 567 } }, ...more }, sections });
  const report = (name, description, d) => ({ op: 'report.create', name, layout: 'doc', description, doc: d });
  const money = { Format: 'currency', TextAlign: 'right' };
  const right = { TextAlign: 'right' };
  const title = (caption, sub) => band('reportHeader', 2.1, [
    k.ctl('label', 'lblTitle', 0, 0.1, 14, 0.9, { Caption: caption, ...f, FontSize: 18, FontWeight: 'bold', ForeColor: S.ink }),
    k.ctl('label', 'lblSub', 0, 1.0, 14, 0.5, { Caption: sub, ...f, FontSize: 9, ForeColor: S.muted }),
    box('txtToday', '=Date()', RW - 5, 0.2, 5, { Format: 'longDate', TextAlign: 'right', ForeColor: S.muted }), rule('linTitle', 1.75, S.accent)]);
  const heads = (cols) => band('pageHeader', 0.8, [...cols.map(([c, l, w, al], i) => lab(`hdr${i}`, l, 0.1, w, c, al ? { TextAlign: al } : {})), rule('linHead', 0.7)]);
  const pageNo = t('="Page " & [Page] & " of " & [Pages]', '="Page " & [Page] & " sur " & [Pages]');
  /** kind: 'brand' (a line of text only), 'date' (the date), 'full' (the date and "Page x of y"). */
  const foot = (kind) => band('pageFooter', 0.8, [rule('linFoot', 0.1),
    ...(kind === 'brand' ? [k.ctl('label', 'lblBrand', 0, 0.25, 9, 0.45, { Caption: t('Sales by region · sample data', 'Ventes par région · données d\'exemple'), ...f, FontSize: 8, ForeColor: S.muted })] : [box('txtFootDate', '=Date()', 0, 0.25, 5, { Format: 'shortDate', FontSize: 8, ForeColor: S.muted })]),
    ...(kind === 'full' ? [box('txtPageNo', pageNo, RW - 5, 0.25, 5, { TextAlign: 'right', FontSize: 8, ForeColor: S.muted })] : [])]);
  const bar = (src, h = 1) => [k.ctl('rectangle', 'boxGroup', 0, 0.15, RW, h - 0.25, { BackColor: S.tint, BackStyle: 'normal', BorderStyle: 'transparent' }), box('txtGroup', src, 0.3, 0.25, 12, { FontSize: 11, FontWeight: 'bold', ForeColor: S.accent })];
  const sub0 = t('Sample data, last twelve months', 'Données d\'exemple, douze derniers mois');

  // Sales columns: date, customer, product, quantity, amount
  const colsNoRegion = [[t('Date', 'Date'), 0.3, 2.6], [t('Customer', 'Client'), 3.1, 5.6], [t('Product', 'Produit'), 8.9, 4.4], [t('Qty', 'Qté'), 13.4, 1.5, 'right'], [t('Amount', 'Montant'), 15.1, 3.6, 'right']];
  const rowNoRegion = [box('txtDate', F.saleDate, 0.3, 0.02, 2.6, { Format: 'shortDate' }), box('txtCompany', F.company, 3.1, 0.02, 5.6), box('txtProduct', F.product, 8.9, 0.02, 4.4, { ForeColor: S.muted }),
    box('txtQty', F.qty, 13.4, 0.02, 1.5, right), box('txtAmount', F.amount, 15.1, 0.02, 3.6, money)];

  // L1: a flat list (example) or grouped by region (solution)
  const flat = (name, desc) => report(name, desc, doc(query(Q.sales), [], [title(t('Sales', 'Ventes'), sub0),
    heads([[t('Region', 'Région'), 0.3, 2.4], [t('Date', 'Date'), 2.8, 2.5], [t('Customer', 'Client'), 5.4, 5.2], [t('Product', 'Produit'), 10.7, 3.6], [t('Qty', 'Qté'), 14.3, 1.3, 'right'], [t('Amount', 'Montant'), 16.2, 2.5, 'right']]),
    band('detail', 0.55, [box('txtRegion', F.region, 0.3, 0.02, 2.4, { FontWeight: 'bold' }), box('txtDate', F.saleDate, 2.8, 0.02, 2.5, { Format: 'shortDate' }), box('txtCompany', F.company, 5.4, 0.02, 5.2),
      box('txtProduct', F.product, 10.7, 0.02, 3.6, { ForeColor: S.muted }), box('txtQty', F.qty, 14.3, 0.02, 1.3, right), box('txtAmount', F.amount, 16.2, 0.02, 2.5, money)]),
    foot('full')], { OrderBy: F.saleDate }));
  const grouped = (name, desc) => report(name, desc, doc(query(Q.sales), [level(F.region, true, false, 'withFirstDetail')], [title(t('Sales by region', 'Ventes par région'), t('Grouped by region, sorted by customer then date', 'Regroupées par région, triées par client puis par date')),
    heads(colsNoRegion), band('groupHeader', 1, bar(F.region), {}, 0), band('detail', 0.55, rowNoRegion), foot('full')], { OrderBy: `${F.company}, ${F.saleDate}` }));

  // L2: group footer with count and total (the example has none)
  const byRegion = (name, desc, withTotals) => report(name, desc, doc(query(Q.sales), [level(F.region, true, withTotals, 'withFirstDetail')], [
    title(t('Sales by region', 'Ventes par région'), withTotals ? t('With a total per region and a grand total', 'Avec un total par région et un total général') : t('Grouped by region', 'Regroupées par région')),
    heads(colsNoRegion), band('groupHeader', 1, bar(F.region), {}, 0), band('detail', 0.55, rowNoRegion),
    ...(withTotals ? [band('groupFooter', 0.9, [rule('linRegion', 0.1), box('txtRegionLabel', t('="Total " & [Region]', '="Total " & [Région]'), 0.3, 0.25, 6, { FontWeight: 'bold', ForeColor: S.accent }),
      box('txtRegionCount', t('=Count(*) & " sales"', '=Count(*) & " ventes"'), 8.9, 0.25, 4.4, { ForeColor: S.muted }), box('txtRegionSum', `=Sum([${F.amount}])`, 15.1, 0.25, 3.6, { ...money, FontWeight: 'bold' })], {}, 0)] : []),
    foot('full'),
    ...(withTotals ? [band('reportFooter', 1.2, [k.ctl('rectangle', 'boxGrand', 0, 0.2, RW, 0.8, { BackColor: S.accent, BackStyle: 'normal', BorderStyle: 'transparent' }),
      k.ctl('label', 'lblGrand', 0.3, 0.33, 6, 0.5, { Caption: t('All regions', 'Toutes les régions'), ...f, FontSize: 10, FontWeight: 'bold', ForeColor: S.onAccent }),
      box('txtGrand', `=Sum([${F.amount}])`, 15.1, 0.33, 3.6, { ...money, FontWeight: 'bold', ForeColor: S.onAccent })])] : [])]));

  // L3: running sums (the example has none)
  const running = (name, desc, withSums) => report(name, desc, doc(query(Q.sales), [level(F.region, true, false, 'withFirstDetail')], [
    title(t('Sales by region', 'Ventes par région'), withSums ? t('With a row number and a running total per region', 'Avec un numéro de ligne et un cumul par région') : t('Sorted by date inside each region', 'Triées par date dans chaque région')),
    heads(withSums ? [[t('No.', 'N°'), 0.3, 1.2], [t('Date', 'Date'), 1.7, 2.5], [t('Customer', 'Client'), 4.4, 6], [t('Amount', 'Montant'), 10.6, 3.6, 'right'], [t('Running total', 'Cumul'), 14.6, 4.1, 'right']]
      : [[t('Date', 'Date'), 0.3, 2.5], [t('Customer', 'Client'), 3, 6], [t('Amount', 'Montant'), 9.2, 3.6, 'right']]),
    band('groupHeader', 1, bar(F.region), {}, 0),
    band('detail', 0.55, withSums
      ? [box('txtNo', '=1', 0.3, 0.02, 1.2, { RunningSum: 'overAll', ForeColor: S.muted }), box('txtDate', F.saleDate, 1.7, 0.02, 2.5, { Format: 'shortDate' }), box('txtCompany', F.company, 4.4, 0.02, 6),
        box('txtAmount', F.amount, 10.6, 0.02, 3.6, money), box('txtRunning', F.amount, 14.6, 0.02, 4.1, { ...money, RunningSum: 'overGroup', FontWeight: 'bold' })]
      : [box('txtDate', F.saleDate, 0.3, 0.02, 2.5, { Format: 'shortDate' }), box('txtCompany', F.company, 3, 0.02, 6), box('txtAmount', F.amount, 9.2, 0.02, 3.6, money)]),
    foot('full')], { OrderBy: F.saleDate }));

  // L4 / L5: the sales list (several pages) with no header and footer, then with a header and the date, then with page numbers
  const salesPages = (name, desc, subtitle, pageHeader, footer) => report(name, desc, doc(query(Q.sales), [], [title(t('Sales', 'Ventes'), subtitle),
    ...(pageHeader ? [heads(colsNoRegion)] : []), band('detail', 0.55, rowNoRegion), ...(footer ? [foot(footer)] : [])], { OrderBy: F.saleDate }));

  // L6: mailing labels, one column (example) or three across (solution)
  const labels = (name, desc, cols) => report(name, desc, doc(query(Q.customers), [], [
    band('detail', 3.4, [k.ctl('rectangle', 'boxLabel', 0.05, 0.1, 6, 3.1, { BackStyle: 'transparent', BorderStyle: 'dashed', BorderColor: S.panelBorder }),
      box('txtCompany', F.company, 0.3, 0.35, 5.6, { FontWeight: 'bold', FontSize: 10 }), box('txtContact', t('="Attn: " & [Contact]', '="À l\'attention de " & [Contact]'), 0.3, 0.95, 5.6),
      box('txtStreet', F.street, 0.3, 1.45, 5.6), box('txtCity', `=[${F.postal}] & " " & [${F.city}]`, 0.3, 1.95, 5.6), box('txtRegion', `=UCase([${F.region}])`, 0.3, 2.45, 5.6, { FontWeight: 'bold', ForeColor: S.accent })], { KeepTogether: true })],
    { OrderBy: F.company, ...(cols > 1 ? { columns: { count: cols, spacing: cm(0.4), across: true } } : {}) }));

  // L7: a customer list with its sales as a subreport (the example has none)
  const subreport = report(R.sub, t('Sales of a customer (subreport)', 'Ventes d\'un client (sous-état)'), doc(query(Q.customerSales), [], [
    band('reportHeader', 0.6, [lab('hDate', 0.3, 0.05, 2.6, t('Date', 'Date')), lab('hProduct', 3.1, 0.05, 6, t('Product', 'Produit')), lab('hQty', 9.4, 0.05, 1.8, t('Qty', 'Qté'), right), lab('hAmount', 11.4, 0.05, 3.2, t('Amount', 'Montant'), right)]),
    band('detail', 0.5, [box('txtDate', F.saleDate, 0.3, 0, 2.6, { Format: 'shortDate' }), box('txtProduct', F.product, 3.1, 0, 6), box('txtQty', F.qty, 9.4, 0, 1.8, right), box('txtAmount', F.amount, 11.4, 0, 3.2, money)])], { OrderBy: F.saleDate }));
  const withSub = (name, desc, hasSub) => report(name, desc, doc(query(Q.customers), [], [title(t('Customers and their sales', 'Clients et leurs ventes'), hasSub ? t('Each customer lists its sales', 'Chaque client liste ses ventes') : t('One block per customer', 'Un bloc par client')),
    band('detail', hasSub ? 2.4 : 1.5, [k.ctl('rectangle', 'boxCustomer', 0, 0.15, RW, 0.75, { BackColor: S.tint, BackStyle: 'normal', BorderStyle: 'transparent' }),
      box('txtCompany', F.company, 0.3, 0.27, 7, { FontSize: 11, FontWeight: 'bold', ForeColor: S.accent }), box('txtWhere', `=[${F.city}] & " (" & [${F.region}] & ")"`, 7.5, 0.3, 5.5, { ForeColor: S.muted }),
      box('txtContact', F.contact, 13.2, 0.3, 5.5, { ...right, ForeColor: S.muted }),
      ...(hasSub ? [k.ctl('subform', 'srpSales', 1, 1.05, 15, 1, { SourceObject: R.sub, LinkMasterFields: F.customerId, LinkChildFields: F.customerId, CanGrow: true, BorderStyle: 'transparent' })] : [])], { CanGrow: true, KeepTogether: true }),
    foot('full')], { OrderBy: F.company }));

  const reports = [
    flat(R.list, t('Every sale in one flat list', 'Toutes les ventes en une liste à plat')), grouped(sol(1), t('Solution of lesson 1: grouped by region', 'Solution de la leçon 1 : regroupé par région')),
    byRegion(R.region, t('Sales grouped by region, without totals', 'Ventes regroupées par région, sans totaux'), false), byRegion(sol(2), t('Solution of lesson 2: totals per region and a grand total', 'Solution de la leçon 2 : totaux par région et total général'), true),
    running(R.running, t('Sales by region without running sums', 'Ventes par région sans cumul'), false), running(sol(3), t('Solution of lesson 3: row numbers and running totals', 'Solution de la leçon 3 : numéros de ligne et cumuls'), true),
    salesPages(R.plain, t('Sales list without page header and footer', 'Liste des ventes sans en-tête ni pied de page'), t('No column headings, no footer', 'Sans titres de colonnes ni pied de page'), false, null),
    salesPages(sol(4), t('Solution of lesson 4: column headings on every page and the date in the footer', 'Solution de la leçon 4 : titres de colonnes sur chaque page et date en pied de page'), t('Column headings repeat on every page', 'Les titres de colonnes se répètent à chaque page'), true, 'date'),
    salesPages(R.printed, t('Sales list with a footer that has no page number', 'Liste des ventes avec un pied de page sans numéro'), t('The footer shows the date only', 'Le pied de page ne montre que la date'), true, 'date'),
    salesPages(sol(5), t('Solution of lesson 5: page numbers in the footer', 'Solution de la leçon 5 : numéros de page dans le pied de page'), t('The footer shows the date and "Page x of y"', 'Le pied de page montre la date et « Page x sur y »'), true, 'full'),
    labels(R.labels, t('Customer labels, one column', 'Étiquettes clients, une colonne'), 1), labels(sol(6), t('Solution of lesson 6: labels three across', 'Solution de la leçon 6 : étiquettes sur trois colonnes'), 3),
    subreport, withSub(R.customerSales, t('Customers without their sales', 'Clients sans leurs ventes'), false), withSub(sol(7), t('Solution of lesson 7: customers with a subreport of their sales', 'Solution de la leçon 7 : clients avec un sous-état de leurs ventes'), true),
    byRegion(R.byRegion, t('The finished sales report', 'L\'état des ventes terminé'), true)];

  // L8: a form that previews the report for one region (the solution)
  const close = t('Close', 'Fermer');
  const frm = sol(8), cbo = 'cboRegion';
  const previewForm = k.recordForm(frm, t('Solution of lesson 8: previews the sales report of one region', 'Solution de la leçon 8 : aperçu de l\'état des ventes d\'une région'), { source: null, width: 20, title: t('Sales report', 'État des ventes'),
    sub: t('Pick a region, then preview its report', 'Choisissez une région, puis affichez son état'), height: 3.2, close, props: { NavigationButtons: false, AllowAdditions: false },
    fields: [k.ctl('comboBox', cbo, 1.2, 1.4, 6, 0.7, { RowSourceType: 'tableQuery', RowSource: `SELECT [${F.region}] FROM [${T.regions}] ORDER BY [${F.region}]`, ColumnCount: 1, BoundColumn: 1, LimitToList: true, DefaultValue: `"${t('Central', 'Centre')}"`, ...k.box }, [k.label('lblRegion', 1.2, 0.8, 6, t('Region', 'Région'))]),
      k.button('btnPreview', 7.6, 1.35, 4.6, t('Preview this region', 'Aperçu de cette région'), run(act('OpenReport', { ReportName: R.byRegion, View: 'preview', WhereCondition: `[${F.region}] = [Forms]![${frm}]![${cbo}]` }))),
      k.button('btnAll', 12.6, 1.35, 4.6, t('Preview all regions', 'Aperçu de toutes les régions'), run(act('OpenReport', { ReportName: R.byRegion, View: 'preview' })), { secondary: true })] });

  // --- Lessons ---
  const lessons = [
    { title: t('Grouping and sorting', 'Regroupement et tri'), example: ex('report', R.list), solution: ex('report', sol(1)),
      explanation: t('A report prints records in the order of its sort. A group puts the records with the same value together under a heading: here the sales of one region. Add a group in the Group, Sort, and Total pane, then choose a group header. Sorting inside the groups is set by Order By.',
        'Un état imprime les enregistrements dans l\'ordre de son tri. Un regroupement rassemble sous un titre les enregistrements qui ont la même valeur : ici les ventes d\'une région. Ajoutez un regroupement dans le volet Regrouper, trier et total, puis choisissez un en-tête de groupe. Le tri dans les groupes se règle avec Tri par.'),
      exercise: t('The example lists every sale in one flat list. Group it by Region with a group header, and sort the sales inside each region by customer, then date.', 'L\'exemple liste toutes les ventes à plat. Regroupez-le par Région avec un en-tête de groupe, et triez les ventes de chaque région par client puis par date.') },
    { title: t('Group totals', 'Totaux de groupe'), example: ex('report', R.region), solution: ex('report', sol(2)),
      explanation: t('A group footer prints once at the end of each group. A text box there can add up the group: =Sum([Amount]) is the total of the region, =Count(*) counts its sales. The same expressions in the report footer give grand totals.',
        'Un pied de groupe s\'imprime une fois à la fin de chaque groupe. Une zone de texte y calcule sur le groupe : =Somme([Montant]) donne le total de la région, =Compte(*) compte ses ventes. Les mêmes expressions dans le pied d\'état donnent les totaux généraux.'),
      exercise: t('Give the Region group a footer with the number of sales and their total, and put a grand total in the report footer.', 'Donnez au groupe Région un pied avec le nombre de ventes et leur total, et placez un total général dans le pied d\'état.') },
    { title: t('Running sums', 'Cumuls'), example: ex('report', R.running), solution: ex('report', sol(3)),
      explanation: t('Running Sum, in the property sheet of a text box, makes it add up as the records print. Over Group restarts at each group; Over All never restarts. A text box with the value =1 and Over All simply numbers the rows.',
        'La propriété Cumul d\'une zone de texte la fait s\'additionner au fil de l\'impression. Sur groupe repart à zéro à chaque groupe ; Sur tout ne repart jamais. Une zone de texte de valeur =1 avec Sur tout numérote simplement les lignes.'),
      exercise: t('Add a text box on Amount with Running Sum = Over Group, and a text box =1 with Running Sum = Over All to number the rows.', 'Ajoutez une zone de texte sur Montant avec Cumul = Sur groupe, et une zone de texte =1 avec Cumul = Sur tout pour numéroter les lignes.') },
    { title: t('Page header and footer', 'En-tête et pied de page'), example: ex('report', R.plain), solution: ex('report', sol(4)),
      explanation: t('The Page Header prints at the top of every page: the place for column headings, which then repeat on each page. The Page Footer prints at the bottom: the date, a note. The Report Header and Footer print only once, at the start and the end.',
        'L\'en-tête de page s\'imprime en haut de chaque page : c\'est la place des titres de colonnes, qui se répètent ainsi à chaque page. Le pied de page s\'imprime en bas : la date, une note. L\'en-tête et le pied d\'état ne s\'impriment qu\'une fois, au début et à la fin.'),
      exercise: t('The sales list has no column headings and no footer. Add a Page Header with the column headings and a Page Footer with =Date().', 'La liste des ventes n\'a ni titres de colonnes ni pied de page. Ajoutez un en-tête de page avec les titres de colonnes et un pied de page avec =Date().') },
    { title: t('Page numbers', 'Numéros de page'), example: ex('report', R.printed), solution: ex('report', sol(5)),
      explanation: t('[Page] is the number of the current page and [Pages] the number of pages. In a text box of the Page Footer, ="Page " & [Page] & " of " & [Pages] prints "Page 2 of 7". They only have a value in the printed or previewed report.',
        '[Page] est le numéro de la page en cours et [Pages] le nombre de pages. Dans une zone de texte du pied de page, ="Page " & [Page] & " sur " & [Pages] imprime « Page 2 sur 7 ». Ils n\'ont de valeur que dans l\'état imprimé ou en aperçu.'),
      exercise: t('Add a text box to the Page Footer of the example, aligned right, showing "Page x of y".', 'Ajoutez à l\'exemple une zone de texte alignée à droite dans le pied de page, qui affiche « Page x sur y ».') },
    { title: t('Mailing labels', 'Étiquettes de publipostage'), example: ex('report', R.labels), solution: ex('report', sol(6)),
      explanation: t('A label sheet is a report whose Detail section is one label, printed in several columns. In Page Setup, on the Columns tab, set Number of columns and Column layout (Across, then down). Keep Together stops a label from being cut by a page break.',
        'Une planche d\'étiquettes est un état dont la section Détail est une étiquette, imprimée sur plusieurs colonnes. Dans Mise en page, onglet Colonnes, réglez Nombre de colonnes et Format des colonnes (Vers la droite, ensuite vers le bas). Garder ensemble empêche une étiquette d\'être coupée par un saut de page.'),
      exercise: t('The example prints one label per row. In Page Setup, on the Columns tab, set Number of columns to 3, Column layout to Across, then down, and Column spacing (cm) to 0.4.', 'L\'exemple imprime une étiquette par ligne. Dans Mise en page, onglet Colonnes, réglez Nombre de colonnes sur 3, Format des colonnes sur Vers la droite, ensuite vers le bas, et Espacement des colonnes (cm) sur 0,4.') },
    { title: t('Reports with a subreport', 'États avec sous-état'), example: ex('report', R.customerSales), solution: ex('report', sol(7)),
      explanation: t('A subreport is a report inside another one, linked on a key: here the sales of the customer being printed. Place a Subform/Subreport control in the Detail, choose the report, and set Link Master Fields and Link Child Fields to the customer number. Can Grow lets it take the room it needs.',
        'Un sous-état est un état placé dans un autre, relié sur une clé : ici les ventes du client en cours d\'impression. Placez un contrôle Sous-formulaire/Sous-état dans le Détail, choisissez l\'état, et réglez Champs pères et Champs fils sur le numéro du client. Auto extensible lui laisse la place dont il a besoin.'),
      exercise: t('The example prints one block per customer. Add the subreport ' + R.sub + ' to the Detail, linked on CustomerID, with Can Grow on.', 'L\'exemple imprime un bloc par client. Ajoutez au Détail le sous-état ' + R.sub + ', relié sur ClientID, avec Auto extensible activé.') },
    { title: t('Preview and PDF', 'Aperçu et export PDF'), example: ex('report', R.byRegion), solution: ex('form', frm),
      explanation: t('Print Preview shows the pages as they will print: zoom in and out, move from page to page. A macro opens a report in preview with OpenReport; its Where Condition limits the records. To keep the result, click PDF in the Print Preview tab (Data group).',
        'L\'aperçu avant impression montre les pages telles qu\'elles seront imprimées : zoom avant et arrière, passage d\'une page à l\'autre. Une macro ouvre un état en aperçu avec OuvrirÉtat ; sa Condition WHERE limite les enregistrements. Pour garder le résultat, cliquez sur PDF dans l\'onglet Aperçu avant impression (groupe Données).'),
      exercise: t('Open the example in Print Preview and click PDF to save it. Then build a form with a region combo box and a button that previews the report for that region.', 'Ouvrez l\'exemple en aperçu avant impression et cliquez sur PDF pour l\'enregistrer. Puis créez un formulaire avec une zone de liste déroulante de régions et un bouton qui affiche l\'état de cette région.') },
  ];

  const names = lessonNames(t);
  const texts = commonTexts(t, meta.title[lang], t('Sales by region: from a flat list to groups, totals, labels and PDF', 'Ventes par région : de la liste à plat aux groupes, totaux, étiquettes et PDF'));
  const tut = tutorial(k, names, texts, lessons);
  ops.push(...reports, previewForm, ...tut.ops, tut.home);
  const nav = [
    [t('Start here', 'Pour commencer'), [`form:${names.form}`, `table:${names.table}`]],
    [t('Examples', 'Exemples'), [R.list, R.region, R.running, R.plain, R.printed, R.labels, R.customerSales, R.byRegion].map((x) => `report:${x}`)],
    [t('Solutions', 'Solutions'), [...Array.from({ length: 7 }, (_, i) => `report:${sol(i + 1)}`), `form:${frm}`]],
    [t('Data', 'Données'), [T.regions, T.customers, T.sales].map((x) => `table:${x}`)],
    [t('Behind the scenes', 'Dans les coulisses'), [`report:${R.sub}`, ...Object.values(Q).map((x) => `query:${x}`), `query:${names.query}`, `macro:${names.macroExample}`, `macro:${names.macroSolution}`, `module:${names.module}`]],
  ];
  return { title: meta.title[lang], ops, startup: { appTitle: meta.title[lang], startupForm: names.form }, nav,
    relationsLayout: { [T.regions]: { x: 24, y: 24 }, [T.customers]: { x: 290, y: 24 }, [T.sales]: { x: 556, y: 24 } } };
}
