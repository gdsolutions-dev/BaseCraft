// M31 Stock and warehouses (Nocturne). English and French from one structure: t(en, fr) picks the text. Stock on hand = the sum of the signed movements of a product in a warehouse.
import { CATEGORIES } from '../lib.mjs';
import { toolbox, todayIso, run, act, table, query, auto, text, int, money, date, yes, fk, lk, pickW, addDays, dow, round2, sqlq } from '../data/batch-m4.mjs';

export const meta = {
  id: 'm31', series: 'template', order: 31, style: 'nocturne', icon: 'Warehouse',
  category: CATEGORIES.stockProduction,
  title: { en: 'Stock and warehouses', fr: 'Stock et entrepôts' },
  description: { en: 'Products, four warehouses and a year of stock movements: stock on hand per warehouse, a reorder alert, stock value, stock counts with their variance, a dashboard and two print-ready reports.',
    fr: 'Des produits, quatre entrepôts et un an de mouvements de stock : stock par entrepôt, alerte de réapprovisionnement, valeur du stock, inventaires et écarts, un tableau de bord et deux états prêts à imprimer.' },
  tags: { en: ['stock', 'inventory', 'warehouse', 'reorder', 'movements', 'dark'], fr: ['stock', 'inventaire', 'entrepôt', 'réapprovisionnement', 'mouvements', 'sombre'] },
};

export function build(lang) {
  const x = toolbox(lang, meta.style, 3101);
  const { t, r, k, S, N, tb, q, dq, rows, fc, bad, warn, good, open, openR, rg, entry, lst, sublist, subctl, kick, page, chart, ser, colors, fld, combo, shortDate, rels, cur } = x;
  const T = N({ cat: ['Categories', 'Catégories'], sup: ['Suppliers', 'Fournisseurs'], wh: ['Warehouses', 'Entrepôts'], prod: ['Products', 'Produits'], mov: ['Movements', 'Mouvements'], cnt: ['StockCounts', 'Inventaires'] });
  const F = N({ catId: ['CategoryID', 'CatégorieID'], catName: ['CategoryName', 'NomCatégorie'], supId: ['SupplierID', 'FournisseurID'], supName: ['SupplierName', 'NomFournisseur'], phone: ['Phone', 'Téléphone'], email: ['Email', 'Courriel'], lead: ['LeadDays', 'DélaiJours'],
    whId: ['WarehouseID', 'EntrepôtID'], whName: ['WarehouseName', 'NomEntrepôt'], city: ['City', 'Ville'], prodId: ['ProductID', 'ProduitID'], sku: ['SKU', 'Référence'], prodName: ['ProductName', 'NomProduit'], unitCost: ['UnitCost', 'CoûtUnitaire'], rop: ['ReorderPoint', 'SeuilRéappro'],
    active: ['Active', 'Actif'], movId: ['MovementID', 'MouvementID'], movDate: ['MovementDate', 'DateMouvement'], kind: ['Kind', 'Nature'], qty: ['Quantity', 'Quantité'], ref: ['Reference', 'RéfDocument'], cntId: ['CountID', 'InventaireID'], cntDate: ['CountDate', 'DateInventaire'],
    sysQty: ['SystemQty', 'QtéThéorique'], cntQty: ['CountedQty', 'QtéComptée'], onHand: ['OnHand', 'EnStock'], value: ['StockValue', 'ValeurStock'], status: ['Status', 'Statut'], short: ['Shortfall', 'Manque'], suggest: ['SuggestedOrder', 'CommandeSuggérée'],
    estCost: ['EstimatedCost', 'CoûtEstimé'], variance: ['Variance', 'Écart'], month: ['Month', 'Mois'], received: ['Received', 'Entrées'], issued: ['Issued', 'Sorties'] });
  const KIND = { rec: t('Receipt', 'Réception'), iss: t('Issue', 'Sortie'), adj: t('Adjustment', 'Ajustement') };
  const ST = { ok: 'OK', re: t('Reorder', 'À réapprovisionner') };
  const c = (tb2, f) => `[${tb2}].[${f}]`;

  // --- Data ---
  const cats = [t('Fasteners', 'Visserie'), t('Tools', 'Outillage'), t('Electrical', 'Électricité'), t('Plumbing', 'Plomberie'), t('Paint', 'Peinture'), t('Safety', 'Sécurité')];
  const sups = Array.from({ length: 6 }, (_, i) => ({ [F.supName]: x.company(i * 2 + 1), [F.phone]: x.phone(i + 3), [F.email]: `orders@${x.company(i * 2 + 1).toLowerCase().replace(/[^a-z]/g, '')}.example`, [F.lead]: 3 + (i * 2) % 9 }));
  const whs = [[t('Main warehouse', 'Entrepôt central'), x.city(0)], [t('North depot', 'Dépôt nord'), x.city(1)], [t('East depot', 'Dépôt est'), x.city(2)], [t('Showroom store', 'Réserve magasin'), x.city(3)]];
  const base = [
    [t('Wood screws 4x40', 'Vis à bois 4x40'), 0, 0.04], [t('Machine bolts M8', 'Boulons M8'), 0, 0.12], [t('Washers M8', 'Rondelles M8'), 0, 0.02], [t('Anchor plugs 8 mm', 'Chevilles 8 mm'), 0, 0.06], [t('Self-tapping screws', 'Vis autoforeuses'), 0, 0.05], [t('Hex nuts M10', 'Écrous M10'), 0, 0.07],
    [t('Claw hammer', 'Marteau'), 1, 12.5], [t('Cordless drill', 'Perceuse sans fil'), 1, 74], [t('Tape measure 5 m', 'Mètre ruban 5 m'), 1, 6.8], [t('Adjustable wrench', 'Clé à molette'), 1, 14.2], [t('Spirit level 60 cm', 'Niveau à bulle 60 cm'), 1, 11.9], [t('Utility knife', 'Cutter'), 1, 3.4],
    [t('Extension lead 5 m', 'Rallonge 5 m'), 2, 9.9], [t('LED bulb E27', 'Ampoule LED E27'), 2, 2.6], [t('Cable 3 x 1.5 mm (m)', 'Câble 3 x 1,5 mm (m)'), 2, 0.85], [t('Wall socket', 'Prise murale'), 2, 3.1], [t('Circuit breaker 16 A', 'Disjoncteur 16 A'), 2, 8.7], [t('Work light', 'Projecteur de chantier'), 2, 22],
    [t('Copper pipe 15 mm (m)', 'Tube cuivre 15 mm (m)'), 3, 4.9], [t('Ball valve 1/2"', 'Vanne à bille 1/2"'), 3, 5.5], [t('PTFE tape', 'Ruban PTFE'), 3, 0.9], [t('Mixer tap', 'Mitigeur'), 3, 38], [t('Pipe clips', 'Colliers de tuyau'), 3, 0.3], [t('Basin siphon', 'Siphon de lavabo'), 3, 4.2],
    [t('White paint 10 L', 'Peinture blanche 10 L'), 4, 28], [t('Primer 5 L', 'Sous-couche 5 L'), 4, 19], [t('Paint roller 18 cm', 'Rouleau 18 cm'), 4, 4.5], [t('Masking tape', 'Ruban de masquage'), 4, 1.7], [t('Wood stain 1 L', 'Lasure 1 L'), 4, 11.4], [t('Brush set', 'Jeu de pinceaux'), 4, 7.2],
    [t('Safety gloves', 'Gants de protection'), 5, 2.9], [t('Safety glasses', 'Lunettes de protection'), 5, 3.8], [t('Ear defenders', 'Casque antibruit'), 5, 9.5], [t('Dust mask (box 20)', 'Masques anti-poussière (20)'), 5, 8.4], [t('Hard hat', 'Casque de chantier'), 5, 10.6], [t('First aid kit', 'Trousse de secours'), 5, 15.5],
  ];
  const variants = [t('', ''), t(' Pro', ' Pro'), t(' Value', ' Éco')];
  const prods = [];
  for (let v = 0; v < 2; v++) base.forEach(([name, cat, cost], i) => prods.push({ sku: `${['FA', 'TO', 'EL', 'PL', 'PA', 'SA'][cat]}-${String(100 + i + v * 40)}`, name: name + (v ? variants[1 + (i % 2)] : ''), cat, cost: round2(cost * (v ? 1.18 : 1)), sup: (cat + v) % 6 }));
  prods.forEach((p) => { p.rop = Math.max(6, Math.round(60 / (1 + p.cost / 6) + r.rnd(20))); p.lot = p.rop * (3 + r.rnd(2)); });
  const base0 = todayIso(), poRef = (n) => `${t('PO', 'BC')}-${String(1000 + n)}`;

  // simulate a year: receipts to the warehouses, issues to customers, a few adjustments
  const movs = [], stock = prods.map(() => whs.map(() => 0)), DAYS = 330;
  let ref = 0;
  const push = (day, pi, wi, kind, qty, note) => { movs.push({ [F.prodId]: pi + 1, [F.whId]: wi + 1, [F.movDate]: day, [F.kind]: kind, [F.qty]: qty, [F.ref]: note }); stock[pi][wi] += qty; };
  prods.forEach((p, pi) => { p.pending = null; whs.forEach((w, wi) => { if (wi === 0 || r.chance(0.6)) push(addDays(base0, -DAYS), pi, wi, KIND.rec, Math.round(p.lot * (wi === 0 ? 1 : 0.4)), poRef(++ref)); }); });
  for (let d = -DAYS + 1; d <= 0; d++) {
    const day = addDays(base0, d);
    if (dow(day) === 0) continue;
    prods.forEach((p, pi) => {
      if (p.pending && p.pending.day <= day) { push(day, pi, p.pending.wi, KIND.rec, p.lot, poRef(++ref)); p.pending = null; }
      if (r.chance(0.16)) {
        const wi = r.rnd(whs.length), q2 = Math.max(1, Math.round((p.rop / 6) * (0.5 + r.rand())));
        if (stock[pi][wi] >= q2) push(day, pi, wi, KIND.iss, -q2, `${t('SO', 'CV')}-${String(5000 + movs.length)}`);
      }
      const total = stock[pi].reduce((a, b) => a + b, 0);
      if (!p.pending && total <= p.rop * 1.3) p.pending = { day: addDays(day, 3 + (pi % 9)), wi: r.pick([0, 0, 1, 2]) };
    });
  }
  // some products are short today, so the alert has something to show
  prods.forEach((p, pi) => { if (pi % 6 === 2) { p.pending = null; let total = stock[pi].reduce((a, b) => a + b, 0); const wi = stock[pi].indexOf(Math.max(...stock[pi])), target = Math.round(p.rop * (0.35 + (pi % 5) * 0.15)); if (total > target && stock[pi][wi] >= total - target) push(addDays(base0, -1 - (pi % 4)), pi, wi, KIND.iss, -(total - target), `${t('SO', 'CV')}-${String(9000 + pi)}`); } });
  movs.sort((a, b) => (a[F.movDate] < b[F.movDate] ? -1 : a[F.movDate] > b[F.movDate] ? 1 : 0));
  // stock counts: the last quarter, with small differences
  const counts = [];
  whs.forEach((w, wi) => [-75, -40, -12].forEach((off, ci) => { const day = addDays(base0, off); for (let n = 0; n < 6; n++) { const pi = (wi * 11 + ci * 7 + n * 5) % prods.length;
    const sys = movs.filter((m) => m[F.prodId] === pi + 1 && m[F.whId] === wi + 1 && m[F.movDate] <= day).reduce((a, m) => a + m[F.qty], 0); counts.push({ [F.whId]: wi + 1, [F.prodId]: pi + 1, [F.cntDate]: day, [F.sysQty]: sys, [F.cntQty]: Math.max(0, sys + (r.chance(0.6) ? 0 : r.between(-3, 2))) }); } }));

  tb(T.cat, t('Product categories.', 'Catégories de produits.'), [auto(F.catId), text(F.catName, 40, { required: true, indexed: 'yesNoDuplicates' })]);
  tb(T.sup, t('Suppliers and their delivery lead time.', 'Fournisseurs et délai de livraison.'), [auto(F.supId), text(F.supName, 60, { required: true }), text(F.phone, 20), text(F.email, 80), int(F.lead, { defaultValue: '7', validationRule: 'Between 0 And 120', validationText: t('The lead time is between 0 and 120 days.', 'Le délai est compris entre 0 et 120 jours.') })]);
  tb(T.wh, t('The warehouses and stores that hold stock.', 'Les entrepôts et magasins qui détiennent du stock.'), [auto(F.whId), text(F.whName, 50, { required: true }), text(F.city, 40)]);
  tb(T.prod, t('The products, with their cost and the stock level that triggers a reorder.', 'Les produits, avec leur coût et le niveau de stock qui déclenche un réapprovisionnement.'), [auto(F.prodId), text(F.sku, 12, { required: true, indexed: 'yesNoDuplicates' }), text(F.prodName, 80, { required: true, indexed: 'yesDuplicates' }),
    fk(F.catId, { lookup: lk(`SELECT ${F.catId}, ${F.catName} FROM ${T.cat} ORDER BY ${F.catName}`, [0, 3400]) }), fk(F.supId, { lookup: lk(`SELECT ${F.supId}, ${F.supName} FROM ${T.sup} ORDER BY ${F.supName}`, [0, 3400]) }),
    money(F.unitCost, { format: 'Currency', validationRule: '>=0', validationText: t('A cost cannot be negative.', 'Un coût ne peut pas être négatif.') }), int(F.rop, { defaultValue: '10', description: t('Reorder when the stock on hand falls to this level.', 'Réapprovisionner quand le stock descend à ce niveau.') }), yes(F.active, { defaultValue: 'True' })]);
  tb(T.mov, t('Every stock movement: receipts are positive, issues negative.', 'Chaque mouvement de stock : les réceptions sont positives, les sorties négatives.'), [auto(F.movId), fk(F.prodId), fk(F.whId), date(F.movDate, { required: true, defaultValue: 'Date()' }),
    text(F.kind, 20, { required: true, lookup: { kind: 'values', values: Object.values(KIND), limitToList: true } }), int(F.qty, { required: true }), text(F.ref, 30)],
    { validationRule: `([${F.kind}]='${sqlq(KIND.rec)}' And [${F.qty}]>0) Or ([${F.kind}]='${sqlq(KIND.iss)}' And [${F.qty}]<0) Or [${F.kind}]='${sqlq(KIND.adj)}'`, validationText: t('A receipt is a positive quantity; an issue is negative (type -5 to take out 5).', 'Une réception est une quantité positive ; une sortie est négative (saisissez -5 pour sortir 5).') });
  tb(T.cnt, t('Physical stock counts: what the system said and what was counted.', 'Inventaires physiques : le stock théorique et le stock compté.'), [auto(F.cntId), fk(F.whId), fk(F.prodId), date(F.cntDate, { required: true, defaultValue: 'Date()' }), int(F.sysQty), int(F.cntQty, { required: true })]);
  rows[T.cat] = cats.map((n) => ({ [F.catName]: n })); rows[T.sup] = sups; rows[T.wh] = whs.map(([n, ci]) => ({ [F.whName]: n, [F.city]: ci }));
  rows[T.prod] = prods.map((p) => ({ [F.sku]: p.sku, [F.prodName]: p.name, [F.catId]: p.cat + 1, [F.supId]: p.sup + 1, [F.unitCost]: p.cost, [F.rop]: p.rop, [F.active]: true }));
  rows[T.mov] = movs; rows[T.cnt] = counts;
  rels(T.cat, F.catId, T.prod, F.catId); rels(T.sup, F.supId, T.prod, F.supId); rels(T.prod, F.prodId, T.mov, F.prodId); rels(T.wh, F.whId, T.mov, F.whId); rels(T.wh, F.whId, T.cnt, F.whId); rels(T.prod, F.prodId, T.cnt, F.prodId);

  // --- Queries ---
  const Q = { byWh: t('qryStockByWarehouse', 'qryStockParEntrepôt'), byProd: t('qryStockByProduct', 'qryStockParProduit'), reorder: t('qryReorder', 'qryRéappro'), valueWh: t('qryValueByWarehouse', 'qryValeurParEntrepôt'),
    flows: t('qryMonthlyFlows', 'qryFluxMensuels'), moves: t('qryMovementList', 'qryListeMouvements'), counts: t('qryCountVariance', 'qryÉcartsInventaire'), matrix: t('qryStockMatrix', 'qryMatriceStock') };
  const mjoin = `(([${T.mov}] INNER JOIN [${T.prod}] ON ${c(T.mov, F.prodId)} = ${c(T.prod, F.prodId)}) INNER JOIN [${T.wh}] ON ${c(T.mov, F.whId)} = ${c(T.wh, F.whId)})`;
  q(Q.byWh, t('Stock on hand of each product in each warehouse, with its value (totals query).', 'Stock de chaque produit dans chaque entrepôt, avec sa valeur (requête d\'analyse).'),
    `SELECT ${c(T.prod, F.prodId)}, ${c(T.wh, F.whId)}, ${c(T.wh, F.whName)}, ${c(T.prod, F.sku)}, ${c(T.prod, F.prodName)}, Sum(${c(T.mov, F.qty)}) AS [${F.onHand}], Sum(${c(T.mov, F.qty)}) * ${c(T.prod, F.unitCost)} AS [${F.value}] FROM ${mjoin} GROUP BY ${c(T.prod, F.prodId)}, ${c(T.wh, F.whId)}, ${c(T.wh, F.whName)}, ${c(T.prod, F.sku)}, ${c(T.prod, F.prodName)}, ${c(T.prod, F.unitCost)} HAVING Sum(${c(T.mov, F.qty)}) <> 0`);
  q(Q.byProd, t('Stock on hand of each product, all warehouses together, with its value and a reorder status.', 'Stock de chaque produit, tous entrepôts confondus, avec sa valeur et un statut de réapprovisionnement.'),
    `SELECT ${c(T.prod, F.prodId)}, ${c(T.prod, F.sku)}, ${c(T.prod, F.prodName)}, ${c(T.cat, F.catName)}, ${c(T.sup, F.supName)}, ${c(T.prod, F.rop)}, ${c(T.prod, F.unitCost)}, Sum(${c(T.mov, F.qty)}) AS [${F.onHand}], Sum(${c(T.mov, F.qty)}) * ${c(T.prod, F.unitCost)} AS [${F.value}], IIf(Sum(${c(T.mov, F.qty)}) <= ${c(T.prod, F.rop)}, '${sqlq(ST.re)}', '${ST.ok}') AS [${F.status}] FROM ((([${T.mov}] INNER JOIN [${T.prod}] ON ${c(T.mov, F.prodId)} = ${c(T.prod, F.prodId)}) INNER JOIN [${T.cat}] ON ${c(T.prod, F.catId)} = ${c(T.cat, F.catId)}) INNER JOIN [${T.sup}] ON ${c(T.prod, F.supId)} = ${c(T.sup, F.supId)}) GROUP BY ${c(T.prod, F.prodId)}, ${c(T.prod, F.sku)}, ${c(T.prod, F.prodName)}, ${c(T.cat, F.catName)}, ${c(T.sup, F.supName)}, ${c(T.prod, F.rop)}, ${c(T.prod, F.unitCost)}`);
  q(Q.reorder, t('Products at or below their reorder point, with a suggested order (three times the point, minus the stock).', 'Produits au niveau de leur seuil ou en dessous, avec une commande suggérée (trois fois le seuil, moins le stock).'),
    `SELECT [${F.prodId}], [${F.sku}], [${F.prodName}], [${F.supName}], [${F.rop}], [${F.onHand}], [${F.rop}] - [${F.onHand}] AS [${F.short}], [${F.rop}] * 3 - [${F.onHand}] AS [${F.suggest}], ([${F.rop}] * 3 - [${F.onHand}]) * [${F.unitCost}] AS [${F.estCost}] FROM [${Q.byProd}] WHERE [${F.onHand}] <= [${F.rop}]`);
  q(Q.valueWh, t('Stock value of each warehouse (source of the chart).', 'Valeur du stock de chaque entrepôt (source du graphique).'), `SELECT [${F.whName}], Sum([${F.value}]) AS [${F.value}] FROM [${Q.byWh}] GROUP BY [${F.whName}]`);
  q(Q.flows, t('Units received and issued per month (source of the chart).', 'Unités reçues et sorties par mois (source du graphique).'),
    `SELECT Format(${c(T.mov, F.movDate)}, "yyyy-mm") AS [${F.month}], Sum(IIf(${c(T.mov, F.qty)} > 0, ${c(T.mov, F.qty)}, 0)) AS [${F.received}], Sum(IIf(${c(T.mov, F.qty)} < 0, -${c(T.mov, F.qty)}, 0)) AS [${F.issued}] FROM [${T.mov}] GROUP BY Format(${c(T.mov, F.movDate)}, "yyyy-mm")`);
  q(Q.moves, t('Movements with the product and warehouse names.', 'Mouvements avec le nom du produit et de l\'entrepôt.'),
    `SELECT ${c(T.mov, F.movId)}, ${c(T.mov, F.movDate)}, ${c(T.prod, F.sku)}, ${c(T.prod, F.prodName)}, ${c(T.wh, F.whName)}, ${c(T.mov, F.kind)}, ${c(T.mov, F.qty)}, ${c(T.mov, F.ref)} FROM ${mjoin}`);
  q(Q.counts, t('Stock counts with the variance and its value.', 'Inventaires avec l\'écart et sa valeur.'),
    `SELECT ${c(T.cnt, F.cntId)}, ${c(T.cnt, F.cntDate)}, ${c(T.wh, F.whName)}, ${c(T.prod, F.sku)}, ${c(T.prod, F.prodName)}, ${c(T.cnt, F.sysQty)}, ${c(T.cnt, F.cntQty)}, ${c(T.cnt, F.cntQty)} - ${c(T.cnt, F.sysQty)} AS [${F.variance}], (${c(T.cnt, F.cntQty)} - ${c(T.cnt, F.sysQty)}) * ${c(T.prod, F.unitCost)} AS [${F.value}] FROM ([${T.cnt}] INNER JOIN [${T.prod}] ON ${c(T.cnt, F.prodId)} = ${c(T.prod, F.prodId)}) INNER JOIN [${T.wh}] ON ${c(T.cnt, F.whId)} = ${c(T.wh, F.whId)}`);
  dq(Q.matrix, t('Stock on hand of each product (rows) in each warehouse (columns): a crosstab.', 'Stock de chaque produit (lignes) dans chaque entrepôt (colonnes) : une analyse croisée.'),
    `TRANSFORM Sum(${c(T.mov, F.qty)}) AS [${F.onHand}] SELECT ${c(T.prod, F.sku)}, ${c(T.prod, F.prodName)} FROM ${mjoin} GROUP BY ${c(T.prod, F.sku)}, ${c(T.prod, F.prodName)} PIVOT ${c(T.wh, F.whName)}`);

  // --- Names of the objects ---
  const FRM = { dash: t('frmDashboard', 'frmTableauDeBord'), prod: t('frmProducts', 'frmProduits'), mov: t('frmMovementEntry', 'frmSaisieMouvement'), cnt: t('frmStockCount', 'frmInventaire'), list: t('frmStockList', 'frmListeStock'), chart: t('frmStockCharts', 'frmGraphiquesStock'),
    sub: t('sfrProductStock', 'sfrStockProduit'), moves: t('frmMovementList', 'frmListeMouvements'), counts: t('frmCountList', 'frmListeInventaires') };
  const RPT = { value: t('rptStockValue', 'rptValeurStock'), reorder: t('rptReorder', 'rptRéappro') };
  const money0 = { Format: 'Standard', DecimalPlaces: '0', TextAlign: 'right' }, num = { TextAlign: 'right' };

  // --- Forms ---
  x.sublist(FRM.sub, t('Stock of a product in each warehouse (subform)', 'Stock d\'un produit dans chaque entrepôt (sous-formulaire)'), query(Q.byWh), [[t('Warehouse', 'Entrepôt'), F.whName, 6], [t('On hand', 'En stock'), F.onHand, 3, num], [t('Value', 'Valeur'), F.value, 3.6, { ...num, Format: 'Currency' }]]);
  entry(FRM.prod, t('Product card with its stock in each warehouse', 'Fiche produit avec son stock dans chaque entrepôt'), table(T.prod), t('Products', 'Produits'), t('Cost, reorder point and the stock in each warehouse', 'Coût, seuil de réapprovisionnement et stock dans chaque entrepôt'),
    [fld(F.sku, t('SKU', 'Référence'), 3.6), fld(F.prodName, t('Product', 'Produit'), 8.8), x.chk(F.active, t('Active', 'Actif'), 3.4),
      combo(F.catId, t('Category', 'Catégorie'), 5.6, `SELECT ${F.catId}, ${F.catName} FROM ${T.cat} ORDER BY ${F.catName}`), combo(F.supId, t('Supplier', 'Fournisseur'), 7.4, `SELECT ${F.supId}, ${F.supName} FROM ${T.sup} ORDER BY ${F.supName}`),
      fld(F.unitCost, t('Unit cost', 'Coût unitaire'), 3.6, { props: { Format: 'Currency', TextAlign: 'right' } }), fld(F.rop, t('Reorder point', 'Seuil de réappro'), 3.6, { props: num })],
    (y) => ({ height: 5.4, controls: [kick('lblStock', y + 0.1, t('STOCK PER WAREHOUSE', 'STOCK PAR ENTREPÔT')), subctl('subStock', 1.2, y + 0.8, 14, 4, FRM.sub, F.prodId),
      k.text('txtOnHand', t('="On hand: " & Nz(DSum("Quantity","Movements","ProductID=" & [ProductID]),0)', '="En stock : " & Nz(DSum("Quantité","Mouvements","ProduitID=" & [ProduitID]),0)'), 15.6, y + 0.9, 3.2, 0.7, { FontWeight: 'bold', number: true, ForeColor: S.accent })] }));
  entry(FRM.mov, t('Record a stock movement', 'Saisir un mouvement de stock'), table(T.mov), t('Stock movement', 'Mouvement de stock'), t('Receipts are positive, issues are negative', 'Les réceptions sont positives, les sorties négatives'),
    [combo(F.prodId, t('Product', 'Produit'), 8.8, `SELECT ${F.prodId}, ${F.sku} & " - " & ${F.prodName} FROM ${T.prod} ORDER BY ${F.prodName}`, '0;6000'), combo(F.whId, t('Warehouse', 'Entrepôt'), 6.4, `SELECT ${F.whId}, ${F.whName} FROM ${T.wh} ORDER BY ${F.whName}`),
      fld(F.movDate, t('Date', 'Date'), 3.6, { props: shortDate }), fld(F.kind, t('Kind', 'Nature'), 4.4, { kind: 'comboBox', props: { RowSourceType: 'valueList', RowSource: Object.values(KIND).join(';'), ColumnCount: 1, BoundColumn: 1, LimitToList: true } }),
      fld(F.qty, t('Quantity (negative for an issue)', 'Quantité (négative pour une sortie)'), 6.6, { props: num }), fld(F.ref, t('Reference', 'Référence'), 5.2)]);
  entry(FRM.cnt, t('Record a stock count', 'Saisir un inventaire'), table(T.cnt), t('Stock count', 'Inventaire'), t('The variance is the counted quantity minus the system quantity', 'L\'écart est la quantité comptée moins la quantité théorique'),
    [combo(F.whId, t('Warehouse', 'Entrepôt'), 6.4, `SELECT ${F.whId}, ${F.whName} FROM ${T.wh} ORDER BY ${F.whName}`), combo(F.prodId, t('Product', 'Produit'), 8.8, `SELECT ${F.prodId}, ${F.sku} & " - " & ${F.prodName} FROM ${T.prod} ORDER BY ${F.prodName}`, '0;6000'),
      fld(F.cntDate, t('Date', 'Date'), 3.6, { props: shortDate }), fld(F.sysQty, t('System quantity', 'Quantité théorique'), 4.4, { props: num }), fld(F.cntQty, t('Counted quantity', 'Quantité comptée'), 4.4, { props: num })],
    (y) => ({ height: 1.6, controls: [k.field('', 1.2, y + 0.2, 4.4, { props: { ControlSource: `=[${F.cntQty}]-[${F.sysQty}]`, Locked: true, TabStop: false, FormatConditions: fc(bad(`[${F.cntQty}]<>[${F.sysQty}]`)) } }, t('Variance', 'Écart'))] }));
  lst(FRM.list, t('Stock on hand of every product; red at or below the reorder point', 'Stock de chaque produit ; en rouge au niveau du seuil ou en dessous'), query(Q.byProd), t('Stock list', 'Liste du stock'), t('Red: at or below the reorder point. Amber: within 50 % above it', 'Rouge : au niveau du seuil ou en dessous. Ambre : à moins de 50 % au-dessus'),
    [[t('SKU', 'Réf.'), F.sku, 2.2], [t('Product', 'Produit'), F.prodName, 5.8], [t('Category', 'Catégorie'), F.catName, 2.8], [t('Cost', 'Coût'), F.unitCost, 1.9, { ...num, Format: 'Currency' }], [t('Reorder', 'Seuil'), F.rop, 1.6, num],
      [t('On hand', 'En stock'), F.onHand, 2, { ...num, FormatConditions: fc(bad(`[${F.onHand}]<=[${F.rop}]`), warn(`[${F.onHand}]<=[${F.rop}]*1.5`)) }], [t('Value', 'Valeur'), F.value, 2.6, { ...num, Format: 'Currency' }]],
    { totals: [[t('Products', 'Produits'), `=DCount("*","${Q.byProd}")`, 0.8, 3, {}], [t('Stock value', 'Valeur du stock'), `=DSum("${F.value}","${Q.byProd}")`, 5, 4.4, { Format: 'Currency', TextAlign: 'right' }]], props: { OrderBy: F.prodName } });
  lst(FRM.moves, t('The movements, latest first', 'Les mouvements, les plus récents d\'abord'), query(Q.moves), t('Movements', 'Mouvements'), t('Latest first; issues are negative', 'Les plus récents d\'abord ; les sorties sont négatives'),
    [[t('Date', 'Date'), F.movDate, 2.6, { Format: 'shortDate' }], [t('SKU', 'Réf.'), F.sku, 2.2], [t('Product', 'Produit'), F.prodName, 5.4], [t('Warehouse', 'Entrepôt'), F.whName, 3.6], [t('Kind', 'Nature'), F.kind, 2.6], [t('Qty', 'Qté'), F.qty, 1.8, { ...num, FormatConditions: fc(bad(`[${F.qty}]<0`, { bold: false })) }], [t('Reference', 'Référence'), F.ref, 2.6]],
    { totals: [[t('Movements', 'Mouvements'), `=DCount("*","${Q.moves}")`, 0.8, 3, {}]], props: { OrderBy: `${F.movDate} DESC` } });
  lst(FRM.counts, t('Stock counts and their variance', 'Inventaires et écarts'), query(Q.counts), t('Stock counts', 'Inventaires'), t('Variance = counted minus system; red when the count is short', 'Écart = compté moins théorique ; en rouge quand il en manque'),
    [[t('Date', 'Date'), F.cntDate, 2.6, { Format: 'shortDate' }], [t('Warehouse', 'Entrepôt'), F.whName, 3.6], [t('Product', 'Produit'), F.prodName, 5.6], [t('System', 'Théorique'), F.sysQty, 2.2, num], [t('Counted', 'Compté'), F.cntQty, 2.2, num],
      [t('Variance', 'Écart'), F.variance, 2.2, { ...num, FormatConditions: fc(bad(`[${F.variance}]<0`), warn(`[${F.variance}]>0`)) }], [t('Value', 'Valeur'), F.value, 2.6, { ...num, Format: 'Currency' }]],
    { totals: [[t('Net variance value', 'Valeur nette des écarts'), `=DSum("${F.value}","${Q.counts}")`, 0.8, 5, { Format: 'Currency', TextAlign: 'right' }]], props: { OrderBy: `${F.cntDate} DESC` } });
  const cw = (W2) => (W2 - 2 * x.g - 0.4) / 2;
  page(FRM.chart, t('Stock value per warehouse and units received and issued per month', 'Valeur du stock par entrepôt et unités reçues et sorties par mois'), t('Stock charts', 'Graphiques du stock'), t('Where the money sits, and how much moves each month', 'Où se trouve l\'argent, et combien bouge chaque mois'), [
    chart('chtValue', x.g, 0.3, cw(x.W), 8.6, { type: 'columnClustered', source: query(Q.valueWh), axis: F.whName, values: [F.value], title: t('Stock value per warehouse', 'Valeur du stock par entrepôt'), series: [ser(F.value, t('Value', 'Valeur'), x.colors[0])] }),
    chart('chtFlows', x.g + cw(x.W) + 0.4, 0.3, cw(x.W), 8.6, { type: 'columnClustered', source: query(Q.flows), axis: F.month, values: [F.received, F.issued], title: t('Units received and issued', 'Unités reçues et sorties'), series: [ser(F.received, t('Received', 'Entrées'), x.colors[0]), ser(F.issued, t('Issued', 'Sorties'), x.colors[1])] })], 9.4);

  // --- Reports ---
  const reports = [
    rg({ name: RPT.value, desc: t('Stock value by warehouse, with a total per warehouse and a grand total', 'Valeur du stock par entrepôt, avec un total par entrepôt et un total général'), source: query(Q.byWh), title: t('Stock value', 'Valeur du stock'), sub: t('On hand per warehouse, at cost', 'Stock par entrepôt, au coût'),
      group: { field: F.whName }, orderBy: `${F.whName}, ${F.prodName}`, grandLabel: t('All warehouses', 'Tous les entrepôts'), cols: [{ cap: t('SKU', 'Réf.'), src: F.sku, w: 3 }, { cap: t('Product', 'Produit'), src: F.prodName, w: 8 }, { cap: t('On hand', 'En stock'), src: F.onHand, w: 3, align: 'right', sum: true }, { cap: t('Value', 'Valeur'), src: F.value, w: 4.2, align: 'right', fmt: 'Currency', sum: true }] }),
    rg({ name: RPT.reorder, desc: t('Products to reorder, grouped by supplier, with the estimated cost', 'Produits à réapprovisionner, par fournisseur, avec le coût estimé'), source: query(Q.reorder), title: t('Reorder list', 'Liste de réapprovisionnement'), sub: t('Products at or below their reorder point', 'Produits au niveau de leur seuil ou en dessous'),
      group: { field: F.supName }, orderBy: `${F.supName}, ${F.short} DESC`, grandLabel: t('All suppliers', 'Tous les fournisseurs'), landscape: false, cols: [{ cap: t('SKU', 'Réf.'), src: F.sku, w: 2.4 }, { cap: t('Product', 'Produit'), src: F.prodName, w: 6 }, { cap: t('Reorder', 'Seuil'), src: F.rop, w: 1.8, align: 'right' }, { cap: t('On hand', 'Stock'), src: F.onHand, w: 1.8, align: 'right' }, { cap: t('Order', 'À commander'), src: F.suggest, w: 2.4, align: 'right', sum: true }, { cap: t('Est. cost', 'Coût est.'), src: F.estCost, w: 3.2, align: 'right', fmt: 'Currency', sum: true }] }),
  ];

  // --- Dashboard ---
  const frms = (name) => open(name);
  const dashOps = x.dash({ name: FRM.dash, description: t('The stock dashboard', 'Le tableau de bord du stock'), appTitle: t('Stock and warehouses', 'Stock et entrepôts'),
    sub: t(`=DCount("*","Products") & " products · 4 warehouses · " & DCount("*","Movements") & " movements"`, `=DCount("*","Produits") & " produits · 4 entrepôts · " & DCount("*","Mouvements") & " mouvements"`),
    nav: [[t('Dashboard', 'Tableau de bord'), frms(FRM.dash)], [t('Products', 'Produits'), frms(FRM.prod)], [t('Stock list', 'Liste du stock'), frms(FRM.list)], [t('Movements', 'Mouvements'), frms(FRM.moves)], [t('Stock counts', 'Inventaires'), frms(FRM.counts)], [t('Charts', 'Graphiques'), frms(FRM.chart)], [t('Reorder list', 'Réappro'), x.openR(RPT.reorder)]],
    kpis: [[t('Stock value', 'Valeur du stock'), t(`=Format(DSum("${F.value}","${Q.byProd}"),"$#,##0")`, `=Format(DSum("${F.value}","${Q.byProd}"),"#,##0") & " €"`)], [t('To reorder', 'À réapprovisionner'), `=DCount("*","${Q.reorder}")`], [t('Movements (30 d)', 'Mouvements (30 j)'), `=DCount("*","${T.mov}","[${F.movDate}]>=Date()-30")`]],
    list: { source: Q.reorder, name: F.prodName, qty: F.onHand, unit: t('left', 'en stock'), qtyWidth: 100, rows: 4, orderBy: `${F.short} DESC`, caption: t('Most urgent reorders (biggest shortfall first)', 'Réapprovisionnements les plus urgents (plus gros manque d\'abord)') },
    buttons: [[t('+ New movement', '+ Nouveau mouvement'), open(FRM.mov, { DataMode: 'add' })], [t('Reorder report', 'État de réappro'), x.openR(RPT.reorder)]], close: [t('Close', 'Fermer'), run(act('CloseDatabase'))] });

  const out = x.finish({ title: meta.title[lang], startupForm: FRM.dash, post: reports,
    nav: [[t('Start', 'Pour commencer'), [`form:${FRM.dash}`]], [t('Data entry', 'Saisie'), [`form:${FRM.prod}`, `form:${FRM.mov}`, `form:${FRM.cnt}`]], [t('Lists and charts', 'Listes et graphiques'), [`form:${FRM.list}`, `form:${FRM.moves}`, `form:${FRM.counts}`, `form:${FRM.chart}`]],
      [t('Reports', 'États'), [`report:${RPT.value}`, `report:${RPT.reorder}`]], [t('Queries', 'Requêtes'), [Q.byWh, Q.byProd, Q.reorder, Q.valueWh, Q.flows, Q.moves, Q.counts, Q.matrix].map((n) => `query:${n}`)],
      [t('Data', 'Données'), [T.prod, T.mov, T.cnt, T.wh, T.cat, T.sup].map((n) => `table:${n}`)], [t('Behind the scenes', 'Dans les coulisses'), [`form:${FRM.dash}List`, `form:${FRM.sub}`]]] });
  out.ops.push(...dashOps);
  return out;
}
