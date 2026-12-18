// M28 Marketing campaigns (Brut): channels, campaigns, leads and costs, with the cost per lead, the return of each campaign and a timeline of leads.
import { appBuilder, gridLayout, personName, companyName, emailOf, addDays, dayOffset, auto, text, money, date, fk, lk, query } from '../data/batch-m3.mjs';
import { rng, CATEGORIES } from '../lib.mjs';

export const meta = {
  id: 'm28', series: 'template', order: 28, style: 'brut', icon: 'Megaphone',
  category: CATEGORIES.business,
  title: { en: 'Marketing campaigns', fr: 'Campagnes marketing' },
  description: { en: 'Track campaigns by channel: what each one costs, how many leads and customers it brings, the cost per lead, the return on spend and the leads month by month.',
    fr: 'Suivez vos campagnes par canal : ce que chacune coûte, combien de prospects et de clients elle apporte, le coût par prospect, le retour sur dépense et les prospects mois par mois.' },
  tags: { en: ['marketing', 'campaigns', 'leads', 'cost per lead', 'ROI', 'channels'], fr: ['marketing', 'campagnes', 'prospects', 'coût par prospect', 'retour sur investissement', 'canaux'] },
};

export function build(lang) {
  const A = appBuilder(meta, lang);
  const { t, h, fc, alert } = A;
  const { fld, combo, shortDate } = h;
  const r = rng(2801);
  const cur = t('$', '€');

  const T = { ch: t('Channels', 'Canaux'), cp: t('Campaigns', 'Campagnes'), ld: t('Leads', 'Prospects'), cost: t('Costs', 'Coûts') };
  const F = {
    hId: t('ChannelID', 'CanalID'), ch: t('ChannelName', 'NomCanal'), cId: t('CampaignID', 'CampagneID'), cp: t('CampaignName', 'NomCampagne'), start: t('StartDate', 'DateDébut'), end: t('EndDate', 'DateFin'), budget: t('Budget', 'Budget'),
    lId: t('LeadID', 'ProspectID'), lead: t('LeadName', 'NomProspect'), email: t('Email', 'Courriel'), co: t('Company', 'Société'), created: t('CreatedOn', 'CrééLe'), status: t('Status', 'Statut'), value: t('Revenue', 'Chiffre d\'affaires'),
    kId: t('CostID', 'CoûtID'), day: t('CostDate', 'DateCoût'), item: t('Item', 'Poste'), amount: t('Amount', 'Montant'),
    spend: t('Spend', 'Dépense'), leads: t('LeadCount', 'NbProspects'), cust: t('Customers', 'Clients'), rev: t('RevenueTotal', 'CATotal'), cpl: t('CostPerLead', 'CoûtParProspect'), roi: t('ReturnPct', 'RetourPct'), month: t('Month', 'Mois'), label: t('Label', 'Libellé'), shown: t('Shown', 'Affiché'), chName: t('Channel', 'Canal'), cpName: t('Campaign', 'Campagne'),
  };
  const ST = { new: t('New', 'Nouveau'), qual: t('Qualified', 'Qualifié'), cust: t('Customer', 'Client'), lost: t('Lost', 'Perdu') };
  const CH = [t('Search ads', 'Publicité en ligne'), t('Social media', 'Réseaux sociaux'), t('Email', 'Courriel'), t('Events', 'Événements'), t('Content', 'Contenu'), t('Referral', 'Parrainage')];
  const Q = { spend: t('qrySpendByCampaign', 'qryDépenseParCampagne'), stat: t('qryLeadStats', 'qryStatsProspects'), res: t('qryCampaignResults', 'qryRésultatsCampagnes'), byCh: t('qryResultsByChannel', 'qryRésultatsParCanal'), month: t('qryLeadsByMonth', 'qryProspectsParMois'), cross: t('qryLeadsChannelMonth', 'qryProspectsCanalMois'),
    top: t('qryBestCampaigns', 'qryMeilleuresCampagnes'), lDet: t('qryLeadDetail', 'qryDétailProspects'), cLeads: t('qryCampaignLeads', 'qryProspectsCampagne'), cCosts: t('qryCampaignCosts', 'qryCoûtsCampagne'), costDet: t('qryCostDetail', 'qryDétailCoûts') };
  const N = { dash: t('frmDashboard', 'frmTableauDeBord'), cp: t('frmCampaign', 'frmCampagne'), ld: t('frmLead', 'frmProspect'), res: t('frmResults', 'frmRésultats'), leads: t('frmRecentLeads', 'frmProspectsRécents'), charts: t('frmMarketingCharts', 'frmGraphiquesMarketing'),
    subCost: t('sfrCampaignCosts', 'sfrCoûtsCampagne'), subLead: t('sfrCampaignLeads', 'sfrProspectsCampagne'), rRes: t('rptCampaignResults', 'rptRésultatsCampagnes'), rCost: t('rptCostsByCampaign', 'rptCoûtsParCampagne') };

  // --- Data ---
  const quality = [0.5, 0.3, 0.55, 0.45, 0.4, 0.7], perDay = [1.1, 0.8, 0.5, 0.35, 0.45, 0.25], pricePerDay = [90, 70, 70, 170, 90, 75];
  const camps = [], leads = [], costs = [];
  // a campaign is named after its channel and the season (or month) it starts in
  const SEASON = [t('winter', 'hiver'), t('winter', 'hiver'), t('spring', 'printemps'), t('spring', 'printemps'), t('spring', 'printemps'), t('summer', 'été'), t('summer', 'été'), t('summer', 'été'), t('autumn', 'automne'), t('autumn', 'automne'), t('autumn', 'automne'), t('winter', 'hiver')];
  const MONTH = [t('January', 'janvier'), t('February', 'février'), t('March', 'mars'), t('April', 'avril'), t('May', 'mai'), t('June', 'juin'), t('July', 'juillet'), t('August', 'août'), t('September', 'septembre'), t('October', 'octobre'), t('November', 'novembre'), t('December', 'décembre')];
  const taken = new Set();
  const campName = (ch, start) => { const iso = dayOffset(start), m = +iso.slice(5, 7) - 1, y = iso.slice(0, 4); let n = `${CH[ch]} – ${SEASON[m]} ${y}`; if (taken.has(n)) n = `${CH[ch]} – ${MONTH[m]} ${y}`; for (let k = 2; taken.has(n); k++) n = `${CH[ch]} – ${MONTH[m]} ${y} (${k})`; taken.add(n); return n; };   // the dates follow today's, so two starts of a channel can share a month
  for (let i = 0; i < 26; i++) {
    const ch = i % 6, len = r.between(21, 60), running = i === 25, start = running ? -r.between(10, 20) : -r.between(len + 5, 330 - (i % 3) * 20), end = running ? start + len : start + len;
    camps.push({ name: campName(ch, start), ch: ch + 1, start, end, budget: Math.round(len * pricePerDay[ch] * 1.15 / 50) * 50, running });
  }
  // the kind of cost depends on the channel
  const ITEMS = [[t('Ad spend', 'Achat média'), t('Ad spend', 'Achat média'), t('Freelance copy', 'Rédaction externe'), t('Tools', 'Outils')], [t('Ad spend', 'Achat média'), t('Design', 'Création graphique'), t('Freelance copy', 'Rédaction externe')],
    [t('Tools', 'Outils'), t('Design', 'Création graphique'), t('Freelance copy', 'Rédaction externe')], [t('Venue', 'Location de salle'), t('Printing', 'Impression'), t('Design', 'Création graphique'), t('Catering', 'Traiteur')],
    [t('Freelance copy', 'Rédaction externe'), t('Design', 'Création graphique'), t('Tools', 'Outils')], [t('Referral rewards', 'Récompenses de parrainage'), t('Printing', 'Impression'), t('Tools', 'Outils')]];
  const used = new Set();
  camps.forEach((c, ci) => {
    const ch = c.ch - 1, nCost = r.between(3, 6);
    const firstCost = costs.length;
    for (let n = 0; n < nCost; n++) costs.push({ cp: ci + 1, day: Math.min(0, c.start + Math.round((c.end - c.start) * n / Math.max(1, nCost - 1))), item: r.pick(ITEMS[ch]), amount: Math.round(c.budget * r.between(70, 110) / 100 / nCost / 5) * 5 });
    const firstLead = leads.length;
    for (let d = c.start; d <= Math.min(c.end, 0); d++) for (let n = Math.round(perDay[ch] * r.between(5, 18) / 10 * (d > c.end ? 0.3 : 1) + r.rnd(100) / 100); n > 0; n--) {
      const p = personName(lang, r), co = companyName(lang, r, used);
      const roll = r.rnd(1000) / 1000, st = roll < quality[ch] * 0.35 ? ST.cust : roll < 0.5 ? ST.qual : roll < 0.85 ? ST.lost : ST.new;
      leads.push({ cp: ci + 1, name: `${p.first} ${p.last}`, email: emailOf(p.first, p.last, 'prospect.example'), co, created: d, status: d > -20 && st === ST.lost ? ST.new : st, value: st === ST.cust ? r.between(2, 16) * 100 : 0 });
    }
    used.clear();
    // the revenue won is set so that the return on spend is plausible: 50 to 250 % (a few campaigns do poorly, the running one is still early)
    const spend = costs.slice(firstCost).reduce((a, x) => a + x.amount, 0), mine = leads.slice(firstLead);
    let won = mine.filter((l) => l.status === ST.cust);
    if (!won.length && mine.length) { mine[0].status = ST.cust; won = [mine[0]]; }
    const roi = c.running ? r.between(10, 70) : ci % 13 === 5 ? -r.between(10, 40) : ci % 7 === 3 ? r.between(15, 45) : r.between(60, 240);
    won.forEach((l) => { l.value = Math.max(50, Math.round(spend * (1 + roi / 100) / won.length * (0.7 + r.rnd(60) / 100) / 10) * 10); });
    mine.forEach((l) => { if (l.status !== ST.cust) l.value = 0; });
  });
  const vl = (vals) => ({ kind: 'values', values: vals, limitToList: true });

  // --- Tables ---
  A.table({ op: 'table.create', name: T.ch, description: t('Where campaigns run.', 'Où se déroulent les campagnes.'), fields: [auto(F.hId), text(F.ch, 30, { required: true })] });
  A.table({ op: 'table.create', name: T.cp, description: t('One row per campaign with its dates and budget.', 'Une ligne par campagne avec ses dates et son budget.'), fields: [auto(F.cId), text(F.cp, 60, { required: true, indexed: 'yesNoDuplicates' }), fk(F.hId, { lookup: lk(`SELECT [${F.hId}], [${F.ch}] FROM [${T.ch}]`, [0, 3600]) }), date(F.start, { required: true }), date(F.end), money(F.budget, { format: 'Currency', validationRule: '>=0' })],
    validationRule: `[${F.end}] Is Null Or [${F.end}]>=[${F.start}]`, validationText: t('A campaign cannot end before it starts.', 'Une campagne ne peut pas finir avant de commencer.') });
  A.table({ op: 'table.create', name: T.ld, description: t('People who answered a campaign; a customer carries the revenue won.', 'Personnes qui ont répondu à une campagne ; un client porte le chiffre d\'affaires gagné.'),
    fields: [auto(F.lId), fk(F.cId, { lookup: lk(`SELECT [${F.cId}], [${F.cp}] FROM [${T.cp}] ORDER BY [${F.start}] DESC`, [0, 5000]) }), text(F.lead, 60, { required: true }), text(F.email, 80), text(F.co, 60), date(F.created, { required: true, defaultValue: 'Date()', indexed: 'yesDuplicates' }), text(F.status, 20, { defaultValue: `"${ST.new}"`, indexed: 'yesDuplicates', lookup: vl([ST.new, ST.qual, ST.cust, ST.lost]) }), money(F.value, { format: 'Currency', validationRule: '>=0' })] });
  A.table({ op: 'table.create', name: T.cost, description: t('What each campaign cost, line by line.', 'Ce que chaque campagne a coûté, ligne par ligne.'), fields: [auto(F.kId), fk(F.cId, { lookup: lk(`SELECT [${F.cId}], [${F.cp}] FROM [${T.cp}] ORDER BY [${F.start}] DESC`, [0, 5000]) }), date(F.day, { required: true, defaultValue: 'Date()' }), text(F.item, 40), money(F.amount, { format: 'Currency', validationRule: '>0' })] });
  A.rows(T.ch, CH.map((n) => ({ [F.ch]: n })));
  A.rows(T.cp, camps.map((c) => ({ [F.cp]: c.name, [F.hId]: c.ch, [F.start]: dayOffset(c.start), [F.end]: dayOffset(c.end), [F.budget]: c.budget })));
  A.rows(T.ld, leads.map((l) => ({ [F.cId]: l.cp, [F.lead]: l.name, [F.email]: l.email, [F.co]: l.co, [F.created]: dayOffset(l.created), [F.status]: l.status, [F.value]: l.value })));
  A.rows(T.cost, costs.map((c) => ({ [F.cId]: c.cp, [F.day]: dayOffset(c.day), [F.item]: c.item, [F.amount]: c.amount })));
  A.rel(T.ch, F.hId, T.cp, F.hId, 'ChannelsCampaigns'); A.rel(T.cp, F.cId, T.ld, F.cId, 'CampaignsLeads'); A.rel(T.cp, F.cId, T.cost, F.cId, 'CampaignsCosts');

  // --- Queries ---
  A.query(Q.spend, t('Total spend per campaign.', 'Dépense totale par campagne.'), `SELECT [${F.cId}], Sum([${F.amount}]) AS [${F.spend}] FROM [${T.cost}] GROUP BY [${F.cId}]`);
  A.query(Q.stat, t('Leads, customers and revenue per campaign.', 'Prospects, clients et chiffre d\'affaires par campagne.'), `SELECT [${F.cId}], Count(*) AS [${F.leads}], Sum(IIf([${F.status}] = "${ST.cust}", 1, 0)) AS [${F.cust}], Sum([${F.value}]) AS [${F.rev}] FROM [${T.ld}] GROUP BY [${F.cId}]`);
  A.query(Q.res, t('Per campaign: spend, leads, customers, revenue, cost per lead and return on spend (%).', 'Par campagne : dépense, prospects, clients, chiffre d\'affaires, coût par prospect et retour sur dépense (%).'),
    `SELECT [${T.cp}].[${F.cId}], [${T.cp}].[${F.cp}], [${T.ch}].[${F.ch}] AS [${F.chName}], [${T.cp}].[${F.start}], [${T.cp}].[${F.budget}], Nz([${Q.spend}].[${F.spend}], 0) AS [${F.spend}], Nz([${Q.stat}].[${F.leads}], 0) AS [${F.leads}], Nz([${Q.stat}].[${F.cust}], 0) AS [${F.cust}], Nz([${Q.stat}].[${F.rev}], 0) AS [${F.rev}], IIf(Nz([${Q.stat}].[${F.leads}], 0) = 0, 0, Round(Nz([${Q.spend}].[${F.spend}], 0) / [${Q.stat}].[${F.leads}], 2)) AS [${F.cpl}], IIf(Nz([${Q.spend}].[${F.spend}], 0) = 0, 0, Round(100 * (Nz([${Q.stat}].[${F.rev}], 0) - [${Q.spend}].[${F.spend}]) / [${Q.spend}].[${F.spend}], 0)) AS [${F.roi}] FROM ((([${T.cp}] INNER JOIN [${T.ch}] ON [${T.cp}].[${F.hId}] = [${T.ch}].[${F.hId}]) LEFT JOIN [${Q.spend}] ON [${T.cp}].[${F.cId}] = [${Q.spend}].[${F.cId}]) LEFT JOIN [${Q.stat}] ON [${T.cp}].[${F.cId}] = [${Q.stat}].[${F.cId}])`, 'lists');
  A.query(Q.byCh, t('Spend, leads, revenue and cost per lead per channel.', 'Dépense, prospects, chiffre d\'affaires et coût par prospect par canal.'),
    `SELECT [${F.chName}], Sum([${F.spend}]) AS [${F.spend}], Sum([${F.leads}]) AS [${F.leads}], Sum([${F.cust}]) AS [${F.cust}], Sum([${F.rev}]) AS [${F.rev}], IIf(Sum([${F.leads}]) = 0, 0, Round(Sum([${F.spend}]) / Sum([${F.leads}]), 2)) AS [${F.cpl}] FROM [${Q.res}] GROUP BY [${F.chName}]`, 'lists');
  A.query(Q.lDet, t('Every lead with its campaign and channel.', 'Chaque prospect avec sa campagne et son canal.'),
    `SELECT [${T.ld}].[${F.lId}], [${T.ld}].[${F.cId}], [${T.ld}].[${F.lead}], [${T.ld}].[${F.co}], [${T.ld}].[${F.created}], [${T.ld}].[${F.status}], [${T.ld}].[${F.value}], [${T.cp}].[${F.cp}] AS [${F.cpName}], [${T.ch}].[${F.ch}] AS [${F.chName}], Format([${T.ld}].[${F.created}], "yyyy-mm") AS [${F.month}] FROM (([${T.ld}] INNER JOIN [${T.cp}] ON [${T.ld}].[${F.cId}] = [${T.cp}].[${F.cId}]) INNER JOIN [${T.ch}] ON [${T.cp}].[${F.hId}] = [${T.ch}].[${F.hId}])`, 'lists');
  A.query(Q.month, t('Leads per month (source of a chart).', 'Prospects par mois (source d\'un graphique).'), `SELECT [${F.month}], Count(*) AS [${F.leads}] FROM [${Q.lDet}] GROUP BY [${F.month}]`);
  A.direct(Q.cross, `TRANSFORM Count(*) AS [${F.leads}] SELECT [${F.chName}] FROM [${Q.lDet}] GROUP BY [${F.chName}] PIVOT [${F.month}]`, t('Leads of each channel month by month: a crosstab.', 'Prospects de chaque canal mois par mois : une analyse croisée.'), 'lists');
  A.query(Q.top, t('The three campaigns with the best return (dashboard list).', 'Les trois campagnes au meilleur retour (liste du tableau de bord).'), `SELECT TOP 3 [${F.cp}], [${F.roi}], Format([${F.roi}], "#,##0") AS [${F.shown}] FROM [${Q.res}] WHERE [${F.spend}] > 0 ORDER BY [${F.roi}] DESC`);
  A.query(Q.cLeads, t('Leads of a campaign (subform source).', 'Prospects d\'une campagne (source de sous-formulaire).'), `SELECT [${F.cId}], [${F.created}], [${F.lead}], [${F.co}], [${F.status}], [${F.value}] FROM [${T.ld}]`);
  A.query(Q.cCosts, t('Costs of a campaign (subform source).', 'Coûts d\'une campagne (source de sous-formulaire).'), `SELECT [${F.cId}], [${F.day}], [${F.item}], [${F.amount}] FROM [${T.cost}]`);
  A.query(Q.costDet, t('Every cost with its campaign.', 'Chaque coût avec sa campagne.'), `SELECT [${T.cost}].[${F.kId}], [${T.cp}].[${F.cp}] AS [${F.cpName}], [${T.cost}].[${F.day}], [${T.cost}].[${F.item}], [${T.cost}].[${F.amount}] FROM [${T.cost}] INNER JOIN [${T.cp}] ON [${T.cost}].[${F.cId}] = [${T.cp}].[${F.cId}]`, 'lists');

  // --- Forms ---
  const num = { TextAlign: 'right' }, money0 = { Format: 'currency', TextAlign: 'right' }, dmy = { Format: 'shortDate' };
  const box = (vals) => ({ kind: 'comboBox', props: { RowSourceType: 'valueList', RowSource: vals.join(';'), LimitToList: true } });
  const roiRule = { FormatConditions: fc({ op: 'lessEqual', a: '0', ...alert }) };
  A.sub({ name: N.subCost, desc: t('Costs of a campaign (subform)', 'Coûts d\'une campagne (sous-formulaire)'), source: query(Q.cCosts), order: F.day, cols: [[t('Date', 'Date'), F.day, 2.6, dmy], [t('Item', 'Poste'), F.item, 7], [t('Amount', 'Montant'), F.amount, 3, money0]] });
  A.sub({ name: N.subLead, desc: t('Leads of a campaign (subform)', 'Prospects d\'une campagne (sous-formulaire)'), source: query(Q.cLeads), order: `${F.created} DESC`, cols: [[t('Date', 'Date'), F.created, 2.6, dmy], [t('Lead', 'Prospect'), F.lead, 4.4], [t('Company', 'Société'), F.co, 4.4], [t('Status', 'Statut'), F.status, 2.4], [t('Revenue', 'CA'), F.value, 2.4, money0]] });
  A.card({ name: N.cp, desc: t('Define a campaign and enter its costs', 'Définir une campagne et saisir ses coûts'), tbl: T.cp, title: t('Campaign', 'Campagne'), sub: t('Dates, budget and every cost line below', 'Dates, budget et toutes les lignes de coût en dessous'),
    items: [fld(F.cp, t('Campaign', 'Campagne'), 11), combo(F.hId, t('Channel', 'Canal'), 6.4, `SELECT [${F.hId}], [${F.ch}] FROM [${T.ch}]`, '0;3600'), fld(F.start, t('Starts', 'Début'), 3.8, { props: shortDate }), fld(F.end, t('Ends', 'Fin'), 3.8, { props: shortDate }), fld(F.budget, t('Budget', 'Budget'), 4, { props: money0 })],
    subform: { name: N.subCost, caption: t('Costs', 'Coûts'), height: 4.4, link: F.cId } });
  A.card({ name: N.ld, desc: t('Enter and qualify a lead', 'Saisir et qualifier un prospect'), tbl: T.ld, title: t('Lead', 'Prospect'), sub: t('A customer carries the revenue won', 'Un client porte le chiffre d\'affaires gagné'),
    items: [fld(F.lead, t('Name', 'Nom'), 8.6), fld(F.co, t('Company', 'Société'), 8.8), fld(F.email, t('Email', 'Courriel'), 8.6), combo(F.cId, t('Campaign', 'Campagne'), 8.8, `SELECT [${F.cId}], [${F.cp}] FROM [${T.cp}] ORDER BY [${F.start}] DESC`, '0;5000'), fld(F.created, t('Created', 'Créé le'), 3.8, { props: shortDate }), fld(F.status, t('Status', 'Statut'), 4.2, box([ST.new, ST.qual, ST.cust, ST.lost])), fld(F.value, t('Revenue', 'CA'), 4, { props: money0 })] });
  A.list({ name: N.res, desc: t('Results of every campaign', 'Résultats de chaque campagne'), source: query(Q.res), title: t('Campaign results', 'Résultats des campagnes'), sub: t('Best return first; a negative return is highlighted', 'Meilleur retour d\'abord ; un retour négatif est en évidence'), order: `${F.roi} DESC`,
    cols: [[t('Campaign', 'Campagne'), F.cp, 5], [t('Channel', 'Canal'), F.chName, 3], [t('Spend', 'Dépense'), F.spend, 2.2, money0], [t('Leads', 'Prospects'), F.leads, 1.8, num], [t('Customers', 'Clients'), F.cust, 1.8, num], [t('Per lead', 'Par prospect'), F.cpl, 2, money0], [t('Return %', 'Retour %'), F.roi, 1.8, { ...num, ...roiRule }]] });
  A.list({ name: N.leads, desc: t('The latest leads', 'Les derniers prospects'), source: query(Q.lDet), title: t('Recent leads', 'Prospects récents'), sub: t('Newest first', 'Les plus récents d\'abord'), order: `${F.created} DESC`,
    cols: [[t('Date', 'Date'), F.created, 2.4, dmy], [t('Lead', 'Prospect'), F.lead, 4], [t('Company', 'Société'), F.co, 4.2], [t('Campaign', 'Campagne'), F.cpName, 4.8], [t('Status', 'Statut'), F.status, 2.2], [t('Revenue', 'CA'), F.value, 2.2, money0]] });
  A.chartForm({ name: N.charts, desc: t('Leads over time, spend and cost per lead by channel, customers by campaign', 'Prospects dans le temps, dépense et coût par prospect par canal, clients par campagne'), title: t('Marketing charts', 'Graphiques du marketing'), sub: t(`Amounts in ${cur}`, `Montants en ${cur}`), chartHeight: 8.4,
    charts: [{ name: 'chtMonth', o: { type: 'line', source: query(Q.month), axis: F.month, values: [F.leads], title: t('Leads per month', 'Prospects par mois'), seriesExtra: [{ marker: true }] } },
      { name: 'chtSpend', o: { type: 'columnClustered', source: query(Q.byCh), axis: F.chName, values: [F.spend, F.rev], names: [t('Spend', 'Dépense'), t('Revenue', 'CA')], title: t(`Spend and revenue by channel (${cur})`, `Dépense et CA par canal (${cur})`) } },
      { name: 'chtCpl', o: { type: 'barClustered', source: query(Q.byCh), axis: F.chName, values: [F.cpl], title: t(`Cost per lead (${cur})`, `Coût par prospect (${cur})`) } },
      { name: 'chtLeads', o: { type: 'doughnut', source: query(Q.byCh), axis: F.chName, values: [F.leads], title: t('Leads by channel', 'Prospects par canal') } }] });

  // --- Reports ---
  A.report({ name: N.rRes, desc: t('Campaign results by channel, with a chart', 'Résultats des campagnes par canal, avec un graphique'), source: query(Q.res), title: t('Campaign results', 'Résultats des campagnes'), sub: t('Grouped by channel', 'Regroupés par canal'), group: { field: F.chName }, order: `${F.chName}, ${F.start}`, countWord: t('campaigns', 'campagnes'),
    chart: { type: 'columnClustered', source: query(Q.byCh), axis: F.chName, values: [F.spend, F.rev], names: [t('Spend', 'Dépense'), t('Revenue', 'CA')], title: t(`Spend and revenue (${cur})`, `Dépense et CA (${cur})`), height: 6 },
    cols: [[t('Campaign', 'Campagne'), F.cp, 5], [t('Spend', 'Dépense'), F.spend, 2.4, { ...money0, sum: true }], [t('Leads', 'Prospects'), F.leads, 1.8, { ...num, sum: true }], [t('Customers', 'Clients'), F.cust, 1.8, { ...num, sum: true }], [t('Revenue', 'CA'), F.rev, 2.6, { ...money0, sum: true }], [t('Return %', 'Retour %'), F.roi, 1.8, num]] });
  A.report({ name: N.rCost, desc: t('Every cost by campaign (print-ready)', 'Tous les coûts par campagne (prêt à imprimer)'), source: query(Q.costDet), title: t('Costs by campaign', 'Coûts par campagne'), sub: t('Each cost line, with the total of the campaign', 'Chaque ligne de coût, avec le total de la campagne'), group: { field: F.cpName }, order: `${F.cpName}, ${F.day}`, countWord: t('lines', 'lignes'),
    cols: [[t('Date', 'Date'), F.day, 2.6, dmy], [t('Item', 'Poste'), F.item, 7], [t('Amount', 'Montant'), F.amount, 3, { ...money0, sum: true }]] });

  // --- Dashboard ---
  A.home({ name: N.dash, desc: t('Home: leads of the last 30 days, spend of the last 90 days and the overall cost per lead', 'Accueil : prospects des 30 derniers jours, dépense des 90 derniers jours et coût moyen par prospect'), appTitle: t('Marketing campaigns', 'Campagnes marketing'),
    sub: `=DCount("*","${T.cp}") & " ${t('campaigns', 'campagnes')} · " & DCount("*","${T.ld}") & " ${t('leads', 'prospects')}"`,
    nav: [[t('Overview', 'Vue d\'ensemble'), 'form', N.dash], [t('Campaign', 'Campagne'), 'form', N.cp], [t('Lead', 'Prospect'), 'form', N.ld], [t('Results', 'Résultats'), 'form', N.res], [t('Leads', 'Prospects'), 'form', N.leads], [t('Charts', 'Graphiques'), 'form', N.charts]],
    kpis: [[t('Leads, 30 days', 'Prospects, 30 j'), `=DCount("*","${T.ld}","[${F.created}]>=Date()-30")`], [t(`Spend 90 d (${cur})`, `Dépense 90 j (${cur})`), `=Format(DSum("[${F.amount}]","${T.cost}","[${F.day}]>=Date()-90"),"#,##0")`], [t(`Per lead (${cur})`, `Par prospect (${cur})`), `=Format(DSum("[${F.amount}]","${T.cost}")/DCount("*","${T.ld}"),"0.00")`]],
    list: { source: Q.top, name: F.cp, qty: F.shown, unit: '%', qtyWidth: 76, rows: 3, orderBy: `${F.roi} DESC`, caption: t('Best return on spend', 'Meilleur retour sur dépense') },
    buttons: [[t('+ New lead', '+ Nouveau prospect'), 'form', N.ld, { DataMode: 'add' }], [t('Results', 'Résultats'), 'form', N.res]] });

  return A.finish({ startupForm: N.dash, appTitle: meta.title[lang], relationsLayout: gridLayout([T.ch, T.cp, T.ld, T.cost], 3) });
}
