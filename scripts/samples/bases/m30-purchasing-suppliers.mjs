// M30 Purchasing and suppliers (Grille): suppliers, purchase orders, lines and receipts, with open and late orders and a ranking of the suppliers.
import { appBuilder, gridLayout, personName, emailOf, phoneOf, CITY, dayOffset, auto, text, int, money, date, fk, lk, query } from '../data/batch-m3.mjs';
import { rng, CATEGORIES } from '../lib.mjs';

export const meta = {
  id: 'm30', series: 'template', order: 30, style: 'grille', icon: 'ShoppingCart',
  category: CATEGORIES.business,
  title: { en: 'Purchasing and suppliers', fr: 'Achats et fournisseurs' },
  description: { en: 'Raise purchase orders, record the receipts, see which orders are open or late and rank your suppliers by spend and by how often they deliver on time.',
    fr: 'Émettez des commandes d\'achat, enregistrez les réceptions, voyez les commandes ouvertes ou en retard et classez vos fournisseurs par volume d\'achats et par ponctualité.' },
  tags: { en: ['purchasing', 'suppliers', 'purchase orders', 'receipts', 'late deliveries', 'procurement'], fr: ['achats', 'fournisseurs', 'commandes', 'réceptions', 'retards de livraison', 'approvisionnement'] },
};

export function build(lang) {
  const A = appBuilder(meta, lang);
  const { t, k, h, S, fc, alert, warn } = A;
  const { fld, combo, shortDate } = h;
  const r = rng(3001);
  const J = JSON.stringify;
  const cur = t('$', '€');
  const slugId = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]/g, '');
  const mny = (x) => t(`Format(${x}, "$#,##0")`, `Format(${x}, "#,##0") & " €"`);

  const T = { su: t('Suppliers', 'Fournisseurs'), po: t('PurchaseOrders', 'Commandes'), ln: t('OrderLines', 'LignesCommande'), rc: t('Receipts', 'Réceptions') };
  const F = {
    sId: t('SupplierID', 'FournisseurID'), su: t('Supplier', 'Fournisseur'), cat: t('Category', 'Catégorie'), contact: t('Contact', 'Contact'), email: t('Email', 'Courriel'), phone: t('Phone', 'Téléphone'), city: t('City', 'Ville'),
    oId: t('OrderID', 'CommandeID'), ordered: t('OrderedOn', 'CommandéLe'), expected: t('ExpectedOn', 'AttenduLe'), notes: t('Notes', 'Remarques'),
    lId: t('LineID', 'LigneID'), item: t('Item', 'Article'), qty: t('Quantity', 'Quantité'), price: t('UnitPrice', 'PrixUnitaire'),
    rId: t('ReceiptID', 'RéceptionID'), recv: t('ReceivedOn', 'ReçuLe'), ref: t('Reference', 'Référence'),
    total: t('OrderTotal', 'TotalCommande'), status: t('Status', 'Statut'), late: t('DaysLate', 'JoursDeRetard'), month: t('Month', 'Mois'), shown: t('Shown', 'Affiché'), label: t('Label', 'Libellé'), suName: t('SupplierName', 'NomFournisseur'),
    orders: t('Orders', 'Commandes'), spend: t('Spend', 'Achats'), onTime: t('OnTimePct', 'PonctualitéPct'), lateN: t('LateOrders', 'CommandesEnRetard'), amount: t('LineAmount', 'MontantLigne'), rank: t('Rank', 'Rang'),
  };
  const ST = { open: t('Open', 'Ouverte'), done: t('Received', 'Reçue') };
  const CAT = [t('Office supplies', 'Fournitures de bureau'), t('IT equipment', 'Matériel informatique'), t('Packaging', 'Emballages'), t('Raw materials', 'Matières premières'), t('Cleaning', 'Entretien'), t('Furniture', 'Mobilier')];
  const ITEMS = [[t('Letter paper, case of 5 reams', 'Papier A4, carton de 5 ramettes'), 0, 24], [t('Ballpoint pens, box of 50', 'Stylos à bille, boîte de 50'), 0, 12], [t('Laptop 14 inch', 'Ordinateur portable 14 pouces'), 1, 780], [t('Docking station', 'Station d\'accueil'), 1, 95], [t('Monitor 24 inch', 'Écran 24 pouces'), 1, 160],
    [t('Shipping carton, pack of 25', 'Carton d\'expédition, lot de 25'), 2, 18], [t('Bubble wrap roll', 'Rouleau de film à bulles'), 2, 32], [t('Pallet wrap', 'Film étirable'), 2, 14], [t('Steel sheet 14 gauge', 'Tôle d\'acier 2 mm'), 3, 210], [t('Aluminum profile 10 ft', 'Profilé aluminium 3 m'), 3, 45],
    [t('Cleaning concentrate 1 gal', 'Concentré nettoyant 5 L'), 4, 28], [t('Microfiber cloths, pack of 20', 'Lingettes microfibre, lot de 20'), 4, 16], [t('Office chair', 'Fauteuil de bureau'), 5, 190], [t('Height-adjustable desk', 'Bureau réglable en hauteur'), 5, 420]];
  const Q = { tot: t('qryOrderTotals', 'qryTotauxCommandes'), rcd: t('qryReceiptDates', 'qryDatesRéception'), det: t('qryOrderDetail', 'qryDétailCommandes'), open: t('qryOpenOrders', 'qryCommandesOuvertes'), late: t('qryLateOrders', 'qryCommandesEnRetard'), rank: t('qrySupplierRanking', 'qryClassementFournisseurs'),
    month: t('qrySpendByMonth', 'qryAchatsParMois'), stat: t('qryOrdersByStatus', 'qryCommandesParStatut'), cross: t('qrySpendByCategory', 'qryAchatsParCatégorie'), top: t('qryTopSuppliers', 'qryPrincipauxFournisseurs'), oLines: t('qryOrderLines', 'qryLignesCommande'), sOrders: t('qrySupplierOrders', 'qryCommandesFournisseur') };
  const N = { dash: t('frmDashboard', 'frmTableauDeBord'), po: t('frmOrder', 'frmCommande'), su: t('frmSuppliers', 'frmFournisseurs'), open: t('frmOpenOrders', 'frmCommandesOuvertes'), late: t('frmLateOrders', 'frmCommandesEnRetard'), rank: t('frmRanking', 'frmClassement'), charts: t('frmPurchasingCharts', 'frmGraphiquesAchats'),
    subLn: t('sfrOrderLines', 'sfrLignesCommande'), subPo: t('sfrSupplierOrders', 'sfrCommandesFournisseur'), rBy: t('rptOrdersBySupplier', 'rptCommandesParFournisseur'), rRank: t('rptSupplierRanking', 'rptClassementFournisseurs'), rLate: t('rptLateOrders', 'rptCommandesEnRetard'), mod: t('purchasing', 'achats') };

  // --- Data ---
  const used = new Set(), sups = [];
  const SUPNAMES = lang === 'fr'
    ? ['Papeteries du Vallon', 'Informatique Ouest', 'Cartonnages Armor', 'Métaux de Bretagne', 'Maison Propre', 'Atelier du Meuble', 'Bureau Express', 'Réseaux et Systèmes', 'Emballages Océan', 'Aciers Loire', 'Hygiène Plus', 'Mobilier Pro Nord', 'Papiers de l\'Est', 'Micro Services', 'Palettes du Sud', 'Fonderie Aubier', 'Net Éclat', 'Sièges Atlantique']
    : ['Valley Paper Co.', 'Westside Computing', 'Harbor Cartons', 'Ironbridge Metals', 'Brightway Cleaning', 'Oakline Furniture', 'Quick Office Supply', 'Northfield Networks', 'Pacific Packaging', 'Redstone Steel', 'CleanSweep Supplies', 'Summit Office Furniture', 'Eastern Paper Mills', 'Microline Services', 'Southern Pallets', 'Alder Foundry', 'Sparkle Hygiene', 'Lakeshore Seating'];
  SUPNAMES.forEach((n, i) => { const p = personName(lang, r); used.add(n); sups.push({ name: n, cat: i % 6, contact: `${p.first} ${p.last}`, email: emailOf(p.first, p.last, 'supplier.example'), phone: phoneOf(lang, r), city: r.pick(CITY[lang]), lead: r.between(4, 18), slip: r.pick([0, 0, 1, 2, 4, 7]) }); });
  const orders = [], lines = [], receipts = [];
  for (let i = 0; i < 320; i++) {
    const si = r.between(0, sups.length - 1), s = sups[si], ordered = -r.between(1, 330), expected = ordered + s.lead + r.between(0, 4);
    const delay = r.chance(0.55) ? r.between(-1, 0) : r.between(0, s.slip + 3), recvDay = expected + delay;
    const stuck = expected < -3 && expected > -40 && r.chance(0.12), open = stuck || recvDay > -1;
    orders.push({ su: si + 1, ordered, expected, notes: r.chance(0.15) ? r.pick([t('Deliver to the back dock', 'Livrer au quai arrière'), t('Call before delivery', 'Appeler avant la livraison'), t('Urgent: stock running low', 'Urgent : stock bas')]) : '' });
    const id = orders.length, pool = ITEMS.filter((it) => it[1] === s.cat);
    const picked = new Set(); for (let l = r.between(1, 4); l > 0; l--) { const it = r.pick(pool); if (picked.has(it[0])) continue; picked.add(it[0]); lines.push({ po: id, item: it[0], qty: r.between(2, 40) * (it[2] < 50 ? 5 : 1), price: Math.round(it[2] * r.between(92, 108)) / 100 }); }
    if (!open) receipts.push({ po: id, day: recvDay, ref: `GR-${id}` });
  }

  // --- Tables ---
  A.table({ op: 'table.create', name: T.su, description: t('Companies you buy from.', 'Sociétés auprès desquelles vous achetez.'), fields: [auto(F.sId), text(F.su, 60, { required: true, indexed: 'yesNoDuplicates' }), text(F.cat, 30, { lookup: { kind: 'values', values: CAT, limitToList: true } }), text(F.contact, 60), text(F.email, 80), text(F.phone, 24), text(F.city, 30)] });
  A.table({ op: 'table.create', name: T.po, description: t('One row per purchase order; it is received when a receipt exists.', 'Une ligne par commande ; elle est reçue quand une réception existe.'), fields: [auto(F.oId), fk(F.sId, { lookup: lk(`SELECT [${F.sId}], [${F.su}] FROM [${T.su}] ORDER BY [${F.su}]`, [0, 4600]) }), date(F.ordered, { required: true, defaultValue: 'Date()', indexed: 'yesDuplicates' }), date(F.expected, { required: true }), text(F.notes, 120)],
    validationRule: `[${F.expected}]>=[${F.ordered}]`, validationText: t('The expected date cannot be before the order date.', 'La date attendue ne peut pas précéder la date de commande.') });
  A.table({ op: 'table.create', name: T.ln, description: t('Items ordered, with quantity and unit price.', 'Articles commandés, avec quantité et prix unitaire.'), fields: [auto(F.lId), fk(F.oId, { lookup: lk(`SELECT [${F.oId}] FROM [${T.po}]`, [1200]) }), text(F.item, 60, { required: true }), int(F.qty, { required: true, validationRule: '>0', validationText: t('Order at least one.', 'Commandez au moins un.') }), money(F.price, { format: 'Currency', validationRule: '>=0' })] });
  A.table({ op: 'table.create', name: T.rc, description: t('Goods received: one row per order delivered.', 'Marchandises reçues : une ligne par commande livrée.'), fields: [auto(F.rId), fk(F.oId, { lookup: lk(`SELECT [${F.oId}] FROM [${T.po}]`, [1200]) }), date(F.recv, { required: true, defaultValue: 'Date()' }), text(F.ref, 20)] });
  A.rows(T.su, sups.map((s) => ({ [F.su]: s.name, [F.cat]: CAT[s.cat], [F.contact]: s.contact, [F.email]: s.email, [F.phone]: s.phone, [F.city]: s.city })));
  A.rows(T.po, orders.map((o) => ({ [F.sId]: o.su, [F.ordered]: dayOffset(o.ordered), [F.expected]: dayOffset(o.expected), [F.notes]: o.notes || null })));
  A.rows(T.ln, lines.map((l) => ({ [F.oId]: l.po, [F.item]: l.item, [F.qty]: l.qty, [F.price]: l.price })));
  A.rows(T.rc, receipts.map((c) => ({ [F.oId]: c.po, [F.recv]: dayOffset(c.day), [F.ref]: c.ref })));
  A.rel(T.su, F.sId, T.po, F.sId, 'SuppliersOrders'); A.rel(T.po, F.oId, T.ln, F.oId, 'OrdersLines'); A.rel(T.po, F.oId, T.rc, F.oId, 'OrdersReceipts');

  // --- Queries ---
  A.query(Q.tot, t('Total of each order.', 'Total de chaque commande.'), `SELECT [${F.oId}], Sum([${F.qty}] * [${F.price}]) AS [${F.total}] FROM [${T.ln}] GROUP BY [${F.oId}]`);
  A.query(Q.rcd, t('Date each order was received.', 'Date de réception de chaque commande.'), `SELECT [${F.oId}], Min([${F.recv}]) AS [${F.recv}] FROM [${T.rc}] GROUP BY [${F.oId}]`);
  const po = (f) => `[${T.po}].[${f}]`, rc = `[${Q.rcd}].[${F.recv}]`;
  const lateX = `IIf(${rc} Is Null, IIf(${po(F.expected)} < Date(), DateDiff("d", ${po(F.expected)}, Date()), 0), IIf(${rc} > ${po(F.expected)}, DateDiff("d", ${po(F.expected)}, ${rc}), 0))`;
  A.query(Q.det, t('Every order with its supplier, total, receipt and days late (0 when on time).', 'Chaque commande avec son fournisseur, son total, sa réception et ses jours de retard (0 si dans les temps).'),
    `SELECT ${po(F.oId)}, ${po(F.sId)}, [${T.su}].[${F.su}] AS [${F.suName}], [${T.su}].[${F.cat}], ${po(F.ordered)}, ${po(F.expected)}, ${rc} AS [${F.recv}], Nz([${Q.tot}].[${F.total}], 0) AS [${F.total}], IIf(${rc} Is Null, "${ST.open}", "${ST.done}") AS [${F.status}], ${lateX} AS [${F.late}], ${mny(`Nz([${Q.tot}].[${F.total}], 0)`)} AS [${F.shown}], "#" & ${po(F.oId)} & " " & [${T.su}].[${F.su}] AS [${F.label}], Format(${po(F.ordered)}, "yyyy-mm") AS [${F.month}] FROM ((([${T.po}] INNER JOIN [${T.su}] ON ${po(F.sId)} = [${T.su}].[${F.sId}]) LEFT JOIN [${Q.tot}] ON ${po(F.oId)} = [${Q.tot}].[${F.oId}]) LEFT JOIN [${Q.rcd}] ON ${po(F.oId)} = [${Q.rcd}].[${F.oId}])`);
  A.query(Q.open, t('Orders not received yet.', 'Commandes pas encore reçues.'), `SELECT * FROM [${Q.det}] WHERE [${F.status}] = "${ST.open}"`, 'lists');
  A.query(Q.late, t('Open orders past their expected date, the worst first.', 'Commandes ouvertes au-delà de la date attendue, les pires d\'abord.'), `SELECT * FROM [${Q.det}] WHERE [${F.status}] = "${ST.open}" AND [${F.late}] > 0`, 'lists');
  A.query(Q.rank, t('Per supplier: orders, spend, late orders and the share delivered on time.', 'Par fournisseur : commandes, achats, commandes en retard et part livrée à l\'heure.'),
    `SELECT [${F.suName}], [${F.cat}], Count(*) AS [${F.orders}], Sum([${F.total}]) AS [${F.spend}], Sum(IIf([${F.late}] > 0, 1, 0)) AS [${F.lateN}], Round(100 * Sum(IIf([${F.late}] = 0, 1, 0)) / Count(*), 0) AS [${F.onTime}], ${mny(`Sum([${F.total}])`)} AS [${F.shown}] FROM [${Q.det}] GROUP BY [${F.suName}], [${F.cat}]`, 'lists');
  A.query(Q.top, t('The three suppliers with the largest spend (dashboard list).', 'Les trois fournisseurs aux achats les plus élevés (liste du tableau de bord).'), `SELECT TOP 3 [${F.suName}], [${F.shown}], [${F.spend}] FROM [${Q.rank}] ORDER BY [${F.spend}] DESC`);
  A.query(Q.month, t('Spend per month (source of a chart).', 'Achats par mois (source d\'un graphique).'), `SELECT [${F.month}], Sum([${F.total}]) AS [${F.spend}] FROM [${Q.det}] GROUP BY [${F.month}]`);
  A.query(Q.stat, t('Orders per status (source of a chart).', 'Commandes par statut (source d\'un graphique).'), `SELECT [${F.status}], Count(*) AS [${F.orders}] FROM [${Q.det}] GROUP BY [${F.status}]`);
  A.direct(Q.cross, `TRANSFORM Sum([${F.total}]) AS [${F.spend}] SELECT [${F.cat}] FROM [${Q.det}] GROUP BY [${F.cat}] PIVOT [${F.status}]`, t('Spend of each category by status: a crosstab.', 'Achats de chaque catégorie par statut : une analyse croisée.'), 'lists');
  A.query(Q.oLines, t('Lines of an order (subform source).', 'Lignes d\'une commande (source de sous-formulaire).'), `SELECT [${F.oId}], [${F.item}], [${F.qty}], [${F.price}], [${F.qty}] * [${F.price}] AS [${F.amount}] FROM [${T.ln}]`);
  A.query(Q.sOrders, t('Orders of a supplier (subform source).', 'Commandes d\'un fournisseur (source de sous-formulaire).'), `SELECT [${F.sId}], [${F.oId}], [${F.ordered}], [${F.expected}], [${F.status}], [${F.total}], [${F.late}] FROM [${Q.det}]`);

  // --- Python: receive the order shown on the form ---
  const oCtl = 'txt' + slugId(F.oId);
  A.module({ name: N.mod, description: t('Records the receipt of the order shown on the form.', 'Enregistre la réception de la commande affichée dans le formulaire.'),
    code: `import basecraft

TITLE = ${J(t('Receive order', 'Réceptionner la commande'))}


def receive_order():
    ${J(t('Button: adds a receipt dated today, unless the order was already received.', 'Bouton : ajoute une réception datée d\'aujourd\'hui, sauf si la commande a déjà été reçue.'))}
    order = me[${J(oCtl)}].value
    if order is None:
        msgbox(${J(t('Save the order first.', 'Enregistrez d\'abord la commande.'))}, icon="warning", title=TITLE)
        return
    order = int(order)
    lines = [row["n"] for row in db.open_recordset(${J(`SELECT Count(*) AS n FROM [${T.ln}] WHERE [${F.oId}] = `)} + str(order))][0]
    if not lines:
        msgbox(${J(t('This order has no lines yet: add the items ordered before receiving it.', 'Cette commande n\'a encore aucune ligne : ajoutez les articles commandés avant de la réceptionner.'))}, icon="warning", title=TITLE)
        return
    done = [row["n"] for row in db.open_recordset(${J(`SELECT Count(*) AS n FROM [${T.rc}] WHERE [${F.oId}] = `)} + str(order))][0]
    if done:
        msgbox(${J(t('This order was already received.', 'Cette commande a déjà été reçue.'))}, icon="information", title=TITLE)
        return
    try:
        db.execute(${J(`INSERT INTO [${T.rc}] ([${F.oId}], [${F.recv}], [${F.ref}]) VALUES (`)} + str(order) + ${J(', Date(), "GR-" & ')} + str(order) + ")")
    except basecraft.BaseCraftError as e:
        msgbox(${J(t('The receipt was not recorded: ', 'La réception n\'a pas été enregistrée : '))} + e.description, icon="critical", title=TITLE)
        return
    msgbox(${J(t('Receipt recorded for order ', 'Réception enregistrée pour la commande '))} + str(order) + ".", title=TITLE)
` });

  // --- Forms ---
  const num = { TextAlign: 'right' }, money0 = { Format: 'currency', TextAlign: 'right' }, dmy = { Format: 'shortDate' };
  const lateRule = { FormatConditions: fc({ op: 'greaterEqual', a: '1', ...alert }) };
  A.sub({ name: N.subLn, desc: t('Lines of an order (subform)', 'Lignes d\'une commande (sous-formulaire)'), source: query(Q.oLines), order: F.item, cols: [[t('Item', 'Article'), F.item, 7], [t('Qty', 'Qté'), F.qty, 1.8, num], [t('Unit price', 'Prix unitaire'), F.price, 2.6, money0], [t('Amount', 'Montant'), F.amount, 2.8, money0]] });
  A.sub({ name: N.subPo, desc: t('Orders of a supplier (subform)', 'Commandes d\'un fournisseur (sous-formulaire)'), source: query(Q.sOrders), order: `${F.ordered} DESC`, cols: [[t('No.', 'N°'), F.oId, 1.4, num], [t('Ordered', 'Commandée'), F.ordered, 2.6, dmy], [t('Expected', 'Attendue'), F.expected, 2.6, dmy], [t('Status', 'Statut'), F.status, 2.2], [t('Total', 'Total'), F.total, 2.6, money0], [t('Late', 'Retard'), F.late, 1.4, { ...num, ...lateRule }]] });
  {
    const op = A.card({ name: N.po, desc: t('Raise an order and record its receipt', 'Émettre une commande et enregistrer sa réception'), tbl: T.po, title: t('Purchase order', 'Commande d\'achat'), sub: t('Receive needs Enable Content (Python); the lines are below', 'Réceptionner demande Activer le contenu (Python) ; les lignes sont en dessous'),
      items: [fld(F.oId, t('No.', 'N°'), 2.6, { props: { Locked: true } }), combo(F.sId, t('Supplier', 'Fournisseur'), 8.6, `SELECT [${F.sId}], [${F.su}] FROM [${T.su}] ORDER BY [${F.su}]`, '0;5000'), fld(F.ordered, t('Ordered', 'Commandée'), 3.8, { props: shortDate }), fld(F.expected, t('Expected', 'Attendue'), 3.8, { props: shortDate }), fld(F.notes, t('Notes', 'Remarques'), 17.6)],
      subform: { name: N.subLn, caption: t('Lines', 'Lignes'), height: 4.4, link: F.oId }, props: {} });
    op.doc.sections.find((s) => s.kind === 'formFooter').controls.push(k.button('btnReceive', S.gutter + 0.2, 0.1, 4.6, t('Receive order', 'Réceptionner'), '=receive_order()'));
  }
  A.card({ name: N.su, desc: t('Suppliers and their orders', 'Les fournisseurs et leurs commandes'), tbl: T.su, title: t('Suppliers', 'Fournisseurs'), sub: t('Contact details and every order of the supplier below', 'Coordonnées et toutes les commandes du fournisseur en dessous'),
    items: [fld(F.su, t('Supplier', 'Fournisseur'), 8.6), fld(F.cat, t('Category', 'Catégorie'), 5.6, { kind: 'comboBox', props: { RowSourceType: 'valueList', RowSource: CAT.join(';'), LimitToList: true } }), fld(F.city, t('City', 'Ville'), 3.2), fld(F.contact, t('Contact', 'Contact'), 8.6), fld(F.email, t('Email', 'Courriel'), 8.8), fld(F.phone, t('Phone', 'Téléphone'), 5)],
    subform: { name: N.subPo, caption: t('Orders', 'Commandes'), height: 5.2, link: F.sId } });
  A.list({ name: N.open, desc: t('Orders not received yet', 'Commandes pas encore reçues'), source: query(Q.open), title: t('Open orders', 'Commandes ouvertes'), sub: t('Oldest first; orders past their expected date are highlighted', 'Les plus anciennes d\'abord ; les commandes au-delà de la date attendue sont en évidence'), order: F.expected,
    cols: [[t('No.', 'N°'), F.oId, 1.4, num], [t('Supplier', 'Fournisseur'), F.suName, 5], [t('Ordered', 'Commandée'), F.ordered, 2.4, dmy], [t('Expected', 'Attendue'), F.expected, 2.4, dmy], [t('Total', 'Total'), F.total, 2.6, money0], [t('Days late', 'Jours de retard'), F.late, 2, { ...num, ...lateRule }]] });
  A.list({ name: N.late, desc: t('Open orders past their expected date', 'Commandes ouvertes au-delà de la date attendue'), source: query(Q.late), title: t('Late orders', 'Commandes en retard'), sub: t('The worst first: call the supplier', 'Les pires d\'abord : relancez le fournisseur'), order: `${F.late} DESC`,
    cols: [[t('No.', 'N°'), F.oId, 1.4, num], [t('Supplier', 'Fournisseur'), F.suName, 5], [t('Category', 'Catégorie'), F.cat, 3.4], [t('Expected', 'Attendue'), F.expected, 2.4, dmy], [t('Total', 'Total'), F.total, 2.6, money0], [t('Days late', 'Jours de retard'), F.late, 2, { ...num, ...lateRule }]] });
  A.list({ name: N.rank, desc: t('Suppliers ranked by spend and punctuality', 'Fournisseurs classés par achats et ponctualité'), source: query(Q.rank), title: t('Supplier ranking', 'Classement des fournisseurs'), sub: t('Largest spend first; under 70 % on time is highlighted', 'Plus gros achats d\'abord ; moins de 70 % à l\'heure est en évidence'), order: `${F.spend} DESC`,
    cols: [[t('Supplier', 'Fournisseur'), F.suName, 5], [t('Category', 'Catégorie'), F.cat, 3.4], [t('Orders', 'Commandes'), F.orders, 2, num], [t('Spend', 'Achats'), F.spend, 2.8, money0], [t('Late', 'En retard'), F.lateN, 1.8, num], [t('On time %', 'À l\'heure %'), F.onTime, 2, { ...num, FormatConditions: fc({ op: 'lessThan', a: '70', ...warn }) }]] });
  A.chartForm({ name: N.charts, desc: t('Spend by supplier and month, punctuality and order status', 'Achats par fournisseur et par mois, ponctualité et statut des commandes'), title: t('Purchasing charts', 'Graphiques des achats'), sub: t(`Amounts in ${cur}`, `Montants en ${cur}`), chartHeight: 8.4,
    charts: [{ name: 'chtSpend', o: { type: 'barClustered', source: query(Q.rank), axis: F.suName, values: [F.spend], title: t(`Spend by supplier (${cur})`, `Achats par fournisseur (${cur})`) } },
      { name: 'chtOnTime', o: { type: 'barClustered', source: query(Q.rank), axis: F.suName, values: [F.onTime], title: t('Delivered on time (%)', 'Livré à l\'heure (%)') } },
      { name: 'chtMonth', o: { type: 'columnClustered', source: query(Q.month), axis: F.month, values: [F.spend], title: t(`Spend per month (${cur})`, `Achats par mois (${cur})`) } },
      { name: 'chtStatus', o: { type: 'doughnut', source: query(Q.stat), axis: F.status, values: [F.orders], title: t('Orders by status', 'Commandes par statut') } }] });

  // --- Reports ---
  A.report({ name: N.rBy, desc: t('Orders by supplier (print-ready)', 'Commandes par fournisseur (prêt à imprimer)'), source: query(Q.det), title: t('Orders by supplier', 'Commandes par fournisseur'), sub: t('Every order, grouped by supplier, with totals', 'Toutes les commandes, regroupées par fournisseur, avec totaux'), group: { field: F.suName }, order: `${F.suName}, ${F.ordered}`, countWord: t('orders', 'commandes'),
    cols: [[t('No.', 'N°'), F.oId, 1.2, num], [t('Ordered', 'Commandée'), F.ordered, 2.4, dmy], [t('Expected', 'Attendue'), F.expected, 2.4, dmy], [t('Status', 'Statut'), F.status, 2.2], [t('Total', 'Total'), F.total, 2.8, { ...money0, sum: true }], [t('Late', 'Retard'), F.late, 1.4, num]] });
  A.report({ name: N.rRank, desc: t('Supplier ranking, with a chart', 'Classement des fournisseurs, avec un graphique'), source: query(Q.rank), title: t('Supplier ranking', 'Classement des fournisseurs'), sub: t('Spend and punctuality', 'Achats et ponctualité'), order: `${F.spend} DESC`,
    chart: { type: 'barClustered', source: query(Q.rank), axis: F.suName, values: [F.spend], title: t(`Spend (${cur})`, `Achats (${cur})`), height: 7 },
    cols: [[t('Supplier', 'Fournisseur'), F.suName, 5], [t('Orders', 'Commandes'), F.orders, 2, { ...num, sum: true }], [t('Spend', 'Achats'), F.spend, 2.8, { ...money0, sum: true }], [t('Late', 'En retard'), F.lateN, 1.8, { ...num, sum: true }], [t('On time %', 'À l\'heure %'), F.onTime, 2, num]] });
  A.report({ name: N.rLate, desc: t('Late open orders by supplier (print-ready)', 'Commandes ouvertes en retard par fournisseur (prêt à imprimer)'), source: query(Q.late), title: t('Late orders', 'Commandes en retard'), sub: t('Open orders past the expected date, by supplier', 'Commandes ouvertes au-delà de la date attendue, par fournisseur'), group: { field: F.suName }, order: `${F.suName}, ${F.expected}`, countWord: t('orders', 'commandes'),
    cols: [[t('No.', 'N°'), F.oId, 1.2, num], [t('Ordered', 'Commandée'), F.ordered, 2.6, dmy], [t('Expected', 'Attendue'), F.expected, 2.6, dmy], [t('Total', 'Total'), F.total, 2.8, { ...money0, sum: true }], [t('Days late', 'Jours de retard'), F.late, 2, num]] });

  // --- Dashboard ---
  A.home({ name: N.dash, desc: t('Home: open orders, late orders and the spend of the last 90 days', 'Accueil : commandes ouvertes, commandes en retard et achats des 90 derniers jours'), appTitle: t('Purchasing', 'Achats'),
    sub: `=DCount("*","${T.po}") & " ${t('orders', 'commandes')} · " & DCount("*","${T.su}") & " ${t('suppliers', 'fournisseurs')}"`,
    nav: [[t('Overview', 'Vue d\'ensemble'), 'form', N.dash], [t('Order', 'Commande'), 'form', N.po], [t('Open orders', 'Commandes ouvertes'), 'form', N.open], [t('Late orders', 'Commandes en retard'), 'form', N.late], [t('Suppliers', 'Fournisseurs'), 'form', N.su], [t('Ranking', 'Classement'), 'form', N.rank]],
    kpis: [[t('Open orders', 'Commandes ouvertes'), `=DCount("*","${Q.open}")`], [t('Late orders', 'Commandes en retard'), `=DCount("*","${Q.late}")`], [t(`Spend 90 d (${cur})`, `Achats 90 j (${cur})`), `=Format(DSum("[${F.total}]","${Q.det}","[${F.ordered}]>=Date()-90"),"#,##0")`]],
    list: { source: Q.top, name: F.suName, qty: F.shown, unit: '', qtyWidth: 110, orderBy: `${F.spend} DESC`, caption: t('Biggest suppliers by spend', 'Principaux fournisseurs par achats') },
    buttons: [[t('+ New order', '+ Nouvelle commande'), 'form', N.po, { DataMode: 'add' }], [t('Late orders', 'Commandes en retard'), 'form', N.late]] });

  return A.finish({ startupForm: N.dash, appTitle: meta.title[lang], relationsLayout: gridLayout([T.su, T.po, T.ln, T.rc], 2) });
}
