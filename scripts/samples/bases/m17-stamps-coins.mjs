// M17 Stamps and coins (Encre): countries, series, the catalog of issues, the items owned and their valuations. English and French from one structure: t(en, fr).
import { CATEGORIES, cardPng, rng, dayOffset, auto, text, int, money, date, memo, table, query, run, act, today } from '../lib.mjs';
import { fk } from '../data/helpers.mjs';
import { app } from '../data/batch-m2.mjs';

export const meta = {
  id: 'm17', series: 'template', order: 17, style: 'encre', icon: 'Stamp',
  category: CATEGORIES.collections,
  title: { en: 'Stamps and coins', fr: 'Timbres et monnaies' },
  description: { en: 'Catalog the stamps and coins you own against the full list of each series, see which issues are still missing, and follow how the value of your collection grows.',
    fr: 'Cataloguez les timbres et les pièces que vous possédez face à la liste complète de chaque série, voyez quelles émissions manquent et suivez la valeur de votre collection.' },
  tags: { en: ['stamps', 'coins', 'collection', 'valuation', 'series'], fr: ['timbres', 'monnaies', 'collection', 'valeur', 'séries'] },
};

export function build(lang) {
  const A = app(meta, lang), { t, k, h } = A, { fld, combo } = h;
  const T = { cty: t('Countries', 'Pays'), ser: t('Series', 'Séries'), iss: t('Issues', 'Émissions'), item: t('Items', 'Pièces'), val: t('Valuations', 'Estimations') };
  const F = { cid: t('CountryID', 'PaysID'), country: t('Country', 'Pays'),
    sid: t('SeriesID', 'SérieID'), series: t('Series', 'Série'), kind: t('Kind', 'Sorte'), from: t('FirstYear', 'PremièreAnnée'),
    iid: t('IssueID', 'ÉmissionID'), no: t('Number', 'Numéro'), denom: t('Denomination', 'ValeurFaciale'), year: t('Year', 'Année'), cat: t('CatalogValue', 'CoteCatalogue'), issue: t('Issue', 'Émission'),
    xid: t('ItemID', 'PièceID'), pic: t('Picture', 'Photo'), cond: t('Condition', 'État'), acq: t('Acquired', 'Acquis'), paid: t('PricePaid', 'PrixPayé'), where: t('Location', 'Emplacement'), notes: t('Notes', 'Remarques'),
    vid: t('ValuationID', 'EstimationID'), vdate: t('ValuationDate', 'DateEstimation'), value: t('Value', 'Valeur'),
    last: t('LastDate', 'DernièreDate'), now: t('CurrentValue', 'ValeurActuelle'), n: t('Count', 'Nombre'), owned: t('Owned', 'Possédées'), total: t('IssuesInSeries', 'ÉmissionsDeLaSérie'), missing: t('Missing', 'Manquantes'), label: t('Label', 'Libellé'), gain: t('Gain', 'Plus-value') };
  const KIND = { st: t('Stamp', 'Timbre'), co: t('Coin', 'Pièce') };
  const COND = [t('Mint', 'Neuf'), t('Excellent', 'Excellent'), t('Good', 'Bon'), t('Fair', 'Passable')];
  const Q = { det: t('qryCollection', 'qryCollection'), last: t('qryLatestValuationDate', 'qryDateDernièreEstimation'), cur: t('qryCurrentValues', 'qryValeursActuelles'), miss: t('qryMissingIssues', 'qryÉmissionsManquantes'), perSer: t('qryIssuesPerSeries', 'qryÉmissionsParSérie'),
    ownSer: t('qryOwnedPerSeries', 'qryPossédéesParSérie'), prog: t('qrySeriesProgress', 'qryAvancementSéries'), almost: t('qryAlmostComplete', 'qrySériesPresqueComplètes'), hist: t('qryValueHistory', 'qryHistoriqueValeur'), byCty: t('qryValueByCountry', 'qryValeurParPays'), info: t('qryIssueInfo', 'qryInfoÉmissions') };
  const G = { start: t('Start', 'Accueil'), entry: t('Data entry', 'Saisie'), lists: t('Lists', 'Listes'), reports: t('Reports and charts', 'États et graphiques'), q: t('Queries', 'Requêtes'), data: t('Data', 'Données') };
  A.order(G.start, G.entry, G.lists, G.reports, G.q, G.data, A.hidden);
  const FORM = { item: t('frmItem', 'frmPièce'), ser: t('frmSeries', 'frmSérie'), val: t('frmValuation', 'frmEstimation'), il: t('lstItems', 'lstPièces'), ml: t('lstMissing', 'lstManquantes'), pl: t('lstProgress', 'lstAvancement'),
    charts: t('frmValueCharts', 'frmGraphiquesValeur'), subV: t('sfrmItemValuations', 'sfrmEstimationsPièce'), subI: t('sfrmSeriesIssues', 'sfrmÉmissionsSérie'), home: t('frmStampsHome', 'frmAccueilTimbres') };
  const RPT = { col: t('rptCollectionBySeries', 'rptCollectionParSérie'), miss: t('rptMissingIssues', 'rptÉmissionsManquantes') };

  // --- Data ---
  const r = rng(1701);
  const ctys = [t('United Kingdom', 'Royaume-Uni'), t('France', 'France'), t('Germany', 'Allemagne'), t('Italy', 'Italie'), t('Canada', 'Canada'), t('Japan', 'Japon'), t('Switzerland', 'Suisse'), t('Australia', 'Australie')].map((n) => ({ [F.country]: n }));
  const sNames = lang === 'fr' ? ['Oiseaux des prés', 'Phares côtiers', 'Centenaire de la gare', 'Fleurs sauvages', 'Courrier ancien', 'Ponts célèbres', 'Papillons', 'Marché de Noël', 'Voiliers', 'Montagnes', 'Instruments de musique', 'Moulins à vent']
    : ['Birds of the Meadow', 'Coastal Lighthouses', 'Station Centenary', 'Wild Flowers', 'Early Mail', 'Famous Bridges', 'Butterflies', 'Winter Market', 'Sailing Ships', 'Mountains', 'Musical Instruments', 'Windmills'];
  const cNames = lang === 'fr' ? ['Petits sous du port', 'Les rois de la forêt', 'Monnaies du marché', 'Jetons du phare', 'Pièces du jubilé', 'Les saisons', 'Écus des collines', 'Médailles du fleuve', 'Pièces de la foire', 'Les métiers', 'Écus du moulin', 'Les cloches']
    : ['Harbor Pennies', 'Kings of the Forest', 'Market Coins', 'Lighthouse Tokens', 'Jubilee Coins', 'The Seasons', 'Hill Crowns', 'River Medals', 'Fair Coins', 'The Trades', 'Mill Crowns', 'The Bells'];
  // face values of each country's own currency (countries in the order above)
  const DEN = [['1p', '2p', '5p', '10p', '20p', '50p', '£1', '£2'], ['1 c', '5 c', '10 c', '20 c', '50 c', '1 franc', '2 francs', '5 francs'], ['1 pf', '2 pf', '5 pf', '10 pf', '50 pf', '1 DM', '2 DM', '5 DM'], ['5 lire', '10 lire', '20 lire', '50 lire', '100 lire', '200 lire', '500 lire', '1000 lire'],
    ['1¢', '5¢', '10¢', '25¢', '50¢', '$1', '$2'], ['1 yen', '5 yen', '10 yen', '50 yen', '100 yen', '500 yen'], ['1 rappen', '5 rappen', '10 rappen', '20 rappen', '1 franc', '2 francs', '5 francs'], ['1c', '2c', '5c', '10c', '20c', '50c', '$1', '$2']];
  const series = [], issues = [], items = [], vals = [], seriesP = [];
  [...sNames.map((n) => [n, KIND.st]), ...cNames.map((n) => [n, KIND.co])].forEach(([name, kind], si) => {
    const n = 8 + (si * 3) % 9, y0 = r.between(1952, 2015), ci = si % ctys.length, dn = DEN[ci];
    seriesP.push(r.chance(0.2) ? 0.97 : 0.5 + r.rand() * 0.4);   // a few series are nearly complete
    series.push({ [F.series]: name, [F.cid]: ci + 1, [F.kind]: kind, [F.from]: y0 });
    for (let i = 1; i <= n; i++) issues.push({ [F.sid]: si + 1, [F.no]: i, [F.denom]: dn[(kind === KIND.st ? i + 1 : i - 1) % dn.length], [F.year]: y0 + Math.floor((i - 1) / 3), [F.cat]: [1, 2, 3, 5, 8, 12, 20, 35, 60][r.rnd(9)] + (i % 4) });
  });
  const dates = [-560, -380, -200, -25].map(dayOffset);
  issues.forEach((is, ii) => {
    if (!r.chance(seriesP[is[F.sid] - 1])) return;
    const xid = items.length + 1, paid = Math.max(1, Math.round(is[F.cat] * (0.4 + r.rnd(70) / 100)));
    items.push({ [F.iid]: ii + 1, [F.cond]: r.pick(COND), [F.acq]: dayOffset(-r.between(600, 3000)), [F.paid]: paid, [F.where]: t(`Album ${1 + (is[F.sid] % 6)}, page ${1 + Math.floor(is[F.no] / 4)}`, `Classeur ${1 + (is[F.sid] % 6)}, page ${1 + Math.floor(is[F.no] / 4)}`), [F.notes]: r.chance(0.08) ? t('Small crease, rare variety.', 'Petit pli, variété rare.') : null });
    let v = paid; dates.forEach((d) => { v = Math.max(1, Math.round(v * (0.95 + r.rnd(20) / 100) * 10) / 10); vals.push({ [F.xid]: xid, [F.vdate]: d, [F.value]: Math.round(v * 100) / 100 }); });
  });
  const pics = items.filter((_, i) => i % 3 === 0).map((it) => ({ table: T.item, keyField: F.xid, key: items.indexOf(it) + 1, field: F.pic, files: [{ name: `item-${items.indexOf(it) + 1}.png`, bytes: cardPng({ text: issues[it[F.iid] - 1][F.denom].replace(/[^A-Za-z0-9]/g, '').slice(0, 3), size: 96, bg: A.colors[(issues[it[F.iid] - 1][F.sid] - 1) % 4], fg: '#ffffff' }) }] }));

  A.table(G.data, T.cty, t('Countries of issue.', 'Pays d\'émission.'), [auto(F.cid), text(F.country, 40, { required: true, indexed: 'yesNoDuplicates' })], ctys);
  A.table(G.data, T.ser, t('Stamp and coin series.', 'Séries de timbres et de pièces.'), [auto(F.sid), text(F.series, 60, { required: true }), fk(F.cid), text(F.kind, 12, { indexed: 'yesDuplicates' }), int(F.from)], series);
  A.table(G.data, T.iss, t('The catalog: every issue of every series, owned or not.', 'Le catalogue : chaque émission de chaque série, possédée ou non.'), [auto(F.iid), fk(F.sid), int(F.no, { required: true }), text(F.denom, 30), int(F.year), money(F.cat, { format: 'Currency' })], issues);
  A.table(G.data, T.item, t('What you own: one row per stamp or coin.', 'Ce que vous possédez : une ligne par timbre ou pièce.'), [auto(F.xid), fk(F.iid, { indexed: 'yesNoDuplicates' }), text(F.cond, 20), date(F.acq), money(F.paid, { format: 'Currency', validationRule: '>=0', validationText: t('The price cannot be negative.', 'Le prix ne peut pas être négatif.') }), text(F.where, 40), memo(F.notes), { name: F.pic, type: 'attachment' }], items);
  A.table(G.data, T.val, t('Valuations over time.', 'Estimations au fil du temps.'), [auto(F.vid), fk(F.xid), date(F.vdate, { required: true, indexed: 'yesDuplicates' }), money(F.value, { required: true, format: 'Currency' })], vals);
  A.rel(T.cty, F.cid, T.ser, F.cid, 'CountriesSeries'); A.rel(T.ser, F.sid, T.iss, F.sid, 'SeriesIssues', { cascadeDelete: true }); A.rel(T.iss, F.iid, T.item, F.iid, 'IssuesItems'); A.rel(T.item, F.xid, T.val, F.xid, 'ItemsValuations', { cascadeDelete: true });

  // --- Queries ---
  A.query(G.q, Q.info, t('Issues with their series and country.', 'Émissions avec leur série et leur pays.'), `SELECT [${T.iss}].[${F.iid}], [${T.ser}].[${F.sid}], [${T.ser}].[${F.series}], [${T.cty}].[${F.country}], [${T.ser}].[${F.kind}], [${T.iss}].[${F.no}], [${T.iss}].[${F.denom}], [${T.iss}].[${F.year}], [${T.iss}].[${F.cat}], [${T.ser}].[${F.series}] & " #" & [${T.iss}].[${F.no}] AS [${F.issue}] FROM [${T.cty}] INNER JOIN ([${T.ser}] INNER JOIN [${T.iss}] ON [${T.ser}].[${F.sid}] = [${T.iss}].[${F.sid}]) ON [${T.cty}].[${F.cid}] = [${T.ser}].[${F.cid}]`);
  A.query(G.q, Q.last, t('The date of the latest valuation of each item.', 'La date de la dernière estimation de chaque pièce.'), `SELECT [${F.xid}], Max([${F.vdate}]) AS [${F.last}] FROM [${T.val}] GROUP BY [${F.xid}]`);
  A.query(G.q, Q.cur, t('Current value of each item (its latest valuation).', 'Valeur actuelle de chaque pièce (sa dernière estimation).'), `SELECT [${T.val}].[${F.xid}], [${T.val}].[${F.value}] AS [${F.now}] FROM [${T.val}] INNER JOIN [${Q.last}] ON ([${T.val}].[${F.xid}] = [${Q.last}].[${F.xid}]) AND ([${T.val}].[${F.vdate}] = [${Q.last}].[${F.last}])`);
  A.query(G.q, Q.det, t('Every item with its issue, price paid and current value (the price paid until its first valuation).', 'Chaque pièce avec son émission, son prix et sa valeur actuelle (le prix payé tant qu\'elle n\'est pas estimée).'), `SELECT [${T.item}].[${F.xid}], [${Q.info}].[${F.issue}], [${Q.info}].[${F.series}], [${Q.info}].[${F.country}], [${Q.info}].[${F.kind}], [${Q.info}].[${F.denom}], [${Q.info}].[${F.year}], [${T.item}].[${F.cond}], [${T.item}].[${F.paid}], Nz([${Q.cur}].[${F.now}], [${T.item}].[${F.paid}]) AS [${F.now}], Nz([${Q.cur}].[${F.now}], [${T.item}].[${F.paid}]) - [${T.item}].[${F.paid}] AS [${F.gain}], [${T.item}].[${F.where}] FROM ([${Q.info}] INNER JOIN [${T.item}] ON [${Q.info}].[${F.iid}] = [${T.item}].[${F.iid}]) LEFT JOIN [${Q.cur}] ON [${T.item}].[${F.xid}] = [${Q.cur}].[${F.xid}]`);
  A.query(G.q, Q.miss, t('Issues you do not own yet (unmatched query).', 'Émissions que vous ne possédez pas encore (requête sans correspondance).'), `SELECT [${Q.info}].[${F.series}], [${Q.info}].[${F.country}], [${Q.info}].[${F.no}], [${Q.info}].[${F.denom}], [${Q.info}].[${F.year}], [${Q.info}].[${F.cat}] FROM [${Q.info}] LEFT JOIN [${T.item}] ON [${Q.info}].[${F.iid}] = [${T.item}].[${F.iid}] WHERE [${T.item}].[${F.xid}] IS NULL ORDER BY [${Q.info}].[${F.series}], [${Q.info}].[${F.no}]`);
  A.query(G.q, Q.perSer, t('Number of issues in each series.', 'Nombre d\'émissions de chaque série.'), `SELECT [${F.sid}], Count(*) AS [${F.total}] FROM [${T.iss}] GROUP BY [${F.sid}]`);
  A.query(G.q, Q.ownSer, t('Number of issues you own in each series.', 'Nombre d\'émissions possédées de chaque série.'), `SELECT [${T.iss}].[${F.sid}], Count(*) AS [${F.owned}] FROM [${T.iss}] INNER JOIN [${T.item}] ON [${T.iss}].[${F.iid}] = [${T.item}].[${F.iid}] GROUP BY [${T.iss}].[${F.sid}]`);
  A.query(G.q, Q.prog, t('Progress of each series: issues, owned and missing.', 'Avancement de chaque série : émissions, possédées et manquantes.'), `SELECT [${T.ser}].[${F.sid}], [${T.ser}].[${F.series}], [${T.ser}].[${F.kind}], [${Q.perSer}].[${F.total}], Nz([${Q.ownSer}].[${F.owned}], 0) AS [${F.owned}], [${Q.perSer}].[${F.total}] - Nz([${Q.ownSer}].[${F.owned}], 0) AS [${F.missing}] FROM ([${T.ser}] INNER JOIN [${Q.perSer}] ON [${T.ser}].[${F.sid}] = [${Q.perSer}].[${F.sid}]) LEFT JOIN [${Q.ownSer}] ON [${T.ser}].[${F.sid}] = [${Q.ownSer}].[${F.sid}]`);
  A.query(G.q, Q.almost, t('The three series closest to completion.', 'Les trois séries les plus proches d\'être complètes.'), `SELECT TOP 3 [${F.series}] AS [${F.label}], [${F.missing}] FROM [${Q.prog}] WHERE [${F.missing}] > 0 ORDER BY [${F.missing}], [${F.series}]`);
  A.query(G.q, Q.hist, t('Total value of the collection at each valuation date.', 'Valeur totale de la collection à chaque date d\'estimation.'), `SELECT [${F.vdate}], Sum([${F.value}]) AS [${F.value}] FROM [${T.val}] GROUP BY [${F.vdate}] ORDER BY [${F.vdate}]`);
  A.query(G.q, Q.byCty, t('Current value by country.', 'Valeur actuelle par pays.'), `SELECT [${F.country}], Count(*) AS [${F.n}], Sum([${F.now}]) AS [${F.now}] FROM [${Q.det}] GROUP BY [${F.country}] ORDER BY Sum([${F.now}]) DESC`);

  // --- Forms ---
  A.subForm(A.hidden, FORM.subV, t('Valuations of an item (subform).', 'Estimations d\'une pièce (sous-formulaire).'), table(T.val), [[t('Date', 'Date'), F.vdate, 3, { Format: 'shortDate' }], [t('Value', 'Valeur'), F.value, 3, A.money]]);
  A.subForm(A.hidden, FORM.subI, t('Issues of a series (subform).', 'Émissions d\'une série (sous-formulaire).'), table(T.iss), [[t('No.', 'N°'), F.no, 1.4, A.right], [t('Face value', 'Valeur faciale'), F.denom, 3.4], [t('Year', 'Année'), F.year, 2, A.right], [t('Catalog', 'Cote'), F.cat, 2.6, A.money]]);
  A.card(G.entry, FORM.item, t('One item with its valuations', 'Une pièce avec ses estimations'), table(T.item), t('Item', 'Pièce'), t('A stamp or coin you own, and what it is worth', 'Un timbre ou une pièce que vous possédez, et sa valeur'),
    [combo(F.iid, t('Issue', 'Émission'), 10, `SELECT [${F.iid}], [${F.issue}] FROM [${Q.info}] ORDER BY [${F.issue}]`, '0;6800'), fld(F.cond, t('Condition', 'État'), 4, { kind: 'comboBox', props: { RowSourceType: 'valueList', RowSource: COND.join(';'), ColumnCount: 1 } }), fld(F.pic, t('Picture', 'Photo'), 4, { kind: 'attachment', height: 2.6, props: { BackColor: '#ffffff' } }), fld(F.acq, t('Acquired on', 'Acquis le'), 4.2, { props: A.date }), fld(F.paid, t('Price paid', 'Prix payé'), 3.4, { props: A.money }), fld(F.where, t('Location', 'Emplacement'), 7), fld(F.notes, t('Notes', 'Remarques'), 12)],
    A.withSub(t('VALUATIONS', 'ESTIMATIONS'), FORM.subV, F.xid, 4));
  A.card(G.entry, FORM.val, t('One valuation', 'Une estimation'), table(T.val), t('Valuation', 'Estimation'), t('Note what an item is worth today', 'Notez ce que vaut une pièce aujourd\'hui'),
    [combo(F.xid, t('Item', 'Pièce'), 10, `SELECT [${F.xid}], [${F.issue}] FROM [${Q.det}] ORDER BY [${F.issue}]`, '0;6800'), fld(F.vdate, t('Date', 'Date'), 4.2, { props: A.date }), fld(F.value, t('Value', 'Valeur'), 3.4, { props: A.money })]);
  A.card(G.entry, FORM.ser, t('One series with its issues', 'Une série avec ses émissions'), table(T.ser), t('Series', 'Série'), t('The checklist of a series', 'La liste de contrôle d\'une série'),
    [fld(F.series, t('Series', 'Série'), 9), combo(F.cid, t('Country', 'Pays'), 6, `SELECT [${F.cid}], [${F.country}] FROM [${T.cty}] ORDER BY [${F.country}]`, '0;4200'), fld(F.kind, t('Kind', 'Sorte'), 3.4, { kind: 'comboBox', props: { RowSourceType: 'valueList', RowSource: Object.values(KIND).join(';'), ColumnCount: 1 } }), fld(F.from, t('First year', 'Première année'), 3.4)], A.withSub(t('ISSUES', 'ÉMISSIONS'), FORM.subI, F.sid, 5));
  A.list(G.lists, FORM.il, t('The collection', 'La collection'), query(Q.det), t('Collection', 'Collection'), t('Items worth less than you paid in red', 'Pièces valant moins que le prix payé en rouge'),
    [[t('Issue', 'Émission'), F.issue, 5.6, { FontWeight: 'bold' }], [t('Country', 'Pays'), F.country, 3, {}], [t('Condition', 'État'), F.cond, 2.4], [t('Paid', 'Payé'), F.paid, 2.4, A.money], [t('Value', 'Valeur'), F.now, 2.4, A.money], [t('Gain', 'Gain'), F.gain, 2.4, { ...A.money, FormatConditions: A.fc({ op: 'expression', a: `[${F.gain}] < 0`, fore: A.red, bold: true }, { op: 'expression', a: `[${F.gain}] > 0`, fore: A.green }) }]],
    { props: { OrderBy: F.issue }, totals: [[t('Total value', 'Valeur totale'), `=Sum([${F.now}])`, 1.2, 4, A.money]] });
  A.list(G.lists, FORM.ml, t('Missing issues', 'Émissions manquantes'), query(Q.miss), t('Missing issues', 'Émissions manquantes'), t('Your shopping list, series by series', 'Votre liste de courses, série par série'),
    [[t('Series', 'Série'), F.series, 6, { FontWeight: 'bold' }], [t('Country', 'Pays'), F.country, 3, {}], [t('No.', 'N°'), F.no, 1.4, A.right], [t('Face value', 'Valeur faciale'), F.denom, 3], [t('Year', 'Année'), F.year, 1.8, A.right], [t('Catalog', 'Cote'), F.cat, 2.4, A.money]], { totals: [[t('Catalog value', 'Valeur de cote'), `=Sum([${F.cat}])`, 1.2, 4, A.money]] });
  A.list(G.lists, FORM.pl, t('Progress of each series', 'Avancement de chaque série'), query(Q.prog), t('Series progress', 'Avancement des séries'), t('Complete series in green', 'Séries complètes en vert'),
    [[t('Series', 'Série'), F.series, 7, { FontWeight: 'bold' }], [t('Kind', 'Sorte'), F.kind, 2.6], [t('Issues', 'Émissions'), F.total, 2.4, A.right], [t('Owned', 'Possédées'), F.owned, 2.4, A.right], [t('Missing', 'Manquantes'), F.missing, 2.6, { ...A.right, FormatConditions: A.fc({ op: 'expression', a: `[${F.missing}] = 0`, fore: A.green, bold: true }, { op: 'dataBar' }) }]], { props: { OrderBy: F.series } });

  // --- Reports and charts ---
  A.reportAdd(G.reports, RPT.col, t('Collection grouped by series, with values', 'Collection regroupée par série, avec les valeurs'), query(Q.det), t('Collection by series', 'Collection par série'),
    [[t('Issue', 'Émission'), F.issue, 6], [t('Condition', 'État'), F.cond, 2.5], [t('Paid', 'Payé'), F.paid, 2.6, A.money], [t('Value', 'Valeur'), F.now, 2.6, A.money], [t('Location', 'Emplacement'), F.where, 4.1]],
    { group: F.series, sum: [2, 3], orderBy: `${F.series}, ${F.issue}`, noBold: true, grand: t('Whole collection', 'Toute la collection'), subtitle: t('What you paid and what it is worth now', 'Ce que vous avez payé et ce que cela vaut aujourd\'hui') });
  A.reportAdd(G.reports, RPT.miss, t('Missing issues grouped by series', 'Émissions manquantes regroupées par série'), query(Q.miss), t('Missing issues', 'Émissions manquantes'),
    [[t('No.', 'N°'), F.no, 1.6, A.right], [t('Face value', 'Valeur faciale'), F.denom, 4.4], [t('Year', 'Année'), F.year, 2, A.right], [t('Country', 'Pays'), F.country, 5, {}], [t('Catalog', 'Cote'), F.cat, 3, A.money]],
    { group: F.series, sum: [4], orderBy: `${F.series}, ${F.no}`, noBold: true, grand: t('To complete everything', 'Pour tout compléter'), subtitle: t('The shopping list for your next fair', 'La liste de courses pour votre prochaine bourse') });
  A.chartPage(G.reports, FORM.charts, t('Collection value over time and by country', 'Valeur de la collection dans le temps et par pays'), t('Value charts', 'Graphiques de valeur'), t('How the collection grows', 'Comment la collection grandit'), [
    ['chtHist', { type: 'line', source: query(Q.hist), axis: F.vdate, group: 'day', values: [F.value], title: t('Total value at each valuation', 'Valeur totale à chaque estimation'), h: 9, series: [A.ser(F.value, t('Value', 'Valeur'), A.colors[0])] }],
    ['chtCty', { type: 'barClustered', source: query(Q.byCty), axis: F.country, group: 'none', values: [F.now], title: t('Value by country', 'Valeur par pays'), h: 9, series: [A.ser(F.now, t('Value', 'Valeur'), A.colors[1])], extra: { ChartSort: 'valueDesc' } }]]);

  // --- Dashboard ---
  const open = (n) => A.openForm(n), rep = A.openReport;
  A.dashboard(G.start, { name: FORM.home, description: t('Home of the collection', 'Accueil de la collection'), appTitle: meta.title[lang],
    sub: `=DCount("${F.xid}","${T.item}") & " ${t('items in ', 'pièces dans ')}" & DCount("${F.sid}","${T.ser}") & " ${t('series · nearly complete', 'séries · bientôt complètes')}"`,
    nav: [[t('Overview', 'Accueil'), open(FORM.home)], [t('Collection', 'Collection'), open(FORM.il)], [t('New item', 'Nouvelle pièce'), open(FORM.item)], [t('Valuation', 'Estimation'), open(FORM.val)], [t('Series', 'Séries'), open(FORM.pl)], [t('Series sheet', 'Fiche de série'), open(FORM.ser)],
      [t('Missing issues', 'Manquantes'), open(FORM.ml)], [t('Missing report', 'État des manquantes'), rep(RPT.miss)], [t('Charts', 'Graphiques'), open(FORM.charts)]],
    kpis: [[t('Items', 'Pièces'), `=DCount("${F.xid}","${T.item}")`], [t('Value', 'Valeur'), `=Format(DSum("${F.now}","${Q.cur}"),"${t('$#,##0', '#,##0')}")${t('', ' & " €"')}`], [t('Missing', 'Manquantes'), `=DCount("${F.denom}","${Q.miss}")`]],
    list: { source: Q.almost, name: F.label, qty: F.missing, unit: t('to find', 'à trouver'), qtyWidth: 104 },
    buttons: [[t('+ New item', '+ Nouvelle pièce'), open(FORM.item)], [t('See the gaps', 'Voir les manques'), open(FORM.ml)]], close: [t('Close', 'Fermer'), run(act('CloseDatabase'))] });
  return A.result({ allowEmpty: [Q.miss, Q.almost], attachments: pics });
}
