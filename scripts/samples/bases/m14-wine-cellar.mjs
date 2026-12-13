// M14 Wine cellar (Papier): regions, producers, wines, racks, bottles and tastings. English and French from one structure: t(en, fr).
import { CATEGORIES, rng, dayOffset, auto, text, int, money, date, memo, table, query, run, act, today } from '../lib.mjs';
import { fk } from '../data/helpers.mjs';
import { app } from '../data/batch-m2.mjs';

export const meta = {
  id: 'm14', series: 'template', order: 14, style: 'papier', icon: 'Wine',
  category: CATEGORIES.collections,
  title: { en: 'Wine cellar', fr: 'Cave à vins' },
  description: { en: 'Know every bottle in your cellar and where it lies on the racks, when each wine is ready to drink, what the stock is worth and what you thought of it.',
    fr: 'Sachez quelle bouteille se trouve où sur les casiers, quand chaque vin est à boire, ce que vaut le stock et ce que vous en avez pensé.' },
  tags: { en: ['wine', 'cellar', 'tasting', 'stock', 'collection'], fr: ['vin', 'cave', 'dégustation', 'stock', 'collection'] },
};

export function build(lang) {
  const A = app(meta, lang), { t, k, h } = A, { fld, combo } = h;
  const T = { reg: t('Regions', 'Régions'), prod: t('Producers', 'Producteurs'), wine: t('Wines', 'Vins'), rack: t('Racks', 'Casiers'), bot: t('Bottles', 'Bouteilles'), tas: t('Tastings', 'Dégustations') };
  const F = { rid: t('RegionID', 'RegionID'), region: t('Region', 'Région'), country: t('Country', 'Pays'),
    pid: t('ProducerID', 'ProducteurID'), producer: t('Producer', 'Producteur'),
    wid: t('WineID', 'VinID'), wine: t('Wine', 'Vin'), vintage: t('Vintage', 'Millésime'), color: t('Color', 'Couleur'), from: t('DrinkFrom', 'ABoireDe'), until: t('DrinkUntil', 'ABoireJusqu'), price: t('Price', 'Prix'),
    kid: t('RackID', 'CasierID'), rack: t('Rack', 'Casier'), rows: t('RowCount', 'NbRangées'), cols: t('ColumnCount', 'NbColonnes'), where: t('Location', 'Emplacement'),
    bid: t('BottleID', 'BouteilleID'), row: t('Row', 'Rangée'), col: t('Column', 'Colonne'), bought: t('PurchaseDate', 'DateAchat'), paid: t('PricePaid', 'PrixPayé'), status: t('Status', 'Statut'), out: t('DrunkOn', 'BuLe'),
    tid: t('TastingID', 'DegustationID'), tdate: t('TastingDate', 'DateDégustation'), score: t('Score', 'Note'), notes: t('Notes', 'Notes'),
    state: t('DrinkingState', 'ÉtatDeGarde'), left: t('YearsLeft', 'AnnéesRestantes'), label: t('Label', 'Libellé'), n: t('Bottles', 'Bouteilles'), value: t('Cost', 'Coût'), pos: t('Position', 'Position') };
  const ST = { in: t('In cellar', 'En cave'), out: t('Drunk', 'Bue') };
  const DS = { wait: t('Too young', 'Trop jeune'), ready: t('Ready', 'À boire'), past: t('Past peak', 'Passé') };
  const COLORS = [t('Red', 'Rouge'), t('White', 'Blanc'), t('Rosé', 'Rosé'), t('Sparkling', 'Effervescent')];
  const Q = { info: t('qryWineInfo', 'qryInfoVins'), slots: t('qryRackSlots', 'qryEmplacementsCasiers'), cellar: t('qryBottlesInCellar', 'qryBouteillesEnCave'), wines: t('qryWineStock', 'qryStockParVin'), soon: t('qryDrinkSoon', 'qryABoireBientot'), map: t('qryRackMap', 'qryPlanDesCasiers'), byReg: t('qryStockByRegion', 'qryStockParRégion'),
    byCol: t('qryStockByColor', 'qryStockParCouleur'), tast: t('qryTastingLog', 'qryJournalDegustations'), empty: t('qryWinesWithoutStock', 'qryVinsSansStock') };
  const G = { start: t('Start', 'Accueil'), entry: t('Data entry', 'Saisie'), lists: t('Lists', 'Listes'), reports: t('Reports and charts', 'États et graphiques'), q: t('Queries', 'Requêtes'), data: t('Data', 'Données'), tools: t('Tools', 'Outils') };
  A.order(G.start, G.entry, G.lists, G.reports, G.q, G.data, G.tools, A.hidden);
  const FORM = { wine: t('frmWine', 'frmVin'), bot: t('frmBottle', 'frmBouteille'), tas: t('frmTasting', 'frmDegustation'), wl: t('lstWines', 'lstVins'), bl: t('lstBottles', 'lstBouteilles'), map: t('frmRackMap', 'frmPlanCasiers'), tl: t('lstTastings', 'lstDegustations'),
    charts: t('frmCellarCharts', 'frmGraphiquesCave'), subB: t('sfrmWineBottles', 'sfrmBouteillesVin'), subT: t('sfrmWineTastings', 'sfrmDegustationsVin'), home: t('frmCellarHome', 'frmAccueilCave') };
  const RPT = { inv: t('rptCellarInventory', 'rptInventaireCave'), tas: t('rptTastingNotes', 'rptNotesDegustation') };
  const MCR = t('mcrDrinkBottle', 'mcrBoireBouteille');

  // --- Data ---
  const r = rng(1401), td = today(), YEAR = new Date(td).getUTCFullYear();
  const regs = [[t('Burgundy', 'Bourgogne'), t('France', 'France')], [t('Rhône Valley', 'Vallée du Rhône'), t('France', 'France')], [t('Loire Valley', 'Vallée de la Loire'), t('France', 'France')], [t('Tuscany', 'Toscane'), t('Italy', 'Italie')], [t('Rioja', 'Rioja'), t('Spain', 'Espagne')], [t('Napa Valley', 'Vallée de Napa'), t('USA', 'États-Unis')]];
  // each producer belongs to its own region: [French name, English name, region index]
  const prodDefs = [['Domaine des Trois Chênes', 'Three Oaks Estate', 0], ['Clos du Vieux Moulin', 'Old Mill Vineyard', 0], ['Domaine Lavergne', 'Lavergne Family Wines', 0], ['Château Belle-Rive', 'Belle Rive Cellars', 1], ['Domaine du Puits Sec', 'Dry Well Estate', 1],
    ['Clos Saint-Aurèle', 'Saint Aurèle Vineyard', 2], ['Domaine des Roches Bleues', 'Blue Rocks Estate', 2], ['Fattoria Ombrelune', 'Ombrelune Estate', 3], ['Cantina Corvallo', 'Corvallo Cellar', 3], ['Podere Valmora', 'Valmora Farm Estate', 3],
    ['Bodega Quintalina', 'Quintalina Bodega', 4], ['Bodega Sierra Olmeda', 'Sierra Olmeda Bodega', 4], ['Larkspur Hollow', 'Larkspur Hollow Winery', 5], ['Tanglewood Ridge', 'Tanglewood Ridge Cellars', 5]];
  const prods = prodDefs.map(([fr, en, ri]) => ({ [F.producer]: t(en, fr), [F.rid]: ri + 1, country: ri }));
  const CUV = { fr: lang === 'fr' ? ['Réserve', 'Vieilles Vignes', 'Les Cailloux', 'Grande Cuvée', 'Terroir', 'Clos des Anges', 'La Source', 'Prestige'] : ['Reserve', 'Old Vines', 'The Pebbles', 'Grand Cuvée', 'Terroir', 'Angels Close', 'The Spring', 'Prestige'],
    it: ['Riserva', 'Vigna Vecchia', 'Le Pietre', 'Terra Rossa', 'Colle Alto', 'Poggio'], es: ['Reserva', 'Viñas Viejas', 'Gran Reserva', 'Cerro Alto', 'Tierra Fina', 'La Fuente'], us: ['Reserve', 'Old Vines', 'Hillside', 'Estate Blend', 'River Bend', 'Vintner\'s Choice'] };
  const cuvOf = (ri) => ri <= 2 ? CUV.fr : ri === 3 ? CUV.it : ri === 4 ? CUV.es : CUV.us;
  const wines = [];
  prods.forEach((p, pi) => {
    const nWines = 4 + (pi % 3), cuvees = cuvOf(p.country);
    for (let w = 0; w < nWines; w++) {
      const vintage = r.between(2009, 2022), colorI = [5, 12].includes(pi) && w < 2 ? 3 : r.chance(0.55) ? 0 : r.chance(0.8) ? 1 : 2, keep = colorI === 0 ? r.between(6, 18) : colorI === 3 ? r.between(3, 8) : r.between(2, 8);
      const from = vintage + Math.floor(keep / 3), until = vintage + keep + (colorI === 0 ? 4 : 0);
      wines.push({ [F.wine]: cuvees[(pi + w) % cuvees.length] + (w >= cuvees.length ? ' II' : ''), [F.pid]: pi + 1, [F.vintage]: vintage, [F.color]: COLORS[colorI], [F.from]: from, [F.until]: until, [F.price]: [12, 15, 18, 22, 28, 35, 48, 65, 90][r.rnd(9)] });
    }
  });
  const racks = [1, 2, 3, 4, 5].map((i) => ({ [F.rack]: t(`Rack ${'ABCDE'[i - 1]}`, `Casier ${'ABCDE'[i - 1]}`), [F.rows]: 10, [F.cols]: 8, [F.where]: i <= 3 ? t('Main cellar', 'Cave principale') : t('Garage cupboard', 'Placard du garage') }));
  const bottles = [], tastings = [];
  const slots = []; for (let i = 0; i < 400; i++) if (r.chance(0.84)) slots.push(i);
  let si = 0;
  wines.forEach((wn, wi) => {
    const n = r.between(2, 10), minYear = Number(wn[F.vintage]) + 1, maxAge = Math.max(31, Math.min(1800, Math.floor((td - Date.UTC(minYear, 0, 1)) / 86400000)));
    for (let b = 0; b < n; b++) {
      const bought = dayOffset(-r.between(30, maxAge)), paid = Math.round(wn[F.price] * (0.8 + r.rnd(30) / 100));
      if (si < slots.length && r.chance(0.7)) { const s = slots[si++]; bottles.push({ [F.wid]: wi + 1, [F.kid]: Math.floor(s / 80) + 1, [F.row]: Math.floor((s % 80) / 8) + 1, [F.col]: (s % 8) + 1, [F.bought]: bought, [F.paid]: paid, [F.status]: ST.in, [F.out]: null }); }
      else { const outD = -r.between(1, Math.min(1700, Math.abs(Date.parse(bought) - td) / 86400000 - 1 || 1)); bottles.push({ [F.wid]: wi + 1, [F.kid]: null, [F.row]: null, [F.col]: null, [F.bought]: bought, [F.paid]: paid, [F.status]: ST.out, [F.out]: dayOffset(outD) });
        if (r.chance(0.7)) tastings.push({ [F.wid]: wi + 1, [F.tdate]: dayOffset(outD), [F.score]: r.between(78, 97), [F.notes]: r.pick([t('Silky tannins, long finish.', 'Tanins soyeux, longue finale.'), t('Fresh and fruity, very easy.', 'Frais et fruité, très facile.'), t('A bit closed, needed decanting.', 'Un peu fermé, a demandé à être carafé.'), t('Great with the roast.', 'Superbe avec le rôti.'), t('Past its best, still pleasant.', 'Passé, encore agréable.'), t('Mineral, tense, excellent.', 'Minéral, tendu, excellent.')]) }); }
    }
  });

  A.table(G.data, T.reg, t('Wine regions.', 'Régions viticoles.'), [auto(F.rid), text(F.region, 40, { required: true }), text(F.country, 30)], regs.map(([a, b]) => ({ [F.region]: a, [F.country]: b })));
  A.table(G.data, T.prod, t('Estates and houses.', 'Domaines et maisons.'), [auto(F.pid), text(F.producer, 60, { required: true, indexed: 'yesNoDuplicates' }), fk(F.rid)], prods.map((p) => ({ [F.producer]: p[F.producer], [F.rid]: p[F.rid] })));
  A.table(G.data, T.wine, t('Wines with their drinking window.', 'Vins avec leur fenêtre de dégustation.'), [auto(F.wid), text(F.wine, 60, { required: true }), fk(F.pid), int(F.vintage, { required: true, validationRule: 'Between 1900 And 2100', validationText: t('Enter a four digit year.', 'Saisissez une année à quatre chiffres.') }), text(F.color, 20, { indexed: 'yesDuplicates' }), int(F.from), int(F.until), money(F.price, { format: 'Currency' })], wines);
  A.table(G.data, T.rack, t('Racks and shelves of the cellar.', 'Casiers et étagères de la cave.'), [auto(F.kid), text(F.rack, 30, { required: true }), int(F.rows), int(F.cols), text(F.where, 40)], racks);
  A.table(G.data, T.bot, t('One row per bottle, in the cellar or drunk.', 'Une ligne par bouteille, en cave ou bue.'), [auto(F.bid), fk(F.wid), { ...fk(F.kid), required: false }, int(F.row), int(F.col), date(F.bought), money(F.paid, { format: 'Currency' }), text(F.status, 12, { indexed: 'yesDuplicates' }), date(F.out)], bottles, { indexes: [{ name: t('RackSlot', 'EmplacementCasier'), fields: [F.kid, F.row, F.col], unique: true }] });
  A.table(G.data, T.tas, t('Tasting notes and scores out of 100.', 'Notes de dégustation sur 100.'), [auto(F.tid), fk(F.wid), date(F.tdate, { required: true }), int(F.score, { validationRule: 'Between 50 And 100', validationText: t('The score is out of 100.', 'La note est sur 100.') }), memo(F.notes)], tastings);
  A.rel(T.reg, F.rid, T.prod, F.rid, 'RegionsProducers'); A.rel(T.prod, F.pid, T.wine, F.pid, 'ProducersWines');
  A.rel(T.wine, F.wid, T.bot, F.wid, 'WinesBottles', { cascadeDelete: true }); A.rel(T.wine, F.wid, T.tas, F.wid, 'WinesTastings', { cascadeDelete: true }); A.rel(T.rack, F.kid, T.bot, F.kid, 'RacksBottles');

  // --- Queries ---
  const wn = `[${T.wine}].[${F.wine}] & " " & [${T.wine}].[${F.vintage}]`;
  A.query(G.q, Q.info, t('Wines with producer and region.', 'Vins avec producteur et région.'), `SELECT [${T.wine}].[${F.wid}], ${wn} AS [${F.wine}], [${T.prod}].[${F.producer}], [${T.reg}].[${F.region}], [${T.wine}].[${F.color}] FROM [${T.reg}] INNER JOIN ([${T.prod}] INNER JOIN [${T.wine}] ON [${T.prod}].[${F.pid}] = [${T.wine}].[${F.pid}]) ON [${T.reg}].[${F.rid}] = [${T.prod}].[${F.rid}]`);
  A.query(G.q, Q.cellar, t('Bottles still in the cellar, with wine and position.', 'Bouteilles encore en cave, avec le vin et la position.'), `SELECT [${T.bot}].[${F.bid}], [${Q.info}].[${F.wine}], [${Q.info}].[${F.wid}], [${Q.info}].[${F.producer}], [${Q.info}].[${F.region}], [${Q.info}].[${F.color}], [${T.rack}].[${F.rack}], [${T.bot}].[${F.row}], [${T.bot}].[${F.col}], [${T.bot}].[${F.paid}] FROM [${Q.info}] INNER JOIN ([${T.rack}] INNER JOIN [${T.bot}] ON [${T.rack}].[${F.kid}] = [${T.bot}].[${F.kid}]) ON [${Q.info}].[${F.wid}] = [${T.bot}].[${F.wid}] WHERE [${T.bot}].[${F.status}] = '${ST.in}'`);
  const state = `IIf(Year(Date()) < [${F.from}], '${DS.wait}', IIf(Year(Date()) > [${F.until}], '${DS.past}', '${DS.ready}'))`;
  A.query(G.q, Q.wines, t('Every wine with its bottles in stock, cost and drinking state.', 'Chaque vin avec ses bouteilles en stock, leur coût et son état de garde.'), `SELECT [${T.wine}].[${F.wid}], ${wn} AS [${F.wine}], [${T.prod}].[${F.producer}], [${T.wine}].[${F.color}], [${T.wine}].[${F.from}], [${T.wine}].[${F.until}], ${state.replaceAll(`[${F.from}]`, `[${T.wine}].[${F.from}]`).replaceAll(`[${F.until}]`, `[${T.wine}].[${F.until}]`)} AS [${F.state}], [${T.wine}].[${F.until}] - Year(Date()) AS [${F.left}], Count([${T.bot}].[${F.bid}]) AS [${F.n}], Sum([${T.bot}].[${F.paid}]) AS [${F.value}] FROM [${T.prod}] INNER JOIN ([${T.wine}] INNER JOIN [${T.bot}] ON [${T.wine}].[${F.wid}] = [${T.bot}].[${F.wid}]) ON [${T.prod}].[${F.pid}] = [${T.wine}].[${F.pid}] WHERE [${T.bot}].[${F.status}] = '${ST.in}' GROUP BY [${T.wine}].[${F.wid}], ${wn}, [${T.prod}].[${F.producer}], [${T.wine}].[${F.color}], [${T.wine}].[${F.from}], [${T.wine}].[${F.until}]`);
  A.query(G.q, Q.soon, t('The three wines whose window closes first.', 'Les trois vins dont la fenêtre se ferme le plus tôt.'), `SELECT TOP 3 [${F.wine}] & " (${t('until', 'jusqu\'en')} " & [${F.until}] & ")" AS [${F.label}], [${F.n}] FROM [${Q.wines}] WHERE [${F.state}] = '${DS.ready}' ORDER BY [${F.until}], [${F.wine}]`);
  A.query(G.q, Q.slots, t('One line per occupied rack slot, with a short label (the rack map reads it).', 'Une ligne par emplacement occupé, avec un libellé court (le plan des casiers la lit).'), `SELECT [${T.bot}].[${F.kid}], [${T.bot}].[${F.row}], [${T.bot}].[${F.col}], Left([${T.wine}].[${F.wine}], 7) & " '" & Right([${T.wine}].[${F.vintage}], 2) AS [${F.pos}] FROM [${T.wine}] INNER JOIN [${T.bot}] ON [${T.wine}].[${F.wid}] = [${T.bot}].[${F.wid}] WHERE [${T.bot}].[${F.status}] = '${ST.in}' AND [${T.bot}].[${F.kid}] IS NOT NULL`);
  A.query(G.q, Q.byReg, t('Bottles and cost by region.', 'Bouteilles et coût par région.'), `SELECT [${F.region}], Count(*) AS [${F.n}], Sum([${F.paid}]) AS [${F.value}] FROM [${Q.cellar}] GROUP BY [${F.region}] ORDER BY Count(*) DESC`);
  A.query(G.q, Q.byCol, t('Bottles by color.', 'Bouteilles par couleur.'), `SELECT [${F.color}], Count(*) AS [${F.n}], Sum([${F.paid}]) AS [${F.value}] FROM [${Q.cellar}] GROUP BY [${F.color}]`);
  A.query(G.q, Q.tast, t('Tasting notes with the wine.', 'Notes de dégustation avec le vin.'), `SELECT [${T.tas}].[${F.tid}], [${T.wine}].[${F.wid}], ${wn} AS [${F.wine}], [${T.tas}].[${F.tdate}], [${T.tas}].[${F.score}], [${T.tas}].[${F.notes}] FROM [${T.wine}] INNER JOIN [${T.tas}] ON [${T.wine}].[${F.wid}] = [${T.tas}].[${F.wid}]`);
  A.query(G.q, Q.empty, t('Wines with no bottle left (unmatched query).', 'Vins dont il ne reste aucune bouteille (requête sans correspondance).'), `SELECT ${wn} AS [${F.wine}], [${T.wine}].[${F.color}] FROM [${T.wine}] LEFT JOIN [${Q.wines}] ON [${T.wine}].[${F.wid}] = [${Q.wines}].[${F.wid}] WHERE [${Q.wines}].[${F.wid}] IS NULL`);
  A.macro(G.tools, MCR, t('Marks the bottle on screen as drunk, today, and frees its slot (rack, row and column are cleared).', 'Marque la bouteille à l\'écran comme bue aujourd\'hui et libère son emplacement (casier, rangée et colonne sont effacés).'), [act('SetValue', { Item: `[Forms]![${FORM.bot}]![cboStatus]`, Expression: `"${ST.out}"` }), act('SetValue', { Item: `[Forms]![${FORM.bot}]![txt${F.out}]`, Expression: 'Date()' }),
    act('SetValue', { Item: `[Forms]![${FORM.bot}]![cboRack]`, Expression: 'Null' }), act('SetValue', { Item: `[Forms]![${FORM.bot}]![txtRow]`, Expression: 'Null' }), act('SetValue', { Item: `[Forms]![${FORM.bot}]![txtCol]`, Expression: 'Null' }), act('SaveRecord')]);

  // --- Forms ---
  A.subForm(A.hidden, FORM.subB, t('Bottles of a wine (subform).', 'Bouteilles d\'un vin (sous-formulaire).'), table(T.bot), [[t('Bought', 'Achat'), F.bought, 2.8, { Format: 'shortDate' }], [t('Price', 'Prix'), F.paid, 2.4, A.money], [t('Status', 'Statut'), F.status, 2.8], [t('Row', 'Rangée'), F.row, 1.8, A.right], [t('Col', 'Col'), F.col, 1.6, A.right]]);
  A.subForm(A.hidden, FORM.subT, t('Tastings of a wine (subform).', 'Dégustations d\'un vin (sous-formulaire).'), table(T.tas), [[t('Date', 'Date'), F.tdate, 2.8, { Format: 'shortDate' }], [t('Score', 'Note'), F.score, 1.8, A.right], [t('Notes', 'Notes'), F.notes, 7.2]]);
  A.card(G.entry, FORM.wine, t('One wine with bottles and tastings', 'Un vin avec ses bouteilles et ses dégustations'), table(T.wine), t('Wine', 'Vin'), t('Window, stock and tasting notes of one wine', 'Fenêtre, stock et notes de dégustation d\'un vin'),
    [fld(F.wine, t('Wine', 'Vin'), 7), combo(F.pid, t('Producer', 'Producteur'), 7, `SELECT [${F.pid}], [${F.producer}] FROM [${T.prod}] ORDER BY [${F.producer}]`, '0;4800'), fld(F.vintage, t('Vintage', 'Millésime'), 3), fld(F.color, t('Color', 'Couleur'), 4, { kind: 'comboBox', props: { RowSourceType: 'valueList', RowSource: COLORS.join(';'), ColumnCount: 1 } }), fld(F.from, t('Drink from', 'À boire dès'), 3), fld(F.until, t('Drink until', 'À boire jusqu\'en'), 3.4), fld(F.price, t('Price', 'Prix'), 3, { props: A.money })],
    (y) => ({ height: 5.4, controls: [h.kick('lblB', y + 0.2, t('BOTTLES', 'BOUTEILLES')), h.sub('subB', 1.2, y + 0.9, 9.6, 4, FORM.subB, F.wid), k.kicker('lblT', 11.2, y + 0.2, 7, t('TASTINGS', 'DÉGUSTATIONS')), h.sub('subT', 11.2, y + 0.9, 7.6, 4, FORM.subT, F.wid)] }));
  A.card(G.entry, FORM.bot, t('One bottle', 'Une bouteille'), table(T.bot), t('Bottle', 'Bouteille'), t('Put a bottle on a rack, or mark it drunk', 'Rangez une bouteille sur un casier, ou marquez-la bue'),
    [combo(F.wid, t('Wine', 'Vin'), 9, `SELECT [${F.wid}], [${F.wine}] & " " & [${F.vintage}] FROM [${T.wine}] ORDER BY [${F.wine}]`, '0;6400'), fld(F.kid, t('Rack', 'Casier'), 4.6, { kind: 'comboBox', name: 'cboRack', props: { RowSourceType: 'tableQuery', RowSource: `SELECT [${F.kid}], [${F.rack}] FROM [${T.rack}]`, ColumnCount: 2, ColumnWidths: '0;2800', BoundColumn: 1, LimitToList: true } }), fld(F.row, t('Row', 'Rangée'), 2.6, { name: 'txtRow' }), fld(F.col, t('Column', 'Colonne'), 2.6, { name: 'txtCol' }),
      fld(F.bought, t('Bought on', 'Acheté le'), 4.2, { props: A.date }), fld(F.paid, t('Price paid', 'Prix payé'), 3.4, { props: A.money }), fld(F.status, t('Status', 'Statut'), 4, { kind: 'comboBox', name: 'cboStatus', props: { RowSourceType: 'valueList', RowSource: Object.values(ST).join(';'), ColumnCount: 1 } }), fld(F.out, t('Drunk on', 'Bue le'), 4.2, { props: A.date }),
      h.raw(5, 1.3, (x, y) => k.button('btnDrink', x, y + 0.6, 5, t('Drink this bottle', 'Boire cette bouteille'), run(act('RunMacro', { MacroName: MCR })), { secondary: true }))]);
  // The rack map: pick a rack, see its 10 x 8 slots with a short label of the wine in each
  {
    const cells = [], W0 = 2.1;
    for (let c = 1; c <= 8; c++) cells.push(k.label(`lblC${c}`, 1.6 + (c - 1) * (W0 + 0.1), 2.1, W0, String(c), { TextAlign: 'center', FontWeight: 'bold' }));
    for (let rw = 1; rw <= 10; rw++) {
      cells.push(k.label(`lblR${rw}`, 1.0, 2.75 + (rw - 1) * 0.8, 0.5, String(rw), { TextAlign: 'right', FontWeight: 'bold' }));
      for (let c = 1; c <= 8; c++) cells.push(k.text(`txtR${rw}C${c}`, `=Nz(DLookUp("${F.pos}","${Q.slots}","[${F.kid}]=" & Nz([cboRack],1) & " And [${F.row}]=${rw} And [${F.col}]=${c}"),"·")`, 1.6 + (c - 1) * (W0 + 0.1), 2.75 + (rw - 1) * 0.8, W0, 0.7,
        { Locked: true, TabStop: false, TextAlign: 'center', FontSize: 8, BorderStyle: 'solid', BorderColor: A.S.panelBorder, BackStyle: 'normal', BackColor: A.S.page }));
    }
    A.form(G.entry, k.recordForm(FORM.map, t('Rack map: the wine in every slot of a rack', 'Plan des casiers : le vin de chaque emplacement d\'un casier'), { source: null, width: 20, title: t('Rack map', 'Plan des casiers'), sub: t('Pick a rack to see what lies in each row and column', 'Choisissez un casier pour voir ce qui repose dans chaque rangée et colonne'), height: 11.2, close: A.close,
      props: { NavigationButtons: false, AllowAdditions: false, AllowDeletions: false }, fields: [k.ctl('comboBox', 'cboRack', 1.2, 0.9, 6, 0.7, { RowSourceType: 'tableQuery', RowSource: `SELECT [${F.kid}], [${F.rack}] FROM [${T.rack}] ORDER BY [${F.rack}]`, ColumnCount: 2, ColumnWidths: '0;3400', BoundColumn: 1, LimitToList: true, DefaultValue: '1', AfterUpdate: run(act('Requery')), ...k.box }, [k.label('lblRack', 1.2, 0.3, 6, t('Rack', 'Casier'))]), ...cells] }));
  }
  A.card(G.entry, FORM.tas, t('One tasting', 'Une dégustation'), table(T.tas), t('Tasting', 'Dégustation'), t('What you thought of it', 'Ce que vous en avez pensé'),
    [combo(F.wid, t('Wine', 'Vin'), 9, `SELECT [${F.wid}], [${F.wine}] & " " & [${F.vintage}] FROM [${T.wine}] ORDER BY [${F.wine}]`, '0;6400'), fld(F.tdate, t('Date', 'Date'), 4.2, { props: A.date }), fld(F.score, t('Score /100', 'Note /100'), 3), fld(F.notes, t('Notes', 'Notes'), 16)]);
  A.list(G.lists, FORM.wl, t('Wines in stock', 'Vins en stock'), query(Q.wines), t('Wines in stock', 'Vins en stock'), t('Ready in green, past peak in red', 'À boire en vert, passés en rouge'),
    [[t('Wine', 'Vin'), F.wine, 6, { FontWeight: 'bold' }], [t('Producer', 'Producteur'), F.producer, 5], [t('Color', 'Couleur'), F.color, 2.6], [t('Until', 'Jusqu\'en'), F.until, 2, A.right], [t('State', 'État'), F.state, 2.8, { FormatConditions: A.fc({ op: 'expression', a: `[${F.state}] = '${DS.ready}'`, fore: A.green, bold: true }, { op: 'expression', a: `[${F.state}] = '${DS.past}'`, fore: A.red, bold: true }) }], [t('Bottles', 'Bout.'), F.n, 2, A.right], [t('Cost', 'Coût'), F.value, 2.8, A.money]],
    { props: { OrderBy: F.wine }, totals: [[t('Cost of stock', 'Coût du stock'), `=Sum([${F.value}])`, 1.2, 4, A.money]] });
  A.list(G.lists, FORM.bl, t('Bottles in the cellar', 'Bouteilles en cave'), query(Q.cellar), t('Bottles', 'Bouteilles'), t('Where each bottle lies', 'Où se trouve chaque bouteille'),
    [[t('Wine', 'Vin'), F.wine, 6.6, { FontWeight: 'bold' }], [t('Region', 'Région'), F.region, 4], [t('Rack', 'Casier'), F.rack, 3], [t('Row', 'Rangée'), F.row, 2, A.right], [t('Col', 'Col'), F.col, 1.6, A.right], [t('Price', 'Prix'), F.paid, 2.6, A.money]], { props: { OrderBy: `${F.rack}, ${F.row}, ${F.col}` } });
  A.list(G.lists, FORM.tl, t('Tasting log', 'Journal de dégustation'), query(Q.tast), t('Tastings', 'Dégustations'), t('Scores of 90 and more in green', 'Notes de 90 et plus en vert'),
    [[t('Wine', 'Vin'), F.wine, 6.6, { FontWeight: 'bold' }], [t('Date', 'Date'), F.tdate, 3, { Format: 'shortDate' }], [t('Score', 'Note'), F.score, 2, { ...A.right, FormatConditions: A.fc({ op: 'expression', a: `[${F.score}] >= 90`, fore: A.green, bold: true }) }], [t('Notes', 'Notes'), F.notes, 9]], { props: { OrderBy: `${F.tdate} DESC` } });

  // --- Reports and charts ---
  A.reportAdd(G.reports, RPT.inv, t('Cellar inventory grouped by color, with values', 'Inventaire de la cave regroupé par couleur, avec les valeurs'), query(Q.wines), t('Cellar inventory', 'Inventaire de la cave'),
    [[t('Wine', 'Vin'), F.wine, 5.8, {}], [t('Producer', 'Producteur'), F.producer, 5.3], [t('Until', 'Jusqu\'en'), F.until, 1.8, A.right], [t('Bottles', 'Bout.'), F.n, 1.8, A.right], [t('Cost', 'Coût'), F.value, 3, A.money]],
    { group: F.color, sum: [3, 4], orderBy: `${F.color}, ${F.wine}`, noBold: true, grand: t('Whole cellar', 'Toute la cave'), subtitle: t('Bottles in stock and what they cost', 'Les bouteilles en stock et ce qu\'elles ont coûté') });
  A.reportAdd(G.reports, RPT.tas, t('Tasting notes grouped by wine', 'Notes de dégustation regroupées par vin'), query(Q.tast), t('Tasting notes', 'Notes de dégustation'),
    [[t('Date', 'Date'), F.tdate, 2.8, { Format: 'shortDate' }], [t('Score', 'Note'), F.score, 1.8, A.right], [t('Notes', 'Notes'), F.notes, 13.6]], { group: F.wine, orderBy: `${F.wine}, ${F.tdate}`, noBold: true, subtitle: t('What you drank and what you said', 'Ce que vous avez bu et ce que vous en avez dit') });
  A.chartPage(G.reports, FORM.charts, t('Bottles by region and by color', 'Bouteilles par région et par couleur'), t('Cellar charts', 'Graphiques de la cave'), t('What the cellar holds', 'Ce que contient la cave'), [
    ['chtRegion', { type: 'barClustered', source: query(Q.byReg), axis: F.region, group: 'none', values: [F.n], title: t('Bottles by region', 'Bouteilles par région'), h: 9, series: [A.ser(F.n, t('Bottles', 'Bouteilles'), A.colors[0])], extra: { ChartSort: 'valueDesc' } }],
    ['chtColor', { type: 'pie', source: query(Q.byCol), axis: F.color, group: 'none', values: [F.value], title: t('Cost by color', 'Coût par couleur'), h: 9 }]]);

  // --- Dashboard ---
  const open = (n) => A.openForm(n), rep = A.openReport;
  A.dashboard(G.start, { name: FORM.home, description: t('Home of the wine cellar', 'Accueil de la cave'), appTitle: meta.title[lang],
    sub: `=DCount("${F.wid}","${Q.wines}") & " ${t('wines in stock · the three to drink first', 'vins en stock · les trois à boire en premier')}"`,
    nav: [[t('Overview', 'Accueil'), open(FORM.home)], [t('Wines', 'Vins'), open(FORM.wl)], [t('New wine', 'Nouveau vin'), open(FORM.wine)], [t('Add a bottle', 'Ajouter une bouteille'), open(FORM.bot)], [t('Bottles', 'Bouteilles'), open(FORM.bl)], [t('Rack map', 'Plan des casiers'), open(FORM.map)],
      [t('Tastings', 'Dégustations'), open(FORM.tl)], [t('Inventory', 'Inventaire'), rep(RPT.inv)], [t('Charts', 'Graphiques'), open(FORM.charts)]],
    kpis: [[t('Bottles in cellar', 'Bouteilles en cave'), `=DCount("${F.bid}","${T.bot}","[${F.status}]='${ST.in}'")`], [t('Ready to drink', 'À boire'), `=DCount("${F.wid}","${Q.wines}","[${F.state}]='${DS.ready}'")`],
      [t('Cost of stock', 'Coût du stock'), `=Format(DSum("${F.paid}","${T.bot}","[${F.status}]='${ST.in}'"),"${t('$#,##0', '#,##0')}")${t('', ' & " €"')}`]],
    list: { source: Q.soon, name: F.label, qty: F.n, unit: t('bottles', 'bout.'), qtyWidth: 84 },
    buttons: [[t('+ Add a bottle', '+ Ajouter une bouteille'), open(FORM.bot)], [t('Rack map', 'Plan des casiers'), open(FORM.map)]], close: [t('Close', 'Fermer'), run(act('CloseDatabase'))] });
  return A.result({ allowEmpty: [Q.empty] });
}
