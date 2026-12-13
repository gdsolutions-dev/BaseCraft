// M32 Shop sales and stock (Grille). English and French from one structure: t(en, fr) picks the text. Stock on hand = receipts minus units sold.
import { CATEGORIES } from '../lib.mjs';
import { toolbox, todayIso, J, run, act, table, query, auto, text, int, money, dbl, date, yes, fk, lk, pickW, addDays, dow, round2, sqlq } from '../data/batch-m4.mjs';

export const meta = {
  id: 'm32', series: 'template', order: 32, style: 'grille', icon: 'Store',
  category: CATEGORIES.business,
  title: { en: 'Shop sales and stock', fr: 'Ventes et stock du magasin' },
  description: { en: 'A small shop: products, customers, tills and half a year of sales with their lines. Stock on hand follows the sales and the receipts, a restock button orders what is low, and the dashboard shows takings and best sellers.',
    fr: 'Un petit magasin : produits, clients, caisses et six mois de ventes avec leurs lignes. Le stock suit les ventes et les réceptions, un bouton réapprovisionne ce qui manque, et le tableau de bord montre le chiffre d\'affaires et les meilleures ventes.' },
  tags: { en: ['shop', 'retail', 'sales', 'stock', 'till', 'margin'], fr: ['magasin', 'commerce', 'ventes', 'stock', 'caisse', 'marge'] },
};

export function build(lang) {
  const x = toolbox(lang, meta.style, 3201);
  const { t, r, k, S, N, tb, q, rows, fc, bad, warn, good, open, rg, entry, lst, sublist, subctl, kick, page, chart, ser, colors, fld, combo, shortDate, rels, cur } = x;
  const T = N({ cat: ['Categories', 'Catégories'], prod: ['Products', 'Produits'], staff: ['Staff', 'Personnel'], cust: ['Customers', 'Clients'], sale: ['Sales', 'Ventes'], line: ['SaleLines', 'LignesVente'], rec: ['Receipts', 'Réceptions'], cs: ['CashSessions', 'Caisses'] });
  const F = N({ catId: ['CategoryID', 'CatégorieID'], catName: ['CategoryName', 'NomCatégorie'], prodId: ['ProductID', 'ProduitID'], sku: ['SKU', 'Référence'], prodName: ['ProductName', 'NomProduit'], price: ['Price', 'PrixVente'], cost: ['Cost', 'PrixAchat'], level: ['ReorderLevel', 'SeuilRéappro'],
    active: ['Active', 'Actif'], staffId: ['StaffID', 'VendeurID'], staffName: ['StaffName', 'NomVendeur'], role: ['Role', 'Fonction'], custId: ['CustomerID', 'ClientID'], custName: ['CustomerName', 'NomClient'], email: ['Email', 'Courriel'], city: ['City', 'Ville'],
    saleId: ['SaleID', 'VenteID'], saleDate: ['SaleDate', 'DateVente'], pay: ['PayMethod', 'Paiement'], lineId: ['LineID', 'LigneID'], qty: ['Quantity', 'Quantité'], unitPrice: ['UnitPrice', 'PrixUnitaire'], disc: ['Discount', 'Remise'], recId: ['ReceiptID', 'RéceptionID'], recDate: ['ReceiptDate', 'DateRéception'],
    amount: ['Amount', 'Montant'], margin: ['Margin', 'Marge'], sold: ['UnitsSold', 'UnitésVendues'], received: ['UnitsReceived', 'UnitésReçues'], onHand: ['OnHand', 'EnStock'], short: ['Shortfall', 'Manque'], status: ['Status', 'Statut'], day: ['Day', 'Jour'], takings: ['Takings', 'Recette'], tickets: ['Tickets', 'Tickets'], units: ['Units', 'Unités'], csId: ['SessionID', 'CaisseID'], csDate: ['SessionDate', 'DateCaisse'], float: ['OpeningFloat', 'FondDeCaisse'], counted: ['CountedCash', 'EspècesComptées'], cashSales: ['CashSales', 'VentesEspèces'], expected: ['ExpectedCash', 'EspècesAttendues'], variance: ['Variance', 'Écart'] });
  const PAY = { card: t('Card', 'Carte'), cash: t('Cash', 'Espèces'), mobile: t('Mobile', 'Mobile') };
  const c = (a, b) => `[${a}].[${b}]`;

  // --- Data ---
  const cats = [t('Coffee and tea', 'Café et thé'), t('Snacks', 'Épicerie fine'), t('Stationery', 'Papeterie'), t('Home', 'Maison'), t('Gifts', 'Cadeaux')];
  const base = [
    [t('Espresso beans 1 kg', 'Café en grains 1 kg'), 0, 18.5, 9.8], [t('Ground coffee 250 g', 'Café moulu 250 g'), 0, 5.9, 3.1], [t('Green tea 100 g', 'Thé vert 100 g'), 0, 7.4, 3.6], [t('Herbal tea box', 'Infusion boîte'), 0, 4.6, 2.2], [t('Earl grey 100 g', 'Earl grey 100 g'), 0, 6.8, 3.3], [t('Chai blend 100 g', 'Mélange chaï 100 g'), 0, 7.9, 3.9],
    [t('Dark chocolate bar', 'Tablette chocolat noir'), 1, 3.2, 1.4], [t('Honey jar 250 g', 'Pot de miel 250 g'), 1, 6.5, 3.4], [t('Shortbread tin', 'Boîte de sablés'), 1, 8.9, 4.2], [t('Olive oil 500 ml', 'Huile d\'olive 500 ml'), 1, 11.5, 6.9], [t('Fruit jam', 'Confiture'), 1, 4.4, 2.1], [t('Salted almonds', 'Amandes salées'), 1, 5.2, 2.7],
    [t('Notebook A5', 'Cahier A5'), 2, 4.5, 1.8], [t('Gel pens (set of 4)', 'Stylos gel (lot de 4)'), 2, 5.9, 2.4], [t('Sticky notes', 'Notes repositionnables'), 2, 2.8, 1.1], [t('Desk planner', 'Planning de bureau'), 2, 12.9, 6.2], [t('Pencil case', 'Trousse'), 2, 7.5, 3.4], [t('Greeting card', 'Carte de vœux'), 2, 2.4, 0.9],
    [t('Scented candle', 'Bougie parfumée'), 3, 14.9, 6.5], [t('Ceramic mug', 'Mug en céramique'), 3, 9.5, 4.1], [t('Tea towel', 'Torchon'), 3, 6.9, 2.8], [t('Plant pot', 'Cache-pot'), 3, 12.5, 5.6], [t('Door mat', 'Paillasson'), 3, 16.9, 8.2], [t('Photo frame', 'Cadre photo'), 3, 10.9, 4.7],
    [t('Gift box small', 'Coffret cadeau S'), 4, 19.9, 9.5], [t('Gift box large', 'Coffret cadeau L'), 4, 34.9, 17.2], [t('Wrapping paper', 'Papier cadeau'), 4, 3.9, 1.3], [t('Gift voucher 20', 'Bon cadeau 20'), 4, 20, 20], [t('Keyring', 'Porte-clés'), 4, 4.5, 1.6], [t('Tote bag', 'Sac en toile'), 4, 8.5, 3.2],
  ];
  const prods = [];
  for (let v = 0; v < 2; v++) base.forEach(([name, cat, price, cost], i) => prods.push({ sku: `${['CT', 'SN', 'ST', 'HM', 'GF'][cat]}-${String(100 + i + v * 40)}`, name: name + (v ? t(' (large)', ' (grand)') : ''), cat, price: round2(price * (v ? 1.35 : 1)), cost: round2(cost * (v ? 1.3 : 1)), pop: 0.4 + r.rand() * 1.6 }));
  prods.forEach((p) => { p.level = Math.max(5, Math.round(8 + p.pop * 8)); });
  const staff = Array.from({ length: 5 }, (_, i) => { const p = x.person(i + 2); return { [F.staffName]: `${p.first} ${p.last}`, [F.role]: i === 0 ? t('Manager', 'Gérant') : t('Sales assistant', 'Vendeur') }; });
  const custs = Array.from({ length: 60 }, (_, i) => { const p = x.person(i + 6); return { [F.custName]: `${p.first} ${p.last}`, [F.email]: x.email(p.first, p.last), [F.city]: x.city(i % 3) }; });
  const base0 = todayIso(), DAYS = 180;
  const stock = prods.map(() => 0), recs = [], sales = [], lines = [];
  const pend = prods.map(() => null);
  prods.forEach((p, i) => { const q0 = p.level * 5; stock[i] += q0; recs.push({ [F.prodId]: i + 1, [F.recDate]: addDays(base0, -DAYS), [F.qty]: q0 }); });
  for (let d = -DAYS + 1; d <= 0; d++) {
    const day = addDays(base0, d), wd = dow(day);
    prods.forEach((p, i) => { if (pend[i] && pend[i].day <= day) { stock[i] += pend[i].q; recs.push({ [F.prodId]: i + 1, [F.recDate]: day, [F.qty]: pend[i].q }); pend[i] = null; } });
    if (wd === 0) continue;
    const n = Math.round((wd === 6 ? 14 : wd === 5 ? 11 : 8) * (0.75 + r.rand() * 0.5));
    for (let s = 0; s < n; s++) {
      const sale = { id: sales.length + 1, day, staff: 1 + r.rnd(staff.length), cust: r.chance(0.35) ? 1 + r.rnd(custs.length) : null, pay: pickW(r, [[PAY.card, 6], [PAY.cash, 3], [PAY.mobile, 1.5]]) };
      const items = 1 + r.rnd(4); let got = 0;
      for (let li = 0; li < items; li++) {
        const pi = pickW(r, prods.map((p, i) => [i, p.pop])), q2 = 1 + (r.chance(0.2) ? r.rnd(3) : 0);
        if (stock[pi] < q2 || lines.some((l) => l.sale === sale.id && l.pi === pi)) continue;
        stock[pi] -= q2; got++;
        lines.push({ sale: sale.id, pi, qty: q2, price: prods[pi].price, disc: r.chance(0.12) ? 0.1 : 0 });
      }
      if (got) sales.push(sale);
    }
    prods.forEach((p, i) => { if (!pend[i] && stock[i] <= p.level * 1.2 && !(d > -28 && i % 5 === 3)) pend[i] = { day: addDays(day, 2 + (i % 4)), q: p.level * 4 }; });
  }
  // cash sessions: one per trading day, the drawer counted at closing (usually right to the cent)
  const saleTotal = {}; lines.forEach((l) => { saleTotal[l.sale] = (saleTotal[l.sale] ?? 0) + l.qty * l.price * (1 - l.disc); });
  const cashByDay = {}; sales.forEach((s) => { if (s.pay === PAY.cash) cashByDay[s.day] = (cashByDay[s.day] ?? 0) + saleTotal[s.id]; });
  const sessions = [...new Set(sales.map((s) => s.day))].sort().map((day, i) => ({ day, staff: 1 + (i % 3), counted: round2(100 + (cashByDay[day] ?? 0) + (r.chance(0.75) ? 0 : r.between(-40, 30) / 10)) }));
  const salesRows = sales.map((s) => ({ [F.saleDate]: s.day, [F.staffId]: s.staff, [F.custId]: s.cust, [F.pay]: s.pay }));

  tb(T.cat, t('Product categories.', 'Catégories de produits.'), [auto(F.catId), text(F.catName, 40, { required: true, indexed: 'yesNoDuplicates' })]);
  tb(T.prod, t('The products on sale, with price, cost and the stock level that triggers a restock.', 'Les produits en vente, avec prix, coût et seuil de réapprovisionnement.'), [auto(F.prodId), text(F.sku, 12, { required: true, indexed: 'yesNoDuplicates' }), text(F.prodName, 80, { required: true, indexed: 'yesDuplicates' }),
    fk(F.catId, { lookup: lk(`SELECT ${F.catId}, ${F.catName} FROM ${T.cat} ORDER BY ${F.catName}`, [0, 3400]) }), money(F.price, { format: 'Currency', validationRule: '>0', validationText: t('The price must be above zero.', 'Le prix doit être supérieur à zéro.') }), money(F.cost, { format: 'Currency', validationRule: '>=0', validationText: t('A cost cannot be negative.', 'Un coût ne peut pas être négatif.') }),
    int(F.level, { defaultValue: '10', description: t('Restock when the stock falls to this level.', 'Réapprovisionner quand le stock descend à ce niveau.') }), yes(F.active, { defaultValue: 'True' })]);
  tb(T.staff, t('The people who serve at the tills.', 'Les personnes qui servent en caisse.'), [auto(F.staffId), text(F.staffName, 60, { required: true }), text(F.role, 30)]);
  tb(T.cust, t('Customers with a loyalty card.', 'Clients ayant une carte de fidélité.'), [auto(F.custId), text(F.custName, 60, { required: true, indexed: 'yesDuplicates' }), text(F.email, 80), text(F.city, 40)]);
  tb(T.sale, t('One row per till receipt.', 'Une ligne par ticket de caisse.'), [auto(F.saleId), date(F.saleDate, { required: true, defaultValue: 'Date()', indexed: 'yesDuplicates' }), fk(F.staffId, { lookup: lk(`SELECT ${F.staffId}, ${F.staffName} FROM ${T.staff} ORDER BY ${F.staffName}`, [0, 3400]) }), fk(F.custId, { required: false, lookup: lk(`SELECT ${F.custId}, ${F.custName} FROM ${T.cust} ORDER BY ${F.custName}`, [0, 3400]) }),
    text(F.pay, 20, { required: true, lookup: { kind: 'values', values: Object.values(PAY), limitToList: true } })]);
  tb(T.line, t('The products of a receipt, with the price charged and any discount.', 'Les produits d\'un ticket, avec le prix facturé et la remise éventuelle.'), [auto(F.lineId), fk(F.saleId), fk(F.prodId, { lookup: lk(`SELECT ${F.prodId}, ${F.prodName} FROM ${T.prod} ORDER BY ${F.prodName}`, [0, 4000]) }), int(F.qty, { required: true, defaultValue: '1', validationRule: '>0', validationText: t('The quantity must be above zero.', 'La quantité doit être supérieure à zéro.') }),
    money(F.unitPrice, { format: 'Currency' }), dbl(F.disc, { format: 'Percent', defaultValue: '0', validationRule: 'Between 0 And 1', validationText: t('Enter the discount as a percentage between 0% and 100%, for example 5%.', 'Saisissez la remise en pourcentage, entre 0 % et 100 %, par exemple 5 %.') })]);
  tb(T.cs, t('One cash session per trading day: the float, and the cash counted when the till closes.', "Une session de caisse par jour d'ouverture : le fond de caisse, et les espèces comptées à la fermeture."), [auto(F.csId), date(F.csDate, { required: true, defaultValue: 'Date()', indexed: 'yesNoDuplicates' }), fk(F.staffId, { lookup: lk(`SELECT ${F.staffId}, ${F.staffName} FROM ${T.staff} ORDER BY ${F.staffName}`, [0, 3400]) }), money(F.float, { format: 'Currency', defaultValue: '100' }), money(F.counted, { format: 'Currency' })]);
  tb(T.rec, t('Goods received from suppliers.', 'Marchandises reçues des fournisseurs.'), [auto(F.recId), fk(F.prodId, { lookup: lk(`SELECT ${F.prodId}, ${F.prodName} FROM ${T.prod} ORDER BY ${F.prodName}`, [0, 4000]) }), date(F.recDate, { required: true, defaultValue: 'Date()' }), int(F.qty, { required: true, validationRule: '>0', validationText: t('The quantity must be above zero.', 'La quantité doit être supérieure à zéro.') })]);
  rows[T.cat] = cats.map((n) => ({ [F.catName]: n }));
  rows[T.prod] = prods.map((p) => ({ [F.sku]: p.sku, [F.prodName]: p.name, [F.catId]: p.cat + 1, [F.price]: p.price, [F.cost]: p.cost, [F.level]: p.level, [F.active]: true }));
  rows[T.staff] = staff; rows[T.cust] = custs; rows[T.sale] = salesRows;
  rows[T.line] = lines.map((l) => ({ [F.saleId]: l.sale, [F.prodId]: l.pi + 1, [F.qty]: l.qty, [F.unitPrice]: l.price, [F.disc]: l.disc })); rows[T.rec] = recs;
  rows[T.cs] = sessions.map((s) => ({ [F.csDate]: s.day, [F.staffId]: s.staff, [F.float]: 100, [F.counted]: s.counted }));
  rels(T.staff, F.staffId, T.cs, F.staffId); rels(T.cat, F.catId, T.prod, F.catId); rels(T.staff, F.staffId, T.sale, F.staffId); rels(T.cust, F.custId, T.sale, F.custId); rels(T.sale, F.saleId, T.line, F.saleId); rels(T.prod, F.prodId, T.line, F.prodId); rels(T.prod, F.prodId, T.rec, F.prodId);

  // --- Queries ---
  const Q = { detail: t('qrySaleDetail', 'qryDétailVentes'), sold: t('qryUnitsSold', 'qryUnitésVendues'), recd: t('qryUnitsReceived', 'qryUnitésReçues'), stock: t('qryStockLevel', 'qryNiveauStock'), low: t('qryLowStock', 'qryStockBas'),
    daily: t('qryDailyTakings', 'qryRecetteJour'), top: t('qryBestSellers', 'qryMeilleuresVentes'), catProd: t('qryCategoryProduct', 'qryCatégorieProduit'), tickets: t('qryTickets', 'qryTickets'), cashDay: t('qryCashSalesByDay', 'qryVentesEspècesParJour'), cash: t('qryCashSessions', 'qryCaisses') };
  q(Q.detail, t('Every receipt line with the product, category and amount.', 'Chaque ligne de ticket avec le produit, la catégorie et le montant.'),
    `SELECT ${c(T.line, F.lineId)}, ${c(T.sale, F.saleId)}, ${c(T.sale, F.saleDate)}, ${c(T.prod, F.prodId)}, ${c(T.prod, F.prodName)}, ${c(T.cat, F.catName)}, ${c(T.line, F.qty)}, ${c(T.line, F.qty)} * ${c(T.line, F.unitPrice)} * (1 - ${c(T.line, F.disc)}) AS [${F.amount}], ${c(T.line, F.qty)} * (${c(T.line, F.unitPrice)} * (1 - ${c(T.line, F.disc)}) - ${c(T.prod, F.cost)}) AS [${F.margin}] FROM (([${T.line}] INNER JOIN [${T.sale}] ON ${c(T.line, F.saleId)} = ${c(T.sale, F.saleId)}) INNER JOIN [${T.prod}] ON ${c(T.line, F.prodId)} = ${c(T.prod, F.prodId)}) INNER JOIN [${T.cat}] ON ${c(T.prod, F.catId)} = ${c(T.cat, F.catId)}`);
  q(Q.sold, t('Units sold of each product (totals query).', 'Unités vendues de chaque produit (requête d\'analyse).'), `SELECT [${F.prodId}], Sum([${F.qty}]) AS [${F.sold}] FROM [${T.line}] GROUP BY [${F.prodId}]`);
  q(Q.recd, t('Units received of each product (totals query).', 'Unités reçues de chaque produit (requête d\'analyse).'), `SELECT [${F.prodId}], Sum([${F.qty}]) AS [${F.received}] FROM [${T.rec}] GROUP BY [${F.prodId}]`);
  q(Q.stock, t('Stock on hand = received minus sold, with a status against the restock level.', 'Stock = reçu moins vendu, avec un statut par rapport au seuil de réapprovisionnement.'),
    `SELECT ${c(T.prod, F.prodId)}, ${c(T.prod, F.sku)}, ${c(T.prod, F.prodName)}, ${c(T.cat, F.catName)}, ${c(T.prod, F.level)}, ${c(T.prod, F.cost)}, Nz([${F.received}], 0) - Nz([${F.sold}], 0) AS [${F.onHand}], (Nz([${F.received}], 0) - Nz([${F.sold}], 0)) * ${c(T.prod, F.cost)} AS [${F.amount}] FROM ((([${T.prod}] LEFT JOIN [${Q.sold}] ON ${c(T.prod, F.prodId)} = [${Q.sold}].[${F.prodId}]) LEFT JOIN [${Q.recd}] ON ${c(T.prod, F.prodId)} = [${Q.recd}].[${F.prodId}]) INNER JOIN [${T.cat}] ON ${c(T.prod, F.catId)} = ${c(T.cat, F.catId)}) WHERE ${c(T.prod, F.active)} = True`);
  q(Q.low, t('Products at or below their restock level.', 'Produits au niveau de leur seuil ou en dessous.'), `SELECT [${F.prodId}], [${F.sku}], [${F.prodName}], [${F.catName}], [${F.level}], [${F.onHand}], [${F.level}] - [${F.onHand}] AS [${F.short}] FROM [${Q.stock}] WHERE [${F.onHand}] <= [${F.level}]`);
  q(Q.daily, t('Takings and number of receipts per day (source of the chart).', 'Recette et nombre de tickets par jour (source du graphique).'),
    `SELECT ${c(T.sale, F.saleDate)} AS [${F.day}], Sum([${F.amount}]) AS [${F.takings}], Count(*) AS [${F.units}] FROM [${Q.detail}] AS d INNER JOIN [${T.sale}] ON d.[${F.saleId}] = ${c(T.sale, F.saleId)} GROUP BY ${c(T.sale, F.saleDate)}`);
  q(Q.top, t('Best sellers of the last 30 days.', 'Meilleures ventes des 30 derniers jours.'), `SELECT [${F.prodName}], Sum([${F.qty}]) AS [${F.units}], Sum([${F.amount}]) AS [${F.amount}] FROM [${Q.detail}] WHERE [${F.saleDate}] >= Date() - 30 GROUP BY [${F.prodName}]`);
  q(Q.catProd, t('Units, sales and margin of each product, by category.', 'Unités, ventes et marge de chaque produit, par catégorie.'), `SELECT [${F.catName}], [${F.prodName}], Sum([${F.qty}]) AS [${F.units}], Sum([${F.amount}]) AS [${F.amount}], Sum([${F.margin}]) AS [${F.margin}] FROM [${Q.detail}] GROUP BY [${F.catName}], [${F.prodName}]`);
  q(Q.tickets, t('Receipts with their total, seller and customer.', 'Tickets avec leur total, vendeur et client.'),
    `SELECT ${c(T.sale, F.saleId)}, ${c(T.sale, F.saleDate)}, ${c(T.staff, F.staffName)}, ${c(T.cust, F.custName)}, ${c(T.sale, F.pay)}, Sum(${c(T.line, F.qty)} * ${c(T.line, F.unitPrice)} * (1 - ${c(T.line, F.disc)})) AS [${F.amount}] FROM (([${T.sale}] INNER JOIN [${T.staff}] ON ${c(T.sale, F.staffId)} = ${c(T.staff, F.staffId)}) LEFT JOIN [${T.cust}] ON ${c(T.sale, F.custId)} = ${c(T.cust, F.custId)}) INNER JOIN [${T.line}] ON ${c(T.sale, F.saleId)} = ${c(T.line, F.saleId)} GROUP BY ${c(T.sale, F.saleId)}, ${c(T.sale, F.saleDate)}, ${c(T.staff, F.staffName)}, ${c(T.cust, F.custName)}, ${c(T.sale, F.pay)}`);

  q(Q.cashDay, t('Cash takings of each day (receipts paid in cash).', 'Encaissements en espèces de chaque jour (tickets payés en espèces).'), `SELECT [${F.saleDate}], Sum([${F.amount}]) AS [${F.cashSales}] FROM [${Q.tickets}] WHERE [${F.pay}] = '${sqlq(PAY.cash)}' GROUP BY [${F.saleDate}]`);
  q(Q.cash, t('Cash sessions with the expected cash (float plus cash sales) and the variance.', "Sessions de caisse avec les espèces attendues (fond plus ventes en espèces) et l'écart."),
    `SELECT ${c(T.cs, F.csId)}, ${c(T.cs, F.csDate)}, ${c(T.staff, F.staffName)}, ${c(T.cs, F.float)}, Nz([${F.cashSales}], 0) AS [${F.cashSales}], ${c(T.cs, F.float)} + Nz([${F.cashSales}], 0) AS [${F.expected}], ${c(T.cs, F.counted)}, Round(${c(T.cs, F.counted)} - ${c(T.cs, F.float)} - Nz([${F.cashSales}], 0), 2) AS [${F.variance}] FROM ([${T.cs}] INNER JOIN [${T.staff}] ON ${c(T.cs, F.staffId)} = ${c(T.staff, F.staffId)}) LEFT JOIN [${Q.cashDay}] ON ${c(T.cs, F.csDate)} = [${Q.cashDay}].[${F.saleDate}]`);

  // --- Python: restock everything that is low ---
  const MOD = t('Restock', 'Réappro');
  const pre = [{ op: 'module.create', name: MOD, description: t('Orders what is low: one receipt per low product, three times its level.', 'Commande ce qui manque : une réception par produit bas, trois fois son seuil.'),
    code: `${J(t('The Restock button of the stock list.', 'Le bouton Réapprovisionner de la liste du stock.'))}
import basecraft


def restock_low():
    ${J(t('Adds a receipt for every product at or below its level, so that it holds three times that level.', 'Ajoute une réception pour chaque produit au niveau de son seuil ou en dessous, pour qu\'il en ait trois fois le seuil.'))}
    todo = list(db.open_recordset(${J(`SELECT [${F.prodId}], [${F.level}], [${F.onHand}] FROM [${Q.low}]`)}))
    if not todo:
        msgbox(${J(t('Nothing to restock: every product is above its level.', 'Rien à réapprovisionner : tous les produits sont au-dessus de leur seuil.'))}, title=${J(meta.title[lang])})
        return
    try:
        with transaction():
            for row in todo:
                qty = row[${J(F.level)}] * 3 - row[${J(F.onHand)}]
                db.execute(${J(`INSERT INTO [${T.rec}] ([${F.prodId}], [${F.recDate}], [${F.qty}]) VALUES (`)} + str(row[${J(F.prodId)}]) + ", Date(), " + str(qty) + ")")
    except basecraft.BaseCraftError as e:
        msgbox(${J(t('The restock failed: ', 'Le réapprovisionnement a échoué : '))} + e.description, icon="critical", title=${J(meta.title[lang])})
        return
    me.requery()
    msgbox(str(len(todo)) + ${J(t(' receipts added.', ' réceptions ajoutées.'))}, title=${J(meta.title[lang])})
` }];

  // --- Names of the objects ---
  const FRM = { dash: t('frmDashboard', 'frmTableauDeBord'), sale: t('frmSale', 'frmVente'), prod: t('frmProducts', 'frmProduits'), rec: t('frmReceipt', 'frmRéception'), stock: t('frmStockList', 'frmListeStock'), tickets: t('frmTicketList', 'frmListeTickets'),
    chart: t('frmSalesCharts', 'frmGraphiquesVentes'), cash: t('frmCashSessions', 'frmCaisses'), cashEntry: t('frmCashSession', 'frmCaisse'), sub: t('sfrSaleLines', 'sfrLignesVente'), subSales: t('sfrProductSales', 'sfrVentesProduit') };
  const RPT = { cat: t('rptSalesByCategory', 'rptVentesParCatégorie'), low: t('rptLowStock', 'rptStockBas') };
  const num = { TextAlign: 'right' }, cur2 = { Format: 'Currency', TextAlign: 'right' };

  // --- Forms ---
  x.sublist(FRM.sub, t('The lines of a receipt (subform)', 'Les lignes d\'un ticket (sous-formulaire)'), table(T.line), [[t('Product', 'Produit'), F.prodId, 6.6], [t('Qty', 'Qté'), F.qty, 1.8, num], [t('Price', 'Prix'), F.unitPrice, 2.4, cur2], [t('Discount', 'Remise'), F.disc, 2.2, { Format: 'Percent', TextAlign: 'right' }]], { AllowAdditions: true, AllowEdits: true, AllowDeletions: true });
  { const f = x.forms[x.forms.length - 1], det = f.doc.sections.find((s) => s.kind === 'detail'), pc = det.controls[0], sql = `SELECT ${F.prodId}, ${F.prodName} FROM ${T.prod} ORDER BY ${F.prodName}`;
    det.controls[0] = { ...pc, kind: 'comboBox', name: 'cboProduct', props: { ...pc.props, BorderStyle: 'transparent', RowSourceType: 'tableQuery', RowSource: sql, ColumnCount: 2, ColumnWidths: '0;5600', BoundColumn: 1, LimitToList: true,
      AfterUpdate: run(act('SetValue', { Item: `[${F.unitPrice}]`, Expression: `DLookup("${F.price}","${T.prod}","${F.prodId}=" & [${F.prodId}])` })) } }; }
  entry(FRM.sale, t('Record a sale: the receipt and its lines', 'Saisir une vente : le ticket et ses lignes'), table(T.sale), t('Sale', 'Vente'), t('Choose the seller and add one line per product', 'Choisissez le vendeur et ajoutez une ligne par produit'),
    [fld(F.saleDate, t('Date', 'Date'), 3.6, { props: shortDate }), combo(F.staffId, t('Seller', 'Vendeur'), 6.4, `SELECT ${F.staffId}, ${F.staffName} FROM ${T.staff} ORDER BY ${F.staffName}`), combo(F.custId, t('Customer', 'Client'), 6.4, `SELECT ${F.custId}, ${F.custName} FROM ${T.cust} ORDER BY ${F.custName}`),
      fld(F.pay, t('Payment', 'Paiement'), 3.8, { kind: 'comboBox', props: { RowSourceType: 'valueList', RowSource: Object.values(PAY).join(';'), ColumnCount: 1, BoundColumn: 1, LimitToList: true } })],
    (y) => ({ height: 5.4, controls: [kick('lblLines', y + 0.1, t('RECEIPT LINES', 'LIGNES DU TICKET')), subctl('subLines', 1.2, y + 0.8, 14.6, 4, FRM.sub, F.saleId)] }));
  entry(FRM.prod, t('Product card', 'Fiche produit'), table(T.prod), t('Products', 'Produits'), t('Price, cost and restock level', 'Prix, coût et seuil de réapprovisionnement'),
    [fld(F.sku, t('SKU', 'Référence'), 3.6), fld(F.prodName, t('Product', 'Produit'), 8.8), x.chk(F.active, t('Active', 'Actif'), 3.4), combo(F.catId, t('Category', 'Catégorie'), 5.6, `SELECT ${F.catId}, ${F.catName} FROM ${T.cat} ORDER BY ${F.catName}`),
      fld(F.price, t('Price', 'Prix de vente'), 3.4, { props: cur2 }), fld(F.cost, t('Cost', 'Prix d\'achat'), 3.4, { props: cur2 }), fld(F.level, t('Restock level', 'Seuil de réappro'), 3.4, { props: num })]);
  entry(FRM.rec, t('Record a goods receipt', 'Saisir une réception de marchandises'), table(T.rec), t('Goods receipt', 'Réception de marchandises'), t('Adds to the stock on hand', 'Augmente le stock'),
    [combo(F.prodId, t('Product', 'Produit'), 8.8, `SELECT ${F.prodId}, ${F.sku} & " - " & ${F.prodName} FROM ${T.prod} ORDER BY ${F.prodName}`, '0;6000'), fld(F.recDate, t('Date', 'Date'), 3.6, { props: shortDate }), fld(F.qty, t('Quantity', 'Quantité'), 3.2, { props: num })]);
  lst(FRM.stock, t('Stock on hand of every product; red at or below the level', 'Stock de chaque produit ; en rouge au niveau du seuil ou en dessous'), query(Q.stock), t('Stock', 'Stock'), t('Red: at or below the restock level. Amber: within 50 % above it', 'Rouge : au niveau du seuil ou en dessous. Ambre : à moins de 50 % au-dessus'),
    [[t('SKU', 'Réf.'), F.sku, 2.2], [t('Product', 'Produit'), F.prodName, 6], [t('Category', 'Catégorie'), F.catName, 3.2], [t('Level', 'Seuil'), F.level, 1.8, num], [t('On hand', 'En stock'), F.onHand, 2, { ...num, FormatConditions: fc(bad(`[${F.onHand}]<=[${F.level}]`), warn(`[${F.onHand}]<=[${F.level}]*1.5`)) }], [t('Stock value', 'Valeur'), F.amount, 2.8, cur2]],
    { totals: [[t('Products', 'Produits'), `=DCount("*","${Q.stock}")`, 0.8, 3, {}]], footExtra: [k.button('btnRestock', 5, 1.1, 5.4, t('Restock what is low', 'Réapprovisionner'), '=restock_low()')], props: { OrderBy: F.prodName } });
  entry(FRM.cashEntry, t('Open or close a cash session', 'Ouvrir ou fermer une session de caisse'), table(T.cs), t('Cash session', 'Session de caisse'), t('The float at opening, the cash counted at closing', 'Le fond de caisse à l\'ouverture, les espèces comptées à la fermeture'),
    [fld(F.csDate, t('Date', 'Date'), 3.6, { props: shortDate }), combo(F.staffId, t('Cashier', 'Caissier'), 6.4, `SELECT ${F.staffId}, ${F.staffName} FROM ${T.staff} ORDER BY ${F.staffName}`), fld(F.float, t('Opening float', 'Fond de caisse'), 3.8, { props: cur2 }), fld(F.counted, t('Cash counted', 'Espèces comptées'), 3.8, { props: cur2 })]);
  lst(FRM.cash, t('Cash sessions: expected cash against the cash counted', 'Sessions de caisse : espèces attendues et espèces comptées'), query(Q.cash), t('Cash sessions', 'Sessions de caisse'), t('Variance = counted minus (float + cash sales); red when the drawer is short', 'Écart = compté moins (fond + ventes en espèces) ; en rouge quand il manque de l\'argent'),
    [[t('Date', 'Date'), F.csDate, 2.6, { Format: 'shortDate' }], [t('Cashier', 'Caissier'), F.staffName, 4.6], [t('Float', 'Fond'), F.float, 2.4, cur2], [t('Cash sales', 'Ventes espèces'), F.cashSales, 3, cur2], [t('Expected', 'Attendu'), F.expected, 2.6, cur2], [t('Counted', 'Compté'), F.counted, 2.6, cur2], [t('Variance', 'Écart'), F.variance, 2.4, { ...cur2, FormatConditions: fc(bad(`[${F.variance}]<0`), warn(`[${F.variance}]>0`)) }]],
    { totals: [[t('Sessions', 'Sessions'), `=DCount("*","${Q.cash}")`, 0.8, 3, {}], [t('Net variance', 'Écart net'), `=DSum("${F.variance}","${Q.cash}")`, 5, 4, { Format: 'Currency', TextAlign: 'right' }]], props: { OrderBy: `${F.csDate} DESC` } });
  lst(FRM.tickets, t('The till receipts, latest first', 'Les tickets de caisse, les plus récents d\'abord'), query(Q.tickets), t('Receipts', 'Tickets'), t('Latest first', 'Les plus récents d\'abord'),
    [[t('No.', 'N°'), F.saleId, 1.6, num], [t('Date', 'Date'), F.saleDate, 2.6, { Format: 'shortDate' }], [t('Seller', 'Vendeur'), F.staffName, 4.4], [t('Customer', 'Client'), F.custName, 5], [t('Payment', 'Paiement'), F.pay, 2.4], [t('Total', 'Total'), F.amount, 2.6, { ...cur2, FormatConditions: fc(good(`[${F.amount}]>=60`, { bold: false })) }]],
    { totals: [[t('Receipts', 'Tickets'), `=DCount("*","${Q.tickets}")`, 0.8, 3, {}]], props: { OrderBy: `${F.saleId} DESC` } });
  const cw = (W2) => (W2 - 2 * x.g - 0.4) / 2;
  page(FRM.chart, t('Takings per day and best sellers', 'Recette par jour et meilleures ventes'), t('Sales charts', 'Graphiques des ventes'), t('How the shop trades, day by day', 'La marche du magasin, jour après jour'), [
    chart('chtDaily', x.g, 0.3, cw(x.W), 8.6, { type: 'line', source: query(Q.daily), axis: F.day, values: [F.takings], title: t('Takings per day', 'Recette par jour'), series: [ser(F.takings, t('Takings', 'Recette'), colors[0])] }),
    chart('chtTop', x.g + cw(x.W) + 0.4, 0.3, cw(x.W), 8.6, { type: 'barClustered', source: query(Q.top), axis: F.prodName, values: [F.units], title: t('Best sellers (30 days)', 'Meilleures ventes (30 jours)'), sort: 'valueDesc', top: 8, series: [ser(F.units, t('Units', 'Unités'), colors[1])] })], 9.4);

  // --- Reports ---
  const reports = [
    rg({ name: RPT.cat, desc: t('Sales and margin by category and product', 'Ventes et marge par catégorie et produit'), source: query(Q.catProd), title: t('Sales by category', 'Ventes par catégorie'), sub: t('Units, sales and margin since the shop opened its books', 'Unités, ventes et marge depuis l\'ouverture des livres'),
      group: { field: F.catName }, orderBy: `${F.catName}, ${F.amount} DESC`, grandLabel: t('All categories', 'Toutes les catégories'), cols: [{ cap: t('Product', 'Produit'), src: F.prodName, w: 7.6 }, { cap: t('Units', 'Unités'), src: F.units, w: 2.4, align: 'right', sum: true }, { cap: t('Sales', 'Ventes'), src: F.amount, w: 3.6, align: 'right', fmt: 'Currency', sum: true }, { cap: t('Margin', 'Marge'), src: F.margin, w: 3.6, align: 'right', fmt: 'Currency', sum: true }] }),
    rg({ name: RPT.low, desc: t('Products to restock, by category', 'Produits à réapprovisionner, par catégorie'), source: query(Q.low), title: t('Products to restock', 'Produits à réapprovisionner'), sub: t('At or below the restock level', 'Au niveau du seuil ou en dessous'),
      group: { field: F.catName }, orderBy: `${F.catName}, ${F.short} DESC`, grandLabel: t('All categories', 'Toutes les catégories'), cols: [{ cap: t('SKU', 'Réf.'), src: F.sku, w: 2.6 }, { cap: t('Product', 'Produit'), src: F.prodName, w: 7 }, { cap: t('Level', 'Seuil'), src: F.level, w: 2.2, align: 'right' }, { cap: t('On hand', 'Stock'), src: F.onHand, w: 2.2, align: 'right', sum: true }, { cap: t('Short by', 'Manque'), src: F.short, w: 2.4, align: 'right', sum: true }] }),
  ];

  // --- Dashboard ---
  const dashOps = x.dash({ name: FRM.dash, description: t('The shop dashboard', 'Le tableau de bord du magasin'), appTitle: t('The shop', 'La boutique'),
    sub: t(`=DCount("*","Products") & " products · " & DCount("*","Sales") & " receipts in six months"`, `=DCount("*","Produits") & " produits · " & DCount("*","Ventes") & " tickets en six mois"`),
    nav: [[t('Dashboard', 'Tableau de bord'), open(FRM.dash)], [t('New sale', 'Nouvelle vente'), open(FRM.sale, { DataMode: 'add' })], [t('Products', 'Produits'), open(FRM.prod)], [t('Stock', 'Stock'), open(FRM.stock)], [t('Receipts', 'Tickets'), open(FRM.tickets)], [t('Charts', 'Graphiques'), open(FRM.chart)], [t('Low stock report', 'Stock bas'), x.openR(RPT.low)]],
    kpis: [[t('Takings, 7 days', 'Recette, 7 jours'), t(`=Format(DSum("${F.amount}","${Q.detail}","[${F.saleDate}]>=Date()-7"),"$#,##0")`, `=Format(DSum("${F.amount}","${Q.detail}","[${F.saleDate}]>=Date()-7"),"#,##0") & " €"`)], [t('Low stock', 'Stock bas'), `=DCount("*","${Q.low}")`], [t('Receipts today', 'Tickets du jour'), `=DCount("*","${T.sale}","[${F.saleDate}]=Date()")`]],
    list: { source: Q.top, name: F.prodName, qty: F.units, unit: t('sold', 'vendus'), qtyWidth: 70, orderBy: `${F.units} DESC`, caption: t('Best sellers, last 30 days', 'Meilleures ventes, 30 derniers jours') },
    buttons: [[t('+ New sale', '+ Nouvelle vente'), open(FRM.sale, { DataMode: 'add' })], [t('Sales by category', 'Ventes par catégorie'), x.openR(RPT.cat)]], close: [t('Close', 'Fermer'), run(act('CloseDatabase'))] });

  const out = x.finish({ title: meta.title[lang], startupForm: FRM.dash, pre, post: reports,
    nav: [[t('Start', 'Pour commencer'), [`form:${FRM.dash}`]], [t('Data entry', 'Saisie'), [`form:${FRM.sale}`, `form:${FRM.prod}`, `form:${FRM.rec}`, `form:${FRM.cashEntry}`]], [t('Lists and charts', 'Listes et graphiques'), [`form:${FRM.stock}`, `form:${FRM.tickets}`, `form:${FRM.cash}`, `form:${FRM.chart}`]],
      [t('Reports', 'États'), [`report:${RPT.cat}`, `report:${RPT.low}`]], [t('Queries', 'Requêtes'), [Q.detail, Q.sold, Q.recd, Q.stock, Q.low, Q.daily, Q.top, Q.catProd, Q.tickets, Q.cashDay, Q.cash].map((n) => `query:${n}`)],
      [t('Data', 'Données'), [T.prod, T.sale, T.line, T.rec, T.cs, T.cust, T.staff, T.cat].map((n) => `table:${n}`)], [t('Behind the scenes', 'Dans les coulisses'), [`form:${FRM.dash}List`, `form:${FRM.sub}`, `module:${MOD}`]]] });
  out.ops.push(...dashOps);
  out.allowEmpty = [Q.low];
  return out;
}
