// The online shop of tutorials T03 and T04 (same data, each base gets its own copy): table and field names, deterministic rows, relations.
//   const shop = shopTables(t, { subscribers: true });   shop.T / shop.F: names;  shop.ops: table.create, relation.create and rows.insert operations
import { rng, dayOffset, auto, text, int, money, date, yes } from '../lib.mjs';
import { lk, fk, rel } from './helpers.mjs';

export function shopTables(t, { subscribers = false } = {}) {
  const r = rng(2002);
  const T = { categories: t('Categories', 'Catégories'), products: t('Products', 'Produits'), customers: t('Customers', 'Clients'), orders: t('Orders', 'Commandes'),
    lines: t('OrderLines', 'LignesCommande'), subscribers: t('Subscribers', 'Abonnés') };
  const F = { categoryId: t('CategoryID', 'CatégorieID'), category: t('Category', 'Catégorie'), productId: t('ProductID', 'ProduitID'), product: t('ProductName', 'NomProduit'), price: t('Price', 'Prix'), stock: 'Stock',
    discontinued: t('Discontinued', 'Abandonné'), customerId: t('CustomerID', 'ClientID'), first: t('FirstName', 'Prénom'), last: t('LastName', 'Nom'), email: t('Email', 'Courriel'), city: t('City', 'Ville'),
    country: t('Country', 'Pays'), joined: t('JoinDate', 'Inscription'), orderId: t('OrderID', 'CommandeID'), orderDate: t('OrderDate', 'DateCommande'), shipDate: t('ShipDate', 'DateExpédition'),
    status: t('Status', 'Statut'), lineId: t('LineID', 'LigneID'), qty: t('Quantity', 'Quantité'), unitPrice: t('UnitPrice', 'PrixUnitaire'), subscriberId: t('SubscriberID', 'AbonnéID'), name: t('FullName', 'NomComplet') };

  const cats = [t('Kitchen', 'Cuisine'), t('Garden', 'Jardin'), t('Stationery', 'Papeterie'), t('Toys', 'Jouets'), t('Sports', 'Sport'), t('Home', 'Maison')];
  // [en, fr, category index, price]
  const prods = [['Ceramic mug', 'Mug en céramique', 0, 8.5], ['Bamboo cutting board', 'Planche à découper en bambou', 0, 24], ['Cast iron pan', 'Poêle en fonte', 0, 39], ['Glass storage jars (set of 3)', 'Bocaux en verre (lot de 3)', 0, 18.9],
    ['Linen apron', 'Tablier en lin', 0, 21.5], ['Hand coffee grinder', 'Moulin à café manuel', 0, 32], ['Terracotta pot', 'Pot en terre cuite', 1, 9.9], ['Pruning shears', 'Sécateur', 1, 19.5], ['Watering can', 'Arrosoir', 1, 14.9],
    ['Herb seed box', 'Coffret de graines d\'aromatiques', 1, 12], ['Garden kneeler', 'Agenouilloir de jardin', 1, 17.5], ['Solar lantern', 'Lanterne solaire', 1, 15.9], ['Dotted notebook', 'Carnet à points', 2, 7.9],
    ['Fountain pen', 'Stylo plume', 2, 26], ['Blue ink bottle', 'Flacon d\'encre bleue', 2, 6.5], ['Desk organizer', 'Organiseur de bureau', 2, 16.5], ['Washi tape set', 'Lot de rubans adhésifs décoratifs', 2, 8.9],
    ['Wall planner', 'Planning mural', 2, 11], ['Wooden train set', 'Train en bois', 3, 34], ['Jigsaw puzzle, 500 pieces', 'Puzzle 500 pièces', 3, 15], ['Building blocks', 'Jeu de construction', 3, 27.5], ['Plush fox', 'Renard en peluche', 3, 18],
    ['Board game: The Lighthouse', 'Jeu de société : Le phare', 3, 29], ['Kite', 'Cerf-volant', 3, 13.5], ['Yoga mat', 'Tapis de yoga', 4, 22], ['Skipping rope', 'Corde à sauter', 4, 9], ['Insulated bottle', 'Gourde isotherme', 4, 19],
    ['Foam roller', 'Rouleau de massage', 4, 23], ['Resistance bands', 'Bandes élastiques', 4, 14], ['Camping stool', 'Tabouret de camping', 4, 25], ['Scented candle', 'Bougie parfumée', 5, 12.9], ['Wool throw', 'Plaid en laine', 5, 45],
    ['Picture frame', 'Cadre photo', 5, 11.5], ['Cushion cover', 'Housse de coussin', 5, 13], ['Wall clock', 'Horloge murale', 5, 28], ['Door mat', 'Paillasson', 5, 16]];
  const neverSold = new Set([5, 17, 26, 33]);   // products nobody ordered (the "unmatched" lessons)
  const discontinued = new Set([5, 17, 21, 33]);
  const firsts = ['Alice', 'Bastien', 'Chloe', 'Dmitri', 'Elsa', 'Farid', 'Grace', 'Hector', 'Iris', 'Jonas', 'Katia', 'Leo', 'Mina', 'Noel', 'Olivia', 'Pablo', 'Quentin', 'Rosa', 'Samir', 'Tess', 'Ugo', 'Vera', 'Wilf', 'Yara'];
  const lasts = ['Marlowe', 'Girard', 'Whitaker', 'Novak', 'Berglund', 'Haddad', 'Okonkwo', 'Valdez', 'Lemaire', 'Petrov', 'Moreau', 'Fontaine', 'Takeda', 'Brennan', 'Castell', 'Dufour', 'Ellery', 'Fabre', 'Gallo', 'Hartley', 'Ibarra', 'Jansen', 'Kowal', 'Lund', 'Marin', 'Nolan', 'Orsini', 'Prevost'];
  const places = [['Lyon', 'France', 'France'], ['Bordeaux', 'France', 'France'], ['Lille', 'France', 'France'], ['Nantes', 'France', 'France'], ['Montreal', 'Canada', 'Canada'], ['Quebec', 'Canada', 'Canada'],
    ['Brussels', 'Belgium', 'Belgique'], ['Geneva', 'Switzerland', 'Suisse'], ['Turin', 'Italy', 'Italie'], ['Porto', 'Portugal', 'Portugal']];
  const statuses = [t('Delivered', 'Livrée'), t('Shipped', 'Expédiée'), t('Processing', 'En préparation'), t('Canceled', 'Annulée')];

  const customers = [];
  for (let i = 0; i < 112; i++) {
    const f = firsts[i % firsts.length], l = lasts[(i * 7 + (i >> 3)) % lasts.length], p = places[r.rnd(places.length)];
    customers.push({ [F.first]: f, [F.last]: l, [F.email]: `${f.toLowerCase()}.${l.toLowerCase()}${i}@example.org`, [F.city]: p[0], [F.country]: t(p[1], p[2]), [F.joined]: dayOffset(-r.between(30, 700)) });
  }
  const noOrder = new Set([3, 17, 29, 44, 58, 71, 90, 101]);   // customers who never ordered
  // Four customers entered twice (same email, other spelling): the "duplicates" lesson
  for (const i of [5, 22, 40, 66]) { const c = customers[i]; customers.push({ ...c, [F.first]: c[F.first].toUpperCase(), [F.joined]: dayOffset(-r.between(5, 60)) }); noOrder.add(customers.length - 1); }

  const orders = [], lines = [];
  const sellable = prods.map((_, i) => i).filter((i) => !neverSold.has(i));
  for (let o = 0; o < 520; o++) {
    let c; do { c = r.rnd(112); } while (noOrder.has(c));
    const age = Math.floor(540 * (1 - Math.sqrt(r.rand())));   // more recent orders than old ones
    const status = age < 4 ? statuses[2] : age < 10 ? (r.chance(0.5) ? statuses[1] : statuses[2]) : r.chance(0.05) ? statuses[3] : statuses[0];
    const ship = status === statuses[0] || status === statuses[1] ? dayOffset(-age + r.between(1, 4)) : null;
    orders.push({ [F.customerId]: c + 1, [F.orderDate]: dayOffset(-age), [F.shipDate]: ship, [F.status]: status });
    const n = r.between(1, 4), used = new Set();
    for (let j = 0; j < n; j++) { let p; do { p = r.pick(sellable); } while (used.has(p)); used.add(p);
      lines.push({ [F.orderId]: o + 1, [F.productId]: p + 1, [F.qty]: r.chance(0.7) ? r.between(1, 2) : r.between(3, 6), [F.unitPrice]: prods[p][3] }); }
  }
  const ops = [
    { op: 'table.create', name: T.categories, fields: [auto(F.categoryId), text(F.category, 40, { required: true })] },
    { op: 'table.create', name: T.products, fields: [auto(F.productId), text(F.product, 80, { required: true }), fk(F.categoryId, { lookup: lk(`SELECT ${F.categoryId}, ${F.category} FROM ${T.categories} ORDER BY ${F.category}`, [0, 2800]) }),
      money(F.price, { format: 'Currency' }), int(F.stock, { defaultValue: '0' }), yes(F.discontinued, { defaultValue: 'False' })] },
    { op: 'table.create', name: T.customers, fields: [auto(F.customerId), text(F.first, 40, { required: true }), text(F.last, 40, { required: true }), text(F.email, 80, { indexed: 'yesDuplicates' }), text(F.city, 40), text(F.country, 40), date(F.joined)] },
    { op: 'table.create', name: T.orders, fields: [auto(F.orderId), fk(F.customerId), date(F.orderDate, { required: true }), date(F.shipDate), text(F.status, 20)] },
    { op: 'table.create', name: T.lines, fields: [auto(F.lineId), fk(F.orderId), fk(F.productId), int(F.qty, { required: true, defaultValue: '1' }), money(F.unitPrice, { format: 'Currency' })] },
  ];
  if (subscribers) ops.push({ op: 'table.create', name: T.subscribers, description: t('Newsletter subscribers: some are customers too.', 'Abonnés à la lettre d\'information : certains sont aussi clients.'),
    fields: [auto(F.subscriberId), text(F.name, 80), text(F.email, 80)] });
  ops.push(
    { op: 'rows.insert', table: T.categories, rows: cats.map((c) => ({ [F.category]: c })) },
    { op: 'rows.insert', table: T.products, rows: prods.map((p, i) => ({ [F.product]: t(p[0], p[1]), [F.categoryId]: p[2] + 1, [F.price]: p[3], [F.stock]: neverSold.has(i) ? 0 : r.between(0, 120), [F.discontinued]: discontinued.has(i) })) },
    { op: 'rows.insert', table: T.customers, rows: customers },
    { op: 'rows.insert', table: T.orders, rows: orders },
    { op: 'rows.insert', table: T.lines, rows: lines },
    rel(T.categories, F.categoryId, T.products, F.categoryId), rel(T.customers, F.customerId, T.orders, F.customerId),
    rel(T.orders, F.orderId, T.lines, F.orderId, undefined, { cascadeDelete: true }), rel(T.products, F.productId, T.lines, F.productId));
  if (subscribers) {
    const subs = [];
    for (const i of [1, 8, 12, 19, 25, 31, 36, 47, 52, 60, 77, 85]) { const c = customers[i]; subs.push({ [F.name]: `${c[F.first]} ${c[F.last]}`, [F.email]: c[F.email] }); }
    for (let i = 0; i < 14; i++) { const f = firsts[(i * 5 + 3) % firsts.length], l = lasts[(i * 3 + 11) % lasts.length]; subs.push({ [F.name]: `${f} ${l}`, [F.email]: `${f.toLowerCase()}.${l.toLowerCase()}@mail.example` }); }
    ops.push({ op: 'rows.insert', table: T.subscribers, rows: subs });
  }
  return { T, F, ops, statuses, cats, relLayout: { [T.categories]: { x: 24, y: 40 }, [T.products]: { x: 280, y: 40 }, [T.lines]: { x: 536, y: 40 }, [T.orders]: { x: 536, y: 320 }, [T.customers]: { x: 280, y: 320 }, [T.subscribers]: { x: 24, y: 320 } } };
}
