// M11 Garden planner (Dragée): plots, plants, sowings and harvests. English and French from one structure: t(en, fr).
import { CATEGORIES, rng, dayOffset, auto, text, int, dbl, date, memo, table, query, run, act } from '../lib.mjs';
import { fk, rel } from '../data/helpers.mjs';
import { app } from '../data/batch-m2.mjs';

export const meta = {
  id: 'm11', series: 'template', order: 11, style: 'dragee', icon: 'Flower2',
  category: CATEGORIES.homeFamily,
  title: { en: 'Garden planner', fr: 'Planificateur de jardin' },
  description: { en: 'Plan the vegetable garden: plots, plants, a sowing calendar, what to sow this month, expected harvests and harvest totals by plant.',
    fr: 'Planifiez le potager : parcelles, plantes, calendrier des semis, que semer ce mois-ci, récoltes attendues et totaux de récolte par plante.' },
  tags: { en: ['garden', 'vegetables', 'sowing', 'harvest', 'calendar'], fr: ['jardin', 'potager', 'semis', 'récolte', 'calendrier'] },
};

export function build(lang) {
  const A = app(meta, lang), { t, k, S, h } = A, { fld, combo } = h;
  const T = { plots: t('Plots', 'Parcelles'), plants: t('Plants', 'Plantes'), sowings: t('Sowings', 'Semis'), harvests: t('Harvests', 'Récoltes') };
  const F = { plotId: t('PlotID', 'ParcelleID'), plot: t('Plot', 'Parcelle'), area: t('AreaSqFt', 'SurfaceM2'), exposure: t('Exposure', 'Exposition'), soil: t('Soil', 'Sol'),
    plantId: t('PlantID', 'PlanteID'), plant: t('Plant', 'Plante'), family: t('Family', 'Famille'), from: t('SowFrom', 'SemisDu'), to: t('SowTo', 'SemisAu'), days: t('DaysToHarvest', 'JoursAvantRécolte'), spacing: t('SpacingIn', 'EspacementCm'),
    sowId: t('SowingID', 'SemisID'), sowDate: t('SowDate', 'DateSemis'), qty: t('Quantity', 'Quantité'), method: t('Method', 'Méthode'), expected: t('ExpectedHarvest', 'RécolteAttendue'), status: t('Status', 'Statut'),
    harvId: t('HarvestID', 'RécolteID'), harvDate: t('HarvestDate', 'DateRécolte'), kg: t('WeightLb', 'PoidsKg'), notes: t('Notes', 'Remarques'), label: t('Label', 'Libellé'), left: t('DaysLeft', 'JoursRestants') };
  const Q = { sowings: t('qrySowings', 'qrySemis'), now: t('qrySowNow', 'qrySemerMaintenant'), byPlant: t('qryHarvestByPlant', 'qryRécolteParPlante'), next: t('qryNextHarvests', 'qryProchainesRécoltes'),
    cal: t('qrySowingCalendar', 'qryCalendrierSemis'), harv: t('qryHarvests', 'qryRécoltes'), month: t('qrySowingsByMonth', 'qrySemisParMois') };
  const ST = { planned: t('Planned', 'Prévu'), growing: t('Growing', 'En culture'), done: t('Harvested', 'Récolté') };
  const MET = [t('Direct sowing', 'Semis en place'), t('Indoors', 'Sous abri'), t('Transplant', 'Repiquage')];
  const G = { start: t('Start', 'Accueil'), entry: t('Data entry', 'Saisie'), reports: t('Reports and charts', 'États et graphiques'), lists: t('Lists', 'Listes'), data: t('Data', 'Données'), q: t('Queries', 'Requêtes'), tools: t('Tools', 'Outils') };
  A.order(G.start, G.entry, G.lists, G.reports, G.q, G.data, G.tools, A.hidden);
  const FORM = { sowing: t('frmSowing', 'frmSemis'), plot: t('frmPlot', 'frmParcelle'), harvest: t('frmHarvest', 'frmRécolte'), sowList: t('lstSowings', 'lstSemis'), plantList: t('lstPlants', 'lstPlantes'), charts: t('frmGardenCharts', 'frmGraphiquesJardin'),
    subH: t('sfrmHarvests', 'sfrmRécoltes'), subS: t('sfrmPlotSowings', 'sfrmSemisParcelle'), home: t('frmGardenHome', 'frmAccueilJardin') };
  const RPT = { byPlant: t('rptHarvestByPlant', 'rptRécolteParPlante'), byPlot: t('rptSowingsByPlot', 'rptSemisParParcelle') };
  const MON = t(['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']);
  const MCR = t('mcrLogHarvest', 'mcrNoterRécolte');

  // --- Data ---
  const r = rng(1101), KG = t(2.2046, 1), AREA = t(10.764, 1), SPC = t(1 / 2.54, 1);   // EN: lb, sq ft, inches
  const plotRows = [[t('Kitchen bed', 'Carré de la cuisine'), 12, t('Full sun', 'Plein soleil'), t('Loam', 'Limoneux')], [t('South border', 'Bordure sud'), 18, t('Full sun', 'Plein soleil'), t('Sandy', 'Sableux')],
    [t('Orchard row', 'Rang du verger'), 30, t('Partial shade', 'Mi-ombre'), t('Clay loam', 'Argilo-limoneux')], [t('Greenhouse', 'Serre'), 10, t('Full sun', 'Plein soleil'), t('Compost mix', 'Terreau')],
    [t('Back terrace', 'Terrasse du fond'), 8, t('Partial shade', 'Mi-ombre'), t('Potting mix', 'Terreau')], [t('Hedge corner', 'Coin de la haie'), 14, t('Shade', 'Ombre'), t('Humus rich', 'Riche en humus')]];
  const plantRows = [['Tomato', 'Tomate', 'Nightshade', 'Solanacées', 3, 5, 110, 3, 50], ['Carrot', 'Carotte', 'Umbellifers', 'Ombellifères', 3, 7, 90, 0.15, 5], ['Lettuce', 'Laitue', 'Composites', 'Astéracées', 3, 9, 60, 0.3, 25],
    ['Zucchini', 'Courgette', 'Cucurbits', 'Cucurbitacées', 4, 6, 60, 2.5, 80], ['Pumpkin', 'Potiron', 'Cucurbits', 'Cucurbitacées', 4, 6, 120, 4, 100], ['Radish', 'Radis', 'Brassicas', 'Brassicacées', 3, 9, 30, 0.05, 4],
    ['Spinach', 'Épinard', 'Amaranths', 'Amaranthacées', 8, 10, 50, 0.2, 10], ['Peas', 'Petit pois', 'Legumes', 'Légumineuses', 2, 5, 80, 0.4, 5], ['Green beans', 'Haricot vert', 'Legumes', 'Légumineuses', 5, 7, 65, 0.5, 8],
    ['Leek', 'Poireau', 'Alliums', 'Alliacées', 3, 6, 140, 0.25, 12], ['Onion', 'Oignon', 'Alliums', 'Alliacées', 2, 4, 150, 0.2, 10], ['Garlic', 'Ail', 'Alliums', 'Alliacées', 10, 12, 240, 0.05, 12],
    ['Shallot', 'Échalote', 'Alliums', 'Alliacées', 1, 3, 130, 0.15, 15], ['Beetroot', 'Betterave', 'Amaranths', 'Amaranthacées', 4, 7, 80, 0.3, 10], ['Kale', 'Chou frisé', 'Brassicas', 'Brassicacées', 5, 7, 100, 0.5, 40],
    ['Cabbage', 'Chou pommé', 'Brassicas', 'Brassicacées', 4, 6, 120, 1.5, 50], ['Potato', 'Pomme de terre', 'Nightshade', 'Solanacées', 3, 5, 110, 1, 35], ['Cucumber', 'Concombre', 'Cucurbits', 'Cucurbitacées', 4, 6, 70, 1.5, 60],
    ['Pepper', 'Poivron', 'Nightshade', 'Solanacées', 3, 5, 100, 0.8, 45], ['Strawberry', 'Fraisier', 'Roses', 'Rosacées', 8, 9, 300, 0.4, 30], ['Basil', 'Basilic', 'Mint family', 'Lamiacées', 4, 6, 55, 0.1, 20],
    ['Parsley', 'Persil', 'Umbellifers', 'Ombellifères', 3, 8, 70, 0.05, 15], ['Broad bean', 'Fève', 'Legumes', 'Légumineuses', 10, 12, 200, 0.4, 20], ['Turnip', 'Navet', 'Brassicas', 'Brassicacées', 7, 9, 60, 0.2, 10]];
  const plants = plantRows.map((p) => ({ [F.plant]: t(p[0], p[1]), [F.family]: t(p[2], p[3]), [F.from]: p[4], [F.to]: p[5], [F.days]: p[6], [F.spacing]: Math.round(p[8] * SPC) }));
  const T0 = Date.parse(dayOffset(0)), DAYMS = 86400000, Y0 = new Date(T0).getUTCFullYear();
  /** A sowing day offset inside the plant's own sowing months, from 330 days ago to 18 days ahead. */
  const sowOff = (pr) => { for (;;) { const m = r.between(pr[4], pr[5]), d = r.between(1, 28);
    const c = [-1, 0].map((dy) => Math.round((Date.UTC(Y0 + dy, m - 1, d) - T0) / DAYMS)).filter((o) => o >= -330 && o <= 18); if (c.length) return r.pick(c); } };
  const sowings = [], harvests = [];
  for (let i = 0; i < 170; i++) {
    const pi = r.rnd(plantRows.length), pr = plantRows[pi], plot = r.rnd(plotRows.length), off = sowOff(pr);
    const sow = dayOffset(off), exp = dayOffset(off + pr[6]), status = off > 0 ? ST.planned : off + pr[6] > 0 ? ST.growing : ST.done, qty = r.between(2, 16);
    sowings.push({ [F.plotId]: plot + 1, [F.plantId]: pi + 1, [F.sowDate]: sow, [F.qty]: qty, [F.method]: r.pick(MET), [F.expected]: exp, [F.status]: status });
    if (status === ST.done) { const n = r.between(1, 4); for (let j = 0, d = off + pr[6]; j < n && d <= 0; j++, d += r.between(3, 9)) harvests.push({ [F.sowId]: i + 1, [F.harvDate]: dayOffset(d), [F.kg]: Math.round(qty * pr[7] * KG * (0.5 + r.rand()) / n * 100) / 100 || 0.1, [F.notes]: r.chance(0.1) ? t('Very good', 'Très bonne') : null }); }
  }

  A.table(G.data, T.plots, t('The beds and borders of the garden.', 'Les carrés et bordures du jardin.'), [auto(F.plotId), text(F.plot, 40, { required: true, indexed: 'yesDuplicates' }), dbl(F.area, { decimalPlaces: 1, validationRule: '>0', validationText: t('The area must be positive.', 'La surface doit être positive.') }), text(F.exposure, 30), text(F.soil, 30)],
    plotRows.map((p) => ({ [F.plot]: p[0], [F.area]: Math.round(p[1] * AREA), [F.exposure]: p[2], [F.soil]: p[3] })));
  A.table(G.data, T.plants, t('The plants of the garden, with their sowing months.', 'Les plantes du jardin, avec leurs mois de semis.'), [auto(F.plantId), text(F.plant, 40, { required: true, indexed: 'yesDuplicates' }), text(F.family, 40),
    int(F.from, { validationRule: 'Between 1 And 12', validationText: t('A month from 1 to 12.', 'Un mois de 1 à 12.') }), int(F.to, { validationRule: 'Between 1 And 12', validationText: t('A month from 1 to 12.', 'Un mois de 1 à 12.') }), int(F.days), int(F.spacing)], plants);
  A.table(G.data, T.sowings, t('One row per sowing.', 'Une ligne par semis.'), [auto(F.sowId), fk(F.plotId), fk(F.plantId), date(F.sowDate, { required: true, indexed: 'yesDuplicates' }), int(F.qty, { defaultValue: '10' }), text(F.method, 30), date(F.expected), text(F.status, 20, { indexed: 'yesDuplicates' })], sowings);
  A.table(G.data, T.harvests, t('Each picking of a sowing.', 'Chaque cueillette d\'un semis.'), [auto(F.harvId), fk(F.sowId), date(F.harvDate, { required: true, indexed: 'yesDuplicates' }), dbl(F.kg, { decimalPlaces: 2, required: true, validationRule: '>0', validationText: t('The weight must be positive.', 'Le poids doit être positif.') }), memo(F.notes)], harvests);
  A.rel(T.plots, F.plotId, T.sowings, F.plotId, 'PlotsSowings'); A.rel(T.plants, F.plantId, T.sowings, F.plantId, 'PlantsSowings'); A.rel(T.sowings, F.sowId, T.harvests, F.sowId, 'SowingsHarvests', { cascadeDelete: true });

  // --- Queries ---
  const join = `([${T.sowings}] INNER JOIN [${T.plants}] ON [${T.sowings}].[${F.plantId}] = [${T.plants}].[${F.plantId}]) INNER JOIN [${T.plots}] ON [${T.sowings}].[${F.plotId}] = [${T.plots}].[${F.plotId}]`;
  A.query(G.q, Q.sowings, t('Sowings with the plant and the plot.', 'Les semis avec la plante et la parcelle.'), `SELECT [${T.sowings}].[${F.sowId}], [${T.sowings}].[${F.plotId}], [${T.plants}].[${F.plant}], [${T.plots}].[${F.plot}], [${T.sowings}].[${F.sowDate}], [${T.sowings}].[${F.qty}], [${T.sowings}].[${F.method}], [${T.sowings}].[${F.expected}], [${T.sowings}].[${F.status}] FROM ${join}`);
  A.query(G.q, Q.now, t('Plants that can be sown this month.', 'Les plantes qu\'on peut semer ce mois-ci.'), `SELECT [${F.plant}], [${F.family}], [${F.from}], [${F.to}], [${F.days}] FROM [${T.plants}] WHERE [${F.from}] <= Month(Date()) AND [${F.to}] >= Month(Date()) ORDER BY [${F.plant}]`);
  A.query(G.q, Q.harv, t('Harvests with the plant and the plot.', 'Les récoltes avec la plante et la parcelle.'), `SELECT [${T.harvests}].[${F.harvId}], [${T.plants}].[${F.plant}], [${T.plots}].[${F.plot}], [${T.harvests}].[${F.harvDate}], [${T.harvests}].[${F.kg}] FROM (([${T.harvests}] INNER JOIN [${T.sowings}] ON [${T.harvests}].[${F.sowId}] = [${T.sowings}].[${F.sowId}]) INNER JOIN [${T.plants}] ON [${T.sowings}].[${F.plantId}] = [${T.plants}].[${F.plantId}]) INNER JOIN [${T.plots}] ON [${T.sowings}].[${F.plotId}] = [${T.plots}].[${F.plotId}]`);
  A.query(G.q, Q.byPlant, t('Harvest totals by plant.', 'Totaux de récolte par plante.'), `SELECT [${F.plant}], Sum([${F.kg}]) AS [${t('TotalLb', 'TotalKg')}], Count(*) AS [${t('Pickings', 'Cueillettes')}] FROM [${Q.harv}] GROUP BY [${F.plant}] ORDER BY Sum([${F.kg}]) DESC`);
  A.query(G.q, Q.next, t('The three next harvests (sowings in progress, soonest first).', 'Les trois prochaines récoltes (semis en cours, la plus proche d\'abord).'),
    `SELECT TOP 3 [${F.plant}] & " · " & [${F.plot}] AS [${F.label}], DateDiff("d", Date(), [${F.expected}]) AS [${F.left}] FROM [${Q.sowings}] WHERE [${F.status}] = '${ST.growing}' AND [${F.expected}] >= Date() ORDER BY [${F.expected}]`);
  A.query(G.q, Q.month, t('Sowings with their month, for the chart.', 'Les semis avec leur mois, pour le graphique.'), `SELECT [${F.plant}], [${F.sowDate}], [${F.qty}] FROM [${Q.sowings}]`);
  A.direct(G.q, Q.cal, t('Sowing calendar: number of sowings by plant and month.', 'Calendrier des semis : nombre de semis par plante et par mois.'),
    `TRANSFORM Count([${T.sowings}].[${F.sowId}]) AS [${t('Sowings', 'Semis')}] SELECT [${T.plants}].[${F.plant}] FROM [${T.sowings}] INNER JOIN [${T.plants}] ON [${T.sowings}].[${F.plantId}] = [${T.plants}].[${F.plantId}] GROUP BY [${T.plants}].[${F.plant}] PIVOT Choose(Month([${T.sowings}].[${F.sowDate}]), ${MON.map((m) => `'${m}'`).join(', ')}) In (${MON.map((m) => `'${m}'`).join(', ')})`);

  // --- Macro: log a harvest ---
  A.macro(G.tools, MCR, t('Opens the harvest form on a new record (pick the sowing in the first box).', 'Ouvre le formulaire de récolte sur un nouvel enregistrement (choisissez le semis dans la première liste).'), run(act('OpenForm', { FormName: FORM.harvest, DataMode: 'add' })).embedded.items);

  // --- Forms ---
  A.subForm(A.hidden, FORM.subH, t('Harvests of a sowing (subform).', 'Récoltes d\'un semis (sous-formulaire).'), table(T.harvests), [[t('Date', 'Date'), F.harvDate, 3, { Format: 'shortDate' }], [t('Weight (lb)', 'Poids (kg)'), F.kg, 3, { Format: 'fixed', TextAlign: 'right' }], [t('Notes', 'Remarques'), F.notes, 6]]);
  A.subForm(A.hidden, FORM.subS, t('Sowings of a plot (subform).', 'Semis d\'une parcelle (sous-formulaire).'), query(Q.sowings), [[t('Plant', 'Plante'), F.plant, 4], [t('Sown', 'Semé le'), F.sowDate, 3, { Format: 'shortDate' }], [t('Expected', 'Prévu'), F.expected, 3, { Format: 'shortDate' }], [t('Status', 'Statut'), F.status, 3]]);
  const plantSql = `SELECT [${F.plantId}], [${F.plant}] FROM [${T.plants}] ORDER BY [${F.plant}]`, plotSql = `SELECT [${F.plotId}], [${F.plot}] FROM [${T.plots}] ORDER BY [${F.plot}]`;
  A.card(G.entry, FORM.sowing, t('One sowing with its harvests', 'Un semis avec ses récoltes'), table(T.sowings), t('Sowing', 'Semis'), t('Sow, follow and pick', 'Semer, suivre et cueillir'),
    [combo(F.plotId, t('Plot', 'Parcelle'), 8.4, plotSql, '0;5600'), combo(F.plantId, t('Plant', 'Plante'), 8.4, plantSql, '0;5600'), fld(F.sowDate, t('Sown on', 'Semé le'), 4.2, { props: A.date }), fld(F.qty, t('Quantity', 'Quantité'), 3.4, { props: A.right }),
      fld(F.method, t('Method', 'Méthode'), 5.6, { kind: 'comboBox', props: { RowSourceType: 'valueList', RowSource: MET.join(';'), ColumnCount: 1 } }), fld(F.expected, t('Expected harvest', 'Récolte prévue'), 4.2, { props: A.date }),
      fld(F.status, t('Status', 'Statut'), 4.2, { kind: 'comboBox', props: { RowSourceType: 'valueList', RowSource: Object.values(ST).join(';'), ColumnCount: 1 } }),
      h.raw(5, 1.3, (x, y) => k.button('btnLog', x, y + 0.6, 5, t('New harvest', 'Nouvelle récolte'), run(act('RunMacro', { MacroName: MCR })), { secondary: true }))],
    A.withSub(t('HARVESTS', 'RÉCOLTES'), FORM.subH, F.sowId, 4));
  A.card(G.entry, FORM.plot, t('A plot with its sowings', 'Une parcelle avec ses semis'), table(T.plots), t('Plot', 'Parcelle'), t('The beds and what grows in them', 'Les carrés et ce qui y pousse'),
    [fld(F.plot, t('Name', 'Nom'), 8.4), fld(F.area, t('Area (sq ft)', 'Surface (m²)'), 4.2, { props: A.right }), fld(F.exposure, t('Exposure', 'Exposition'), 5.6), fld(F.soil, t('Soil', 'Sol'), 5.6)], A.withSub(t('SOWINGS', 'SEMIS'), FORM.subS, F.plotId, 5, 'subSow'));
  A.card(G.entry, FORM.harvest, t('One picking', 'Une cueillette'), table(T.harvests), t('Harvest', 'Récolte'), t('Weigh and note what you picked', 'Pesez et notez ce que vous avez cueilli'),
    [combo(F.sowId, t('Sowing', 'Semis'), 12, `SELECT [${F.sowId}], [${F.plant}] & " · " & [${F.plot}] & " · " & Format([${F.sowDate}], "${t('mm/dd/yy', 'dd/mm/yy')}") FROM [${Q.sowings}] ORDER BY [${F.sowDate}] DESC`, '0;8000'), fld(F.harvDate, t('Date', 'Date'), 4.2, { props: A.date }), fld(F.kg, t('Weight (lb)', 'Poids (kg)'), 3.4, { props: A.right }), fld(F.notes, t('Notes', 'Remarques'), 17.6, { height: 1.6 })]);
  A.list(G.lists, FORM.sowList, t('All sowings', 'Tous les semis'), query(Q.sowings), t('Sowings', 'Semis'), t('Late harvests are shown in red', 'Les récoltes en retard sont en rouge'),
    [[t('Plant', 'Plante'), F.plant, 4.2, { FontWeight: 'bold' }], [t('Plot', 'Parcelle'), F.plot, 4.6], [t('Sown on', 'Semé le'), F.sowDate, 2.8, { Format: 'shortDate' }], [t('Qty', 'Qté'), F.qty, 1.6, A.right],
      [t('Expected', 'Prévu'), F.expected, 2.8, { Format: 'shortDate', FormatConditions: A.fc({ op: 'expression', a: `[${F.expected}] < Date() And [${F.status}] <> '${ST.done}'`, fore: A.red, bold: true }) }], [t('Status', 'Statut'), F.status, 3,
        { FormatConditions: A.fc({ op: 'expression', a: `[${F.status}] = '${ST.growing}'`, fore: A.green, bold: true }) }]], { props: { OrderBy: `${F.sowDate} DESC` } });
  A.list(G.lists, FORM.plantList, t('The plants and their sowing months', 'Les plantes et leurs mois de semis'), table(T.plants), t('Plants', 'Plantes'), t('Sowing months are numbered 1 (January) to 12', 'Les mois de semis sont numérotés de 1 (janvier) à 12'),
    [[t('Plant', 'Plante'), F.plant, 5, { FontWeight: 'bold' }], [t('Family', 'Famille'), F.family, 5], [t('Sow from', 'Du mois'), F.from, 2.4, A.right], [t('to', 'au mois'), F.to, 2.4, A.right], [t('Days to harvest', 'Jours avant récolte'), F.days, 3.2, A.right]], { props: { OrderBy: F.plant } });

  // --- Reports and chart ---
  A.reportAdd(G.reports, RPT.byPlant, t('Harvests grouped by plant, with totals', 'Récoltes regroupées par plante, avec totaux'), query(Q.harv), t('Harvest by plant', 'Récolte par plante'),
    [[t('Date', 'Date'), F.harvDate, 3, { Format: 'shortDate' }], [t('Plot', 'Parcelle'), F.plot, 6], [t('Weight (lb)', 'Poids (kg)'), F.kg, 3.4, { Format: 'fixed', DecimalPlaces: '2', TextAlign: 'right' }]],
    { group: F.plant, sum: [2], orderBy: `${F.plant}, ${F.harvDate}`, subtitle: t('Every picking, with the total weight of each plant', 'Chaque cueillette, avec le poids total de chaque plante'), noBold: true });
  A.reportAdd(G.reports, RPT.byPlot, t('Sowings grouped by plot', 'Semis regroupés par parcelle'), query(Q.sowings), t('Sowings by plot', 'Semis par parcelle'),
    [[t('Plant', 'Plante'), F.plant, 5], [t('Sown on', 'Semé le'), F.sowDate, 3, { Format: 'shortDate' }], [t('Qty', 'Qté'), F.qty, 1.6, A.right], [t('Method', 'Méthode'), F.method, 3.6], [t('Status', 'Statut'), F.status, 3.4]],
    { group: F.plot, sum: [2], orderBy: `${F.plot}, ${F.sowDate}`, grand: t('All plots (plants sown)', 'Toutes les parcelles (plants semés)'), subtitle: t('What was sown where, and how many plants', 'Ce qui a été semé où, et combien de plants') });
  A.chartPage(G.reports, FORM.charts, t('Harvest totals by plant and sowings by month', 'Totaux de récolte par plante et semis par mois'), t('Garden charts', 'Graphiques du jardin'), t('What the garden gave, and when you sowed', 'Ce que le jardin a donné, et quand vous avez semé'), [
    ['chtHarvest', { type: 'barClustered', source: query(Q.byPlant), axis: F.plant, group: 'none', values: [t('TotalLb', 'TotalKg')], title: t('Harvest by plant (lb)', 'Récolte par plante (kg)'), h: 9.4, series: [A.ser(t('TotalLb', 'TotalKg'), t('Lb', 'Kg'), A.colors[0])], extra: { ChartTop: 12, ChartSort: 'valueDesc' } }],
    ['chtMonths', { type: 'columnClustered', source: query(Q.month), axis: F.sowDate, group: 'month', values: [F.qty], title: t('Plants sown per month', 'Plants semés par mois'), h: 9.4, series: [A.ser(F.qty, t('Plants', 'Plants'), A.colors[1])] }]]);

  // --- Dashboard ---
  const open = (n) => A.openForm(n), rep = (n) => A.openReport(n);
  A.dashboard(G.start, { name: FORM.home, description: t('Home of the garden planner', 'Accueil du planificateur de jardin'), appTitle: meta.title[lang],
    sub: `="${t('The three next harvests · ', 'Les trois prochaines récoltes · ')}" & DCount("${F.sowId}","${T.sowings}") & " ${t('sowings', 'semis')}"`,
    nav: [[t('Overview', 'Accueil'), open(FORM.home)], [t('Sowings', 'Semis'), open(FORM.sowList)], [t('New sowing', 'Nouveau semis'), open(FORM.sowing)], [t('Plots', 'Parcelles'), open(FORM.plot)], [t('Plants', 'Plantes'), open(FORM.plantList)],
      [t('Sow this month', 'À semer ce mois-ci'), A.openQuery(Q.now)], [t('Calendar', 'Calendrier'), A.openQuery(Q.cal)], [t('Harvest report', 'État des récoltes'), rep(RPT.byPlant)], [t('Charts', 'Graphiques'), open(FORM.charts)]],
    kpis: [[t('Plants to sow now', 'Plantes à semer'), `=DCount("${F.plant}","${Q.now}")`], [t('Harvest, year (lb)', 'Récolte année (kg)'), `=Format(DSum("${F.kg}","${Q.harv}","Year([${F.harvDate}])=" & Year(Date())),"0")`],
      [t('Sowings in progress', 'Semis en cours'), `=DCount("${F.sowId}","${T.sowings}","[${F.status}]='${ST.growing}'")`]],
    list: { source: Q.next, name: F.label, qty: F.left, unit: t('days', 'j'), qtyWidth: 64 },
    buttons: [[t('+ New sowing', '+ Nouveau semis'), open(FORM.sowing)], [t('Sowing calendar', 'Calendrier des semis'), A.openQuery(Q.cal)]], close: [t('Close', 'Fermer'), run(act('CloseDatabase'))] });
  return A.result({ allowEmpty: [Q.next] });
}
