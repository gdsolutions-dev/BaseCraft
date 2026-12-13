// M24 Asset tracking (Studio): assets, locations, holders, assignments and maintenance, with who holds what, maintenance due and book values (Python).
import { appBuilder, gridLayout, personName, emailOf, addDays, dayOffset, auto, text, int, money, date, yes, fk, lk, table, query, round } from '../data/batch-m3.mjs';
import { rng, CATEGORIES } from '../lib.mjs';

export const meta = {
  id: 'm24', series: 'template', order: 24, style: 'studio', icon: 'Boxes',
  category: CATEGORIES.business,
  title: { en: 'Asset tracking', fr: 'Suivi du matériel' },
  description: { en: 'Know where every piece of equipment is and who holds it, plan maintenance before it is late and keep the book value of the assets up to date with a straight-line depreciation.',
    fr: 'Sachez où se trouve chaque équipement et qui le détient, planifiez la maintenance avant qu\'elle soit en retard et tenez à jour la valeur comptable des biens avec un amortissement linéaire.' },
  tags: { en: ['assets', 'equipment', 'inventory', 'maintenance', 'depreciation', 'IT'], fr: ['matériel', 'équipement', 'inventaire', 'maintenance', 'amortissement', 'informatique'] },
};

export function build(lang) {
  const A = appBuilder(meta, lang);
  const { t, k, h, S, fc, alert } = A;
  const { fld, chk, combo, shortDate } = h;
  const r = rng(2401);
  const J = JSON.stringify;
  const cur = t('$', '€');

  const T = { cat: t('Categories', 'Catégories'), loc: t('Locations', 'Emplacements'), hold: t('Holders', 'Détenteurs'), asset: t('Assets', 'Biens'), assign: t('Assignments', 'Affectations'), maint: t('Maintenance', 'Maintenance') };
  const F = {
    catId: t('CategoryID', 'CatégorieID'), cat: t('CategoryName', 'NomCatégorie'), life: t('UsefulLifeYears', 'DuréeAmortissement'), locId: t('LocationID', 'EmplacementID'), loc: t('LocationName', 'NomEmplacement'),
    holdId: t('HolderID', 'DétenteurID'), hold: t('FullName', 'NomComplet'), dept: t('Department', 'Service'), email: t('Email', 'Courriel'),
    assetId: t('AssetID', 'BienID'), tag: t('AssetTag', 'Étiquette'), name: t('AssetName', 'Désignation'), serial: t('SerialNumber', 'NuméroSérie'), bought: t('PurchaseDate', 'DateAchat'), cost: t('PurchaseCost', 'CoûtAchat'),
    status: t('Status', 'Statut'), book: t('BookValue', 'ValeurComptable'), assignId: t('AssignmentID', 'AffectationID'), from: t('AssignedOn', 'AffectéLe'), back: t('ReturnedOn', 'RenduLe'),
    mId: t('MaintenanceID', 'MaintenanceID'), kind: t('Kind', 'Nature'), due: t('DueDate', 'Échéance'), done: t('DoneOn', 'RéaliséeLe'), mcost: t('Cost', 'Coût'), notes: t('Notes', 'Remarques'),
    label: t('Label', 'Libellé'), words: t('DueText', 'TexteÉchéance'), toDue: t('DaysToDue', 'JoursAvantÉchéance'), state: t('State', 'État'), dueMonth: t('DueMonth', 'MoisÉchéance'), held: t('DaysHeld', 'JoursDétention'), age: t('AgeYears', 'AgeAnnées'),
    count: t('Assets', 'Biens'), total: t('TotalValue', 'ValeurTotale'),
  };
  const AS = { use: t('In use', 'Utilisé'), stock: t('In stock', 'En stock'), fix: t('In repair', 'En réparation'), gone: t('Retired', 'Réformé') };
  const MK = { insp: t('Inspection', 'Contrôle'), serv: t('Servicing', 'Entretien'), cal: t('Calibration', 'Étalonnage'), fix: t('Repair', 'Réparation') };
  const MS = { late: t('Overdue', 'En retard'), soon: t('Due soon', 'Bientôt'), plan: t('Planned', 'Planifiée') };
  const Q = {
    asset: t('qryAssetDetail', 'qryDétailBiens'), holds: t('qryWhoHoldsWhat', 'qryQuiDétientQuoi'), holders: t('qryHolderSummary', 'qryBiensParDétenteur'), due: t('qryMaintenanceDue', 'qryMaintenanceÀPrévoir'), open: t('qryMaintenanceOpen', 'qryMaintenanceOuverte'),
    byStatus: t('qryAssetsByStatus', 'qryBiensParStatut'), valCat: t('qryValueByCategory', 'qryValeurParCatégorie'), costCat: t('qryMaintenanceCostByCategory', 'qryCoûtMaintenanceParCatégorie'), valLoc: t('qryAssetsByLocation', 'qryBiensParEmplacement'),
    hist: t('qryAssetHistory', 'qryHistoriqueBien'), heldBy: t('qryHolderAssets', 'qryBiensDuDétenteur'), cross: t('qryAssetsCategoryLocation', 'qryBiensCatégorieEmplacement'),
  };
  const N = {
    dash: t('frmDashboard', 'frmTableauDeBord'), asset: t('frmAssets', 'frmBiens'), hold: t('frmHolders', 'frmDétenteurs'), maint: t('frmMaintenanceEntry', 'frmSaisieMaintenance'), holds: t('frmWhoHoldsWhat', 'frmQuiDétientQuoi'),
    due: t('frmMaintenanceDue', 'frmMaintenanceÀPrévoir'), dep: t('frmDepreciation', 'frmAmortissement'), charts: t('frmAssetCharts', 'frmGraphiquesBiens'), subHist: t('sfrAssetHistory', 'sfrHistoriqueBien'), subHeld: t('sfrHolderAssets', 'sfrBiensDétenteur'),
    rReg: t('rptAssetRegister', 'rptRegistreBiens'), rHold: t('rptWhoHoldsWhat', 'rptQuiDétientQuoi'), rDue: t('rptMaintenanceDue', 'rptMaintenanceÀPrévoir'), mod: t('depreciation', 'amortissement'),
  };

  // --- Data ---
  const cats = [[t('Laptop', 'Ordinateur portable'), 4, 900, 2200], [t('Monitor', 'Écran'), 5, 150, 600], [t('Smartphone', 'Smartphone'), 3, 400, 1100], [t('Tablet', 'Tablette'), 3, 250, 900], [t('Desk', 'Bureau'), 8, 200, 700],
    [t('Office chair', 'Fauteuil de bureau'), 7, 150, 500], [t('Printer', 'Imprimante'), 5, 200, 1500], [t('Projector', 'Vidéoprojecteur'), 5, 400, 1800]];
  const locs = [t('Head office, floor 1', 'Siège, 1er étage'), t('Head office, floor 2', 'Siège, 2e étage'), t('Warehouse', 'Entrepôt'), t('Training room', 'Salle de formation'), t('Branch office', 'Agence'), t('Storage room', 'Réserve')];
  const depts = [t('Operations', 'Exploitation'), t('Finance', 'Finance'), t('Sales', 'Ventes'), t('Engineering', 'Technique'), t('Support', 'Support')];
  const usedN = new Set(), holders = [];
  while (holders.length < 36) { const p = personName(lang, r), n = `${p.first} ${p.last}`; if (usedN.has(n)) continue; usedN.add(n); holders.push({ [F.hold]: n, [F.dept]: r.pick(depts), [F.email]: emailOf(p.first, p.last, 'company.example') }); }
  const fam = ['Atlas', 'Nimbus', 'Orion', 'Vega', 'Pulse', 'Zenith', 'Cobalt', 'Aurora'];
  const assets = [], assigns = [], maint = [];
  const todayIso = dayOffset(0);
  for (let i = 0; i < 330; i++) {
    const ci = i % cats.length, [cn, life, lo, hi] = cats[ci], cost = Math.round(r.between(lo, hi) / 10) * 10, bought = -r.between(20, Math.round(life * 365 * 1.25));
    let cursor = bought + r.between(1, 15); const prev = [];
    for (let n = r.between(0, 2); n > 0; n--) { const a = cursor, ret = a + r.between(90, 420); if (ret >= -20) break; prev.push([a, ret]); cursor = ret + r.between(2, 30); }
    let status = bought < -life * 365 * 1.1 && r.chance(0.7) ? AS.gone : r.chance(0.06) ? AS.fix : r.chance(0.7) ? AS.use : AS.stock;
    if (status === AS.use && cursor > -3) status = AS.stock;
    const cats3 = cn === t('Desk', 'Bureau') || cn === t('Office chair', 'Fauteuil de bureau');
    const years = -bought / 365.25, book = Math.max(0, Math.round(cost * (1 - years / life)));
    assets.push({ tag: `${lang === 'fr' ? 'MAT' : 'AST'}-${String(i + 1).padStart(4, '0')}`, name: `${cn} ${r.pick(fam)} ${r.between(2, 9)}${r.pick(['', '', ' Pro', ' Lite'])}`, cat: ci + 1, loc: r.between(1, locs.length), serial: `SN${r.between(100000, 999999)}${cats3 ? '' : r.pick(['A', 'B', 'C'])}`, bought, cost, life, status, book });
    prev.forEach(([a, ret]) => assigns.push({ asset: i + 1, holder: r.between(1, holders.length), from: a, back: ret }));
    if (status === AS.use) assigns.push({ asset: i + 1, holder: r.between(1, holders.length), from: cursor, back: null });
    if (status !== AS.gone) {
      for (let n = r.between(0, 2); n > 0; n--) { const due = bought + r.between(60, 700); if (due < -5) maint.push({ asset: i + 1, kind: r.pick([MK.insp, MK.serv, MK.cal]), due, done: due + r.between(0, 6), cost: r.between(0, 160) }); }
      if (r.chance(0.55)) maint.push({ asset: i + 1, kind: r.pick([MK.insp, MK.serv, MK.cal, MK.insp]), due: r.between(-40, 360), done: null, cost: null });
      if (status === AS.fix) maint.push({ asset: i + 1, kind: MK.fix, due: r.between(-20, 12), done: null, cost: null });   // some repairs are still on time
      else if (r.chance(0.08)) { const due = -r.between(30, 300); if (due > bought) maint.push({ asset: i + 1, kind: MK.fix, due, done: due + r.between(1, 9), cost: r.between(40, 520) }); }   // repairs already done
    }
  }
  const vl = (vals) => ({ kind: 'values', values: vals, limitToList: true });

  // --- Tables ---
  A.table({ op: 'table.create', name: T.cat, description: t('Kinds of equipment, with the years over which they are depreciated.', 'Types d\'équipement, avec le nombre d\'années d\'amortissement.'), fields: [auto(F.catId), text(F.cat, 40, { required: true }), int(F.life, { required: true, validationRule: 'Between 1 And 30', validationText: t('Between 1 and 30 years.', 'Entre 1 et 30 ans.') })] });
  A.table({ op: 'table.create', name: T.loc, description: t('Places where assets are kept.', 'Lieux où sont gardés les biens.'), fields: [auto(F.locId), text(F.loc, 60, { required: true })] });
  A.table({ op: 'table.create', name: T.hold, description: t('People who can hold an asset.', 'Personnes qui peuvent détenir un bien.'), fields: [auto(F.holdId), text(F.hold, 60, { required: true, indexed: 'yesDuplicates' }), text(F.dept, 40), text(F.email, 80)] });
  A.table({ op: 'table.create', name: T.asset, description: t('Every piece of equipment, with its cost, depreciation period and book value.', 'Chaque équipement, avec son coût, sa durée d\'amortissement et sa valeur comptable.'),
    fields: [auto(F.assetId), text(F.tag, 20, { required: true, indexed: 'yesNoDuplicates' }), text(F.name, 80, { required: true, indexed: 'yesDuplicates' }), fk(F.catId, { lookup: lk(`SELECT [${F.catId}], [${F.cat}] FROM [${T.cat}]`, [0, 3200]) }),
      fk(F.locId, { lookup: lk(`SELECT [${F.locId}], [${F.loc}] FROM [${T.loc}]`, [0, 3600]) }), text(F.serial, 30), date(F.bought, { required: true, defaultValue: 'Date()' }), money(F.cost, { format: 'Currency', required: true, validationRule: '>=0', validationText: t('The cost cannot be negative.', 'Le coût ne peut pas être négatif.') }),
      int(F.life, { defaultValue: '4' }), text(F.status, 20, { defaultValue: `"${AS.stock}"`, indexed: 'yesDuplicates', lookup: vl([AS.use, AS.stock, AS.fix, AS.gone]) }), money(F.book, { format: 'Currency' })] });
  A.table({ op: 'table.create', name: T.assign, description: t('Who held which asset and when; no return date means the asset is still held.', 'Qui a détenu quel bien et quand ; pas de date de retour : le bien est toujours détenu.'),
    fields: [auto(F.assignId), fk(F.assetId, { lookup: lk(`SELECT [${F.assetId}], [${F.tag}] FROM [${T.asset}] ORDER BY [${F.tag}]`, [0, 2400]) }), fk(F.holdId, { lookup: lk(`SELECT [${F.holdId}], [${F.hold}] FROM [${T.hold}] ORDER BY [${F.hold}]`, [0, 3600]) }), date(F.from, { required: true, defaultValue: 'Date()', indexed: 'yesDuplicates' }), date(F.back)],
    validationRule: `[${F.back}] Is Null Or [${F.back}]>=[${F.from}]`, validationText: t('The return date cannot be before the assignment date.', 'La date de retour ne peut pas précéder la date d\'affectation.') });
  A.table({ op: 'table.create', name: T.maint, description: t('Maintenance planned (no completion date yet) and done.', 'Maintenance prévue (pas encore de date de réalisation) et réalisée.'),
    fields: [auto(F.mId), fk(F.assetId, { lookup: lk(`SELECT [${F.assetId}], [${F.tag}] FROM [${T.asset}] ORDER BY [${F.tag}]`, [0, 2400]) }), text(F.kind, 30, { defaultValue: `"${MK.insp}"`, lookup: vl([MK.insp, MK.serv, MK.cal, MK.fix]) }), date(F.due, { required: true, indexed: 'yesDuplicates' }), date(F.done), money(F.mcost, { format: 'Currency', validationRule: '>=0' }), text(F.notes, 120)] });
  A.rows(T.cat, cats.map(([n, l]) => ({ [F.cat]: n, [F.life]: l })));
  A.rows(T.loc, locs.map((n) => ({ [F.loc]: n })));
  A.rows(T.hold, holders);
  A.rows(T.asset, assets.map((a) => ({ [F.tag]: a.tag, [F.name]: a.name, [F.catId]: a.cat, [F.locId]: a.loc, [F.serial]: a.serial, [F.bought]: dayOffset(a.bought), [F.cost]: a.cost, [F.life]: a.life, [F.status]: a.status, [F.book]: a.book })));
  A.rows(T.assign, assigns.map((x) => ({ [F.assetId]: x.asset, [F.holdId]: x.holder, [F.from]: dayOffset(x.from), [F.back]: x.back === null ? null : dayOffset(x.back) })));
  A.rows(T.maint, maint.map((m) => ({ [F.assetId]: m.asset, [F.kind]: m.kind, [F.due]: dayOffset(m.due), [F.done]: m.done === null ? null : dayOffset(m.done), [F.mcost]: m.cost })));
  A.rel(T.cat, F.catId, T.asset, F.catId, 'CategoriesAssets'); A.rel(T.loc, F.locId, T.asset, F.locId, 'LocationsAssets'); A.rel(T.asset, F.assetId, T.assign, F.assetId, 'AssetsAssignments');
  A.rel(T.hold, F.holdId, T.assign, F.holdId, 'HoldersAssignments'); A.rel(T.asset, F.assetId, T.maint, F.assetId, 'AssetsMaintenance');

  // --- Queries ---
  const as = (f) => `[${T.asset}].[${f}]`;
  A.query(Q.asset, t('Every asset with its category and location.', 'Chaque bien avec sa catégorie et son emplacement.'),
    `SELECT ${as(F.assetId)}, ${as(F.tag)}, ${as(F.name)}, [${T.cat}].[${F.cat}], [${T.loc}].[${F.loc}], ${as(F.serial)}, ${as(F.bought)}, ${as(F.cost)}, ${as(F.life)}, ${as(F.status)}, ${as(F.book)}, Round(DateDiff("d", ${as(F.bought)}, Date()) / 365.25, 1) AS [${F.age}] FROM ([${T.asset}] INNER JOIN [${T.cat}] ON ${as(F.catId)} = [${T.cat}].[${F.catId}]) INNER JOIN [${T.loc}] ON ${as(F.locId)} = [${T.loc}].[${F.locId}]`);
  A.query(Q.holds, t('Who holds what today: assignments not yet returned.', 'Qui détient quoi aujourd\'hui : affectations pas encore rendues.'),
    `SELECT [${T.hold}].[${F.holdId}], [${T.hold}].[${F.hold}], [${T.hold}].[${F.dept}], [${Q.asset}].[${F.tag}], [${Q.asset}].[${F.name}], [${Q.asset}].[${F.cat}], [${Q.asset}].[${F.loc}], [${Q.asset}].[${F.book}], [${T.assign}].[${F.from}], DateDiff("d", [${T.assign}].[${F.from}], Date()) AS [${F.held}] FROM ([${T.assign}] INNER JOIN [${T.hold}] ON [${T.assign}].[${F.holdId}] = [${T.hold}].[${F.holdId}]) INNER JOIN [${Q.asset}] ON [${T.assign}].[${F.assetId}] = [${Q.asset}].[${F.assetId}] WHERE [${T.assign}].[${F.back}] Is Null`, 'lists');
  A.query(Q.holders, t('Assets held and their book value per person.', 'Biens détenus et leur valeur comptable par personne.'), `SELECT [${F.hold}], [${F.dept}], Count(*) AS [${F.count}], Sum([${F.book}]) AS [${F.total}] FROM [${Q.holds}] GROUP BY [${F.hold}], [${F.dept}]`, 'lists');
  A.query(Q.open, t('Maintenance not done yet, with the days to its due date and its state.', 'Maintenance pas encore réalisée, avec les jours avant l\'échéance et son état.'),
    `SELECT [${T.maint}].[${F.mId}], [${Q.asset}].[${F.tag}], [${Q.asset}].[${F.name}], [${Q.asset}].[${F.cat}], [${Q.asset}].[${F.loc}], [${T.maint}].[${F.kind}], [${T.maint}].[${F.due}], DateDiff("d", Date(), [${T.maint}].[${F.due}]) AS [${F.toDue}], IIf(DateDiff("d", Date(), [${T.maint}].[${F.due}]) < 0, ${t(`(0 - DateDiff("d", Date(), [${T.maint}].[${F.due}])) & " days overdue"`, `"en retard de " & (0 - DateDiff("d", Date(), [${T.maint}].[${F.due}])) & " j"`)}, DateDiff("d", Date(), [${T.maint}].[${F.due}]) & "${t(' days', ' j')}") AS [${F.words}], IIf([${T.maint}].[${F.due}] < Date(), "${MS.late}", IIf([${T.maint}].[${F.due}] <= Date() + 30, "${MS.soon}", "${MS.plan}")) AS [${F.state}], Format([${T.maint}].[${F.due}], "yyyy-mm") AS [${F.dueMonth}], [${Q.asset}].[${F.tag}] & " · " & [${Q.asset}].[${F.name}] AS [${F.label}] FROM [${T.maint}] INNER JOIN [${Q.asset}] ON [${T.maint}].[${F.assetId}] = [${Q.asset}].[${F.assetId}] WHERE [${T.maint}].[${F.done}] Is Null AND [${Q.asset}].[${F.status}] <> "${AS.gone}"`);
  A.query(Q.due, t('Maintenance overdue or due within 30 days, the most urgent first.', 'Maintenance en retard ou à faire sous 30 jours, la plus urgente d\'abord.'), `SELECT * FROM [${Q.open}] WHERE [${F.toDue}] <= 30`, 'lists');
  A.query(Q.byStatus, t('Assets per status (source of a chart).', 'Biens par statut (source d\'un graphique).'), `SELECT [${F.status}], Count(*) AS [${F.count}] FROM [${Q.asset}] GROUP BY [${F.status}]`);
  A.query(Q.valCat, t('Purchase cost and book value per category (source of a chart).', 'Coût d\'achat et valeur comptable par catégorie (source d\'un graphique).'), `SELECT [${F.cat}], Sum([${F.cost}]) AS [${F.cost}], Sum([${F.book}]) AS [${F.book}], Count(*) AS [${F.count}] FROM [${Q.asset}] WHERE [${F.status}] <> "${AS.gone}" GROUP BY [${F.cat}]`);
  A.query(Q.costCat, t('Maintenance cost per category.', 'Coût de maintenance par catégorie.'), `SELECT [${Q.asset}].[${F.cat}], Sum([${T.maint}].[${F.mcost}]) AS [${F.mcost}] FROM [${T.maint}] INNER JOIN [${Q.asset}] ON [${T.maint}].[${F.assetId}] = [${Q.asset}].[${F.assetId}] WHERE [${T.maint}].[${F.done}] Is Not Null GROUP BY [${Q.asset}].[${F.cat}]`);
  A.query(Q.valLoc, t('Assets and book value per location.', 'Biens et valeur comptable par emplacement.'), `SELECT [${F.loc}], Count(*) AS [${F.count}], Sum([${F.book}]) AS [${F.book}] FROM [${Q.asset}] WHERE [${F.status}] <> "${AS.gone}" GROUP BY [${F.loc}]`);
  A.query(Q.hist, t('Past and current holders of an asset (subform source).', 'Détenteurs passés et actuel d\'un bien (source de sous-formulaire).'), `SELECT [${T.assign}].[${F.assetId}], [${T.hold}].[${F.hold}], [${T.hold}].[${F.dept}], [${T.assign}].[${F.from}], [${T.assign}].[${F.back}] FROM [${T.assign}] INNER JOIN [${T.hold}] ON [${T.assign}].[${F.holdId}] = [${T.hold}].[${F.holdId}]`);
  A.query(Q.heldBy, t('Assets held by a person (subform source).', 'Biens détenus par une personne (source de sous-formulaire).'), `SELECT [${F.holdId}], [${F.tag}], [${F.name}], [${F.cat}], [${F.loc}], [${F.from}] FROM [${Q.holds}]`);
  A.direct(Q.cross, `TRANSFORM Count(*) AS [${F.count}] SELECT [${F.cat}] FROM [${Q.asset}] WHERE [${F.status}] <> "${AS.gone}" GROUP BY [${F.cat}] PIVOT [${F.loc}]`, t('Assets of each category by location: a crosstab.', 'Biens de chaque catégorie par emplacement : une analyse croisée.'), 'lists');

  // --- Python: straight-line depreciation ---
  A.module({ name: N.mod, description: t('Recalculates the book value of every asset: straight-line depreciation over its useful life.', 'Recalcule la valeur comptable de chaque bien : amortissement linéaire sur sa durée d\'utilisation.'),
    code: `import datetime
import basecraft

TITLE = ${J(t('Book values', 'Valeurs comptables'))}


def book_value(cost, bought, life_years, today):
    ${J(t('Straight-line: the cost, minus a share of it for each year of age, never below zero.', 'Linéaire : le coût, moins une part pour chaque année d\'âge, jamais en dessous de zéro.'))}
    if not life_years:
        return cost
    age = (today - bought).days / 365.25
    return max(0, round(cost * (1 - age / life_years)))


def recalculate():
    ${J(t('Button: updates the book value of every asset that is not retired and tells how many.', 'Bouton : met à jour la valeur comptable de chaque bien non réformé et indique combien.'))}
    today = datetime.datetime.now()
    count = 0
    try:
        with transaction():
            rs = db.open_recordset(${J(`SELECT [${F.assetId}], [${F.bought}], [${F.cost}], [${F.life}], [${F.book}] FROM [${T.asset}] WHERE [${F.status}] <> '${AS.gone}'`)})
            for row in rs:
                value = book_value(row[${J(F.cost)}] or 0, row[${J(F.bought)}], row[${J(F.life)}], today)
                if value != row[${J(F.book)}]:
                    row.update({${J(F.book)}: value})
                    count += 1
    except basecraft.BaseCraftError as e:
        msgbox(${J(t('The book values were not updated: ', 'Les valeurs comptables n\'ont pas été mises à jour : '))} + e.description, icon="critical", title=TITLE)
        return
    me.requery()
    msgbox(str(count) + ${J(t(' book values updated.', ' valeurs comptables mises à jour.'))}, title=TITLE)
` });

  // --- Forms ---
  const dayFmt = { Format: t('0" days left";0" days overdue"', '0" j restants";"en retard de "0" j"') };
  const num = { TextAlign: 'right' }, money0 = { Format: 'currency', TextAlign: 'right' }, dmy = { Format: 'shortDate' };
  const box = (vals) => ({ kind: 'comboBox', props: { RowSourceType: 'valueList', RowSource: vals.join(';'), LimitToList: true } });
  const dueRule = { FormatConditions: fc({ op: 'lessEqual', a: '0', ...alert }) };
  A.sub({ name: N.subHist, desc: t('Holders of an asset (subform)', 'Détenteurs d\'un bien (sous-formulaire)'), source: query(Q.hist), order: `${F.from} DESC`,
    cols: [[t('Holder', 'Détenteur'), F.hold, 5], [t('Department', 'Service'), F.dept, 3.4], [t('From', 'Du'), F.from, 2.6, dmy], [t('Returned', 'Rendu le'), F.back, 2.6, dmy]] });
  A.sub({ name: N.subHeld, desc: t('Assets of a holder (subform)', 'Biens d\'un détenteur (sous-formulaire)'), source: query(Q.heldBy), order: F.from,
    cols: [[t('Tag', 'Étiquette'), F.tag, 2.6], [t('Asset', 'Bien'), F.name, 5], [t('Category', 'Catégorie'), F.cat, 3.2], [t('Since', 'Depuis'), F.from, 2.6, dmy]] });
  A.card({ name: N.asset, desc: t('Assets and the holders they had', 'Les biens et leurs détenteurs successifs'), tbl: T.asset, title: t('Assets', 'Biens'), sub: t('Cost, location, status and every holder below', 'Coût, emplacement, statut et tous les détenteurs en dessous'),
    items: [fld(F.tag, t('Tag', 'Étiquette'), 3.6), fld(F.name, t('Asset', 'Désignation'), 13.8), combo(F.catId, t('Category', 'Catégorie'), 5.6, `SELECT [${F.catId}], [${F.cat}] FROM [${T.cat}]`, '0;3200'), combo(F.locId, t('Location', 'Emplacement'), 5.8, `SELECT [${F.locId}], [${F.loc}] FROM [${T.loc}]`, '0;3600'),
      fld(F.status, t('Status', 'Statut'), 5.8, box([AS.use, AS.stock, AS.fix, AS.gone])), fld(F.serial, t('Serial number', 'N° de série'), 5.6, {}), fld(F.bought, t('Purchased', 'Acheté le'), 4.2, { props: shortDate }), fld(F.cost, t('Cost', 'Coût'), 4.2, { props: money0 }),
      fld(F.life, t('Life (years)', 'Durée (ans)'), 3.4, { props: num }), fld(F.book, t('Book value', 'Valeur comptable'), 4.2, { props: money0 })],
    subform: { name: N.subHist, caption: t('Holders', 'Détenteurs'), height: 4.2, link: F.assetId } });
  A.card({ name: N.hold, desc: t('People and the assets they hold', 'Les personnes et les biens qu\'elles détiennent'), tbl: T.hold, title: t('Holders', 'Détenteurs'), sub: t('The assets the person holds today are below', 'Les biens que la personne détient aujourd\'hui sont en dessous'),
    items: [fld(F.hold, t('Name', 'Nom'), 8.6), fld(F.dept, t('Department', 'Service'), 8.8), fld(F.email, t('Email', 'Courriel'), 17.6)], subform: { name: N.subHeld, caption: t('Assets held', 'Biens détenus'), height: 5.2, link: F.holdId } });
  A.card({ name: N.maint, desc: t('Plan or record a maintenance', 'Planifier ou enregistrer une maintenance'), tbl: T.maint, title: t('Maintenance', 'Maintenance'), sub: t('A due date and no completion date means planned', 'Une échéance sans date de réalisation signifie planifiée'),
    items: [combo(F.assetId, t('Asset', 'Bien'), 17.6, `SELECT [${F.assetId}], [${F.tag}] & " · " & [${F.name}] FROM [${T.asset}] WHERE [${F.status}] <> "${AS.gone}" ORDER BY [${F.tag}]`, '0;8000'), fld(F.kind, t('Kind', 'Nature'), 5.6, box([MK.insp, MK.serv, MK.cal, MK.fix])),
      fld(F.due, t('Due', 'Échéance'), 4.2, { props: shortDate }), fld(F.done, t('Done on', 'Réalisée le'), 4.2, { props: shortDate }), fld(F.mcost, t('Cost', 'Coût'), 3.2, { props: money0 }), fld(F.notes, t('Notes', 'Remarques'), 17.6)] });
  A.list({ name: N.holds, desc: t('Who holds what today', 'Qui détient quoi aujourd\'hui'), source: query(Q.holds), title: t('Who holds what', 'Qui détient quoi'), sub: t('Assignments not returned yet, longest held first', 'Affectations pas encore rendues, les plus anciennes d\'abord'), order: `${F.held} DESC`,
    cols: [[t('Holder', 'Détenteur'), F.hold, 4.4], [t('Tag', 'Étiquette'), F.tag, 2.4], [t('Asset', 'Bien'), F.name, 5], [t('Location', 'Emplacement'), F.loc, 3.8], [t('Since', 'Depuis'), F.from, 2.4, dmy], [t('Days', 'Jours'), F.held, 1.6, num]] });
  A.list({ name: N.due, desc: t('Maintenance overdue or due within 30 days', 'Maintenance en retard ou à faire sous 30 jours'), source: query(Q.due), title: t('Maintenance due', 'Maintenance à prévoir'), sub: t('Overdue or due within 30 days, the most urgent first; overdue is highlighted', 'En retard ou à faire sous 30 jours, la plus urgente d\'abord ; le retard est mis en évidence'), order: F.toDue,
    cols: [[t('Tag', 'Étiquette'), F.tag, 2.4], [t('Asset', 'Bien'), F.name, 5], [t('Location', 'Emplacement'), F.loc, 3.8], [t('Kind', 'Nature'), F.kind, 2.8], [t('Due', 'Échéance'), F.due, 2.4, dmy], [t('Due in', 'Délai'), F.toDue, 3, { ...num, ...dayFmt, ...dueRule }], [t('State', 'État'), F.state, 2.4]] });
  {
    const op = A.list({ name: N.dep, desc: t('Book values, with the Recalculate button (Python)', 'Valeurs comptables, avec le bouton Recalculer (Python)'), source: query(Q.asset), title: t('Depreciation', 'Amortissement'), sub: t('Straight-line over the useful life; Recalculate needs Enable Content', 'Linéaire sur la durée d\'utilisation ; Recalculer demande Activer le contenu'), order: F.book,
      cols: [[t('Tag', 'Étiquette'), F.tag, 2.4], [t('Asset', 'Bien'), F.name, 5.4], [t('Category', 'Catégorie'), F.cat, 3.4], [t('Age (y)', 'Âge (ans)'), F.age, 1.8, num], [t('Life (y)', 'Durée (ans)'), F.life, 1.8, num], [t('Cost', 'Coût'), F.cost, 2.6, money0], [t('Book value', 'Valeur compt.'), F.book, 2.8, money0]] });
    op.doc.sections.find((s) => s.kind === 'formFooter').controls.push(k.button('btnRecalc', S.gutter + 0.2, 0.1, 6.2, t('Recalculate book values', 'Recalculer les valeurs'), '=recalculate()'));
  }
  A.chartForm({ name: N.charts, desc: t('Value, status, location and maintenance cost of the assets', 'Valeur, statut, emplacement et coût de maintenance des biens'), title: t('Asset charts', 'Graphiques des biens'), sub: t('Assets that are not retired, unless stated', 'Biens non réformés, sauf indication contraire'), chartHeight: 8.4,
    charts: [{ name: 'chtValue', o: { type: 'columnClustered', source: query(Q.valCat), axis: F.cat, values: [F.cost, F.book], names: [t('Cost', 'Coût'), t('Book value', 'Valeur comptable')], title: t(`Cost and book value per category (${cur})`, `Coût et valeur comptable par catégorie (${cur})`) } },
      { name: 'chtStatus', o: { type: 'doughnut', source: query(Q.byStatus), axis: F.status, values: [F.count], title: t('Assets by status', 'Biens par statut') } },
      { name: 'chtLoc', o: { type: 'barClustered', source: query(Q.valLoc), axis: F.loc, values: [F.count], title: t('Assets per location', 'Biens par emplacement') } },
      { name: 'chtCost', o: { type: 'columnClustered', source: query(Q.costCat), axis: F.cat, values: [F.mcost], title: t(`Maintenance cost per category (${cur})`, `Coût de maintenance par catégorie (${cur})`) } }] });

  // --- Reports ---
  A.report({ name: N.rReg, desc: t('Asset register by category with cost and book value (print-ready)', 'Registre des biens par catégorie avec coût et valeur comptable (prêt à imprimer)'), source: query(Q.asset), title: t('Asset register', 'Registre des biens'), sub: t('Grouped by category, with the totals of cost and book value', 'Regroupé par catégorie, avec les totaux du coût et de la valeur comptable'),
    group: { field: F.cat }, order: `${F.cat}, ${F.tag}`, countWord: t('assets', 'biens'),
    cols: [[t('Tag', 'Étiquette'), F.tag, 2.2], [t('Asset', 'Bien'), F.name, 5], [t('Location', 'Emplacement'), F.loc, 3.6], [t('Status', 'Statut'), F.status, 2.2], [t('Cost', 'Coût'), F.cost, 2.2, { ...money0, sum: true }], [t('Book value', 'Valeur compt.'), F.book, 2.4, { ...money0, sum: true }]] });
  A.report({ name: N.rHold, desc: t('Assets held by each person (print-ready)', 'Biens détenus par chaque personne (prêt à imprimer)'), source: query(Q.holds), title: t('Who holds what', 'Qui détient quoi'), sub: t('Grouped by holder, with the book value of what each one holds', 'Regroupé par détenteur, avec la valeur comptable de ce que chacun détient'),
    group: { field: F.hold }, order: `${F.hold}, ${F.from}`, countWord: t('assets', 'biens'),
    cols: [[t('Tag', 'Étiquette'), F.tag, 2.4], [t('Asset', 'Bien'), F.name, 5.4], [t('Category', 'Catégorie'), F.cat, 3.4], [t('Since', 'Depuis'), F.from, 2.4, dmy], [t('Book value', 'Valeur compt.'), F.book, 2.6, { ...money0, sum: true }]] });
  A.report({ name: N.rDue, desc: t('Maintenance due, by month (print-ready)', 'Maintenance à prévoir, par mois (prêt à imprimer)'), source: query(Q.due), title: t('Maintenance due', 'Maintenance à prévoir'), sub: t('Overdue or due within 30 days, grouped by month of the due date', 'En retard ou à faire sous 30 jours, regroupée par mois d\'échéance'),
    group: { field: F.dueMonth }, order: `${F.dueMonth}, ${F.due}`, countWord: t('tasks', 'tâches'),
    cols: [[t('Tag', 'Étiquette'), F.tag, 2.4], [t('Asset', 'Bien'), F.name, 5], [t('Location', 'Emplacement'), F.loc, 3.6], [t('Kind', 'Nature'), F.kind, 2.6], [t('Due', 'Échéance'), F.due, 2.4, dmy], [t('Due in', 'Délai'), F.toDue, 3, { ...num, ...dayFmt }]] });

  // --- Dashboard ---
  A.home({ name: N.dash, desc: t('Home: assets in use, maintenance due and the book value of the fleet', 'Accueil : biens utilisés, maintenance à prévoir et valeur comptable du parc'), appTitle: t('Asset tracking', 'Suivi du matériel'), themed: true,
    sub: `=DCount("*","${T.asset}","[${F.status}]<>'${AS.gone}'") & " ${t('assets', 'biens')} · " & DCount("*","${T.loc}") & " ${t('locations', 'emplacements')} · " & DCount("*","${T.hold}") & " ${t('holders', 'détenteurs')}"`,
    nav: [[t('Overview', 'Vue d\'ensemble'), 'form', N.dash], [t('Assets', 'Biens'), 'form', N.asset], [t('Who holds what', 'Qui détient quoi'), 'form', N.holds], [t('Maintenance', 'Maintenance'), 'form', N.due], [t('Depreciation', 'Amortissement'), 'form', N.dep], [t('Register', 'Registre'), 'report', N.rReg]],
    kpis: [[t('In use', 'Utilisés'), `=DCount("*","${T.asset}","[${F.status}]='${AS.use}'")`], [t('Maintenance due', 'À entretenir'), `=DCount("*","${Q.due}")`], [t(`Book value (${cur})`, `Valeur compt. (${cur})`), `=Format(DSum("${F.book}","${T.asset}","[${F.status}]<>'${AS.gone}'"),"#,##0")`]],
    list: { source: Q.due, name: F.label, qty: F.words, unit: '', qtyWidth: 136, rows: 4, orderBy: F.toDue, caption: t('Maintenance due, most urgent first', 'Maintenance à prévoir, la plus urgente d\'abord') },
    buttons: [[t('+ New asset', '+ Nouveau bien'), 'form', N.asset, { DataMode: 'add' }], [t('Who holds what', 'Qui détient quoi'), 'form', N.holds]] });

  return A.finish({ startupForm: N.dash, appTitle: meta.title[lang], relationsLayout: gridLayout([T.cat, T.asset, T.loc, T.assign, T.maint, T.hold], 3) });
}
