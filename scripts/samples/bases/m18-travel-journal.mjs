// M18 Travel journal (Papier): trips, stages (with links to places), expenses and photos. English and French from one structure: t(en, fr).
import { CATEGORIES, cardPng, rng, dayOffset, auto, text, int, money, date, memo, table, query, run, act, today, DAY, iso } from '../lib.mjs';
import { fk } from '../data/helpers.mjs';
import { app } from '../data/batch-m2.mjs';

export const meta = {
  id: 'm18', series: 'template', order: 18, style: 'papier', icon: 'Plane',
  category: CATEGORIES.collections,
  title: { en: 'Travel journal', fr: 'Carnet de voyage' },
  description: { en: 'Write down every trip, its stages and your photos, link each stage to a web page, and see what each trip cost in total and per day against its budget.',
    fr: 'Notez chaque voyage, ses étapes et vos photos, reliez chaque étape à une page web et voyez ce que chaque voyage a coûté au total et par jour, face à son budget.' },
  tags: { en: ['travel', 'trips', 'expenses', 'photos', 'budget'], fr: ['voyage', 'séjours', 'dépenses', 'photos', 'budget'] },
};

export function build(lang) {
  const A = app(meta, lang), { t, k, h } = A, { fld, combo } = h;
  const T = { trip: t('Trips', 'Voyages'), stage: t('Stages', 'Étapes'), exp: t('Expenses', 'Dépenses'), photo: t('Photos', 'Photos') };
  const F = { tid: t('TripID', 'VoyageID'), trip: t('Trip', 'Voyage'), country: t('Country', 'Pays'), start: t('StartDate', 'Départ'), end: t('EndDate', 'Retour'), budget: t('Budget', 'Budget'), who: t('Companions', 'Compagnons'), notes: t('Notes', 'Remarques'),
    sid: t('StageID', 'ÉtapeID'), sdate: t('StageDate', 'DateÉtape'), place: t('Place', 'Lieu'), desc: t('Description', 'Description'), link: t('PlaceLink', 'LienLieu'), nights: t('Nights', 'Nuits'),
    eid: t('ExpenseID', 'DépenseID'), edate: t('ExpenseDate', 'DateDépense'), cat: t('Category', 'Catégorie'), amount: t('Amount', 'Montant'), what: t('Item', 'Objet'),
    pid: t('PhotoID', 'PhotoID'), caption: t('Caption', 'Légende'), taken: t('TakenOn', 'PriseLe'), pic: t('Picture', 'Image'),
    spent: t('Spent', 'Dépensé'), days: t('Days', 'Jours'), perDay: t('CostPerDay', 'CoûtParJour'), over: t('OverBudget', 'DépassementBudget'), label: t('Label', 'Libellé'), n: t('Count', 'Nombre') };
  const CAT = [t('Transport', 'Transport'), t('Lodging', 'Hébergement'), t('Food', 'Repas'), t('Activities', 'Activités'), t('Souvenirs', 'Souvenirs')];
  const Q = { spent: t('qrySpentPerTrip', 'qryDépenséParVoyage'), costs: t('qryTripCosts', 'qryCoûtDesVoyages'), recent: t('qryLatestTrips', 'qryDerniersVoyages'), byCat: t('qrySpendByCategory', 'qryDépensesParCatégorie'), cross: t('qryTripByCategory', 'qryVoyageParCatégorie'),
    stages: t('qryItinerary', 'qryItinéraire'), photos: t('qryPhotoLog', 'qryJournalPhotos'), expenses: t('qryExpenseLog', 'qryJournalDépenses'), over: t('qryTripsOverBudget', 'qryVoyagesAuDessusDuBudget') };
  const G = { start: t('Start', 'Accueil'), entry: t('Data entry', 'Saisie'), lists: t('Lists', 'Listes'), reports: t('Reports and charts', 'États et graphiques'), q: t('Queries', 'Requêtes'), data: t('Data', 'Données') };
  A.order(G.start, G.entry, G.lists, G.reports, G.q, G.data, A.hidden);
  const FORM = { trip: t('frmTrip', 'frmVoyage'), stage: t('frmStage', 'frmÉtape'), exp: t('frmExpense', 'frmDépense'), photo: t('frmPhoto', 'frmPhoto'), tl: t('lstTrips', 'lstVoyages'), el: t('lstExpenses', 'lstDépenses'), pl: t('lstPhotos', 'lstPhotos'),
    charts: t('frmTravelCharts', 'frmGraphiquesVoyage'), subS: t('sfrmTripStages', 'sfrmÉtapesVoyage'), subE: t('sfrmTripExpenses', 'sfrmDépensesVoyage'), home: t('frmTravelHome', 'frmAccueilVoyages') };
  const RPT = { sum: t('rptTripSummary', 'rptBilanDesVoyages'), iti: t('rptItinerary', 'rptItinéraire'), exp: t('rptExpensesByTrip', 'rptDépensesParVoyage') };

  // --- Data ---
  const r = rng(1801), td = today();
  const dest = [
    ['Portugal', 'Portugal', [['Lisbon', 'Lisbonne'], ['Porto', 'Porto'], ['Sintra', 'Sintra'], ['Évora', 'Évora'], ['Faro', 'Faro']]], ['Japan', 'Japon', [['Tokyo', 'Tokyo'], ['Kyoto', 'Kyoto'], ['Osaka', 'Osaka'], ['Nara', 'Nara'], ['Hiroshima', 'Hiroshima']]],
    ['Italy', 'Italie', [['Rome', 'Rome'], ['Florence', 'Florence'], ['Venice', 'Venise'], ['Siena', 'Sienne'], ['Naples', 'Naples']]], ['Norway', 'Norvège', [['Oslo', 'Oslo'], ['Bergen', 'Bergen'], ['Tromsø', 'Tromsø'], ['Ålesund', 'Ålesund'], ['Stavanger', 'Stavanger']]],
    ['Morocco', 'Maroc', [['Marrakech', 'Marrakech'], ['Fez', 'Fès'], ['Chefchaouen', 'Chefchaouen'], ['Essaouira', 'Essaouira'], ['Casablanca', 'Casablanca']]], ['Scotland', 'Écosse', [['Edinburgh', 'Édimbourg'], ['Glasgow', 'Glasgow'], ['Inverness', 'Inverness'], ['Isle of Skye', 'Île de Skye'], ['Oban', 'Oban']]],
    ['Greece', 'Grèce', [['Athens', 'Athènes'], ['Santorini', 'Santorin'], ['Crete', 'Crète'], ['Nafplio', 'Nauplie'], ['Delphi', 'Delphes']]], ['Peru', 'Pérou', [['Lima', 'Lima'], ['Cusco', 'Cuzco'], ['Arequipa', 'Arequipa'], ['Puno', 'Puno'], ['Ollantaytambo', 'Ollantaytambo']]],
    ['Iceland', 'Islande', [['Reykjavik', 'Reykjavik'], ['Vik', 'Vik'], ['Akureyri', 'Akureyri'], ['Höfn', 'Höfn'], ['Húsavík', 'Húsavík']]], ['Canada', 'Canada', [['Vancouver', 'Vancouver'], ['Banff', 'Banff'], ['Jasper', 'Jasper'], ['Calgary', 'Calgary'], ['Victoria', 'Victoria']]] ];
  const trips = [], stages = [], expenses = [], photos = [];
  const names = (d) => t(d[0], d[1]), placeOf = (p) => t(p[0], p[1]);
  const slug = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]+/g, '-');
  const base = [-1800, -1500, -1320, -1100, -930, -760, -640, -520, -400, -300, -210, -140, -80, -35, -3, 21];   // start offsets, oldest first: the last two are the ongoing and the upcoming trip
  const FX = lang === 'fr' ? 0.92 : 1, photoSrc = [];
  base.forEach((off, i) => {
    const d = dest[i % dest.length], days = i === base.length - 2 ? 12 : i === base.length - 1 ? 9 : r.between(7, 20), start = off, end = off + days - 1;
    const budget = Math.round(days * r.between(170, 270) * FX / 50) * 50;
    const tripName = `${names(d)} ${iso(td + start * DAY).slice(0, 4)}`;
    trips.push({ [F.trip]: tripName, [F.country]: names(d), [F.start]: dayOffset(start), [F.end]: dayOffset(end), [F.budget]: budget, [F.who]: r.pick([t('Solo', 'Seul'), t('With Sam', 'Avec Sam'), t('With the family', 'En famille'), t('With friends', 'Entre amis')]), [F.notes]: r.chance(0.3) && end < 0 ? t('Would go back.', 'J\'y retournerais.') : null });
    const nSt = r.between(4, 5); let day = 0;
    const spend = (dOff, cat, amount, what) => { if (dOff <= 0) expenses.push({ [F.tid]: i + 1, [F.edate]: dayOffset(dOff), [F.cat]: CAT[cat], [F.amount]: Math.max(1, Math.round(amount)), [F.what]: what }); };
    for (let s = 0; s < nSt; s++) {
      const p = placeOf(d[2][s]), nights = Math.max(1, Math.floor(days / nSt));
      stages.push({ [F.tid]: i + 1, [F.sdate]: dayOffset(start + day), [F.place]: p, [F.desc]: r.pick([t('Old town walk and a long lunch.', 'Promenade dans la vieille ville et long déjeuner.'), t('Museum in the morning, market in the afternoon.', 'Musée le matin, marché l\'après-midi.'), t('Day trip by train.', 'Excursion en train.'), t('Rest day, sunset from the hill.', 'Journée de repos, coucher de soleil sur la colline.'), t('Cooking class and local wine.', 'Cours de cuisine et vin local.')]), [F.link]: `https://example.org/places/${slug(d[0])}/${slug(d[2][s][0])}`, [F.nights]: nights });
      spend(start + day, 1, r.between(45, 160) * FX * nights, t('Hotel', 'Hôtel') + ' · ' + p);   // lodging: nightly rate x nights
      for (let q = r.between(2, 4); q > 0; q--) { const tk = start + Math.min(days - 1, day + r.rnd(nights)); if (tk > 0) continue; const cap = `${p} · ${r.pick([t('market', 'marché'), t('sunset', 'coucher de soleil'), t('street', 'rue'), t('harbor', 'port'), t('view', 'vue'), t('dinner', 'dîner')])}`;
        photos.push({ [F.tid]: i + 1, [F.caption]: cap, [F.taken]: dayOffset(tk) }); photoSrc.push([p, i]); }
      day += nights;
    }
    for (let e = 0; e < 3; e++) spend(start + Math.min(days - 1, Math.floor(e * days / 3)), 0, r.between(60, 400) * FX, t('Train and bus tickets', 'Billets de train et de bus'));
    for (let e = 0; e < days; e++) spend(start + e, 2, r.between(12, 45) * FX, t('Restaurant', 'Restaurant'));
    for (let e = 0; e < 4; e++) spend(start + Math.min(days - 1, Math.floor(e * days / 4)), 3, r.between(15, 90) * FX, t('Museum and tours', 'Musées et visites'));
    for (let e = 0; e < 3; e++) spend(start + Math.min(days - 1, Math.floor(e * days / 3)), 4, r.between(8, 70) * FX, t('Gifts', 'Cadeaux'));
  });
  const pics = photos.map((ph, i) => ({ table: T.photo, keyField: F.pid, key: i + 1, field: F.pic, files: [{ name: `photo-${i + 1}.png`, bytes: cardPng({ text: photoSrc[i][0].replace(/[^A-Za-z]/g, '').slice(0, 2), size: 96, bg: A.colors[photoSrc[i][1] % 4], fg: '#ffffff' }) }] }));

  A.table(G.data, T.trip, t('Trips with their dates and budget.', 'Voyages avec leurs dates et leur budget.'), [auto(F.tid), text(F.trip, 60, { required: true }), text(F.country, 40, { indexed: 'yesDuplicates' }), date(F.start, { required: true, indexed: 'yesDuplicates' }), date(F.end), money(F.budget, { format: 'Currency' }), text(F.who, 40), memo(F.notes)], trips);
  A.table(G.data, T.stage, t('The places of each trip, with a link to a web page.', 'Les lieux de chaque voyage, avec un lien vers une page web.'), [auto(F.sid), fk(F.tid), date(F.sdate), text(F.place, 60, { required: true }), text(F.desc, 120), { name: F.link, type: 'hyperlink' }, int(F.nights)], stages);
  A.table(G.data, T.exp, t('Every expense, by category.', 'Chaque dépense, par catégorie.'), [auto(F.eid), fk(F.tid), date(F.edate, { required: true }), text(F.cat, 20, { indexed: 'yesDuplicates' }), money(F.amount, { required: true, format: 'Currency', validationRule: '>=0', validationText: t('The amount cannot be negative.', 'Le montant ne peut pas être négatif.') }), text(F.what, 60)], expenses);
  A.table(G.data, T.photo, t('Photos: caption, date and the picture itself.', 'Photos : légende, date et l\'image elle-même.'), [auto(F.pid), fk(F.tid), text(F.caption, 80), date(F.taken), { name: F.pic, type: 'attachment' }], photos);
  A.rel(T.trip, F.tid, T.stage, F.tid, 'TripsStages', { cascadeDelete: true }); A.rel(T.trip, F.tid, T.exp, F.tid, 'TripsExpenses', { cascadeDelete: true }); A.rel(T.trip, F.tid, T.photo, F.tid, 'TripsPhotos', { cascadeDelete: true });

  // --- Queries ---
  // days of the trip so far: 0 before it starts, the elapsed days while it runs, its length once over
  const dd = `IIf([${T.trip}].[${F.start}] > Date(), 0, DateDiff("d", [${T.trip}].[${F.start}], IIf([${T.trip}].[${F.end}] > Date(), Date(), [${T.trip}].[${F.end}])) + 1)`;
  const cat5 = CAT.map((c) => `'${c}'`).join(', ');
  A.query(G.q, Q.spent, t('Total spent on each trip.', 'Total dépensé pour chaque voyage.'), `SELECT [${F.tid}], Sum([${F.amount}]) AS [${F.spent}] FROM [${T.exp}] GROUP BY [${F.tid}]`);
  A.query(G.q, Q.costs, t('Cost per trip and per day, against the budget.', 'Coût par voyage et par jour, face au budget.'), `SELECT [${T.trip}].[${F.tid}], [${T.trip}].[${F.trip}], [${T.trip}].[${F.country}], [${T.trip}].[${F.start}], [${T.trip}].[${F.end}], ${dd} AS [${F.days}], [${T.trip}].[${F.budget}], Nz([${Q.spent}].[${F.spent}], 0) AS [${F.spent}], Round(Nz([${Q.spent}].[${F.spent}], 0) / IIf(${dd} = 0, 1, ${dd}), 0) AS [${F.perDay}], IIf(Nz([${Q.spent}].[${F.spent}], 0) > [${T.trip}].[${F.budget}], Nz([${Q.spent}].[${F.spent}], 0) - [${T.trip}].[${F.budget}], 0) AS [${F.over}] FROM [${T.trip}] LEFT JOIN [${Q.spent}] ON [${T.trip}].[${F.tid}] = [${Q.spent}].[${F.tid}]`);
  A.query(G.q, Q.recent, t('The three latest trips (ongoing included) with their cost per day.', 'Les trois derniers voyages (en cours compris) avec leur coût par jour.'), `SELECT TOP 3 [${F.trip}] AS [${F.label}], ${t(`Format([${F.perDay}], "$#,##0")`, `Format([${F.perDay}], "#,##0") & " €"`)} AS [${t('Display', 'Affichage')}] FROM [${Q.costs}] WHERE [${F.start}] <= Date() ORDER BY [${F.start}] DESC`);
  A.query(G.q, Q.over, t('Trips that cost more than planned.', 'Voyages qui ont coûté plus que prévu.'), `SELECT [${F.trip}], [${F.budget}], [${F.spent}], [${F.over}] FROM [${Q.costs}] WHERE [${F.over}] > 0 ORDER BY [${F.over}] DESC`);
  A.query(G.q, Q.byCat, t('Total spent per category, for the chart.', 'Total dépensé par catégorie, pour le graphique.'), `SELECT [${F.cat}], Sum([${F.amount}]) AS [${F.spent}] FROM [${T.exp}] GROUP BY [${F.cat}] ORDER BY Sum([${F.amount}]) DESC`);
  A.direct(G.q, Q.cross, t('Crosstab: what each trip cost in each category.', 'Tableau croisé : ce que chaque voyage a coûté dans chaque catégorie.'), `TRANSFORM Sum([${T.exp}].[${F.amount}]) AS [${F.spent}] SELECT [${T.trip}].[${F.trip}] FROM [${T.trip}] INNER JOIN [${T.exp}] ON [${T.trip}].[${F.tid}] = [${T.exp}].[${F.tid}] GROUP BY [${T.trip}].[${F.trip}] PIVOT [${T.exp}].[${F.cat}] In (${cat5})`);
  A.query(G.q, Q.stages, t('The itinerary of every trip.', 'L\'itinéraire de chaque voyage.'), `SELECT [${T.trip}].[${F.trip}], [${T.stage}].[${F.sdate}], [${T.stage}].[${F.place}], [${T.stage}].[${F.desc}], [${T.stage}].[${F.nights}], [${T.stage}].[${F.link}] FROM [${T.trip}] INNER JOIN [${T.stage}] ON [${T.trip}].[${F.tid}] = [${T.stage}].[${F.tid}]`);
  A.query(G.q, Q.expenses, t('Expenses with the trip.', 'Dépenses avec le voyage.'), `SELECT [${T.exp}].[${F.eid}], [${T.trip}].[${F.trip}], [${T.exp}].[${F.edate}], [${T.exp}].[${F.cat}], [${T.exp}].[${F.what}], [${T.exp}].[${F.amount}] FROM [${T.trip}] INNER JOIN [${T.exp}] ON [${T.trip}].[${F.tid}] = [${T.exp}].[${F.tid}]`);
  A.query(G.q, Q.photos, t('Photos with the trip.', 'Photos avec le voyage.'), `SELECT [${T.photo}].[${F.pid}], [${T.trip}].[${F.trip}], [${T.photo}].[${F.caption}], [${T.photo}].[${F.taken}] FROM [${T.trip}] INNER JOIN [${T.photo}] ON [${T.trip}].[${F.tid}] = [${T.photo}].[${F.tid}]`);

  A.macro(G.data, t('mcrEndTripToday', 'mcrTerminerVoyage'), t('Sets the return date of the trip on screen to today and saves it.', "Met la date de retour du voyage à l'écran à aujourd'hui et l'enregistre."), [act('SetValue', { Item: `[Forms]![${FORM.trip}]![txtEnd]`, Expression: 'Date()' }), act('SaveRecord')]);

  // --- Forms ---
  A.subForm(A.hidden, FORM.subS, t('Stages of a trip (subform).', 'Étapes d\'un voyage (sous-formulaire).'), table(T.stage), [[t('Date', 'Date'), F.sdate, 2.6, { Format: 'shortDate' }], [t('Place', 'Lieu'), F.place, 3.6], [t('Nights', 'Nuits'), F.nights, 1.6, A.right], [t('Web page', 'Page web'), F.link, 5.6]]);
  A.subForm(A.hidden, FORM.subE, t('Expenses of a trip (subform).', 'Dépenses d\'un voyage (sous-formulaire).'), table(T.exp), [[t('Date', 'Date'), F.edate, 2.6, { Format: 'shortDate' }], [t('Category', 'Catégorie'), F.cat, 3, {}], [t('Item', 'Objet'), F.what, 4, {}], [t('Amount', 'Montant'), F.amount, 2.6, A.money]]);
  A.card(G.entry, FORM.trip, t('One trip with stages and expenses', 'Un voyage avec ses étapes et ses dépenses'), table(T.trip), t('Trip', 'Voyage'), t('Dates, budget, itinerary and spending', 'Dates, budget, itinéraire et dépenses'),
    [fld(F.trip, t('Trip', 'Voyage'), 8), fld(F.country, t('Country', 'Pays'), 5), fld(F.start, t('From', 'Du'), 4.2, { props: A.date }), fld(F.end, t('To', 'Au'), 4.2, { name: 'txtEnd', props: A.date }), fld(F.budget, t('Budget', 'Budget'), 3.6, { props: A.money }), fld(F.who, t('Companions', 'Compagnons'), 5), fld(F.notes, t('Notes', 'Remarques'), 10)],
    (y) => ({ height: 5.4, controls: [h.kick('lblS', y + 0.2, t('STAGES', 'ÉTAPES')), h.sub('subS', 1.2, y + 0.9, 8.6, 4, FORM.subS, F.tid), k.kicker('lblE', 10.2, y + 0.2, 7, t('EXPENSES', 'DÉPENSES')), h.sub('subE', 10.2, y + 0.9, 8.6, 4, FORM.subE, F.tid)] }));
  A.card(G.entry, FORM.stage, t('One stage', 'Une étape'), table(T.stage), t('Stage', 'Étape'), t('A place on the way, with a link to read more', 'Un lieu sur la route, avec un lien pour en savoir plus'),
    [combo(F.tid, t('Trip', 'Voyage'), 9, `SELECT [${F.tid}], [${F.trip}] FROM [${T.trip}] ORDER BY [${F.start}] DESC`, '0;6200'), fld(F.sdate, t('Date', 'Date'), 4.2, { props: A.date }), fld(F.place, t('Place', 'Lieu'), 7), fld(F.nights, t('Nights', 'Nuits'), 2.6), fld(F.desc, t('What we did', 'Ce que nous avons fait'), 14), fld(F.link, t('Web page', 'Page web'), 14)]);
  A.card(G.entry, FORM.exp, t('One expense', 'Une dépense'), table(T.exp), t('Expense', 'Dépense'), t('Note what you spent, as you go', 'Notez ce que vous dépensez, au fil du voyage'),
    [combo(F.tid, t('Trip', 'Voyage'), 9, `SELECT [${F.tid}], [${F.trip}] FROM [${T.trip}] ORDER BY [${F.start}] DESC`, '0;6200'), fld(F.edate, t('Date', 'Date'), 4.2, { props: A.date }), fld(F.cat, t('Category', 'Catégorie'), 5, { kind: 'comboBox', props: { RowSourceType: 'valueList', RowSource: CAT.join(';'), ColumnCount: 1 } }), fld(F.amount, t('Amount', 'Montant'), 3.6, { props: A.money }), fld(F.what, t('Item', 'Objet'), 10)]);
  A.card(G.entry, FORM.photo, t('One photo', 'Une photo'), table(T.photo), t('Photo', 'Photo'), t('Drop a picture on the frame', 'Déposez une image sur le cadre'),
    [combo(F.tid, t('Trip', 'Voyage'), 9, `SELECT [${F.tid}], [${F.trip}] FROM [${T.trip}] ORDER BY [${F.start}] DESC`, '0;6200'), fld(F.taken, t('Taken on', 'Prise le'), 4.2, { props: A.date }), fld(F.caption, t('Caption', 'Légende'), 14), fld(F.pic, t('Picture', 'Image'), 8, { kind: 'attachment', height: 4.6 })]);
  A.list(G.lists, FORM.tl, t('Trips with their cost', 'Voyages avec leur coût'), query(Q.costs), t('Trips', 'Voyages'), t('Over budget in red', 'Au-dessus du budget en rouge'),
    [[t('Trip', 'Voyage'), F.trip, 5, { FontWeight: 'bold' }], [t('From', 'Du'), F.start, 2.6, { Format: 'shortDate' }], [t('Days', 'Jours'), F.days, 1.6, A.right], [t('Budget', 'Budget'), F.budget, 2.6, A.money], [t('Spent', 'Dépensé'), F.spent, 2.6, A.money], [t('Per day', 'Par jour'), F.perDay, 2.4, A.money], [t('Over budget', 'Dépassement'), F.over, 2.6, { ...A.money, FormatConditions: A.fc({ op: 'expression', a: `[${F.over}] > 0`, fore: A.red, bold: true }, { op: 'expression', a: `[${F.over}] <= 0`, fore: A.green }) }]],
    { props: { OrderBy: `${F.start} DESC` }, totals: [[t('Total spent', 'Total dépensé'), `=Sum([${F.spent}])`, 1.2, 4, A.money]] });
  A.list(G.lists, FORM.el, t('Expenses', 'Dépenses'), query(Q.expenses), t('Expenses', 'Dépenses'), t('Newest first', 'Les plus récentes d\'abord'),
    [[t('Trip', 'Voyage'), F.trip, 5, { FontWeight: 'bold' }], [t('Date', 'Date'), F.edate, 2.8, { Format: 'shortDate' }], [t('Category', 'Catégorie'), F.cat, 3, {}], [t('Item', 'Objet'), F.what, 5, {}], [t('Amount', 'Montant'), F.amount, 2.8, A.money]], { props: { OrderBy: `${F.edate} DESC` }, totals: [[t('Total', 'Total'), `=Sum([${F.amount}])`, 1.2, 4, A.money]] });
  A.list(G.lists, FORM.pl, t('Photo log', 'Journal des photos'), query(Q.photos), t('Photos', 'Photos'), t('Every photo you noted', 'Chaque photo notée'),
    [[t('Trip', 'Voyage'), F.trip, 5, { FontWeight: 'bold' }], [t('Caption', 'Légende'), F.caption, 8], [t('Taken on', 'Prise le'), F.taken, 3, { Format: 'shortDate' }]], { props: { OrderBy: `${F.taken} DESC` } });

  // --- Reports and charts ---
  A.reportAdd(G.reports, RPT.sum, t('Cost of every trip', 'Coût de chaque voyage'), query(Q.costs), t('Trip summary', 'Bilan des voyages'),
    [[t('Trip', 'Voyage'), F.trip, 4.6], [t('Days', 'Jours'), F.days, 1.6, A.right], [t('Budget', 'Budget'), F.budget, 3, A.money], [t('Spent', 'Dépensé'), F.spent, 3, A.money], [t('Per day', 'Par jour'), F.perDay, 2.6, A.money], [t('Over budget', 'Dépassement'), F.over, 2.4, A.money]],
    { sum: [2, 3], orderBy: F.start, noBold: false, grand: t('All trips', 'Tous les voyages'), subtitle: t('Budget against what it really cost', 'Le budget face au coût réel') });
  A.reportAdd(G.reports, RPT.iti, t('Itinerary grouped by trip', 'Itinéraire regroupé par voyage'), query(Q.stages), t('Itineraries', 'Itinéraires'),
    [[t('Date', 'Date'), F.sdate, 2.6, { Format: 'shortDate' }], [t('Place', 'Lieu'), F.place, 3.4], [t('What we did', 'Ce que nous avons fait'), F.desc, 9.6], [t('Nights', 'Nuits'), F.nights, 1.6, A.right]],
    { group: F.trip, orderBy: `${F.trip}, ${F.sdate}`, noBold: true, subtitle: t('Where we slept, trip by trip', 'Où nous avons dormi, voyage après voyage') });
  A.reportAdd(G.reports, RPT.exp, t('Expenses grouped by trip, with totals', 'Dépenses regroupées par voyage, avec totaux'), query(Q.expenses), t('Expenses by trip', 'Dépenses par voyage'),
    [[t('Date', 'Date'), F.edate, 2.8, { Format: 'shortDate' }], [t('Category', 'Catégorie'), F.cat, 3.4, {}], [t('Item', 'Objet'), F.what, 7.6, {}], [t('Amount', 'Montant'), F.amount, 3.2, A.money]],
    { group: F.trip, sum: [3], orderBy: `${F.trip}, ${F.edate}`, noBold: true, grand: t('All trips', 'Tous les voyages'), subtitle: t('Every receipt, trip by trip', 'Chaque ticket, voyage après voyage') });
  A.chartPage(G.reports, FORM.charts, t('Spending by category and cost per day', 'Dépenses par catégorie et coût par jour'), t('Travel charts', 'Graphiques des voyages'), t('Where the money goes', 'Où va l\'argent'), [
    ['chtCat', { type: 'pie', source: query(Q.byCat), axis: F.cat, group: 'none', values: [F.spent], title: t('Spending by category', 'Dépenses par catégorie'), h: 9 }],
    ['chtDay', { type: 'columnClustered', source: query(Q.costs), axis: F.trip, group: 'none', values: [F.perDay], title: t('Cost per day, by trip', 'Coût par jour, par voyage'), h: 9, series: [A.ser(F.perDay, t('Per day', 'Par jour'), A.colors[1])] }]]);

  // --- Dashboard ---
  const open = (n) => A.openForm(n), rep = A.openReport;
  A.dashboard(G.start, { name: FORM.home, description: t('Home of the travel journal', 'Accueil du carnet de voyage'), appTitle: meta.title[lang],
    sub: `=DCount("${F.tid}","${T.trip}") & " ${t('trips · ', 'voyages · ')}" & DCount("${F.pid}","${T.photo}") & " ${t('photos · the latest trips', 'photos · les derniers voyages')}"`,
    nav: [[t('Overview', 'Accueil'), open(FORM.home)], [t('Trips', 'Voyages'), open(FORM.tl)], [t('New trip', 'Nouveau voyage'), open(FORM.trip)], [t('Add a stage', 'Ajouter une étape'), open(FORM.stage)], [t('Add an expense', 'Ajouter une dépense'), open(FORM.exp)], [t('Photos', 'Photos'), open(FORM.pl)],
      [t('Itineraries', 'Itinéraires'), rep(RPT.iti)], [t('Trip summary', 'Bilan'), rep(RPT.sum)], [t('Charts', 'Graphiques'), open(FORM.charts)]],
    kpis: [[t('Trips', 'Voyages'), `=DCount("${F.tid}","${T.trip}")`], [t('Days away', 'Jours de voyage'), `=DSum("${F.days}","${Q.costs}")`], [t('Total spent', 'Total dépensé'), `=Format(DSum("${F.amount}","${T.exp}"),"${t('$#,##0', '#,##0')}")${t('', ' & " €"')}`]],
    list: { source: Q.recent, name: F.label, qty: t('Display', 'Affichage'), unit: t('/day', '/jour'), qtyWidth: 84 },
    buttons: [[t('+ Add an expense', '+ Ajouter une dépense'), open(FORM.exp)], [t('Summary', 'Bilan'), rep(RPT.sum)]], close: [t('Close', 'Fermer'), run(act('CloseDatabase'))] });
  return A.result({ allowEmpty: [Q.over], attachments: pics });
}
