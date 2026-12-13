// M06 Subscriptions and recurring bills (Dragée): services with a billing cycle, their payments, renewals in the next 30 days and the yearly cost per category.
import { auto, text, money, date, yes, memo, table, query, today, DAY, run, act, iff, CATEGORIES } from '../lib.mjs';
import { fk } from '../data/helpers.mjs';
import { start, cond, ctlName } from '../data/batch-m1.mjs';

export const meta = {
  id: 'm06', series: 'template', order: 6, style: 'dragee', icon: 'Repeat',
  category: CATEGORIES.personalFinance,
  title: { en: 'Subscriptions and recurring bills', fr: 'Abonnements et factures récurrentes' },
  description: { en: 'List every subscription and recurring bill with its cost and billing cycle, see what renews in the next 30 days, what each category costs per year, and record each payment with one click.',
    fr: 'Listez chaque abonnement et chaque facture récurrente avec son coût et sa périodicité, voyez ce qui se renouvelle dans les 30 jours, ce que coûte chaque catégorie par an, et enregistrez chaque paiement en un clic.' },
  tags: { en: ['subscriptions', 'bills', 'renewals', 'recurring', 'budget'], fr: ['abonnements', 'factures', 'renouvellements', 'récurrent', 'budget'] },
};

export function build(lang) {
  const c = start(lang, meta, 2106), { t, h, r } = c, { fld, combo, chk, raw, shortDate } = h;
  const money0 = c.money0;
  const T = { svc: t('Services', 'Services'), cat: t('Categories', 'Catégories'), pay: t('Payments', 'Paiements') };
  const CY = { m: t('Monthly', 'Mensuel'), q: t('Quarterly', 'Trimestriel'), y: t('Yearly', 'Annuel') };
  const F = { svcId: t('ServiceID', 'ServiceID'), svc: t('Service', 'Service'), provider: t('Provider', 'Prestataire'), catId: t('CategoryID', 'CatégorieID'), cat: t('Category', 'Catégorie'), cost: t('Cost', 'Coût'), cycle: t('Cycle', 'Périodicité'),
    next: t('NextRenewal', 'ProchainRenouvellement'), auto: t('AutoRenew', 'Reconduction'), active: t('Active', 'Actif'), notes: t('Notes', 'Remarques'), payId: t('PaymentID', 'PaiementID'), payDate: t('PayDate', 'DatePaiement'), amount: t('Amount', 'Montant'),
    yearly: t('YearlyCost', 'CoûtAnnuel'), monthly: t('MonthlyEquivalent', 'ÉquivalentMensuel'), count: t('Services', 'Nombre'), paid: t('PaidLast12', 'Payé12Mois'), days: t('DaysLeft', 'JoursRestants') };

  // ---- data ----
  const cats = [t('Streaming', 'Vidéo et musique'), t('Software', 'Logiciels'), t('Cloud', 'Cloud'), t('Utilities', 'Énergie et télécom'), t('Insurance', 'Assurances'), t('Fitness', 'Sport'), t('News', 'Presse'), t('Other', 'Divers')];
  const sv = [
    ['FluxTV', 'FluxTV', 0, 11.99, 'm'], ['Musica Plus', 'Musica Plus', 0, 10.99, 'm'], ['Cinebox', 'Cinebox', 0, 8.99, 'm'], ['PhotoDesk', 'PhotoDesk', 1, 19.99, 'm'], ['CloudNotes', 'CloudNotes', 1, 4.99, 'm'], ['SecureVault', 'SecureVault', 1, 39.99, 'y'],
    ['StoreBox', 'StoreBox', 2, 119.99, 'y'], ['MailBox Pro', 'MailBox Pro', 2, 49, 'y'], [t('Electricity', 'Électricité'), t('Northern Power', 'Énergie du Nord'), 3, 78, 'm'], [t('Internet', 'Internet'), t('FiberNet', 'FibreNet'), 3, 49.9, 'm'],
    [t('Mobile phone', 'Forfait mobile'), t('TeleVert', 'TéléVert'), 3, 19.99, 'm'], [t('Water', 'Eau'), t('Harbor Waterworks', 'Régie des Eaux du Port'), 3, 62, 'q'], [t('Home insurance', 'Assurance habitation'), t('Maple Mutual', 'Mutuelle Érable'), 4, 412, 'y'],
    [t('Car insurance', 'Assurance auto'), t('Maple Mutual', 'Mutuelle Érable'), 4, 640, 'y'], [t('Health top-up', 'Complémentaire santé'), t('Harbor Health Mutual', 'Mutuelle Santé du Port'), 4, 38.5, 'm'], [t('Gym membership', 'Salle de sport'), t('Fit Harbor', 'Forme Port'), 5, 34.9, 'm'],
    [t('Yoga studio', 'Studio de yoga'), t('Calm Studio', 'Studio Sérénité'), 5, 99, 'q'], [t('Daily newspaper', 'Quotidien'), t('Morning Ledger', 'La Gazette du Port'), 6, 14.99, 'm'], [t('Magazine club', 'Club magazine'), t('Reader Club', 'Club Lecteurs'), 6, 59, 'y'],
    [t('Garden club', 'Club de jardinage'), t('Green Thumbs', 'Pouces Verts'), 7, 25, 'y'], [t('Monthly donation', 'Don mensuel'), t('Harbor Food Bank', 'Banque Alimentaire du Port'), 7, 15, 'm']];
  const step = { m: 1, q: 3, y: 12 };
  const nowMs = today(), todayIso = new Date(nowMs).toISOString().slice(0, 10);
  const addMonths = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'), day = d.getUTCDate(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n); d.setUTCDate(Math.min(day, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate())); return d.toISOString().slice(0, 10); };
  const services = [], payments = [];
  sv.forEach(([name, provider, ci, cost, cy], i) => {
    const span = cy === 'm' ? 30 : cy === 'q' ? 90 : 365, off = i % 4 === 0 ? r.between(1, 25) : r.between(1, span);
    const next = new Date(nowMs + off * DAY).toISOString().slice(0, 10);
    services.push({ [F.svc]: name, [F.provider]: provider, [F.catId]: ci + 1, [F.cost]: cost, [F.cycle]: CY[cy], [F.next]: next, [F.auto]: i % 5 !== 3, [F.active]: i !== 17 });
    for (let k = 1; k <= 14; k++) {
      const d = addMonths(next, -step[cy] * k);
      if (d < new Date(nowMs - 400 * DAY).toISOString().slice(0, 10) || d > todayIso) continue;
      const old = k > 7 && i % 3 === 0, varying = ci === 3 && cy === 'm';
      payments.push({ [F.svcId]: i + 1, [F.payDate]: d, [F.amount]: Math.round((cost * (old ? 0.93 : 1) * (varying ? 0.85 + r.rand() * 0.3 : 1)) * 100) / 100 });
    }
  });
  payments.sort((a, b) => (a[F.payDate] < b[F.payDate] ? -1 : 1));
  c.table(T.cat, t('Kinds of subscriptions and bills.', 'Types d\'abonnements et de factures.'), [auto(F.catId), text(F.cat, 40, { required: true, indexed: 'yesNoDuplicates' })], cats.map((n) => ({ [F.cat]: n })));
  c.table(T.svc, t('Each subscription or recurring bill with its cost and billing cycle.', 'Chaque abonnement ou facture récurrente avec son coût et sa périodicité.'),
    [auto(F.svcId), text(F.svc, 60, { required: true, indexed: 'yesDuplicates' }), text(F.provider, 60), fk(F.catId), money(F.cost, { required: true, format: 'Currency', validationRule: '>0', validationText: t('The cost must be above 0.', 'Le coût doit être supérieur à 0.') }),
      text(F.cycle, 20, { required: true, defaultValue: `"${CY.m}"`, validationRule: Object.values(CY).map((x) => `"${x}"`).join(' Or '), validationText: t('Pick Monthly, Quarterly or Yearly.', 'Choisissez Mensuel, Trimestriel ou Annuel.') }), date(F.next, { required: true, indexed: 'yesDuplicates' }), yes(F.auto), yes(F.active, { defaultValue: 'True' }), memo(F.notes)], services);
  c.table(T.pay, t('The payments made for each service.', 'Les paiements effectués pour chaque service.'), [auto(F.payId), fk(F.svcId), date(F.payDate, { required: true, indexed: 'yesDuplicates' }), money(F.amount, { required: true, format: 'Currency' })], payments);
  c.rel(T.cat, F.catId, T.svc, F.catId, 'CategoriesServices'); c.rel(T.svc, F.svcId, T.pay, F.svcId, 'ServicesPayments', { cascadeDelete: true });

  // ---- queries ----
  const Q = { svc: t('qryServices', 'qryServices'), soon: t('qryRenewalsIn30Days', 'qryRenouvellements30Jours'), next: t('qryNextRenewals', 'qryProchainsRenouvellements'), cat: t('qryYearlyByCategory', 'qryCoûtAnnuelParCatégorie'), log: t('qryPaymentLog', 'qryJournalPaiements'), pivot: t('qryXtabPaymentsByMonth', 'qryAnalysePaiementsParMois') };
  const s = (f) => `[${T.svc}].[${f}]`, ct = (f) => `[${T.cat}].[${f}]`, p = (f) => `[${T.pay}].[${f}]`;
  const factor = `IIf(${s(F.cycle)} = "${CY.m}", 12, IIf(${s(F.cycle)} = "${CY.q}", 4, 1))`;
  const svcCat = `[${T.cat}] INNER JOIN [${T.svc}] ON ${ct(F.catId)} = ${s(F.catId)}`;
  c.query(Q.svc, t('Every service with its category, yearly cost and monthly equivalent, the most expensive first.', 'Chaque service avec sa catégorie, son coût annuel et son équivalent mensuel, le plus cher d\'abord.'),
    `SELECT ${s(F.svcId)}, ${s(F.svc)}, ${s(F.provider)}, ${ct(F.cat)}, ${s(F.cost)}, ${s(F.cycle)}, ${s(F.next)}, ${s(F.auto)}, ${s(F.active)}, Round(${s(F.cost)} * ${factor}, 2) AS [${F.yearly}], Round(${s(F.cost)} * ${factor} / 12, 2) AS [${F.monthly}] FROM ${svcCat} ORDER BY ${s(F.cost)} * ${factor} DESC`);
  c.query(Q.soon, t('Active services that renew within 30 days, the soonest first.', 'Services actifs qui se renouvellent dans les 30 jours, le plus proche d\'abord.'),
    `SELECT ${s(F.svcId)}, ${s(F.svc)}, ${ct(F.cat)}, ${s(F.cost)}, ${s(F.cycle)}, ${s(F.next)}, ${s(F.next)} - Date() AS [${F.days}] FROM ${svcCat} WHERE ${s(F.active)} = True AND ${s(F.next)} >= Date() AND ${s(F.next)} <= Date() + 30 ORDER BY ${s(F.next)}`);
  c.query(Q.next, t('The three active services that renew first (the dashboard list).', 'Les trois services actifs qui se renouvellent en premier, avec la date et le coût en texte (la liste de l\'accueil).'),
    `SELECT TOP 3 ${s(F.svc)}, Format(${s(F.next)}, "Short Date") & " · " & ${c.fmt(s(F.cost), 2)} AS [${F.cost}], ${s(F.next)} FROM [${T.svc}] WHERE ${s(F.active)} = True AND ${s(F.next)} >= Date() ORDER BY ${s(F.next)}, ${s(F.svc)}`);
  c.query(Q.cat, t('The yearly cost of the active services by category, the largest first.', 'Le coût annuel des services actifs par catégorie, le plus gros d\'abord.'),
    `SELECT ${ct(F.cat)}, Count(${s(F.svcId)}) AS [${F.count}], Round(Sum(${s(F.cost)} * ${factor}), 2) AS [${F.yearly}] FROM ${svcCat} WHERE ${s(F.active)} = True GROUP BY ${ct(F.cat)} ORDER BY Sum(${s(F.cost)} * ${factor}) DESC`);
  c.query(Q.log, t('Every payment with the service and category, latest first.', 'Chaque paiement avec le service et la catégorie, le plus récent d\'abord.'),
    `SELECT ${p(F.payId)}, ${p(F.payDate)}, ${s(F.svc)}, ${ct(F.cat)}, ${p(F.amount)} FROM ${svcCat} INNER JOIN [${T.pay}] ON ${s(F.svcId)} = ${p(F.svcId)} ORDER BY ${p(F.payDate)} DESC, ${p(F.payId)} DESC`);
  c.direct(Q.pivot, t('What each category paid, month by month.', 'Ce que chaque catégorie a payé, mois par mois.'),
    `TRANSFORM Sum(${p(F.amount)}) SELECT ${ct(F.cat)} FROM ${svcCat} INNER JOIN [${T.pay}] ON ${s(F.svcId)} = ${p(F.svcId)} GROUP BY ${ct(F.cat)} PIVOT Format(${p(F.payDate)}, "yyyy-mm")`);

  // ---- forms ----
  const FM = { svc: t('frmService', 'frmService'), pay: t('frmPayment', 'frmPaiement'), list: t('frmServices', 'frmServices'), soon: t('frmRenewals', 'frmRenouvellements'), charts: t('frmCostCharts', 'frmGraphiquesCoûts'), sub: t('subServicePayments', 'sfrmPaiementsService') };
  const red = '#b42318', amber = '#8a5a00', num = { TextAlign: 'right', Format: 'currency' };
  const svcId = ctlName('txt', F.svcId), nextCtl = ctlName('txt', F.next), cycleCtl = ctlName('cbo', F.cycle), costCtl = ctlName('txt', F.cost);
  const renew = run(
    act('OnError', { GoTo: 'next' }),
    act('SetWarnings', { WarningsOn: 'no' }),
    act('RunSQL', { SQLStatement: `INSERT INTO [${T.pay}] ([${F.svcId}], [${F.payDate}], [${F.amount}]) SELECT [${F.svcId}], Date(), [${F.cost}] FROM [${T.svc}] WHERE [${F.svcId}] = [Forms]![${FM.svc}]![${svcId}]` }),
    act('SetValue', { Item: `[Forms]![${FM.svc}]![${nextCtl}]`, Expression: `DateAdd("m", IIf([${cycleCtl}] = "${CY.m}", 1, IIf([${cycleCtl}] = "${CY.q}", 3, 12)), [${nextCtl}])` }),
    act('SetWarnings', { WarningsOn: 'yes' }),   // runs after an error too: OnError next goes on
    iff([{ cond: '[MacroError]![Number] = 0', items: [act('SaveRecord'), act('MessageBox', { Message: t('The payment is recorded, dated today, and the renewal date moved on.', 'Le paiement est enregistré à la date du jour et la date de renouvellement avancée.'), Type: 'information', Title: meta.title[lang] })] }],
      [act('MessageBox', { Message: t('The payment could not be recorded.', 'Le paiement n\'a pas pu être enregistré.'), Type: 'warning', Title: meta.title[lang] })]));
  c.sub(FM.sub, t('The payments of a service', 'Les paiements d\'un service'), table(T.pay), [[t('Date', 'Date'), F.payDate, 3, { Format: 'shortDate' }], [t('Amount', 'Montant'), F.amount, 3.4, num]], { OrderBy: `${F.payDate} DESC` });
  c.entry(FM.svc, t('A subscription or bill with its payments', 'Un abonnement ou une facture avec ses paiements'), table(T.svc), t('Service', 'Service'), t('Record payment needs Enable Content: it adds the payment and moves the renewal date on', 'Enregistrer le paiement demande Activer le contenu : il ajoute le paiement et avance la date de renouvellement'), [
    fld(F.svcId, t('No.', 'N°'), 2, { props: { Locked: true, TabStop: false } }), fld(F.svc, t('Service', 'Service'), 7), fld(F.provider, t('Provider', 'Prestataire'), 7), combo(F.catId, t('Category', 'Catégorie'), 5, `SELECT [${F.catId}], [${F.cat}] FROM [${T.cat}] ORDER BY [${F.cat}]`, '0;3800'),
    fld(F.cost, t('Cost', 'Coût'), 3.4, { props: num }), combo(F.cycle, t('Cycle', 'Périodicité'), 4, Object.values(CY).join(';'), '3600', { RowSourceType: 'valueList', ColumnCount: 1, BoundColumn: 1 }), fld(F.next, t('Next renewal', 'Prochain renouvellement'), 4, { props: shortDate }),
    chk(F.auto, t('Auto-renews', 'Reconduction auto'), 4), chk(F.active, t('Active', 'Actif'), 3), raw(6, 1.3, (x, y) => c.k.button('btnRenew', x, y + 0.2, 5.6, t('Record payment', 'Enregistrer le paiement'), renew))],
  (top) => ({ controls: [h.kick('lblSubHead', top + 0.2, t('Payments', 'Paiements')), h.sub('subPayments', 1.2, top + 0.9, 9, 5.6, FM.sub, F.svcId)], height: 7.2 }));
  c.entry(FM.pay, t('Enter a payment', 'Saisir un paiement'), table(T.pay), t('Payment', 'Paiement'), t('Pick the service, the date and the amount', 'Choisissez le service, la date et le montant'), [
    combo(F.svcId, t('Service', 'Service'), 9, `SELECT [${F.svcId}], [${F.svc}] FROM [${T.svc}] ORDER BY [${F.svc}]`, '0;7000'), fld(F.payDate, t('Date', 'Date'), 4, { props: shortDate }), fld(F.amount, t('Amount', 'Montant'), 4, { props: num })]);
  c.list(FM.list, t('Every subscription and bill', 'Tous les abonnements et factures'), query(Q.svc), t('Services', 'Services'), t('The most expensive per year first; inactive ones in grey', 'Les plus chers par an d\'abord ; les inactifs en gris'), [
    [t('Service', 'Service'), F.svc, 4.6, { FontWeight: 'bold', FormatConditions: cond({ op: 'expression', a: `[${F.active}]=False`, fore: '#8a8a8a' }) }], [t('Category', 'Catégorie'), F.cat, 3.6], [t('Cost', 'Coût'), F.cost, 2.4, num], [t('Cycle', 'Périodicité'), F.cycle, 2.4], [t('Per year', 'Par an'), F.yearly, 2.8, { ...num, FontWeight: 'bold' }], [t('Renews', 'Renouvelle'), F.next, 2.4, { Format: 'shortDate' }]],
    { totals: [[t('Per year (active services)', 'Par an (services actifs)'), `=DSum("${F.yearly}","${Q.svc}","${F.active}=True")`, 11.5, 5.6, { Format: 'currency', TextAlign: 'right' }]] });
  c.list(FM.soon, t('Renewals in the next 30 days', 'Renouvellements dans les 30 jours'), query(Q.soon), t('Renewing soon', 'À renouveler bientôt'), t('Active services whose next renewal is within 30 days; within a week in red', 'Services actifs dont le prochain renouvellement est dans les 30 jours ; dans la semaine en rouge'), [
    [t('Renews', 'Renouvelle'), F.next, 2.8, { Format: 'shortDate' }], [t('In days', 'Dans (j)'), F.days, 2, { TextAlign: 'right', FormatConditions: cond({ op: 'expression', a: `[${F.days}]<=7`, ...c.S.alert }) }], [t('Service', 'Service'), F.svc, 5.6, { FontWeight: 'bold' }], [t('Category', 'Catégorie'), F.cat, 3.6], [t('Cost', 'Coût'), F.cost, 2.6, num], [t('Cycle', 'Périodicité'), F.cycle, 2.4]],
    { totals: [[t('To pay in 30 days', 'À payer sous 30 jours'), `=DSum("${F.cost}","${Q.soon}")`, 11.5, 5.6, { Format: 'currency', TextAlign: 'right' }]] });
  c.page(FM.charts, t('Yearly cost per category and spending by month', 'Coût annuel par catégorie et dépenses par mois'), t('Charts', 'Graphiques'), t('What each kind of service costs over a year, and what you paid month after month', 'Ce que coûte chaque type de service sur un an, et ce que vous avez payé mois après mois'), [
    c.chart('chtYearly', 0.6, 0.3, 11.2, 8.4, { type: 'doughnut', source: query(Q.cat), axis: F.cat, values: [F.yearly], names: [t('Per year', 'Par an')], title: t('Yearly cost by category', 'Coût annuel par catégorie') }),
    c.chart('chtMonthly', 12.2, 0.3, 11.2, 8.4, { type: 'columnClustered', source: table(T.pay), axis: F.payDate, group: 'month', values: [F.amount], names: [t('Paid', 'Payé')], title: t('Paid by month', 'Payé par mois') })], 9.2);

  // ---- reports ----
  c.report({ name: t('rptYearlyCost', 'rptCoûtAnnuel'), description: t('The services by category with their yearly cost', 'Les services par catégorie avec leur coût annuel'), source: Q.svc, title: t('Yearly cost', 'Coût annuel'), sub: t('Subscriptions and bills by category', 'Abonnements et factures par catégorie'), group: { field: F.cat },
    cols: [[t('Service', 'Service'), F.svc, 5.4, { FontWeight: 'bold' }], [t('Cycle', 'Périodicité'), F.cycle, 2.8], [t('Cost', 'Coût'), F.cost, 2.8, num], [t('Per year', 'Par an'), F.yearly, 3.2, { ...num, sum: true }], [t('Per month', 'Par mois'), F.monthly, 3, { ...num, sum: true }]], order: `${F.cat}, ${F.yearly} DESC`, grand: t('All services', 'Tous les services') });
  c.report({ name: t('rptPaymentHistory', 'rptHistoriquePaiements'), description: t('The payments of each service', 'Les paiements de chaque service'), source: Q.log, title: t('Payment history', 'Historique des paiements'), sub: t('By service with totals', 'Par service avec totaux'), group: { field: F.svc },
    cols: [[t('Date', 'Date'), F.payDate, 3.4, { Format: 'shortDate' }], [t('Category', 'Catégorie'), F.cat, 5], [t('Amount', 'Montant'), F.amount, 3.6, { ...num, sum: true }]], order: `${F.svc}, ${F.payDate}`, grand: t('All services', 'Tous les services') });

  // ---- dashboard ----
  c.dash({ name: t('frmHome', 'frmAccueil'), appTitle: t('Subscriptions', 'Abonnements'), sub: `=DCount("*","${T.svc}","${F.active}=True") & " ${t('active services · next renewals below', 'services actifs · prochains renouvellements ci-dessous')}"`,
    nav: [[t('Overview', 'Vue d\'ensemble'), run(act('Beep'))], [t('Services', 'Services'), c.open(FM.list)], [t('Renewing soon', 'À renouveler'), c.open(FM.soon)], [t('Service form', 'Fiche service'), c.open(FM.svc)], [t('New payment', 'Nouveau paiement'), c.open(FM.pay)],
      [t('Charts', 'Graphiques'), c.open(FM.charts)], [t('Yearly cost', 'Coût annuel'), c.openRpt(t('rptYearlyCost', 'rptCoûtAnnuel'))], [t('Payments', 'Paiements'), c.openRpt(t('rptPaymentHistory', 'rptHistoriquePaiements'))]],
    kpis: [[t('Per year', 'Par an'), money0(`DSum("${F.yearly}","${Q.cat}")`)], [t('Renewing in 30 days', 'Renouvellements 30 j'), `=DCount("*","${Q.soon}")`], [t('To pay', 'À payer'), money0(`DSum("${F.cost}","${Q.soon}")`)]],
    list: { source: Q.next, name: F.svc, qty: F.cost, unit: '', qtyWidth: 160 },
    buttons: [[t('Renewing soon', 'À renouveler'), c.open(FM.soon)], [t('New payment', 'Nouveau paiement'), run(act('OpenForm', { FormName: FM.pay, DataMode: 'add' }))]] });
  return c.finish({ allowEmpty: [Q.soon], relationsLayout: { [T.cat]: { x: 30, y: 40 }, [T.svc]: { x: 310, y: 40 }, [T.pay]: { x: 310, y: 230 } } });
}
