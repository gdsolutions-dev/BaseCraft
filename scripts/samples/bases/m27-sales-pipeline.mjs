// M27 Sales pipeline (Studio): companies, contacts, opportunities and activities, with the stages funnel, the weighted forecast and the next actions.
import { appBuilder, gridLayout, personName, companyName, emailOf, phoneOf, CITY, addDays, dayOffset, auto, text, int, money, date, yes, fk, lk, query } from '../data/batch-m3.mjs';
import { rng, CATEGORIES } from '../lib.mjs';

export const meta = {
  id: 'm27', series: 'template', order: 27, style: 'studio', icon: 'TrendingUp',
  category: CATEGORIES.business,
  title: { en: 'Sales pipeline', fr: 'Pipeline commercial' },
  description: { en: 'Follow every opportunity from lead to won or lost: the funnel by stage, the weighted forecast by month, the next actions to do and the results of each salesperson.',
    fr: 'Suivez chaque opportunité du prospect au gagné ou perdu : l\'entonnoir par étape, les prévisions pondérées par mois, les prochaines actions à mener et les résultats de chaque commercial.' },
  tags: { en: ['sales', 'pipeline', 'CRM', 'forecast', 'opportunities', 'funnel'], fr: ['ventes', 'pipeline', 'CRM', 'prévisions', 'opportunités', 'entonnoir'] },
};

export function build(lang) {
  const A = appBuilder(meta, lang);
  const { t, k, h, S, fc, alert, warn } = A;
  const { fld, combo, shortDate } = h;
  const r = rng(2701);
  const J = JSON.stringify;
  const cur = t('$', '€');
  const slugId = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]/g, '');

  const T = { stage: t('Stages', 'Étapes'), co: t('Companies', 'Sociétés'), ct: t('Contacts', 'Contacts'), opp: t('Opportunities', 'Opportunités'), act: t('Activities', 'Activités') };
  const F = {
    sId: t('StageID', 'ÉtapeID'), stage: t('StageName', 'NomÉtape'), rank: t('Rank', 'Rang'), prob: t('Probability', 'Probabilité'),
    cId: t('CompanyID', 'SociétéID'), co: t('Company', 'Société'), industry: t('Industry', 'Secteur'), city: t('City', 'Ville'),
    pId: t('ContactID', 'ContactID'), contact: t('ContactName', 'NomContact'), email: t('Email', 'Courriel'), phone: t('Phone', 'Téléphone'), role: t('Role', 'Fonction'),
    oId: t('OpportunityID', 'OpportunitéID'), title: t('Title', 'Titre'), amount: t('Amount', 'Montant'), opened: t('OpenedOn', 'OuvertLe'), close: t('ExpectedClose', 'ClôturePrévue'), owner: t('Owner', 'Responsable'),
    aId: t('ActivityID', 'ActivitéID'), kind: t('Kind', 'Genre'), day: t('ActivityDate', 'DateActivité'), done: t('Done', 'Fait'), note: t('Note', 'Remarque'),
    weighted: t('Weighted', 'Pondéré'), shown: t('Shown', 'Affiché'), count: t('Deals', 'Affaires'), month: t('Month', 'Mois'), label: t('Label', 'Libellé'), stageName: t('Stage', 'Étape'), coName: t('CompanyName', 'NomSociété'),
    days: t('DaysAway', 'JoursRestants'), won: t('WonAmount', 'MontantGagné'), lost: t('LostCount', 'Perdues'), wonCount: t('WonCount', 'Gagnées'), isOpen: t('IsOpen', 'EstOuverte'),
  };
  const ST = [[t('Lead', 'Prospect'), 10], [t('Qualified', 'Qualifié'), 30], [t('Proposal', 'Proposition'), 60], [t('Negotiation', 'Négociation'), 80], [t('Won', 'Gagné'), 100], [t('Lost', 'Perdu'), 0]];
  const KIND = [t('Call', 'Appel'), t('Email', 'Courriel'), t('Meeting', 'Rendez-vous'), t('Demo', 'Démonstration'), t('Quote sent', 'Devis envoyé'), t('Stage change', 'Changement d\'étape')];
  const IND = [t('Retail', 'Commerce'), t('Software', 'Logiciel'), t('Health', 'Santé'), t('Industry', 'Industrie'), t('Education', 'Éducation'), t('Logistics', 'Logistique')];
  const ROLES = [t('Owner', 'Gérant'), t('Finance manager', 'Responsable financier'), t('IT manager', 'Responsable informatique'), t('Buyer', 'Acheteur'), t('Operations manager', 'Responsable des opérations')];
  const Q = {
    detail: t('qryOpportunityDetail', 'qryDétailOpportunités'), open: t('qryOpenPipeline', 'qryPipelineOuvert'), funnel: t('qryFunnel', 'qryEntonnoir'), forecast: t('qryForecastByMonth', 'qryPrévisionsParMois'), next: t('qryNextActions', 'qryProchainesActions'),
    owner: t('qryResultsByOwner', 'qryRésultatsParResponsable'), top: t('qryTopDeals', 'qryPlusGrosDossiers'), oActs: t('qryOpportunityActivities', 'qryActivitésOpportunité'), cOpps: t('qryCompanyOpportunities', 'qryOpportunitésSociété'),
    cross: t('qryOwnerByStage', 'qryResponsableParÉtape'), ind: t('qryWonByIndustry', 'qryGagnéParSecteur'),
  };
  const N = {
    dash: t('frmDashboard', 'frmTableauDeBord'), opp: t('frmOpportunity', 'frmOpportunité'), co: t('frmCompanies', 'frmSociétés'), pipe: t('frmPipeline', 'frmPipeline'), next: t('frmNextActions', 'frmProchainesActions'), res: t('frmResults', 'frmRésultats'),
    charts: t('frmSalesCharts', 'frmGraphiquesVentes'), subAct: t('sfrOpportunityActivities', 'sfrActivitésOpportunité'), subOpp: t('sfrCompanyOpportunities', 'sfrOpportunitésSociété'), rPipe: t('rptPipelineByStage', 'rptPipelineParÉtape'), rFc: t('rptForecast', 'rptPrévisions'), rOwn: t('rptWonByOwner', 'rptGagnéParResponsable'), mod: t('pipeline', 'pipeline'),
  };

  // --- Data ---
  const owners = []; { const u = new Set(); while (owners.length < 5) { const p = personName(lang, r), n = `${p.first} ${p.last}`; if (!u.has(n)) { u.add(n); owners.push(n); } } }
  const used = new Set(), cos = [], cts = [];
  // company names fit their industry: a first word from the shared pool, a last word of the trade
  const TRADE = [t(['Market', 'Stores', 'Outfitters', 'Provisions'], ['Boutiques', 'Marché', 'Comptoir', 'Magasins']), t(['Software', 'Labs', 'Systems', 'Digital'], ['Logiciels', 'Numérique', 'Systèmes', 'Labo']), t(['Clinic', 'Care', 'Health', 'Medical'], ['Clinique', 'Santé', 'Soins', 'Médical']),
    t(['Works', 'Manufacturing', 'Foundry', 'Industries'], ['Industries', 'Fonderie', 'Atelier', 'Manufacture']), t(['Academy', 'Institute', 'School', 'Learning'], ['Académie', 'Institut', 'École', 'Formation']), t(['Logistics', 'Freight', 'Transport', 'Haulage'], ['Logistique', 'Transports', 'Fret', 'Messagerie'])];
  const tradeName = (ind) => { for (;;) { const n = `${companyName(lang, r, new Set()).split(' ')[0]} ${r.pick(TRADE[ind])}`; if (!used.has(n)) { used.add(n); return n; } } };
  for (let i = 0; i < 45; i++) { const ind = r.between(0, IND.length - 1); cos.push({ name: tradeName(ind), ind: IND[ind], city: r.pick(CITY[lang]) }); for (let j = r.between(1, 3); j > 0; j--) { const p = personName(lang, r); cts.push({ co: i + 1, name: `${p.first} ${p.last}`, email: emailOf(p.first, p.last, 'client.example'), phone: phoneOf(lang, r), role: r.pick(ROLES) }); } }
  const ctOf = (co) => cts.map((c, i) => [c, i + 1]).filter(([c]) => c.co === co).map(([, i]) => i);
  const subjects = [t('Annual licence', 'Licence annuelle'), t('Equipment renewal', 'Renouvellement du matériel'), t('Training package', 'Pack de formation'), t('Support contract', 'Contrat de support'), t('New site rollout', 'Déploiement d\'un nouveau site'), t('Integration project', 'Projet d\'intégration'), t('Pilot phase', 'Phase pilote')];
  const opps = [], acts = [];
  const kinds = { 1: [0, 1], 2: [0, 2, 3], 3: [1, 4, 2], 4: [2, 4, 1], 5: [2, 1], 6: [0, 1] };
  for (let i = 0; i < 280; i++) {
    const co = r.between(1, cos.length), cl = ctOf(co), sr = r.pick([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 5, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6]);   // a funnel: fewer deals at each stage, about a quarter of the closed ones won
    const open = sr <= 4, opened = open ? -r.between(5, 150) : -r.between(40, 330);
    const close = open ? (r.chance(0.06) ? -r.between(1, 14) : r.between(3, 120)) : opened + r.between(20, 90);   // an open deal rarely has a close date in the past
    const o = { co, ct: r.pick(cl), title: `${r.pick(subjects)} - ${cos[co - 1].name}`.slice(0, 80), stage: sr, amount: r.between(8, 260) * 250, opened, close: Math.min(close, open ? 150 : -1), owner: r.pick(owners) };
    if (!open) o.close = Math.min(o.close, -1);
    opps.push(o);
    const id = opps.length;
    for (let a = r.between(2, 6); a > 0; a--) {
      const past = open ? a > 1 : true, d = past ? Math.min(Math.max(opened, -r.between(1, 120)), open ? 0 : o.close) : r.between(-3, 14);
      acts.push({ opp: id, kind: r.pick(kinds[sr].map((x) => KIND[x])), day: d, done: !open || (d <= 0 && (d < -2 || r.chance(0.7))), note: r.pick([t('Went well', 'Bon échange'), t('Waiting for their answer', 'En attente de leur réponse'), t('Needs a revised price', 'Demande un prix révisé'), t('Decision maker involved', 'Décideur impliqué'), t('Budget confirmed', 'Budget confirmé')]) });
    }
  }
  const vl = (vals) => ({ kind: 'values', values: vals, limitToList: true });

  // --- Tables ---
  A.table({ op: 'table.create', name: T.stage, description: t('Pipeline stages with the chance of winning at each stage.', 'Étapes du pipeline avec la probabilité de gain à chaque étape.'), fields: [auto(F.sId), text(F.stage, 20, { required: true }), int(F.rank, { required: true }), int(F.prob, { required: true, validationRule: '>=0 And <=100', validationText: t('A probability is between 0 and 100.', 'Une probabilité est comprise entre 0 et 100.') })] });
  A.table({ op: 'table.create', name: T.co, description: t('Companies you sell to.', 'Sociétés auxquelles vous vendez.'), fields: [auto(F.cId), text(F.co, 60, { required: true, indexed: 'yesDuplicates' }), text(F.industry, 20, { lookup: vl(IND) }), text(F.city, 30)] });
  A.table({ op: 'table.create', name: T.ct, description: t('People to talk to in each company.', 'Interlocuteurs de chaque société.'), fields: [auto(F.pId), fk(F.cId, { lookup: lk(`SELECT [${F.cId}], [${F.co}] FROM [${T.co}] ORDER BY [${F.co}]`, [0, 4200]) }), text(F.contact, 60, { required: true }), text(F.email, 80), text(F.phone, 24), text(F.role, 40)] });
  A.table({ op: 'table.create', name: T.opp, description: t('One row per deal; the weighted amount is the amount times the probability of its stage.', 'Une ligne par affaire ; le montant pondéré est le montant multiplié par la probabilité de son étape.'),
    fields: [auto(F.oId), fk(F.cId, { lookup: lk(`SELECT [${F.cId}], [${F.co}] FROM [${T.co}] ORDER BY [${F.co}]`, [0, 4200]) }), fk(F.pId, { lookup: lk(`SELECT [${F.pId}], [${F.contact}] FROM [${T.ct}] ORDER BY [${F.contact}]`, [0, 3600]) }), fk(F.sId, { lookup: lk(`SELECT [${F.sId}], [${F.stage}] FROM [${T.stage}] ORDER BY [${F.rank}]`, [0, 2400]) }),
      text(F.title, 80, { required: true }), money(F.amount, { format: 'Currency', validationRule: '>=0' }), text(F.owner, 40, { indexed: 'yesDuplicates', lookup: vl(owners) }), date(F.opened, { required: true, defaultValue: 'Date()' }), date(F.close)] });
  A.table({ op: 'table.create', name: T.act, description: t('Calls, meetings and demos, done or still to do.', 'Appels, rendez-vous et démonstrations, faits ou à faire.'), fields: [auto(F.aId), fk(F.oId, { lookup: lk(`SELECT [${F.oId}], [${F.title}] FROM [${T.opp}]`, [0, 6000]) }), text(F.kind, 20, { lookup: vl(KIND) }), date(F.day, { required: true, defaultValue: 'Date()', indexed: 'yesDuplicates' }), yes(F.done, { defaultValue: 'False' }), text(F.note, 120)] });
  A.rows(T.stage, ST.map(([n, p], i) => ({ [F.stage]: n, [F.rank]: i + 1, [F.prob]: p })));
  A.rows(T.co, cos.map((c) => ({ [F.co]: c.name, [F.industry]: c.ind, [F.city]: c.city })));
  A.rows(T.ct, cts.map((c) => ({ [F.cId]: c.co, [F.contact]: c.name, [F.email]: c.email, [F.phone]: c.phone, [F.role]: c.role })));
  A.rows(T.opp, opps.map((o) => ({ [F.cId]: o.co, [F.pId]: o.ct, [F.sId]: o.stage, [F.title]: o.title, [F.amount]: o.amount, [F.owner]: o.owner, [F.opened]: dayOffset(o.opened), [F.close]: dayOffset(o.close) })));
  A.rows(T.act, acts.map((a) => ({ [F.oId]: a.opp, [F.kind]: a.kind, [F.day]: dayOffset(a.day), [F.done]: a.done, [F.note]: a.note })));
  A.rel(T.stage, F.sId, T.opp, F.sId, 'StagesOpportunities'); A.rel(T.co, F.cId, T.ct, F.cId, 'CompaniesContacts'); A.rel(T.co, F.cId, T.opp, F.cId, 'CompaniesOpportunities'); A.rel(T.opp, F.oId, T.act, F.oId, 'OpportunitiesActivities');

  // --- Queries ---
  const o_ = (f) => `[${T.opp}].[${f}]`, s_ = (f) => `[${T.stage}].[${f}]`;
  const wt = `Round(${o_(F.amount)} * ${s_(F.prob)} / 100, 0)`;
  A.query(Q.detail, t('Every opportunity with its company, stage, probability and weighted amount.', 'Chaque opportunité avec sa société, son étape, sa probabilité et son montant pondéré.'),
    `SELECT ${o_(F.oId)}, ${o_(F.cId)}, ${o_(F.title)}, [${T.co}].[${F.co}] AS [${F.coName}], ${s_(F.stage)} AS [${F.stageName}], ${s_(F.rank)}, ${s_(F.prob)}, ${o_(F.amount)}, ${wt} AS [${F.weighted}], Format(${wt}, ${t('"$#,##0"', '"#,##0"')}) AS [${F.shown}], ${o_(F.owner)}, ${o_(F.opened)}, ${o_(F.close)}, Format(${o_(F.close)}, "yyyy-mm") AS [${F.month}], IIf(${s_(F.rank)} <= 4, 1, 0) AS [${F.isOpen}], [${T.co}].[${F.industry}], [${T.co}].[${F.co}] & " - " & ${s_(F.stage)} AS [${F.label}] FROM (([${T.opp}] INNER JOIN [${T.co}] ON ${o_(F.cId)} = [${T.co}].[${F.cId}]) INNER JOIN [${T.stage}] ON ${o_(F.sId)} = ${s_(F.sId)})`);
  A.query(Q.open, t('Deals still being worked on (not won or lost).', 'Affaires en cours (ni gagnées ni perdues).'), `SELECT * FROM [${Q.detail}] WHERE [${F.isOpen}] = 1`, 'lists');
  A.query(Q.funnel, t('Number of deals, amount and weighted amount per stage.', 'Nombre d\'affaires, montant et montant pondéré par étape.'), `SELECT [${F.stageName}], [${F.rank}], Count(*) AS [${F.count}], Sum([${F.amount}]) AS [${F.amount}], Sum([${F.weighted}]) AS [${F.weighted}] FROM [${Q.detail}] GROUP BY [${F.stageName}], [${F.rank}]`, 'lists');
  A.query(Q.forecast, t('Weighted amount of the open deals by expected close month.', 'Montant pondéré des affaires ouvertes par mois de clôture prévu.'), `SELECT [${F.month}], Count(*) AS [${F.count}], Sum([${F.weighted}]) AS [${F.weighted}] FROM [${Q.open}] GROUP BY [${F.month}]`, 'lists');
  A.query(Q.next, t('Activities still to do, the most overdue first.', 'Activités restant à faire, les plus en retard d\'abord.'),
    `SELECT [${T.act}].[${F.aId}], [${T.act}].[${F.kind}], [${T.act}].[${F.day}], [${T.act}].[${F.note}], [${Q.open}].[${F.title}], [${Q.open}].[${F.coName}], [${Q.open}].[${F.owner}], IIf([${T.act}].[${F.day}] < Date(), DateDiff("d", [${T.act}].[${F.day}], Date()), 0) AS [${F.days}], [${T.act}].[${F.kind}] & " - " & [${Q.open}].[${F.coName}] AS [${F.label}] FROM [${T.act}] INNER JOIN [${Q.open}] ON [${T.act}].[${F.oId}] = [${Q.open}].[${F.oId}] WHERE [${T.act}].[${F.done}] = False`, 'lists');
  A.query(Q.owner, t('Open weighted pipeline, won amount and deals won or lost per salesperson.', 'Pipeline pondéré ouvert, montant gagné et affaires gagnées ou perdues par commercial.'),
    `SELECT [${F.owner}], Sum(IIf([${F.isOpen}] = 1, [${F.weighted}], 0)) AS [${F.weighted}], Sum(IIf([${F.rank}] = 5, [${F.amount}], 0)) AS [${F.won}], Sum(IIf([${F.rank}] = 5, 1, 0)) AS [${F.wonCount}], Sum(IIf([${F.rank}] = 6, 1, 0)) AS [${F.lost}] FROM [${Q.detail}] GROUP BY [${F.owner}]`, 'lists');
  A.query(Q.top, t('The three biggest open deals (dashboard list).', 'Les trois plus grosses affaires ouvertes (liste du tableau de bord).'), `SELECT TOP 3 [${F.label}], [${F.shown}], [${F.weighted}] FROM [${Q.open}] ORDER BY [${F.weighted}] DESC`);
  A.query(Q.ind, t('Won amount per industry (source of a chart).', 'Montant gagné par secteur (source d\'un graphique).'), `SELECT [${F.industry}], Sum([${F.amount}]) AS [${F.won}] FROM [${Q.detail}] WHERE [${F.rank}] = 5 GROUP BY [${F.industry}]`);
  A.query(Q.oActs, t('Activities of an opportunity (subform source).', 'Activités d\'une opportunité (source de sous-formulaire).'), `SELECT [${F.oId}], [${F.day}], [${F.kind}], [${F.note}], [${F.done}] FROM [${T.act}]`);
  A.query(Q.cOpps, t('Opportunities of a company (subform source).', 'Opportunités d\'une société (source de sous-formulaire).'), `SELECT [${F.cId}], [${F.oId}], [${F.title}], [${F.stageName}], [${F.amount}], [${F.close}] FROM [${Q.detail}]`);
  A.direct(Q.cross, `TRANSFORM Count(*) AS [${F.count}] SELECT [${F.owner}] FROM [${Q.detail}] GROUP BY [${F.owner}] PIVOT [${F.stageName}]`, t('Deals of each salesperson by stage: a crosstab.', 'Affaires de chaque commercial par étape : une analyse croisée.'), 'lists');

  // --- Python: move the deal to its next stage ---
  const cboStage = 'cbo' + slugId(F.sId);
  A.module({ name: N.mod, description: t('Moves the opportunity shown on the form to its next stage.', 'Fait passer l\'opportunité affichée dans le formulaire à son étape suivante.'),
    code: `import basecraft

TITLE = ${J(t('Next stage', 'Étape suivante'))}
STAGES = ${J(ST.map((s) => s[0]))}
KIND = ${J(KIND[5])}


def next_stage():
    ${J(t('Button: moves the deal one stage forward (Lead to Negotiation, then Won), saves it and logs an activity.', 'Bouton : avance l\'affaire d\'une étape (Prospect à Négociation, puis Gagné), l\'enregistre et ajoute une activité.'))}
    stage = me[${J(cboStage)}]
    opportunity = me[${J('txt' + slugId(F.oId))}].value
    current = stage.value
    if opportunity is None:
        msgbox(${J(t('Save the opportunity first.', 'Enregistrez d\'abord l\'opportunité.'))}, icon="warning", title=TITLE)
        return
    if current is None or current >= 5:
        msgbox(${J(t('This deal is already won or lost; use the Stage box to change it.', 'Cette affaire est déjà gagnée ou perdue ; utilisez la liste Étape pour la modifier.'))}, icon="information", title=TITLE)
        return
    try:
        stage.value = current + 1
        me.save_record()
        note = ${J(t('Moved to ', 'Passée à '))} + STAGES[current].replace("'", "''")
        db.execute(${J(`INSERT INTO [${T.act}] ([${F.oId}], [${F.kind}], [${F.day}], [${F.done}], [${F.note}]) VALUES (`)} + str(int(opportunity)) + ", '" + KIND.replace("'", "''") + ${J(`', Date(), True, '`)} + note + "')")
    except basecraft.BaseCraftError as e:
        msgbox(${J(t('The deal could not be moved: ', 'L\'affaire n\'a pas pu avancer : '))} + e.description, icon="critical", title=TITLE)
        return
    me.requery(${J('sub' + N.subAct.replace(/[^A-Za-z0-9]/g, '').slice(0, 24))})
    msgbox(${J(t('Moved to ', 'Passée à '))} + STAGES[current] + ${J(t('; the activity was logged.', ' ; l\'activité a été ajoutée.'))}, title=TITLE)
` });

  // --- Forms ---
  const num = { TextAlign: 'right' }, money0 = { Format: 'currency', TextAlign: 'right' }, dmy = { Format: 'shortDate' };
  const box = (vals) => ({ kind: 'comboBox', props: { RowSourceType: 'valueList', RowSource: vals.join(';'), LimitToList: true } });
  const dayRule = { FormatConditions: fc({ op: 'greaterEqual', a: '1', ...alert }) };
  A.sub({ name: N.subAct, desc: t('Activities of an opportunity (subform)', 'Activités d\'une opportunité (sous-formulaire)'), source: query(Q.oActs), order: `${F.day} DESC`,
    cols: [[t('Date', 'Date'), F.day, 2.6, dmy], [t('Kind', 'Genre'), F.kind, 3.4], [t('Note', 'Remarque'), F.note, 8.4], [t('Done', 'Fait'), F.done, 1.8, A.yn]] });
  A.sub({ name: N.subOpp, desc: t('Opportunities of a company (subform)', 'Opportunités d\'une société (sous-formulaire)'), source: query(Q.cOpps), order: F.close,
    cols: [[t('Title', 'Titre'), F.title, 7.4], [t('Stage', 'Étape'), F.stageName, 2.8], [t('Amount', 'Montant'), F.amount, 2.6, money0], [t('Close', 'Clôture'), F.close, 2.6, dmy]] });
  {
    const op = A.card({ name: N.opp, desc: t('Log and follow an opportunity', 'Saisir et suivre une opportunité'), tbl: T.opp, title: t('Opportunity', 'Opportunité'), sub: t('Next stage needs Enable Content (Python); the activities are below', 'Étape suivante demande Activer le contenu (Python) ; les activités sont en dessous'),
      items: [fld(F.title, t('Title', 'Titre'), 17.6), combo(F.cId, t('Company', 'Société'), 8.6, `SELECT [${F.cId}], [${F.co}] FROM [${T.co}] ORDER BY [${F.co}]`, '0;5000'), combo(F.pId, t('Contact', 'Contact'), 8.6, `SELECT [${F.pId}], [${F.contact}] FROM [${T.ct}] ORDER BY [${F.contact}]`, '0;4400'),
        combo(F.sId, t('Stage', 'Étape'), 4.2, `SELECT [${F.sId}], [${F.stage}] FROM [${T.stage}] ORDER BY [${F.rank}]`, '0;2600'), fld(F.amount, t('Amount', 'Montant'), 4, { props: money0 }), fld(F.owner, t('Owner', 'Responsable'), 5.4, box(owners)),
        fld(F.opened, t('Opened', 'Ouverte le'), 3.6, { props: shortDate }), fld(F.close, t('Expected close', 'Clôture prévue'), 3.6, { props: shortDate }), fld(F.oId, t('No.', 'N°'), 2.6, { props: { Locked: true, TextAlign: 'right' } })],
      subform: { name: N.subAct, caption: t('Activities', 'Activités'), height: 4.4, link: F.oId }, props: {} });
    op.doc.sections.find((s) => s.kind === 'formFooter').controls.push(k.button('btnNext', S.gutter + 0.2, 0.1, 4.6, t('Next stage', 'Étape suivante'), '=next_stage()'));
  }
  A.card({ name: N.co, desc: t('Companies and their opportunities', 'Les sociétés et leurs opportunités'), tbl: T.co, title: t('Companies', 'Sociétés'), sub: t('Industry, city and every deal of the company below', 'Secteur, ville et toutes les affaires de la société en dessous'),
    items: [fld(F.co, t('Company', 'Société'), 8.6), fld(F.industry, t('Industry', 'Secteur'), 5.4, box(IND)), fld(F.city, t('City', 'Ville'), 5)], subform: { name: N.subOpp, caption: t('Opportunities', 'Opportunités'), height: 5.2, link: F.cId } });
  A.list({ name: N.pipe, desc: t('Open deals with their weighted amount', 'Affaires ouvertes avec leur montant pondéré'), source: query(Q.open), title: t('Open pipeline', 'Pipeline ouvert'), sub: t('Biggest weighted amount first; close dates in the past are highlighted', 'Plus gros montant pondéré d\'abord ; les dates de clôture dépassées sont en évidence'), order: `${F.weighted} DESC`,
    cols: [[t('Deal', 'Affaire'), F.title, 6.4], [t('Stage', 'Étape'), F.stageName, 2.4], [t('Owner', 'Responsable'), F.owner, 3.6], [t('Amount', 'Montant'), F.amount, 2.4, money0], [t('Weighted', 'Pondéré'), F.weighted, 2.4, money0], [t('Close', 'Clôture'), F.close, 2.4, { ...dmy, FormatConditions: fc({ op: 'lessEqual', a: 'Date()-1', ...alert }) }]] });
  A.list({ name: N.next, desc: t('Activities still to do', 'Activités restant à faire'), source: query(Q.next), title: t('Next actions', 'Prochaines actions'), sub: t('Most overdue first; overdue days are highlighted', 'Les plus en retard d\'abord ; les jours de retard sont en évidence'), order: F.day,
    cols: [[t('Date', 'Date'), F.day, 2.4, dmy], [t('Kind', 'Genre'), F.kind, 2.8], [t('Company', 'Société'), F.coName, 4.4], [t('Owner', 'Responsable'), F.owner, 3.4], [t('Note', 'Remarque'), F.note, 4.4], [t('Overdue', 'Retard'), F.days, 1.6, { ...num, ...dayRule }]] });
  A.list({ name: N.res, desc: t('Results of each salesperson', 'Résultats de chaque commercial'), source: query(Q.owner), title: t('Results', 'Résultats'), sub: t('Open weighted pipeline, won amount, deals won and lost', 'Pipeline pondéré ouvert, montant gagné, affaires gagnées et perdues'), order: `${F.won} DESC`,
    cols: [[t('Salesperson', 'Commercial'), F.owner, 5], [t('Open weighted', 'Pondéré ouvert'), F.weighted, 3, money0], [t('Won', 'Gagné'), F.won, 3, money0], [t('Won deals', 'Gagnées'), F.wonCount, 2, num], [t('Lost deals', 'Perdues'), F.lost, 2, num]] });
  A.chartForm({ name: N.charts, desc: t('Funnel, forecast, results and won amount by industry', 'Entonnoir, prévisions, résultats et montant gagné par secteur'), title: t('Sales charts', 'Graphiques des ventes'), sub: t(`Amounts in ${cur}`, `Montants en ${cur}`), chartHeight: 8.4,
    charts: [{ name: 'chtFunnel', o: { type: 'barClustered', source: query(Q.funnel), axis: F.stageName, values: [F.count], title: t('Deals per stage', 'Affaires par étape') } },
      { name: 'chtForecast', o: { type: 'columnClustered', source: query(Q.forecast), axis: F.month, values: [F.weighted], title: t(`Weighted forecast by month (${cur})`, `Prévisions pondérées par mois (${cur})`) } },
      { name: 'chtOwner', o: { type: 'columnClustered', source: query(Q.owner), axis: F.owner, values: [F.weighted, F.won], names: [t('Open weighted', 'Pondéré ouvert'), t('Won', 'Gagné')], title: t(`Per salesperson (${cur})`, `Par commercial (${cur})`) } },
      { name: 'chtInd', o: { type: 'doughnut', source: query(Q.ind), axis: F.industry, values: [F.won], title: t('Won amount by industry', 'Montant gagné par secteur') } }] });

  // --- Reports ---
  A.report({ name: N.rPipe, desc: t('Open pipeline by stage (print-ready)', 'Pipeline ouvert par étape (prêt à imprimer)'), source: query(Q.open), title: t('Open pipeline', 'Pipeline ouvert'), sub: t('Grouped by stage, with amounts and weighted amounts', 'Regroupé par étape, avec montants et montants pondérés'), group: { field: F.stageName }, order: `${F.rank}, ${F.close}`, countWord: t('deals', 'affaires'),
    cols: [[t('Deal', 'Affaire'), F.title, 6.4], [t('Owner', 'Responsable'), F.owner, 3.6], [t('Close', 'Clôture'), F.close, 2.4, dmy], [t('Amount', 'Montant'), F.amount, 2.6, { ...money0, sum: true }], [t('Weighted', 'Pondéré'), F.weighted, 2.6, { ...money0, sum: true }]] });
  A.report({ name: N.rFc, desc: t('Weighted forecast by month, with a chart', 'Prévisions pondérées par mois, avec un graphique'), source: query(Q.forecast), title: t('Forecast', 'Prévisions'), sub: t('Open deals by expected close month', 'Affaires ouvertes par mois de clôture prévu'), order: F.month,
    chart: { type: 'columnClustered', source: query(Q.forecast), axis: F.month, values: [F.weighted], title: t(`Weighted amount (${cur})`, `Montant pondéré (${cur})`), height: 6.2 },
    cols: [[t('Month', 'Mois'), F.month, 4], [t('Deals', 'Affaires'), F.count, 3, { ...num, sum: true }], [t('Weighted', 'Pondéré'), F.weighted, 4, { ...money0, sum: true }]] });
  A.report({ name: N.rOwn, desc: t('Deals by salesperson (print-ready)', 'Affaires par commercial (prêt à imprimer)'), source: query(Q.detail), title: t('Deals by salesperson', 'Affaires par commercial'), sub: t('Every deal, grouped by owner', 'Toutes les affaires, regroupées par responsable'), group: { field: F.owner }, order: `${F.owner}, ${F.rank}`, countWord: t('deals', 'affaires'),
    cols: [[t('Deal', 'Affaire'), F.title, 6.4], [t('Stage', 'Étape'), F.stageName, 2.6], [t('Opened', 'Ouverte le'), F.opened, 2.4, dmy], [t('Amount', 'Montant'), F.amount, 2.8, { ...money0, sum: true }], [t('Weighted', 'Pondéré'), F.weighted, 2.8, { ...money0, sum: true }]] });

  // --- Dashboard ---
  A.home({ name: N.dash, desc: t('Home: weighted pipeline, open deals and the amount won in 90 days', 'Accueil : pipeline pondéré, affaires ouvertes et montant gagné en 90 jours'), appTitle: t('Sales pipeline', 'Pipeline commercial'),
    sub: `=DCount("*","${T.opp}") & " ${t('deals', 'affaires')} · " & DCount("*","${T.co}") & " ${t('companies', 'sociétés')}"`,
    nav: [[t('Overview', 'Vue d\'ensemble'), 'form', N.dash], [t('Opportunity', 'Opportunité'), 'form', N.opp], [t('Pipeline', 'Pipeline'), 'form', N.pipe], [t('Next actions', 'Prochaines actions'), 'form', N.next], [t('Results', 'Résultats'), 'form', N.res], [t('Charts', 'Graphiques'), 'form', N.charts]],
    kpis: [[t(`Weighted (${cur})`, `Pondéré (${cur})`), `=Format(DSum("[${F.weighted}]","${Q.open}"),"#,##0")`], [t('Open deals', 'Affaires ouvertes'), `=DCount("*","${Q.open}")`], [t(`Won 90 days (${cur})`, `Gagné 90 j (${cur})`), `=Format(DSum("[${F.amount}]","${Q.detail}","[${F.rank}]=5 And [${F.close}]>=Date()-90"),"#,##0")`]],
    list: { source: Q.top, name: F.label, qty: F.shown, unit: t('', cur), qtyWidth: 76, rows: 3, orderBy: `${F.weighted} DESC`, caption: t('Biggest weighted deals', 'Plus grosses affaires pondérées') },
    buttons: [[t('+ New deal', '+ Nouvelle affaire'), 'form', N.opp, { DataMode: 'add' }], [t('Next actions', 'Prochaines actions'), 'form', N.next]] });

  return A.finish({ startupForm: N.dash, appTitle: meta.title[lang], relationsLayout: gridLayout([T.co, T.opp, T.stage, T.ct, T.act], 3) });
}
