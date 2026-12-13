// M05 Expense reports (Encre): employees, expense reports and their lines with receipts; a status workflow in macros, mileage computed on entry, lines over the limit flagged.
import { auto, text, money, dbl, date, yes, table, query, today, DAY, run, act, iff, CATEGORIES, cardPng } from '../lib.mjs';
import { fk } from '../data/helpers.mjs';
import { start, cond, ctlName } from '../data/batch-m1.mjs';

export const meta = {
  id: 'm05', series: 'template', order: 5, style: 'encre', icon: 'Receipt',
  category: CATEGORIES.business,
  title: { en: 'Expense reports', fr: 'Notes de frais' },
  description: { en: 'Employees file expense reports made of dated lines with a receipt each. A manager submits, approves or rejects with one click, mileage is computed from the kilometers, and lines above the category limit are flagged in red.',
    fr: 'Les salariés déposent des notes de frais faites de lignes datées avec un justificatif chacune. Le responsable soumet, approuve ou refuse en un clic, les indemnités kilométriques se calculent à partir des kilomètres, et les lignes au-dessus du plafond de la catégorie sont signalées en rouge.' },
  tags: { en: ['expenses', 'receipts', 'approval', 'mileage', 'reimbursement'], fr: ['frais', 'justificatifs', 'validation', 'kilométrique', 'remboursement'] },
};

export function build(lang) {
  const c = start(lang, meta, 2105), { t, h, r } = c, { fld, combo, raw, shortDate } = h;
  const money0 = c.money0;
  const T = { emp: t('Employees', 'Salariés'), cat: t('Categories', 'Catégories'), rep: t('ExpenseReports', 'NotesDeFrais'), line: t('ExpenseLines', 'LignesDeFrais') };
  const ST = { draft: t('Draft', 'Brouillon'), sub: t('Submitted', 'Soumise'), app: t('Approved', 'Approuvée'), paid: t('Paid', 'Payée'), rej: t('Rejected', 'Refusée') };
  const F = { empId: t('EmployeeID', 'SalariéID'), emp: t('Employee', 'Salarié'), dept: t('Department', 'Service'), email: t('Email', 'Courriel'), catId: t('CategoryID', 'CatégorieID'), cat: t('Category', 'Catégorie'), limit: t('Limit', 'Plafond'),
    mileage: t('IsMileage', 'EstKilométrique'), rate: t('Rate', 'Taux'), repId: t('ReportID', 'NoteID'), title: t('Title', 'Objet'), repDate: t('ReportDate', 'DateNote'), status: t('Status', 'Statut'), appDate: t('ApprovedDate', 'DateApprobation'),
    lineId: t('LineID', 'LigneID'), lineDate: t('LineDate', 'DateLigne'), desc: t('Description', 'Libellé'), amount: t('Amount', 'Montant'), km: t(c.cur === '$' ? 'Miles' : 'Km', 'Km'), receipt: t('Receipt', 'Justificatif'),
    lines: t('Lines', 'Lignes'), total: t('Total', 'Total'), label: t('Label', 'Intitulé'), over: t('OverLimit', 'AuDessusPlafond') };
  const unit = t('mi', 'km');

  // ---- data ----
  const emps = [[t('Alice Morgan', 'Alice Martin'), t('Sales', 'Commercial')], [t('Ben Carter', 'Benoît Garnier'), t('Sales', 'Commercial')], [t('Chloe Reed', 'Chloé Rivière'), t('Operations', 'Exploitation')],
    [t('Daniel Brooks', 'Daniel Brun'), t('Marketing', 'Marketing')], [t('Emma Hayes', 'Emma Hamel'), t('Finance', 'Finance')], [t('Frank Dixon', 'Francis Dumont'), t('Operations', 'Exploitation')]];
  const RATE = c.cur === '$' ? 0.67 : 0.58;
  const cats = [[t('Meals', 'Repas'), 40, false], [t('Lodging', 'Hébergement'), 140, false], [t('Train and taxi', 'Train et taxi'), 100, false], [t('Fuel', 'Carburant'), 90, false], [t('Office supplies', 'Fournitures'), 80, false], [t('Mileage', 'Indemnités kilométriques'), 0, true]];
  const lineTpl = [[0, [t('Lunch with a client', 'Déjeuner client'), t('Team dinner', 'Dîner d\'équipe'), t('Working lunch', 'Déjeuner de travail')], 12, 38], [1, [t('Hotel, one night', 'Hôtel, une nuit'), t('Hotel, two nights', 'Hôtel, deux nuits')], 85, 135],
    [2, [t('Train ticket', 'Billet de train'), t('Taxi to the airport', 'Taxi vers l\'aéroport'), t('Airport shuttle', 'Navette aéroport')], 14, 95], [3, [t('Fuel, rental car', 'Carburant, voiture de location'), t('Fuel, company car', 'Carburant, voiture de service')], 35, 85],
    [4, [t('Printer paper and toner', 'Papier et toner'), t('Conference badges', 'Badges de conférence'), t('Notebooks', 'Carnets')], 8, 75], [5, [t('Visit to the Harbor site', 'Visite du site du Port'), t('Customer visit, north region', 'Visite client, région nord')], 0, 0]];
  const nowMs = today(), iso = (ago) => new Date(nowMs - ago * DAY).toISOString().slice(0, 10);
  const reports = [], lines = [];
  let rid = 0;
  for (let month = 7; month >= 0; month--) {
    emps.forEach((e, ei) => {
      if (month === 0 && ei % 2 === 1) return;
      rid++;
      const ago = month * 30 + r.between(2, 12) , age = ago;
      const status = month === 0 ? ST.draft : month === 1 ? (ei % 2 ? ST.sub : ST.app) : month === 2 ? (ei % 3 === 0 ? ST.sub : ST.app) : month === 3 ? (ei % 2 ? ST.app : ST.paid) : ST.paid;
      const finalStatus = rid % 17 === 0 && month > 0 ? ST.rej : status;
      reports.push({ [F.empId]: ei + 1, [F.title]: [t('Client visits', 'Visites clients'), t('Trade fair', 'Salon professionnel'), t('Site inspection', 'Inspection de site'), t('Team offsite', 'Séminaire d\'équipe'), t('Training trip', 'Formation')][(rid + ei) % 5] + ` ${iso(ago).slice(0, 7)}`,
        [F.repDate]: iso(ago), [F.status]: finalStatus, [F.appDate]: finalStatus === ST.paid || finalStatus === ST.app ? iso(Math.max(1, ago - 6)) : null });
      for (let n = r.between(3, 8); n > 0; n--) {
        const [ci, names, lo, hi] = lineTpl[r.between(0, lineTpl.length - 1)], kmv = ci === 5 ? r.between(25, 320) : null;
        const limit = cats[ci][1], amount = ci === 5 ? Math.round(kmv * RATE * 100) / 100 : r.chance(0.065) ? Math.round(limit * (1.1 + r.rand() * 0.4) * 100) / 100 : Math.round((lo + r.rand() * (hi - lo)) * 100) / 100;   // about 6 % of the lines are above their limit
        lines.push({ [F.repId]: rid, [F.catId]: ci + 1, [F.lineDate]: iso(ago + r.between(0, 5)), [F.desc]: names[r.between(0, names.length - 1)], [F.amount]: amount, [F.km]: kmv });
      }
    });
  }
  c.table(T.emp, t('The employees who file expense reports.', 'Les salariés qui déposent des notes de frais.'), [auto(F.empId), text(F.emp, 50, { required: true }), text(F.dept, 40), text(F.email, 60)],
    emps.map(([n, d]) => ({ [F.emp]: n, [F.dept]: d, [F.email]: n.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]+/g, '.') + '@example.com' })));
  c.table(T.cat, t('Expense categories with the limit per line; the mileage category carries the rate per unit.', 'Catégories de frais avec le plafond par ligne ; la catégorie kilométrique porte le taux par unité.'),
    [auto(F.catId), text(F.cat, 40, { required: true, indexed: 'yesNoDuplicates' }), money(F.limit, { format: 'Currency' }), yes(F.mileage), dbl(F.rate, { format: 'Fixed' })],
    cats.map(([n, l, m]) => ({ [F.cat]: n, [F.limit]: l, [F.mileage]: m, [F.rate]: m ? RATE : null })));
  c.table(T.rep, t('One expense report per trip or period, with its approval status.', 'Une note de frais par déplacement ou période, avec son statut d\'approbation.'),
    [auto(F.repId), fk(F.empId), text(F.title, 80, { required: true }), date(F.repDate, { required: true, indexed: 'yesDuplicates', defaultValue: 'Date()' }),
      text(F.status, 20, { required: true, defaultValue: `"${ST.draft}"`, validationRule: Object.values(ST).map((s) => `"${s}"`).join(' Or '), validationText: t('Pick a valid status.', 'Choisissez un statut valide.') }), date(F.appDate)], reports);
  c.table(T.line, t('The lines of a report, each with its receipt.', 'Les lignes d\'une note, chacune avec son justificatif.'),
    [auto(F.lineId), fk(F.repId), fk(F.catId), date(F.lineDate, { required: true }), text(F.desc, 80, { required: true }), money(F.amount, { required: true, format: 'Currency', validationRule: '>0', validationText: t('The amount must be above 0.', 'Le montant doit être supérieur à 0.') }), dbl(F.km, { format: 'Fixed' }), { name: F.receipt, type: 'attachment' }], lines);
  c.rel(T.emp, F.empId, T.rep, F.empId, 'EmployeesReports'); c.rel(T.rep, F.repId, T.line, F.repId, 'ReportsLines', { cascadeDelete: true }); c.rel(T.cat, F.catId, T.line, F.catId, 'CategoriesLines');

  // ---- queries ----
  const Q = { tot: t('qryReportTotals', 'qryTotauxNotes'), wait: t('qryWaitingApproval', 'qryÀApprouver'), lines: t('qryLines', 'qryLignes'), bycat: t('qryByCategory', 'qryParCatégorie'), over: t('qryOverLimit', 'qryAuDessusPlafond'), pivot: t('qryXtabEmployeeByStatus', 'qryAnalyseSalariéParStatut') };
  const e = (f) => `[${T.emp}].[${f}]`, rp = (f) => `[${T.rep}].[${f}]`, ln = (f) => `[${T.line}].[${f}]`, ct = (f) => `[${T.cat}].[${f}]`;
  const joinAll = `[${T.line}] INNER JOIN [${T.cat}] ON ${ln(F.catId)} = ${ct(F.catId)}`;
  const repJoin = `[${T.emp}] INNER JOIN ([${T.rep}] INNER JOIN [${T.line}] ON ${rp(F.repId)} = ${ln(F.repId)}) ON ${e(F.empId)} = ${rp(F.empId)}`;
  c.query(Q.tot, t('Each report with its employee, status, number of lines and total, the latest first.', 'Chaque note avec son salarié, son statut, son nombre de lignes et son total, la plus récente d\'abord.'),
    `SELECT ${rp(F.repId)}, ${e(F.emp)}, ${rp(F.title)}, ${rp(F.repDate)}, ${rp(F.status)}, Count(${ln(F.lineId)}) AS [${F.lines}], Sum(${ln(F.amount)}) AS [${F.total}] FROM ${repJoin} GROUP BY ${rp(F.repId)}, ${e(F.emp)}, ${rp(F.title)}, ${rp(F.repDate)}, ${rp(F.status)} ORDER BY ${rp(F.repDate)} DESC, ${rp(F.repId)} DESC`);
  c.query(Q.wait, t('The three oldest reports waiting for approval (the dashboard list).', 'Les trois plus anciennes notes qui attendent une approbation (la liste de l\'accueil).'),
    `SELECT TOP 3 ${e(F.emp)} & " - " & ${rp(F.title)} AS [${F.label}], ${c.fmt(`Sum(${ln(F.amount)})`, 2)} AS [${F.total}], ${rp(F.repDate)} FROM ${repJoin} WHERE ${rp(F.status)} = "${ST.sub}" GROUP BY ${e(F.emp)}, ${rp(F.title)}, ${rp(F.repDate)} ORDER BY ${rp(F.repDate)}, ${e(F.emp)}`);
  c.query(Q.lines, t('Every line with its report, employee and category; Over limit is True when the amount is above the category limit.', 'Chaque ligne avec sa note, son salarié et sa catégorie ; Au dessus plafond vaut Vrai quand le montant dépasse le plafond de la catégorie.'),
    `SELECT ${ln(F.lineId)}, ${ln(F.repId)}, ${e(F.emp)}, ${rp(F.title)}, ${rp(F.status)}, ${ln(F.lineDate)}, ${ct(F.cat)}, ${ln(F.desc)}, ${ln(F.amount)}, ${ln(F.km)}, IIf(${ct(F.limit)} > 0 And ${ln(F.amount)} > ${ct(F.limit)}, True, False) AS [${F.over}] FROM ${joinAll} INNER JOIN ([${T.emp}] INNER JOIN [${T.rep}] ON ${e(F.empId)} = ${rp(F.empId)}) ON ${ln(F.repId)} = ${rp(F.repId)} ORDER BY ${ln(F.lineDate)} DESC, ${ln(F.lineId)} DESC`);
  c.query(Q.bycat, t('Spending by category, the largest first.', 'Les dépenses par catégorie, la plus grosse d\'abord.'),
    `SELECT ${ct(F.cat)}, Count(${ln(F.lineId)}) AS [${F.lines}], Sum(${ln(F.amount)}) AS [${F.total}] FROM ${joinAll} GROUP BY ${ct(F.cat)} ORDER BY Sum(${ln(F.amount)}) DESC`);
  c.query(Q.over, t('Lines above their category limit, the latest first.', 'Lignes au-dessus du plafond de leur catégorie, les plus récentes d\'abord.'),
    `SELECT ${ln(F.lineId)}, ${e(F.emp)}, ${ln(F.lineDate)}, ${ct(F.cat)}, ${ln(F.desc)}, ${ln(F.amount)}, ${ct(F.limit)} FROM ${joinAll} INNER JOIN ([${T.emp}] INNER JOIN [${T.rep}] ON ${e(F.empId)} = ${rp(F.empId)}) ON ${ln(F.repId)} = ${rp(F.repId)} WHERE ${ct(F.limit)} > 0 AND ${ln(F.amount)} > ${ct(F.limit)} ORDER BY ${ln(F.lineDate)} DESC`);
  c.direct(Q.pivot, t('Each employee\'s expenses by report status.', 'Les frais de chaque salarié par statut de note.'),
    `TRANSFORM Sum(${ln(F.amount)}) SELECT ${e(F.emp)} FROM ${repJoin} GROUP BY ${e(F.emp)} PIVOT ${rp(F.status)}`);

  // ---- workflow macros on the report form ----
  const FM = { rep: t('frmExpenseReport', 'frmNoteDeFrais'), line: t('frmExpenseLine', 'frmLigneDeFrais'), list: t('frmReports', 'frmNotes'), over: t('frmOverLimit', 'frmAuDessusPlafond'), charts: t('frmExpenseCharts', 'frmGraphiquesFrais'), sub: t('subReportLines', 'sfrmLignesNote') };
  const statusCtl = ctlName('cbo', F.status), appCtl = ctlName('txt', F.appDate), title = meta.title[lang];
  const setCtl = (ctl, expr) => act('SetValue', { Item: `[Forms]![${FM.rep}]![${ctl}]`, Expression: expr });
  const move = (from, to, extra = [], done) => run(iff([{ cond: `[${statusCtl}] = "${from}"`, items: [setCtl(statusCtl, `"${to}"`), ...extra, act('SaveRecord'), act('MessageBox', { Message: done, Type: 'information', Title: title })] }],
    [act('MessageBox', { Message: t(`Only a ${from.toLowerCase()} report can do this.`, `Seule une note au statut ${from.toLowerCase()} peut faire cela.`), Type: 'warning', Title: title })]));
  const mileageMacro = run(iff([{ cond: `Nz([${ctlName('txt', F.km)}], 0) > 0`, items: [act('SetValue', { Item: `[Forms]![${FM.line}]![${ctlName('txt', F.amount)}]`, Expression: `Round([${ctlName('txt', F.km)}] * DLookup("${F.rate}", "${T.cat}", "${F.mileage} = True"), 2)` })] }]));

  // ---- forms ----
  const red = '#b42318', num = { TextAlign: 'right', Format: 'currency' };
  const statusColors = cond({ op: 'expression', a: `[${F.status}]="${ST.rej}"`, ...c.S.alert }, { op: 'expression', a: `[${F.status}]="${ST.sub}"`, ...c.S.warn });
  c.sub(FM.sub, t('The lines of a report', 'Les lignes d\'une note'), query(Q.lines), [[t('Date', 'Date'), F.lineDate, 2.4, { Format: 'shortDate' }], [t('Category', 'Catégorie'), F.cat, 4, {}], [t('Description', 'Libellé'), F.desc, 5.4, {}],
    [t('Amount', 'Montant'), F.amount, 2.6, { ...num, FormatConditions: cond({ op: 'expression', a: `[${F.over}]=True`, ...c.S.alert }) }]], { OrderBy: `${F.lineDate}` });
  c.entry(FM.rep, t('An expense report with its lines and the approval buttons', 'Une note de frais avec ses lignes et les boutons d\'approbation'), table(T.rep), t('Expense report', 'Note de frais'), t('Use the buttons to submit, approve, reject or reopen; a line in red is above its limit', 'Utilisez les boutons pour soumettre, approuver, refuser ou rouvrir ; une ligne en rouge dépasse son plafond'), [
    combo(F.empId, t('Employee', 'Salarié'), 7, `SELECT [${F.empId}], [${F.emp}] FROM [${T.emp}] ORDER BY [${F.emp}]`, '0;5000'), fld(F.title, t('Title', 'Objet'), 9), fld(F.repDate, t('Date', 'Date'), 3.6, { props: shortDate }),
    combo(F.status, t('Status', 'Statut'), 4, Object.values(ST).join(';'), '3600', { RowSourceType: 'valueList', ColumnCount: 1, BoundColumn: 1, Locked: true, TabStop: false }), fld(F.appDate, t('Approved on', 'Approuvée le'), 3.6, { props: shortDate }),
    fld(`=DSum("${F.amount}","${T.line}","${F.repId}=" & [${F.repId}])`, t('Total', 'Total'), 3.6, { name: 'txtTotal', props: { ...num, Locked: true, TabStop: false, FontWeight: 'bold' } }),
    raw(4, 1.3, (x, y) => c.k.button('btnSubmit', x, y + 0.2, 3.8, t('Submit', 'Soumettre'), move(ST.draft, ST.sub, [], t('The report is submitted.', 'La note est soumise.')))),
    raw(4, 1.3, (x, y) => c.k.button('btnApprove', x, y + 0.2, 3.8, t('Approve', 'Approuver'), move(ST.sub, ST.app, [setCtl(appCtl, 'Date()')], t('The report is approved.', 'La note est approuvée.')))),
    raw(4, 1.3, (x, y) => c.k.button('btnReject', x, y + 0.2, 3.8, t('Reject', 'Refuser'), move(ST.sub, ST.rej, [], t('The report is rejected.', 'La note est refusée.')), { secondary: true })),
    raw(4, 1.3, (x, y) => c.k.button('btnReopen', x, y + 0.2, 3.8, t('Reopen', 'Rouvrir'), move(ST.rej, ST.draft, [], t('The report is back to draft.', 'La note est repassée en brouillon.')), { secondary: true })),
    raw(4, 1.3, (x, y) => c.k.button('btnPay', x, y + 0.2, 3.8, t('Mark paid', 'Marquer payée'), move(ST.app, ST.paid, [], t('The report is marked as paid.', 'La note est marquée payée.')), { secondary: true }))],
  (top) => ({ controls: [h.kick('lblSubHead', top + 0.2, t('Lines', 'Lignes')), h.sub('subLines', 1.2, top + 0.9, 17.8, 5.8, FM.sub, F.repId)], height: 7.4 }));
  c.entry(FM.line, t('Enter an expense line with its receipt', 'Saisir une ligne de frais avec son justificatif'), table(T.line), t('Expense line', 'Ligne de frais'), t(`Attach a photo or PDF of the receipt; for mileage, enter the ${unit === 'mi' ? 'miles' : 'kilometers'} and the amount is computed`, 'Joignez la photo ou le PDF du justificatif ; pour les indemnités kilométriques, saisissez les kilomètres et le montant est calculé'), [
    combo(F.repId, t('Report', 'Note'), 9, `SELECT [${T.rep}].[${F.repId}], [${F.emp}] & " - " & [${F.title}] FROM [${T.emp}] INNER JOIN [${T.rep}] ON [${T.emp}].[${F.empId}] = [${T.rep}].[${F.empId}] ORDER BY [${F.repDate}] DESC`, '0;7000'),
    combo(F.catId, t('Category', 'Catégorie'), 6, `SELECT [${F.catId}], [${F.cat}] FROM [${T.cat}] ORDER BY [${F.cat}]`, '0;4500'), fld(F.lineDate, t('Date', 'Date'), 3.8, { props: shortDate }), fld(F.desc, t('Description', 'Libellé'), 11),
    fld(F.km, t(c.cur === '$' ? 'Miles' : 'Kilometers', 'Kilomètres'), 3.8, { props: { AfterUpdate: mileageMacro } }), fld(F.amount, t('Amount', 'Montant'), 4, { props: num }),
    fld(F.receipt, t('Receipt', 'Justificatif'), 8, { kind: 'attachment', height: 3.2 })]);
  c.list(FM.list, t('Every expense report', 'Toutes les notes de frais'), query(Q.tot), t('Expense reports', 'Notes de frais'), t('Latest first; submitted in amber, rejected in red', 'Les plus récentes d\'abord ; soumises en ambre, refusées en rouge'), [
    [t('Employee', 'Salarié'), F.emp, 4.2, { FontWeight: 'bold' }], [t('Title', 'Objet'), F.title, 5.8], [t('Date', 'Date'), F.repDate, 2.4, { Format: 'shortDate' }], [t('Status', 'Statut'), F.status, 2.6, { FormatConditions: statusColors }], [t('Lines', 'Lignes'), F.lines, 1.4, { TextAlign: 'right' }], [t('Total', 'Total'), F.total, 2.8, num]],
    { totals: [[t('Total', 'Total'), `=DSum("${F.total}","${Q.tot}")`, 12.5, 4.6, { Format: 'currency', TextAlign: 'right' }]], props: { OrderBy: `${F.repDate} DESC` } });
  c.list(FM.over, t('Lines above their category limit', 'Lignes au-dessus du plafond de leur catégorie'), query(Q.over), t('Over the limit', 'Au-dessus du plafond'), t('Check these before approving', 'À vérifier avant d\'approuver'), [
    [t('Date', 'Date'), F.lineDate, 2.4, { Format: 'shortDate' }], [t('Employee', 'Salarié'), F.emp, 3.8, { FontWeight: 'bold' }], [t('Category', 'Catégorie'), F.cat, 3.6], [t('Description', 'Libellé'), F.desc, 5], [t('Amount', 'Montant'), F.amount, 2.6, { ...num, ForeColor: red, FontWeight: 'bold' }], [t('Limit', 'Plafond'), F.limit, 2.4, num]]);
  c.page(FM.charts, t('Spending by category and by month', 'Dépenses par catégorie et par mois'), t('Charts', 'Graphiques'), t('Where the money goes, and how it moves month after month', 'Où va l\'argent, et son évolution de mois en mois'), [
    c.chart('chtCategory', 0.6, 0.3, 11.2, 8.2, { type: 'doughnut', source: query(Q.bycat), axis: F.cat, values: [F.total], names: [t('Total', 'Total')], title: t('By category', 'Par catégorie') }),
    c.chart('chtMonth', 12.2, 0.3, 11.2, 8.2, { type: 'columnClustered', source: table(T.line), axis: F.lineDate, group: 'month', values: [F.amount], names: [t('Amount', 'Montant')], title: t('By month', 'Par mois') })], 9);

  // ---- reports ----
  c.report({ name: t('rptReportDetail', 'rptDétailNotes'), description: t('The lines of every report with a total per report', 'Les lignes de chaque note avec un total par note'), source: Q.lines, title: t('Expense report detail', 'Détail des notes de frais'), sub: t('One block per report with its lines and total', 'Un bloc par note avec ses lignes et son total'), group: { field: F.repId, expr: `=[${F.emp}] & " - " & [${F.title}]` },
    cols: [[t('Date', 'Date'), F.lineDate, 2.4, { Format: 'shortDate' }], [t('Category', 'Catégorie'), F.cat, 4.6], [t('Description', 'Libellé'), F.desc, 7], [t('Amount', 'Montant'), F.amount, 3, { ...num, sum: true }]], order: `${F.repId}, ${F.lineDate}`, grand: t('All reports', 'Toutes les notes') });
  c.report({ name: t('rptByCategory', 'rptParCatégorie'), description: t('Spending by category and employee', 'Les dépenses par catégorie et par salarié'), source: Q.lines, title: t('Spending by category', 'Dépenses par catégorie'), sub: t('Each category with its lines and a total', 'Chaque catégorie avec ses lignes et un total'), group: { field: F.cat },
    cols: [[t('Date', 'Date'), F.lineDate, 2.4, { Format: 'shortDate' }], [t('Employee', 'Salarié'), F.emp, 4, {}], [t('Description', 'Libellé'), F.desc, 7, {}], [t('Amount', 'Montant'), F.amount, 3.2, { ...num, sum: true }]], order: `${F.cat}, ${F.lineDate}` });

  // ---- dashboard ----
  c.dash({ name: t('frmHome', 'frmAccueil'), appTitle: t('Expense reports', 'Notes de frais'), sub: `=DCount("*","${T.rep}") & " ${t('reports · oldest waiting for approval below', 'notes · les plus anciennes à approuver ci-dessous')}"`,
    nav: [[t('Overview', 'Vue d\'ensemble'), run(act('Beep'))], [t('Reports', 'Notes'), c.open(FM.list)], [t('Report form', 'Fiche note'), c.open(FM.rep)], [t('New line', 'Nouvelle ligne'), c.open(FM.line)], [t('Over limit', 'Au-dessus du plafond'), c.open(FM.over)],
      [t('Charts', 'Graphiques'), c.open(FM.charts)], [t('Detail report', 'État détaillé'), c.openRpt(t('rptReportDetail', 'rptDétailNotes'))], [t('By category', 'Par catégorie'), c.openRpt(t('rptByCategory', 'rptParCatégorie'))]],
    kpis: [[t('To approve', 'À approuver'), `=DCount("*","${T.rep}","${F.status}='${ST.sub}'")`], [t('Waiting', 'En attente'), money0(`DSum("${F.total}","${Q.tot}","${F.status}='${ST.sub}'")`)], [t('Over limit', 'Hors plafond'), `=DCount("*","${Q.over}")`]],
    list: { source: Q.wait, name: F.label, qty: F.total, unit: '', qtyWidth: 110 },
    buttons: [[t('Reports', 'Notes'), c.open(FM.list)], [t('New line', 'Nouvelle ligne'), run(act('OpenForm', { FormName: FM.line, DataMode: 'add' }))]] });
  // a receipt image on about one line in twenty, the first included
  const attachments = lines.map((l, i) => [l, i + 1]).filter(([, id]) => (id - 1) % 20 === 0).map(([l, id]) => ({ table: T.line, keyField: F.lineId, key: id, field: F.receipt,
    files: [{ name: `receipt-${String(id).padStart(3, '0')}.png`, bytes: cardPng({ text: (l[F.desc]).split(/[^A-Za-zÀ-ÿ0-9]+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase(), size: 192, bg: c.S.accent, fg: c.S.onAccent }) }] }));
  return c.finish({ attachments, allowEmpty: [Q.over], relationsLayout: { [T.emp]: { x: 30, y: 30 }, [T.rep]: { x: 300, y: 30 }, [T.line]: { x: 300, y: 220 }, [T.cat]: { x: 30, y: 220 } } });
}
