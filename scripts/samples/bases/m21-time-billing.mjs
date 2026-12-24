// M21 Time tracking and billing (Studio): clients, projects, consultants, time entries, rates and invoices. English and French from one structure: t(en, fr) picks the text.
import { appBuilder, gridLayout, companyName, personName, emailOf, phoneOf, CITY, addDays, dow, dayOffset, auto, text, long, int, dbl, money, date, yes, fk, lk, table, query } from '../data/batch-m3.mjs';
import { rng, CATEGORIES } from '../lib.mjs';

export const meta = {
  id: 'm21', series: 'template', order: 21, style: 'studio', icon: 'Timer',
  category: CATEGORIES.business,
  title: { en: 'Time tracking and billing', fr: 'Suivi du temps et facturation' },
  description: { en: 'Log the hours of a small consulting team on projects, see billable hours per month, watch project budgets and turn the unbilled hours of a client into an invoice with one click.',
    fr: 'Saisissez les heures d\'une petite équipe de conseil sur des projets, suivez les heures facturables par mois, surveillez les budgets et transformez les heures non facturées d\'un client en facture en un clic.' },
  tags: { en: ['time tracking', 'billing', 'invoices', 'projects', 'consulting', 'freelance'], fr: ['suivi du temps', 'facturation', 'factures', 'projets', 'conseil', 'indépendant'] },
};

export function build(lang) {
  const A = appBuilder(meta, lang);
  const { t, k, h, S, fc, alert } = A;
  const { fld, chk, combo, shortDate } = h;
  const r = rng(2101);
  const cur = t('$', '€'), J = JSON.stringify;

  // --- Names ---
  const T = { clients: t('Clients', 'Clients'), rates: t('Rates', 'Tarifs'), staff: t('Consultants', 'Consultants'), projects: t('Projects', 'Projets'), entries: t('TimeEntries', 'Saisies'), invoices: t('Invoices', 'Factures') };
  const F = {
    clientId: t('ClientID', 'ClientID'), client: t('ClientName', 'NomClient'), contact: t('Contact', 'Contact'), email: t('Email', 'Courriel'), phone: t('Phone', 'Téléphone'), city: t('City', 'Ville'), active: t('Active', 'Actif'),
    rateId: t('RateID', 'TarifID'), rate: t('RateName', 'NomTarif'), hourly: t('HourlyRate', 'TauxHoraire'), staffId: t('ConsultantID', 'ConsultantID'), staff: t('FullName', 'NomComplet'), role: t('Role', 'Fonction'),
    projectId: t('ProjectID', 'ProjetID'), project: t('ProjectName', 'NomProjet'), budget: t('BudgetHours', 'HeuresBudget'), status: t('Status', 'Statut'), start: t('StartDate', 'DateDébut'),
    entryId: t('EntryID', 'SaisieID'), workDate: t('WorkDate', 'DateTravail'), hours: t('Hours', 'Heures'), desc: t('Description', 'Description'), billable: t('Billable', 'Facturable'), invoiceId: t('InvoiceID', 'FactureID'),
    invDate: t('InvoiceDate', 'DateFacture'), due: t('DueDate', 'Échéance'), paid: t('Paid', 'Payée'), month: t('Month', 'Mois'), amount: t('Amount', 'Montant'), shown: t('Shown', 'Affiché'), used: t('HoursUsed', 'HeuresUtilisées'),
    pct: t('PercentUsed', 'PourcentageUtilisé'), rateApplied: t('RateApplied', 'TarifAppliqué'), remaining: t('HoursLeft', 'HeuresRestantes'), invoice: t('Invoice', 'Facture'),
  };
  const ST = { active: t('Active', 'Actif'), hold: t('On hold', 'En pause'), done: t('Done', 'Terminé') };
  const INV = { overdue: t('Overdue', 'En retard'), paid: t('Paid', 'Payée'), open: t('Open', 'Ouverte') };
  const Q = {
    detail: t('qryTimeDetail', 'qryDétailSaisies'), month: t('qryBillableByMonth', 'qryFacturableParMois'), unbilledLines: t('qryUnbilledLines', 'qryLignesNonFacturées'), unbilled: t('qryUnbilledByClient', 'qryNonFacturéParClient'),
    budget: t('qryProjectBudgets', 'qryBudgetsProjets'), invoices: t('qryInvoiceTotals', 'qryTotauxFactures'), lines: t('qryInvoiceLines', 'qryLignesFactures'), cross: t('qryHoursByConsultantMonth', 'qryHeuresParConsultantMois'),
    byClient: t('qryRevenueByClient', 'qryCAParClient'), clientProj: t('qryClientProjects', 'qryProjetsClient'), projEntries: t('qryProjectEntries', 'qrySaisiesProjet'),
  };
  const N = {
    dash: t('frmDashboard', 'frmTableauDeBord'), entry: t('frmTimeEntry', 'frmSaisieTemps'), clients: t('frmClients', 'frmClients'), projects: t('frmProjects', 'frmProjets'), entries: t('frmTimeList', 'frmListeSaisies'),
    budgets: t('frmProjectBudgets', 'frmBudgetsProjets'), invoices: t('frmInvoices', 'frmFactures'), billing: t('frmCreateInvoice', 'frmCréerFacture'), charts: t('frmCharts', 'frmGraphiques'),
    subProj: t('sfrClientProjects', 'sfrProjetsClient'), subEnt: t('sfrProjectEntries', 'sfrSaisiesProjet'),
    rInvoice: t('rptInvoices', 'rptFactures'), rMonth: t('rptBillableByMonth', 'rptFacturableParMois'), rUnbilled: t('rptUnbilled', 'rptNonFacturé'), rBudget: t('rptProjectBudgets', 'rptBudgetsProjets'), mod: t('billing', 'facturation'),
  };

  // --- Data ---
  const used = new Set(), cities = CITY[lang];
  const clients = Array.from({ length: 18 }, () => {
    const p = personName(lang, r), co = companyName(lang, r, used);
    return { [F.client]: co, [F.contact]: `${p.first} ${p.last}`, [F.email]: emailOf(p.first, p.last, 'client.example'), [F.phone]: phoneOf(lang, r), [F.city]: r.pick(cities), [F.active]: true };
  });
  clients[17][F.active] = false;
  const rates = [[t('Standard', 'Standard'), t(95, 85)], [t('Senior', 'Senior'), t(140, 125)], [t('Workshop', 'Atelier'), t(180, 160)], [t('Support', 'Assistance'), t(70, 62)]];
  const fr1 = { Ava: 'Camille', Noah: 'Mathis', Maya: 'Manon', Leo: 'Lucas', Nora: 'Inès', Ethan: 'Étienne' }, fr2 = { Harlow: 'Lemaire', Okafor: 'Vasseur', Lindqvist: 'Brunet', Marlowe: 'Delorme', Castellan: 'Marchetti', Voss: 'Garnier' };
  const staff = [['Ava', 'Harlow', t('Partner', 'Associée')], ['Noah', 'Okafor', t('Senior consultant', 'Consultant senior')], ['Maya', 'Lindqvist', t('Consultant', 'Consultante')], ['Leo', 'Marlowe', t('Consultant', 'Consultant')],
    ['Nora', 'Castellan', t('Analyst', 'Analyste')], ['Ethan', 'Voss', t('Support engineer', 'Ingénieur support')]].map(([a, b, c]) => ({ first: lang === 'fr' ? fr1[a] : a, last: lang === 'fr' ? fr2[b] : b, role: c }));
  const kinds = [[t('Website redesign', 'Refonte du site'), 0], [t('Data migration', 'Migration de données'), 1], [t('Training program', 'Programme de formation'), 2], [t('Support contract', 'Contrat d\'assistance'), 3],
    [t('Process audit', 'Audit des processus'), 1], [t('Reporting dashboard', 'Tableau de bord de pilotage'), 0], [t('Onboarding workshops', 'Ateliers d\'accueil'), 2], [t('Platform upgrade', 'Mise à niveau de la plateforme'), 1]];
  const projects = [];
  for (let c = 0; c < 18; c++) for (let j = 0; j < (c % 3 === 0 ? 3 : 2); j++) {
    const [name, rate] = kinds[(c * 3 + j * 5) % kinds.length], startOff = -r.between(40, 400), len = r.between(70, 330), end = startOff + len;
    const status = end < -10 ? ST.done : r.chance(0.12) ? ST.hold : ST.active;
    projects.push({ client: c + 1, name, rate: rate + 1, budget: r.between(6, 40) * 10, status, start: startOff, end: Math.min(end, 0), hold: status === ST.hold });
  }
  const acts = [t('Kickoff meeting', 'Réunion de lancement'), t('Requirements workshop', 'Atelier d\'expression des besoins'), t('Wireframes and mockups', 'Maquettes'), t('Data cleanup', 'Nettoyage des données'), t('Development', 'Développement'),
    t('Code review', 'Revue de code'), t('Testing and fixes', 'Tests et corrections'), t('User training', 'Formation des utilisateurs'), t('Status call', 'Point d\'avancement'), t('Documentation', 'Documentation'),
    t('Support request', 'Demande d\'assistance'), t('Planning', 'Planification')];
  const entries = [];
  const todayIso = dayOffset(0);
  for (let d = -365; d <= 0; d++) {
    const day = dayOffset(d), wd = dow(day);
    if (wd === 0 || wd === 6) continue;
    staff.forEach((_, si) => {
      if (!r.chance(0.78)) return;
      const open = projects.map((p, i) => ({ p, i })).filter(({ p }) => d >= p.start && d <= p.end && !(p.hold && d > -30));
      if (!open.length) return;
      const { p, i } = r.pick(open);
      entries.push({ pid: i + 1, sid: si + 1, day, hours: r.pick([0.5, 1, 1.5, 2, 2.5, 3, 4, 4, 6, 7.5]), desc: r.pick(acts), billable: !r.chance(si === 0 ? 0.25 : 0.1), client: p.client });
    });
  }
  // a few projects went over budget: their budget is set under the hours actually logged
  const hoursOf = new Map(); for (const e of entries) hoursOf.set(e.pid, (hoursOf.get(e.pid) ?? 0) + e.hours);
  projects.forEach((p, i) => { if (i % 6 === 2 && hoursOf.get(i + 1)) p.budget = Math.max(10, Math.floor(hoursOf.get(i + 1) * r.between(68, 92) / 1000) * 10); });
  // invoices: one per client and completed month, dated three days after the month end (the last month stays to be invoiced)
  const invoices = [];
  const monthOf = (day) => day.slice(0, 7);
  const byKey = new Map();
  for (const e of entries) if (e.billable) { const key = `${e.client}|${monthOf(e.day)}`; if (!byKey.has(key)) byKey.set(key, []); byKey.get(key).push(e); }
  const cm0 = monthOf(todayIso);
  const keys = [...byKey.keys()].filter((key) => key.split('|')[1] < cm0).map((key) => {
    const [c, m] = key.split('|'), nextFirst = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 1)).toISOString().slice(0, 10);
    return { key, c: +c, date: addDays(nextFirst, 3) };
  }).filter((x) => x.date <= todayIso).sort((a, b) => a.date.localeCompare(b.date) || a.c - b.c);
  keys.forEach((x, i) => {
    const due = addDays(x.date, 30);
    invoices.push({ [F.clientId]: x.c, [F.invDate]: x.date, [F.due]: due, [F.paid]: due < addDays(todayIso, -10) ? !r.chance(0.04) : r.chance(0.2) });
    for (const e of byKey.get(x.key)) e.inv = i + 1;
  });

  // --- Tables ---
  const clientLk = lk(`SELECT [${F.clientId}], [${F.client}] FROM [${T.clients}] ORDER BY [${F.client}]`, [0, 4200]);
  A.table({ op: 'table.create', name: T.clients, description: t('The clients of the firm.', 'Les clients du cabinet.'), fields: [auto(F.clientId), text(F.client, 60, { required: true, indexed: 'yesDuplicates' }), text(F.contact, 60), text(F.email, 80), text(F.phone, 24), text(F.city, 40), yes(F.active, { defaultValue: 'True' })] });
  A.table({ op: 'table.create', name: T.rates, description: t('Hourly rates by kind of work.', 'Taux horaires par nature de travail.'), fields: [auto(F.rateId), text(F.rate, 30, { required: true }), money(F.hourly, { format: 'Currency', required: true, validationRule: '>0', validationText: t('A rate must be positive.', 'Un taux doit être positif.') })] });
  A.table({ op: 'table.create', name: T.staff, description: t('The consultants who log time.', 'Les consultants qui saisissent leur temps.'), fields: [auto(F.staffId), text(F.staff, 60, { required: true }), text(F.role, 40)] });
  A.table({ op: 'table.create', name: T.projects, description: t('Projects of the clients, with a budget in hours and a rate.', 'Projets des clients, avec un budget en heures et un tarif.'),
    fields: [auto(F.projectId), fk(F.clientId, { lookup: clientLk }), text(F.project, 80, { required: true, indexed: 'yesDuplicates' }), fk(F.rateId, { lookup: lk(`SELECT [${F.rateId}], [${F.rate}] FROM [${T.rates}]`, [0, 2400]) }),
      int(F.budget, { validationRule: '>=0' }), text(F.status, 20, { defaultValue: `"${ST.active}"`, lookup: { kind: 'values', values: [ST.active, ST.hold, ST.done], limitToList: true } }), date(F.start)] });
  A.table({ op: 'table.create', name: T.invoices, description: t('One invoice per client and month, built from the billable time entries.', 'Une facture par client et par mois, construite à partir des saisies facturables.'),
    fields: [auto(F.invoiceId), fk(F.clientId, { lookup: clientLk }), date(F.invDate, { required: true, defaultValue: 'Date()' }), date(F.due, { defaultValue: 'Date()+30' }), yes(F.paid, { defaultValue: 'False' })],
    validationRule: `[${F.due}]>=[${F.invDate}]`, validationText: t('The due date cannot be before the invoice date.', 'L\'échéance ne peut pas précéder la date de facture.') });
  A.table({ op: 'table.create', name: T.entries, description: t('One row per block of time worked.', 'Une ligne par bloc de temps travaillé.'),
    fields: [auto(F.entryId), fk(F.projectId, { lookup: lk(`SELECT [${F.projectId}], [${F.project}] FROM [${T.projects}] ORDER BY [${F.project}]`, [0, 5200]) }), fk(F.staffId, { lookup: lk(`SELECT [${F.staffId}], [${F.staff}] FROM [${T.staff}]`, [0, 3600]) }),
      date(F.workDate, { required: true, defaultValue: 'Date()', indexed: 'yesDuplicates' }),
      dbl(F.hours, { required: true, decimalPlaces: 2, validationRule: 'Between 0.25 And 24', validationText: t('Hours must be between 0.25 and 24.', 'Les heures doivent être comprises entre 0,25 et 24.') }),
      text(F.desc, 120), yes(F.billable, { defaultValue: 'True' }), long(F.invoiceId, { indexed: 'yesDuplicates' }), money(F.rateApplied, { format: 'Currency', description: t('The hourly rate frozen when the entry was invoiced.', 'Le taux horaire figé quand la saisie a été facturée.') })] });
  A.rows(T.clients, clients);
  A.rows(T.rates, rates.map(([n, v]) => ({ [F.rate]: n, [F.hourly]: v })));
  A.rows(T.staff, staff.map((s) => ({ [F.staff]: `${s.first} ${s.last}`, [F.role]: s.role })));
  A.rows(T.projects, projects.map((p) => ({ [F.clientId]: p.client, [F.project]: p.name, [F.rateId]: p.rate, [F.budget]: p.budget, [F.status]: p.status, [F.start]: dayOffset(p.start) })));
  A.rows(T.invoices, invoices);
  A.rows(T.entries, entries.map((e) => ({ [F.projectId]: e.pid, [F.staffId]: e.sid, [F.workDate]: e.day, [F.hours]: e.hours, [F.desc]: e.desc, [F.billable]: e.billable, [F.invoiceId]: e.inv ?? null, [F.rateApplied]: e.inv ? rates[projects[e.pid - 1].rate - 1][1] : null })));
  A.rel(T.clients, F.clientId, T.projects, F.clientId, 'ClientsProjects'); A.rel(T.rates, F.rateId, T.projects, F.rateId, 'RatesProjects'); A.rel(T.clients, F.clientId, T.invoices, F.clientId, 'ClientsInvoices');
  A.rel(T.projects, F.projectId, T.entries, F.projectId, 'ProjectsEntries'); A.rel(T.staff, F.staffId, T.entries, F.staffId, 'ConsultantsEntries'); A.rel(T.invoices, F.invoiceId, T.entries, F.invoiceId, 'InvoicesEntries');

  // --- Queries ---
  const e_ = (f) => `[${T.entries}].[${f}]`;
  const from = `(((([${T.entries}] INNER JOIN [${T.projects}] ON ${e_(F.projectId)} = [${T.projects}].[${F.projectId}]) INNER JOIN [${T.clients}] ON [${T.projects}].[${F.clientId}] = [${T.clients}].[${F.clientId}]) INNER JOIN [${T.rates}] ON [${T.projects}].[${F.rateId}] = [${T.rates}].[${F.rateId}]) INNER JOIN [${T.staff}] ON ${e_(F.staffId)} = [${T.staff}].[${F.staffId}])`;
  const rateX = `Nz(${e_(F.rateApplied)}, [${T.rates}].[${F.hourly}])`, amountExpr = `IIf(${e_(F.billable)}, ${e_(F.hours)} * ${rateX}, 0)`;
  A.query(Q.detail, t('Every time entry with its client, project, consultant, rate and billable amount.', 'Chaque saisie avec son client, son projet, son consultant, son tarif et son montant facturable.'),
    `SELECT ${e_(F.entryId)}, ${e_(F.workDate)}, Format(${e_(F.workDate)}, "yyyy-mm") AS [${F.month}], [${T.clients}].[${F.clientId}], [${T.clients}].[${F.client}], [${T.projects}].[${F.projectId}], [${T.projects}].[${F.project}], [${T.staff}].[${F.staff}], ${e_(F.hours)}, ${e_(F.billable)}, ${e_(F.desc)}, ${rateX} AS [${F.hourly}], ${amountExpr} AS [${F.amount}], ${e_(F.invoiceId)} FROM ${from}`);
  A.query(Q.month, t('Billable hours and amount per month (source of the charts and of the monthly report).', 'Heures et montant facturables par mois (source des graphiques et de l\'état mensuel).'),
    `SELECT [${F.month}], Sum([${F.hours}]) AS [${F.hours}], Sum([${F.amount}]) AS [${F.amount}] FROM [${Q.detail}] WHERE [${F.billable}] = True GROUP BY [${F.month}]`, 'lists');
  A.query(Q.unbilledLines, t('Billable entries that are on no invoice yet.', 'Saisies facturables qui ne sont sur aucune facture.'), `SELECT * FROM [${Q.detail}] WHERE [${F.billable}] = True AND [${F.invoiceId}] Is Null`);
  A.query(Q.unbilled, t('Billable hours not yet on an invoice, per client, biggest amount first.', 'Heures facturables pas encore facturées, par client, plus gros montant d\'abord.'),
    `SELECT [${F.clientId}], [${F.client}], Sum([${F.hours}]) AS [${F.hours}], Sum([${F.amount}]) AS [${F.amount}], Format(Sum([${F.amount}]), ${t('"$#,##0"', '"#,##0"')}) AS [${F.shown}] FROM [${Q.unbilledLines}] GROUP BY [${F.clientId}], [${F.client}]`, 'lists');
  A.query(Q.budget, t('Hours used against the budget of each project.', 'Heures consommées par rapport au budget de chaque projet.'),
    `SELECT [${T.projects}].[${F.projectId}], [${T.clients}].[${F.clientId}], [${T.clients}].[${F.client}], [${T.projects}].[${F.project}], [${T.projects}].[${F.status}], [${T.projects}].[${F.budget}], Sum(${e_(F.hours)}) AS [${F.used}], Round(100 * Sum(${e_(F.hours)}) / [${T.projects}].[${F.budget}], 0) AS [${F.pct}], [${T.projects}].[${F.budget}] - Sum(${e_(F.hours)}) AS [${F.remaining}] FROM ([${T.entries}] INNER JOIN [${T.projects}] ON ${e_(F.projectId)} = [${T.projects}].[${F.projectId}]) INNER JOIN [${T.clients}] ON [${T.projects}].[${F.clientId}] = [${T.clients}].[${F.clientId}] GROUP BY [${T.projects}].[${F.projectId}], [${T.clients}].[${F.clientId}], [${T.clients}].[${F.client}], [${T.projects}].[${F.project}], [${T.projects}].[${F.status}], [${T.projects}].[${F.budget}]`, 'lists');
  A.query(Q.lines, t('Billable entries of each invoice, with the client (source of the invoice report).', 'Saisies facturables de chaque facture, avec le client (source de l\'état des factures).'),
    `SELECT [${T.invoices}].[${F.invoiceId}], [${T.invoices}].[${F.invDate}], [${T.invoices}].[${F.due}], [${T.invoices}].[${F.paid}], [${F.client}], [${F.workDate}], [${F.project}], [${F.staff}], [${F.hours}], [${F.hourly}], [${F.amount}], "${t('Invoice', 'Facture')} " & [${T.invoices}].[${F.invoiceId}] & " · " & [${F.client}] AS [${F.invoice}] FROM [${T.invoices}] INNER JOIN [${Q.detail}] ON [${T.invoices}].[${F.invoiceId}] = [${Q.detail}].[${F.invoiceId}]`);
  A.query(Q.invoices, t('Invoices with their client, hours and total.', 'Factures avec leur client, leurs heures et leur total.'),
    `SELECT [${F.invoiceId}], [${F.invDate}], [${F.due}], [${F.paid}], [${F.client}], Sum([${F.hours}]) AS [${F.hours}], Sum([${F.amount}]) AS [${F.amount}], IIf([${F.paid}] = False AND [${F.due}] < Date(), "${INV.overdue}", IIf([${F.paid}], "${INV.paid}", "${INV.open}")) AS [${F.status}] FROM [${Q.lines}] GROUP BY [${F.invoiceId}], [${F.invDate}], [${F.due}], [${F.paid}], [${F.client}]`, 'lists');
  A.query(Q.byClient, t('Billable revenue per client.', 'Chiffre d\'affaires facturable par client.'),
    `SELECT [${F.client}], Sum([${F.hours}]) AS [${F.hours}], Sum([${F.amount}]) AS [${F.amount}] FROM [${Q.detail}] WHERE [${F.billable}] = True GROUP BY [${F.client}]`, 'lists');
  A.query(Q.clientProj, t('Projects of a client with the hours used (subform source).', 'Projets d\'un client avec les heures consommées (source de sous-formulaire).'),
    `SELECT [${F.clientId}], [${F.project}], [${F.status}], [${F.budget}], [${F.used}], [${F.pct}] FROM [${Q.budget}]`);
  A.query(Q.projEntries, t('Latest time entries of a project (subform source).', 'Dernières saisies d\'un projet (source de sous-formulaire).'),
    `SELECT [${F.projectId}], [${F.workDate}], [${F.staff}], [${F.hours}], [${F.desc}], [${F.billable}] FROM [${Q.detail}]`);
  A.direct(Q.cross, `TRANSFORM Sum([${F.hours}]) AS [${F.hours}] SELECT [${F.staff}] FROM [${Q.detail}] GROUP BY [${F.staff}] PIVOT [${F.month}]`, t('Hours of each consultant by month: a crosstab.', 'Heures de chaque consultant par mois : une analyse croisée.'), 'lists');

  // --- Python: an invoice from the unbilled hours of a client ---
  A.module({ name: N.mod, description: t('Creates the invoice of a client from the billable hours not yet invoiced.', 'Crée la facture d\'un client à partir des heures facturables pas encore facturées.'),
    code: `${J(t('Invoice from time entries: used by the Create an invoice form.', 'Facture à partir des saisies : utilisée par le formulaire Créer une facture.'))}
import basecraft

TITLE = ${J(t('Create an invoice', 'Créer une facture'))}


def create_invoice():
    ${J(t('Button: invoices the billable hours of the chosen client that are not on an invoice yet.', 'Bouton : facture les heures facturables du client choisi qui ne sont pas encore sur une facture.'))}
    client = me["cboClient"].value
    if client is None:
        msgbox(${J(t('Choose a client first.', 'Choisissez d\'abord un client.'))}, icon="warning", title=TITLE)
        return
    client = int(client)
    todo = db.open_recordset(${J(`SELECT Sum([${F.hours}]) AS h FROM [${Q.unbilledLines}] WHERE [${F.clientId}] = `)} + str(client))
    hours = [row["h"] for row in todo][0]
    if not hours:
        msgbox(${J(t('Nothing to invoice for this client.', 'Rien à facturer pour ce client.'))}, icon="information", title=TITLE)
        return
    try:
        with transaction():
            db.execute(${J(`INSERT INTO [${T.invoices}] ([${F.clientId}], [${F.invDate}], [${F.due}], [${F.paid}]) VALUES (`)} + str(client) + ${J(', Date(), Date() + 30, False)')})
            number = [row["n"] for row in db.open_recordset(${J(`SELECT Max([${F.invoiceId}]) AS n FROM [${T.invoices}]`)})][0]
            db.execute(${J(`UPDATE [${T.entries}] SET [${F.invoiceId}] = `)} + str(number) + ${J(`, [${F.rateApplied}] = DLookup("${F.hourly}", "${T.rates}", "${F.rateId} = " & DLookup("${F.rateId}", "${T.projects}", "${F.projectId} = " & [${T.entries}].[${F.projectId}])) WHERE [${F.billable}] = True AND [${F.invoiceId}] Is Null AND [${F.projectId}] IN (SELECT [${F.projectId}] FROM [${T.projects}] WHERE [${F.clientId}] = `)} + str(client) + ")")
    except basecraft.BaseCraftError as e:
        msgbox(${J(t('The invoice was not created: ', 'La facture n\'a pas été créée : '))} + e.description, icon="critical", title=TITLE)
        return
    shown = f"{hours:g}"${t('', '.replace(".", ",")')}
    text = ${J(t('Invoice ', 'Facture '))} + str(number) + ${J(t(' created for ', ' créée pour '))} + shown + ${J(t(' hours.', ' heures.'))}
    me["lblResult"].caption = text
    me.requery("cboClient")
    msgbox(text, title=TITLE)
` });

  // --- Forms ---
  const money0 = { Format: 'currency', TextAlign: 'right' }, num = { TextAlign: 'right' };
  const clientSql = `SELECT [${F.clientId}], [${F.client}] FROM [${T.clients}] ORDER BY [${F.client}]`;
  A.sub({ name: N.subProj, desc: t('Projects of a client (subform)', 'Projets d\'un client (sous-formulaire)'), source: query(Q.clientProj), order: F.project,
    cols: [[t('Project', 'Projet'), F.project, 6], [t('Status', 'Statut'), F.status, 2.6], [t('Budget h', 'Budget h'), F.budget, 2.2, num], [t('Used h', 'Utilisées h'), F.used, 2.4, { ...num, Format: 'fixed', DecimalPlaces: '1' }],
      [t('% used', '% utilisé'), F.pct, 2, { ...num, FormatConditions: fc({ op: 'greaterEqual', a: '100', ...alert }) }]] });
  A.sub({ name: N.subEnt, desc: t('Time entries of a project (subform)', 'Saisies d\'un projet (sous-formulaire)'), source: query(Q.projEntries), order: `${F.workDate} DESC`,
    cols: [[t('Date', 'Date'), F.workDate, 2.6, { Format: 'shortDate' }], [t('Consultant', 'Consultant'), F.staff, 4], [t('Hours', 'Heures'), F.hours, 1.8, num], [t('Description', 'Description'), F.desc, 5.6], [t('Billable', 'Facturable'), F.billable, 2.2, A.yn]] });
  A.card({ name: N.entry, desc: t('Enter the time worked on a project', 'Saisir le temps travaillé sur un projet'), tbl: T.entries, title: t('Time entry', 'Saisie de temps'), sub: t('Who worked how long on which project', 'Qui a travaillé combien de temps sur quel projet'),
    items: [combo(F.projectId, t('Project', 'Projet'), 9.2, `SELECT [${F.projectId}], [${F.project}] FROM [${T.projects}] WHERE [${F.status}] <> "${ST.done}" ORDER BY [${F.project}]`, '0;6000'),
      combo(F.staffId, t('Consultant', 'Consultant'), 8, `SELECT [${F.staffId}], [${F.staff}] FROM [${T.staff}]`, '0;4400'),
      fld(F.workDate, t('Date', 'Date'), 4.2, { props: shortDate }), fld(F.hours, t('Hours', 'Heures'), 3, { props: num }), chk(F.billable, t('Billable', 'Facturable'), 4), fld(F.desc, t('Description', 'Description'), 17.6)] });
  A.card({ name: N.clients, desc: t('Clients and their projects', 'Les clients et leurs projets'), tbl: T.clients, title: t('Clients', 'Clients'), sub: t('Contact details, and the projects of the client below', 'Coordonnées, et projets du client en dessous'),
    items: [fld(F.client, t('Client', 'Client'), 17.6), fld(F.contact, t('Contact', 'Contact'), 8.6), fld(F.phone, t('Phone', 'Téléphone'), 8.6), fld(F.email, t('Email', 'Courriel'), 8.6), fld(F.city, t('City', 'Ville'), 5.6), chk(F.active, t('Active', 'Actif'), 4)],
    subform: { name: N.subProj, caption: t('Projects', 'Projets'), height: 4.2, link: F.clientId } });
  A.card({ name: N.projects, desc: t('Projects and their time entries', 'Les projets et leurs saisies de temps'), tbl: T.projects, title: t('Projects', 'Projets'), sub: t('Budget, rate and the latest hours logged', 'Budget, tarif et dernières heures saisies'),
    items: [fld(F.project, t('Project', 'Projet'), 17.6), combo(F.clientId, t('Client', 'Client'), 8.6, clientSql, '0;5000'), combo(F.rateId, t('Rate', 'Tarif'), 5.4, `SELECT [${F.rateId}], [${F.rate}] FROM [${T.rates}]`, '0;3000'),
      fld(F.budget, t('Budget (hours)', 'Budget (heures)'), 3.4, { props: num }),
      fld(F.status, t('Status', 'Statut'), 4.2, { kind: 'comboBox', props: { RowSourceType: 'valueList', RowSource: `${ST.active};${ST.hold};${ST.done}`, LimitToList: true } }), fld(F.start, t('Start', 'Début'), 4.2, { props: shortDate })],
    subform: { name: N.subEnt, caption: t('Latest time entries', 'Dernières saisies'), height: 5.2, link: F.projectId } });
  A.list({ name: N.entries, desc: t('All time entries, newest first', 'Toutes les saisies, les plus récentes d\'abord'), source: query(Q.detail), title: t('Time entries', 'Saisies de temps'),
    sub: t('Newest first; amounts count billable hours only', 'Les plus récentes d\'abord ; les montants ne comptent que les heures facturables'), order: `${F.workDate} DESC`,
    cols: [[t('Date', 'Date'), F.workDate, 2.6, { Format: 'shortDate' }], [t('Client', 'Client'), F.client, 4.6], [t('Project', 'Projet'), F.project, 5], [t('Consultant', 'Consultant'), F.staff, 3.6], [t('Hours', 'Heures'), F.hours, 1.8, num],
      [t('Amount', 'Montant'), F.amount, 2.8, { ...money0, FormatConditions: fc({ op: 'expression', a: `[${F.billable}] = False`, fore: S.muted }) }], [t('Invoice', 'Facture'), F.invoiceId, 2, num]] });
  A.list({ name: N.budgets, desc: t('Hours used against budget, projects over budget flagged', 'Heures consommées par rapport au budget, projets en dépassement signalés'), source: query(Q.budget), title: t('Project budgets', 'Budgets des projets'),
    sub: t('Projects at or over their budget are highlighted', 'Les projets à leur budget ou au-delà sont mis en évidence'), order: `${F.pct} DESC`,
    cols: [[t('Client', 'Client'), F.client, 4.6], [t('Project', 'Projet'), F.project, 5.4], [t('Status', 'Statut'), F.status, 2.4], [t('Budget h', 'Budget h'), F.budget, 2.2, num], [t('Used h', 'Utilisées h'), F.used, 2.2, { ...num, Format: 'fixed', DecimalPlaces: '1' }],
      [t('Left h', 'Reste h'), F.remaining, 2.2, { ...num, Format: 'fixed', DecimalPlaces: '1' }], [t('% used', '% utilisé'), F.pct, 2, { ...num, FormatConditions: fc({ op: 'greaterEqual', a: '100', ...alert }) }]] });
  A.list({ name: N.invoices, desc: t('Invoices and their payment status', 'Les factures et leur état de paiement'), source: query(Q.invoices), title: t('Invoices', 'Factures'), sub: t('Overdue invoices are highlighted', 'Les factures en retard sont mises en évidence'), order: `${F.invDate} DESC`,
    cols: [[t('No.', 'N°'), F.invoiceId, 1.6, num], [t('Date', 'Date'), F.invDate, 2.6, { Format: 'shortDate' }], [t('Client', 'Client'), F.client, 5.6], [t('Due', 'Échéance'), F.due, 2.6, { Format: 'shortDate' }], [t('Hours', 'Heures'), F.hours, 2, num], [t('Total', 'Total'), F.amount, 3, money0],
      [t('Status', 'Statut'), F.status, 2.6, { FormatConditions: fc({ op: 'expression', a: `[${F.status}] = "${INV.overdue}"`, ...alert }) }]] });
  // the create-invoice form: a client, a button, a result line
  A.form(k.recordForm(N.billing, t('Create the invoice of a client from the unbilled billable hours', 'Créer la facture d\'un client à partir des heures facturables non facturées'), { source: null, width: 20, title: t('Create an invoice', 'Créer une facture'),
    sub: t('Pick a client: every billable hour not yet invoiced goes on one new invoice', 'Choisissez un client : toutes ses heures facturables non facturées vont sur une nouvelle facture'), height: 5.2, close: t('Close', 'Fermer'), props: { NavigationButtons: false, AllowAdditions: false },
    fields: [k.ctl('comboBox', 'cboClient', 1.2, 1.4, 9, 0.7, { RowSourceType: 'tableQuery', RowSource: `SELECT [${F.clientId}], [${F.client}] & " (" & [${F.shown}] & "${t('', ' ' + cur)})" FROM [${Q.unbilled}] ORDER BY [${F.amount}] DESC`, ColumnCount: 2, ColumnWidths: '0;6000', BoundColumn: 1, LimitToList: true, ...k.box },
      [k.label('lblClient', 1.2, 0.8, 9, t('Client with hours to invoice', 'Client avec des heures à facturer'))]),
      k.button('btnCreate', 10.6, 1.35, 5.6, t('Create the invoice', 'Créer la facture'), '=create_invoice()'),
      k.label('lblResult', 1.2, 2.6, 17, '', { ForeColor: S.accent, FontWeight: 'bold', FontSize: 11 }),
      k.label('lblNote', 1.2, 3.4, 17.4, t('Each client shows the amount waiting. Needs Enable Content: the invoice is made by a Python module.', 'Chaque client montre le montant en attente. Demande Activer le contenu : la facture est créée par un module Python.'))] }), 'entry');
  A.chartForm({ name: N.charts, desc: t('Billable hours per month and revenue per client', 'Heures facturables par mois et chiffre d\'affaires par client'), title: t('Billing charts', 'Graphiques de facturation'), sub: t('Twelve months of billable time', 'Douze mois de temps facturable'), chartHeight: 8.4,
    charts: [{ name: 'chtHours', o: { type: 'columnClustered', source: query(Q.month), axis: F.month, values: [F.hours], title: t('Billable hours per month', 'Heures facturables par mois') } },
      { name: 'chtRevenue', o: { type: 'line', source: query(Q.month), axis: F.month, values: [F.amount], title: t(`Billable amount per month (${cur})`, `Montant facturable par mois (${cur})`), seriesExtra: [{ marker: true }] } },
      { name: 'chtClients', o: { type: 'barClustered', source: query(Q.byClient), axis: F.client, values: [F.amount], title: t('Revenue per client', 'CA par client'), sort: 'valueDesc', top: 8 } },
      { name: 'chtShare', o: { type: 'doughnut', source: query(Q.budget), axis: F.status, values: [F.used], title: t('Hours by project status', 'Heures par statut de projet') } }] });

  // --- Reports ---
  A.report({ name: N.rInvoice, desc: t('Invoices with their lines, a total per invoice (print-ready)', 'Factures avec leurs lignes, un total par facture (prêt à imprimer)'), source: query(Q.lines), title: t('Invoices', 'Factures'),
    sub: t('Billable time, grouped by invoice', 'Temps facturable, regroupé par facture'), group: { field: F.invoice }, order: `${F.invoiceId}, ${F.workDate}`, countWord: t('lines', 'lignes'),
    cols: [[t('Date', 'Date'), F.workDate, 2.4, { Format: 'shortDate' }], [t('Project', 'Projet'), F.project, 5.4], [t('Consultant', 'Consultant'), F.staff, 3.6], [t('Hours', 'Heures'), F.hours, 1.6, { TextAlign: 'right', sum: true }],
      [t('Rate', 'Taux'), F.hourly, 1.8, { Format: 'currency', TextAlign: 'right' }], [t('Amount', 'Montant'), F.amount, 2.6, { Format: 'currency', TextAlign: 'right', sum: true }]] });
  A.report({ name: N.rMonth, desc: t('Billable hours and amount per month, with a chart', 'Heures et montant facturables par mois, avec un graphique'), source: query(Q.month), title: t('Billable hours per month', 'Heures facturables par mois'),
    sub: t('Hours and amounts of the billable time entries', 'Heures et montants des saisies facturables'), order: F.month,
    chart: { type: 'columnClustered', source: query(Q.month), axis: F.month, values: [F.hours], title: t('Billable hours', 'Heures facturables'), height: 6.2 },
    cols: [[t('Month', 'Mois'), F.month, 4], [t('Hours', 'Heures'), F.hours, 4, { TextAlign: 'right', Format: 'fixed', DecimalPlaces: '1', sum: true }], [t('Amount', 'Montant'), F.amount, 5, { Format: 'currency', TextAlign: 'right', sum: true }]] });
  A.report({ name: N.rUnbilled, desc: t('Hours waiting to be invoiced, per client', 'Heures en attente de facturation, par client'), source: query(Q.unbilledLines), title: t('Unbilled hours', 'Heures non facturées'),
    sub: t('Billable entries that are on no invoice yet, grouped by client', 'Saisies facturables qui ne sont sur aucune facture, regroupées par client'), group: { field: F.client }, order: `${F.client}, ${F.workDate}`, countWord: t('entries', 'saisies'),
    cols: [[t('Date', 'Date'), F.workDate, 2.4, { Format: 'shortDate' }], [t('Project', 'Projet'), F.project, 5.4], [t('Consultant', 'Consultant'), F.staff, 3.6], [t('Hours', 'Heures'), F.hours, 1.6, { TextAlign: 'right', sum: true }],
      [t('Amount', 'Montant'), F.amount, 2.6, { Format: 'currency', TextAlign: 'right', sum: true }]] });
  A.report({ name: N.rBudget, desc: t('Project budgets: hours used, left and percent', 'Budgets des projets : heures consommées, restantes et pourcentage'), source: query(Q.budget), title: t('Project budgets', 'Budgets des projets'),
    sub: t('Hours used against budget, grouped by client', 'Heures consommées par rapport au budget, regroupées par client'), group: { field: F.client }, order: `${F.client}, ${F.project}`, countWord: t('projects', 'projets'),
    cols: [[t('Project', 'Projet'), F.project, 5.6], [t('Status', 'Statut'), F.status, 2.4], [t('Budget h', 'Budget h'), F.budget, 2, { TextAlign: 'right', sum: true }],
      [t('Used h', 'Utilisées h'), F.used, 2.2, { TextAlign: 'right', Format: 'fixed', DecimalPlaces: '1', sum: true }], [t('% used', '% utilisé'), F.pct, 1.8, { TextAlign: 'right' }]] });

  // --- Dashboard ---
  const month = t('this month', 'ce mois-ci');
  A.home({ name: N.dash, desc: t('Home: hours, amounts waiting to be invoiced and overdue invoices', 'Accueil : heures, montants à facturer et factures en retard'), appTitle: t('Time and billing', 'Temps et facturation'), themed: true,
    sub: `="${t('Twelve months', 'Douze mois')} · " & DCount("*","${T.entries}") & " ${t('entries', 'saisies')} · " & DCount("*","${T.projects}","[${F.status}]='${ST.active}'") & " ${t('active projects', 'projets actifs')}"`,
    nav: [[t('Overview', 'Vue d\'ensemble'), 'form', N.dash], [t('Time entry', 'Saisie du temps'), 'form', N.entry], [t('Projects', 'Projets'), 'form', N.projects], [t('Invoices', 'Factures'), 'form', N.invoices], [t('Charts', 'Graphiques'), 'form', N.charts], [t('Reports', 'États'), 'report', N.rMonth]],
    kpis: [[t('Billable this month', 'Facturable ce mois'), `=Format(DSum("${F.hours}","${Q.detail}","[${F.billable}]=True AND [${F.workDate}]>=DateSerial(Year(Date()),Month(Date()),1)"),"0.0")`],
      [t(`To invoice (${cur})`, `À facturer (${cur})`), `=Format(DSum("${F.amount}","${Q.unbilledLines}"),"#,##0")`],
      [t('Overdue invoices', 'Factures en retard'), `=DCount("*","${Q.invoices}","[${F.status}]='${INV.overdue}'")`]],
    list: { source: Q.unbilled, name: F.client, qty: F.shown, unit: t('', cur), qtyWidth: 76, rows: 4, orderBy: `${F.amount} DESC`, caption: t('Ready to invoice, biggest first', 'Prêt à facturer, du plus gros au plus petit') },
    buttons: [[t('+ New time entry', '+ Nouvelle saisie'), 'form', N.entry, { DataMode: 'add' }], [t('Create an invoice', 'Créer une facture'), 'form', N.billing]] });

  return A.finish({ startupForm: N.dash, appTitle: meta.title[lang], relationsLayout: gridLayout([T.clients, T.projects, T.entries, T.invoices, T.rates, T.staff], 3) });
}
