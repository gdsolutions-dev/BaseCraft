// Sales by region (tutorial T06): regions, customers and sales, deterministic. Names and texts follow t(en, fr).
//   const d = regionalSales(t);   d.T / d.F / d.Q: names;  d.ops: table.create, rows.insert, relation.create and the two source queries
import { rng, dayOffset, auto, text, int, money, date } from '../lib.mjs';
import { fk, rel } from './helpers.mjs';

export function regionalSales(t) {
  const r = rng(1006);
  const T = { regions: t('Regions', 'Régions'), customers: t('Customers', 'Clients'), sales: t('Sales', 'Ventes') };
  const F = { regionId: t('RegionID', 'RégionID'), region: t('Region', 'Région'), manager: t('Manager', 'Responsable'), customerId: t('CustomerID', 'ClientID'), company: t('Company', 'Société'), contact: 'Contact',
    street: t('Street', 'Adresse'), city: t('City', 'Ville'), postal: t('PostalCode', 'CodePostal'), saleId: t('SaleID', 'VenteID'), saleDate: t('SaleDate', 'DateVente'), product: t('Product', 'Produit'),
    qty: t('Quantity', 'Quantité'), amount: t('Amount', 'Montant') };
  const Q = { sales: t('qrySales', 'qryVentes'), customers: t('qryCustomers', 'qryClients'), customerSales: t('qryCustomerSales', 'qryVentesClient') };

  const regions = [[t('North', 'Nord'), 'Marta Lindqvist'], [t('South', 'Sud'), 'Rafael Ortega'], [t('East', 'Est'), 'Ingrid Bauer'], [t('West', 'Ouest'), 'Callum Reid'], [t('Central', 'Centre'), 'Amara Diallo']];
  const cities = [['Lille', 'Amiens', 'Rouen', 'Caen', 'Reims'], ['Marseille', 'Toulouse', 'Nice', 'Montpellier', 'Perpignan'], ['Strasbourg', 'Nancy', 'Dijon', 'Metz', 'Mulhouse'],
    ['Rennes', 'Nantes', 'Brest', 'Angers', 'Lorient'], ['Lyon', 'Limoges', 'Clermont-Ferrand', 'Bourges', 'Tours']];
  const names = ['Harbor Light Supplies', 'Maple & Finch Hardware', 'Blue Heron Office', 'Copper Kettle Cafe', 'Northgate Studio', 'Tidewater Print', 'Granite Peak Fitness', 'Lantern Row Books',
    'Willow Bend Dental', 'Oakridge Stationers', 'Summit Street Bakery', 'Cobalt Design', 'Fernhill Clinic', 'Juniper Law Offices', 'Kestrel Logistics', 'Alder & Rowe Architects', 'Pinecone Nursery',
    'Silverline Travel', 'Brightwater School', 'Saffron Table', 'Driftwood Gallery', 'Ironbridge Garage', 'Meadowlark Vets', 'Quarry Lane Cinema', 'Redwood Accounting', 'Skyline Opticians',
    'Thistle & Thread', 'Umber Coffee Roasters', 'Valley View Hotel', 'Wren Pharmacy', 'Yarrow Wellness', 'Zenith Software', 'Amber Court Estates', 'Bramble Florist', 'Corner Stone Realty', 'Dovetail Joinery'];
  const contacts = ['Alice Marlowe', 'Bastien Girard', 'Chloe Whitaker', 'Dmitri Novak', 'Elsa Berglund', 'Farid Haddad', 'Grace Okonkwo', 'Hector Valdez', 'Iris Lemaire', 'Jonas Petrov', 'Katia Moreau', 'Leo Fontaine'];
  const streets = [[t('Mill Street', 'rue du Moulin')], [t('Station Road', 'avenue de la Gare')], [t('Market Square', 'place du Marché')], [t('Orchard Lane', 'chemin des Vergers')], [t('Canal Street', 'quai du Canal')], [t('Chapel Hill', 'rue de la Chapelle')]].map((x) => x[0]);
  const items = [[t('Desk lamp', 'Lampe de bureau'), 34], [t('Ergonomic chair', 'Chaise ergonomique'), 189], [t('Standing desk', 'Bureau assis-debout'), 349], [t('Monitor arm', 'Bras d\'écran'), 59],
    [t('Filing cabinet', 'Classeur à tiroirs'), 129], [t('Whiteboard', 'Tableau blanc'), 79], [t('Bookshelf', 'Bibliothèque'), 99], [t('Meeting table', 'Table de réunion'), 420]];

  const customers = names.map((company, i) => {
    const reg = i % regions.length, cit = cities[reg][r.rnd(5)];
    const n = 1 + r.rnd(98), st = streets[r.rnd(streets.length)];
    return { [F.company]: company, [F.contact]: contacts[(i * 5 + 1) % contacts.length], [F.street]: t(`${n} ${st}`, `${n}, ${st}`), [F.city]: cit, [F.postal]: String(10000 + r.rnd(89999)), [F.regionId]: reg + 1 };
  });
  const sales = [];
  for (let i = 0; i < 270; i++) {
    const c = r.rnd(customers.length), [prod, price] = r.pick(items), q = r.chance(0.7) ? r.between(1, 4) : r.between(5, 12);
    const discount = q >= 8 ? 0.9 : q >= 5 ? 0.95 : 1;
    sales.push({ [F.customerId]: c + 1, [F.saleDate]: dayOffset(-r.between(1, 360)), [F.product]: prod, [F.qty]: q, [F.amount]: Math.round(q * price * discount * 100) / 100 });
  }
  sales.sort((a, b) => (a[F.saleDate] < b[F.saleDate] ? -1 : a[F.saleDate] > b[F.saleDate] ? 1 : 0));

  const ops = [
    { op: 'table.create', name: T.regions, description: t('The sales regions and their managers.', 'Les régions commerciales et leurs responsables.'), fields: [auto(F.regionId), text(F.region, 30, { required: true }), text(F.manager, 60)] },
    { op: 'table.create', name: T.customers, description: t('The customers, each in one region.', 'Les clients, chacun dans une région.'), fields: [auto(F.customerId), text(F.company, 60, { required: true }), text(F.contact, 60), text(F.street, 80), text(F.city, 40), text(F.postal, 10), fk(F.regionId)] },
    { op: 'table.create', name: T.sales, description: t('One row per sale.', 'Une ligne par vente.'), fields: [auto(F.saleId), fk(F.customerId), date(F.saleDate, { required: true }), text(F.product, 60), int(F.qty, { defaultValue: '1' }), money(F.amount, { format: 'Currency' })] },
    { op: 'rows.insert', table: T.regions, rows: regions.map(([n, m]) => ({ [F.region]: n, [F.manager]: m })) },
    { op: 'rows.insert', table: T.customers, rows: customers },
    { op: 'rows.insert', table: T.sales, rows: sales },
    rel(T.regions, F.regionId, T.customers, F.regionId, 'RegionsCustomers'), rel(T.customers, F.customerId, T.sales, F.customerId, 'CustomersSales'),
    { op: 'query.create', name: Q.sales, description: t('Every sale with its customer and region (source of most reports).', 'Chaque vente avec son client et sa région (source de la plupart des états).'),
      sql: `SELECT [${T.sales}].[${F.saleId}], [${T.regions}].[${F.region}], [${T.customers}].[${F.company}], [${T.sales}].[${F.saleDate}], [${T.sales}].[${F.product}], [${T.sales}].[${F.qty}], [${T.sales}].[${F.amount}] FROM ([${T.sales}] INNER JOIN [${T.customers}] ON [${T.sales}].[${F.customerId}] = [${T.customers}].[${F.customerId}]) INNER JOIN [${T.regions}] ON [${T.customers}].[${F.regionId}] = [${T.regions}].[${F.regionId}]` },
    { op: 'query.create', name: Q.customers, description: t('Customers with their region.', 'Les clients avec leur région.'),
      sql: `SELECT [${T.customers}].[${F.customerId}], [${T.regions}].[${F.region}], [${T.customers}].[${F.company}], [${T.customers}].[${F.contact}], [${T.customers}].[${F.street}], [${T.customers}].[${F.city}], [${T.customers}].[${F.postal}] FROM [${T.customers}] INNER JOIN [${T.regions}] ON [${T.customers}].[${F.regionId}] = [${T.regions}].[${F.regionId}]` },
    { op: 'query.create', name: Q.customerSales, description: t('Sales of a customer (subreport source).', 'Ventes d\'un client (source de sous-état).'),
      sql: `SELECT [${F.saleId}], [${F.customerId}], [${F.saleDate}], [${F.product}], [${F.qty}], [${F.amount}] FROM [${T.sales}]` },
  ];
  return { T, F, Q, ops, regionCount: regions.length };
}
