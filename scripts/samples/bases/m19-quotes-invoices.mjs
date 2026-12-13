// M19 Quotes and invoices (Grille): customers, products, quotes with lines, invoices made from quotes, payments and ageing. English and French from one structure: t(en, fr).
import { CATEGORIES, rng, dayOffset, auto, text, int, dbl, money, date, memo, table, query, run, act, today, DAY } from '../lib.mjs';
import { fk } from '../data/helpers.mjs';
import { app, people } from '../data/batch-m2.mjs';
import { listForm } from '../data/subforms.mjs';

export const meta = {
  id: 'm19', series: 'template', order: 19, style: 'grille', icon: 'Receipt',
  category: CATEGORIES.business,
  title: { en: 'Quotes and invoices', fr: 'Devis et factures' },
  description: { en: 'Write quotes, turn the accepted ones into invoices with one query, print invoices with tax, record payments and see which invoices are unpaid and how late they are.',
    fr: 'Rédigez des devis, transformez les acceptés en factures d\'une seule requête, imprimez les factures avec la taxe, notez les paiements et voyez quelles factures sont impayées et en retard.' },
  tags: { en: ['quotes', 'invoices', 'tax', 'payments', 'ageing'], fr: ['devis', 'factures', 'TVA', 'paiements', 'échéances'] },
};

export function build(lang) {
  const A = app(meta, lang), { t, k, h } = A, { fld, combo } = h;
  const T = { cus: t('Customers', 'Clients'), pro: t('Products', 'Produits'), quo: t('Quotes', 'Devis'), inv: t('Invoices', 'Factures'), lin: t('QuoteLines', 'LignesDevis'), il: t('InvoiceLines', 'LignesFacture'), pay: t('Payments', 'Paiements') };
  const F = { cid: t('CustomerID', 'ClientID'), cus: t('Customer', 'Client'), contact: t('Contact', 'Contact'), email: t('Email', 'Courriel'), phone: t('Phone', 'Téléphone'), city: t('City', 'Ville'),
    addr: t('Address', 'Adresse'), postal: t('ZipCode', 'CodePostal'), state: t('State', 'Département'), cline: t('CityLine', 'LigneVille'), ilid: t('InvoiceLineID', 'LigneFactureID'),
    pid: t('ProductID', 'ProduitID'), pro: t('Product', 'Produit'), price: t('UnitPrice', 'PrixUnitaire'), rate: t('TaxRate', 'TauxTaxe'),
    qid: t('QuoteID', 'DevisID'), qdate: t('QuoteDate', 'DateDevis'), status: t('Status', 'Statut'), notes: t('Notes', 'Remarques'),
    lid: t('LineID', 'LigneID'), qty: t('Quantity', 'Quantité'),
    iid: t('InvoiceID', 'FactureID'), idate: t('InvoiceDate', 'DateFacture'), due: t('DueDate', 'Échéance'),
    yid: t('PaymentID', 'PaiementID'), ydate: t('PaymentDate', 'DatePaiement'), amount: t('Amount', 'Montant'), method: t('Method', 'Mode'),
    net: t('NetTotal', 'TotalHT'), tax: t('TaxTotal', 'TotalTaxe'), gross: t('GrossTotal', 'TotalTTC'), paid: t('PaidTotal', 'TotalPayé'), bal: t('Balance', 'Solde'), late: t('DaysLate', 'JoursRetard'), dover: t('DaysOverdue', 'JoursEnRetard'),
    label: t('Label', 'Libellé'), inum: t('InvoiceNo', 'NoFacture'), title: t('InvoiceTitle', 'TitreFacture'), bucket: t('AgeBucket', 'Tranche'), n: t('Count', 'Nombre'), lnet: t('LineNet', 'LigneHT'), ltax: t('LineTax', 'LigneTaxe'), lgross: t('LineGross', 'LigneTTC') };
  const ST = { draft: t('Draft', 'Brouillon'), sent: t('Sent', 'Envoyé'), acc: t('Accepted', 'Accepté'), dec: t('Declined', 'Refusé'), inv: t('Invoiced', 'Facturé') };
  const METHOD = [t('Transfer', 'Virement'), t('Card', 'Carte'), t('Check', 'Chèque')];
  const BK = [t('1 - Not due', '1 - Non échue'), t('2 - 1 to 30 days', '2 - 1 à 30 jours'), t('3 - 31 to 60 days', '3 - 31 à 60 jours'), t('4 - Over 60 days', '4 - Plus de 60 jours')];
  const Q = { lam: t('qryLineAmounts', 'qryMontantsLignes'), qt: t('qryQuoteTotals', 'qryTotauxDevis'), qi: t('qryQuoteInfo', 'qryInfoDevis'), pp: t('qryPaidPerInvoice', 'qryPayéParFacture'), ib: t('qryInvoiceBase', 'qryBaseFactures'), ii: t('qryInvoiceInfo', 'qryInfoFactures'),
    ila: t('qryInvoiceLineAmounts', 'qryMontantsLignesFacture'), it: t('qryInvoiceTotals', 'qryTotauxFactures'), mkl: t('qryCopyQuoteLines', 'qryCopierLignesDevis'), mku: t('qryMarkQuotesInvoiced', 'qryMarquerDevisFacturés'),
    unp: t('qryUnpaidInvoices', 'qryFacturesImpayées'), age: t('qryAgeing', 'qryÉchéancier'), top: t('qryTopUnpaid', 'qryPlusGrosImpayés'), il: t('qryInvoiceLines', 'qryLignesFactures'), mk: t('qryInvoiceAcceptedQuotes', 'qryFacturerDevisAcceptés'), open: t('qryQuotesToChase', 'qryDevisÀRelancer') };
  const G = { start: t('Start', 'Accueil'), entry: t('Data entry', 'Saisie'), lists: t('Lists', 'Listes'), reports: t('Reports and charts', 'États et graphiques'), q: t('Queries', 'Requêtes'), data: t('Data', 'Données') };
  A.order(G.start, G.entry, G.lists, G.reports, G.q, G.data, A.hidden);
  const FORM = { cus: t('frmCustomer', 'frmClient'), quo: t('frmQuote', 'frmDevis'), inv: t('frmInvoice', 'frmFacture'), pay: t('frmPayment', 'frmPaiement'), pro: t('frmProduct', 'frmProduit'),
    subIL: t('sfrmInvoiceLines', 'sfrmLignesFacture'), cl: t('lstCustomers', 'lstClients'), ql: t('lstQuotes', 'lstDevis'), il: t('lstInvoices', 'lstFactures'), ul: t('lstUnpaid', 'lstImpayées'), pl: t('lstProducts', 'lstProduits'),
    charts: t('frmBillingCharts', 'frmGraphiquesFacturation'), subL: t('sfrmQuoteLines', 'sfrmLignesDevis'), subP: t('sfrmInvoicePayments', 'sfrmPaiementsFacture'), home: t('frmBillingHome', 'frmAccueilFacturation') };
  const RPT = { inv: t('rptInvoice', 'rptFacture'), unp: t('rptUnpaidAgeing', 'rptImpayésÉchéancier'), quo: t('rptQuotesByCustomer', 'rptDevisParClient') };
  const MCR = t('mcrInvoiceAccepted', 'mcrFacturerAcceptés');

  // --- Data ---
  const r = rng(1901), td = today();
  const adj = [t('Hartwell', 'Les Quatre'), t('Bright', 'Belle'), t('Oak Street', 'Rue du Chêne'), t('Harbor', 'Le Port'), t('Summit', 'Sommet'), t('Maple', 'Érable'), t('Blue Door', 'Porte Bleue'), t('Copper', 'Cuivre'), t('Willow', 'Saule'), t('Riverside', 'Bords de Loire')];
  const kind = [t('Bakery', 'Boulangerie'), t('Studio', 'Atelier'), t('Garage', 'Garage'), t('Clinic', 'Cabinet'), t('Hardware', 'Quincaillerie'), t('Cafe', 'Café'), t('Print Shop', 'Imprimerie'), t('Florist', 'Fleuriste'), t('Cycles', 'Cycles'), t('Dental', 'Dentaire')];
  const ppl = people(r, lang, 30), used = new Set(), customers = [];
  for (let i = 0; i < 30; i++) {
    let nm; do { nm = lang === 'fr' ? `${r.pick(kind)} ${r.pick(adj)}` : `${r.pick(adj)} ${r.pick(kind)}`; } while (used.has(nm)); used.add(nm);
    customers.push({ [F.cus]: nm, [F.contact]: `${ppl[i].first} ${ppl[i].last}`, [F.email]: ppl[i].email, [F.phone]: ppl[i].phone, [F.addr]: ppl[i].street, [F.postal]: ppl[i].postal, [F.city]: ppl[i].city, [F.state]: ppl[i].state });
  }
  const prods = [[t('Website design', 'Conception de site web'), 1800, 0.2], [t('Logo design', 'Création de logo'), 650, 0.2], [t('Monthly hosting', 'Hébergement mensuel'), 29, 0.2], [t('Photo shoot (half day)', 'Séance photo (demi-journée)'), 380, 0.2], [t('Copywriting, per page', 'Rédaction, par page'), 90, 0.2], [t('Training day', 'Journée de formation'), 720, 0.2],
    [t('Consulting hour', 'Heure de conseil'), 85, 0.2], [t('Support contract, month', 'Contrat de support, mois'), 120, 0.2], [t('Poster print A2', 'Affiche A2 imprimée'), 24, 0.1], [t('Flyers (500)', 'Flyers (500)'), 68, 0.1], [t('Business cards (250)', 'Cartes de visite (250)'), 42, 0.1], [t('Brochure design', 'Création de brochure'), 520, 0.2],
    [t('Social media pack', 'Pack réseaux sociaux'), 340, 0.2], [t('Video editing hour', 'Heure de montage vidéo'), 70, 0.2], [t('Domain name, year', 'Nom de domaine, an'), 14, 0.2], [t('SEO audit', 'Audit SEO'), 450, 0.2], [t('Newsletter template', 'Modèle de lettre d\'information'), 210, 0.2], [t('Packaging sleeve', 'Étui d\'emballage'), 1.2, 0.055],
    [t('Gift voucher', 'Bon cadeau'), 50, 0.055], [t('Delivery', 'Livraison'), 15, 0.1], [t('Onsite visit', 'Déplacement sur site'), 60, 0.2], [t('Data backup plan', 'Plan de sauvegarde'), 95, 0.2], [t('Stock photos pack', 'Pack de photos'), 55, 0.2], [t('Maintenance visit', 'Visite de maintenance'), 140, 0.2]];
  // US sales tax in the English base (a few services are taxed less or not at all), French VAT in the French one: 20 %, 10 %, 5.5 %
  const RATES = lang === 'fr' ? [0.2, 0.1, 0.055] : [0.0825, 0.05, 0], rate = (x) => RATES[x === 0.2 ? 0 : x === 0.1 ? 1 : 2];
  prods.forEach((p) => { p[2] = rate(p[2]); });
  const products = prods.map((p) => ({ [F.pro]: p[0], [F.price]: p[1], [F.rate]: p[2] }));
  const quotes = [], lines = [], invoices = [], invLines = [], payments = [], grossOf = {}, quoteLines = {};
  for (let qi = 0; qi < 90; qi++) {
    const off = -400 + Math.floor(qi * 397 / 90), age = -off, cus = r.between(1, 30);
    let st;
    if (age > 120) st = r.pick([ST.inv, ST.inv, ST.inv, ST.inv, ST.inv, ST.inv, ST.inv, ST.dec, ST.dec, ST.sent]);
    else if (age > 30) st = r.pick([ST.inv, ST.inv, ST.inv, ST.inv, ST.dec, ST.sent, ST.sent, ST.acc]);
    else st = r.pick([ST.draft, ST.draft, ST.sent, ST.sent, ST.sent, ST.dec, ST.acc]);
    if (st === ST.inv && age < 12) st = ST.sent;
    quotes.push({ [F.cid]: cus, [F.qdate]: dayOffset(off), [F.status]: st, [F.notes]: r.chance(0.2) ? t('Valid for 30 days.', 'Valable 30 jours.') : null });
    let gross = 0;
    const picked = new Set();   // a product appears once per quote
    for (let l = r.between(2, 5); l > 0; l--) {
      let pi; do { pi = r.between(1, prods.length); } while (picked.has(pi)); picked.add(pi);
      const p = prods[pi - 1], qty = p[1] < 5 ? r.between(50, 400) : p[1] < 100 ? r.between(1, 10) : r.between(1, 4);
      lines.push({ [F.qid]: qi + 1, [F.pid]: pi, [F.qty]: qty, [F.price]: p[1], [F.rate]: p[2] }); gross += qty * p[1] * (1 + p[2]);
    }
    grossOf[qi + 1] = gross; quoteLines[qi + 1] = lines.filter((x) => x[F.qid] === qi + 1);
    if (st === ST.inv) {
      const iOff = off + 6, n = invoices.length + 1, iAge = -iOff;
      invoices.push({ [F.qid]: qi + 1, [F.cid]: cus, [F.idate]: dayOffset(iOff), [F.due]: dayOffset(iOff + 30) });
      quoteLines[qi + 1].forEach((x) => invLines.push({ [F.iid]: n, [F.pid]: x[F.pid], [F.qty]: x[F.qty], [F.price]: x[F.price], [F.rate]: x[F.rate] }));   // the invoice keeps its own copy of the lines
      const u = r.rnd(1000) / 1000, full = iAge > 90 ? 0.92 : 0.5, part = full + 0.1;
      const pay = (amount, d) => { if (iOff + d < 0) payments.push({ [F.iid]: n, [F.ydate]: dayOffset(iOff + d), [F.amount]: amount, [F.method]: r.pick(METHOD) }); };
      if (u < full) pay(Math.round(gross * 100) / 100, r.between(5, 40));
      else if (u < part) pay(Math.round(gross * (0.4 + r.rnd(30) / 100) * 100) / 100, r.between(10, 30));
    }
  }

  A.table(G.data, T.cus, t('Customers with a contact.', 'Clients avec un contact.'), [auto(F.cid), text(F.cus, 60, { required: true, indexed: 'yesNoDuplicates' }), text(F.contact, 60), text(F.email, 80), text(F.phone, 30), text(F.addr, 80), text(F.postal, 12), text(F.city, 40), text(F.state, 40)], customers);
  A.table(G.data, T.pro, t('Products and services with their price and tax rate.', 'Produits et services avec leur prix et leur taux de taxe.'), [auto(F.pid), text(F.pro, 60, { required: true }), money(F.price, { required: true, format: 'Currency' }), dbl(F.rate, { required: true, format: 'Percent' })], products);
  A.table(G.data, T.quo, t('Quotes: customer, date and status.', 'Devis : client, date et statut.'), [auto(F.qid), fk(F.cid), date(F.qdate, { required: true, indexed: 'yesDuplicates' }), text(F.status, 20, { indexed: 'yesDuplicates' }), memo(F.notes)], quotes);
  A.table(G.data, T.lin, t('Lines of every quote: product, quantity, price and tax rate.', 'Lignes de chaque devis : produit, quantité, prix et taux de taxe.'), [auto(F.lid), fk(F.qid), fk(F.pid), int(F.qty, { required: true, validationRule: '>0', validationText: t('The quantity must be above zero.', 'La quantité doit être supérieure à zéro.') }), money(F.price, { required: true, format: 'Currency' }), dbl(F.rate, { required: true, format: 'Percent' })], lines);
  A.table(G.data, T.inv, t('Invoices, one per quote.', 'Factures, une par devis.'), [auto(F.iid), fk(F.qid, { indexed: 'yesNoDuplicates' }), fk(F.cid), date(F.idate, { required: true, indexed: 'yesDuplicates' }), date(F.due, { required: true })], invoices);
  A.table(G.data, T.il, t('The lines of each invoice: a copy of the quote lines made when the invoice is created.', 'Les lignes de chaque facture : une copie des lignes du devis faite à la création de la facture.'), [auto(F.ilid), fk(F.iid), fk(F.pid), int(F.qty, { required: true, validationRule: '>0', validationText: t('The quantity must be above zero.', 'La quantité doit être supérieure à zéro.') }), money(F.price, { required: true, format: 'Currency' }), dbl(F.rate, { required: true, format: 'Percent' })], invLines);
  A.table(G.data, T.pay, t('Payments received.', 'Paiements reçus.'), [auto(F.yid), fk(F.iid), date(F.ydate, { required: true }), money(F.amount, { required: true, format: 'Currency', validationRule: '>0', validationText: t('The amount must be above zero.', 'Le montant doit être supérieur à zéro.') }), text(F.method, 20)], payments);
  A.rel(T.cus, F.cid, T.quo, F.cid, 'CustomersQuotes'); A.rel(T.cus, F.cid, T.inv, F.cid, 'CustomersInvoices'); A.rel(T.pro, F.pid, T.lin, F.pid, 'ProductsLines');
  A.rel(T.quo, F.qid, T.lin, F.qid, 'QuotesLines', { cascadeDelete: true }); A.rel(T.quo, F.qid, T.inv, F.qid, 'QuotesInvoices'); A.rel(T.inv, F.iid, T.pay, F.iid, 'InvoicesPayments', { cascadeDelete: true });
  A.rel(T.inv, F.iid, T.il, F.iid, 'InvoicesLines', { cascadeDelete: true }); A.rel(T.pro, F.pid, T.il, F.pid, 'ProductsInvoiceLines');

  // --- Queries ---
  const b = (x) => `[${x}]`;
  A.query(G.q, Q.lam, t('Every line with its net, tax and total.', 'Chaque ligne avec son HT, sa taxe et son TTC.'), `SELECT [${T.lin}].[${F.lid}], [${T.lin}].[${F.qid}], [${T.pro}].[${F.pro}], [${T.lin}].[${F.qty}], [${T.lin}].[${F.price}], [${T.lin}].[${F.rate}], [${T.lin}].[${F.qty}] * [${T.lin}].[${F.price}] AS [${F.lnet}], [${T.lin}].[${F.qty}] * [${T.lin}].[${F.price}] * [${T.lin}].[${F.rate}] AS [${F.ltax}], [${T.lin}].[${F.qty}] * [${T.lin}].[${F.price}] * (1 + [${T.lin}].[${F.rate}]) AS [${F.lgross}] FROM [${T.pro}] INNER JOIN [${T.lin}] ON [${T.pro}].[${F.pid}] = [${T.lin}].[${F.pid}]`);
  A.query(G.q, Q.ila, t('Every invoice line with its net, tax and total.', 'Chaque ligne de facture avec son HT, sa taxe et son TTC.'), `SELECT [${T.il}].[${F.iid}], [${T.pro}].[${F.pro}], [${T.il}].[${F.qty}], [${T.il}].[${F.price}], [${T.il}].[${F.rate}], [${T.il}].[${F.qty}] * [${T.il}].[${F.price}] AS [${F.lnet}], [${T.il}].[${F.qty}] * [${T.il}].[${F.price}] * [${T.il}].[${F.rate}] AS [${F.ltax}], [${T.il}].[${F.qty}] * [${T.il}].[${F.price}] * (1 + [${T.il}].[${F.rate}]) AS [${F.lgross}] FROM [${T.pro}] INNER JOIN [${T.il}] ON [${T.pro}].[${F.pid}] = [${T.il}].[${F.pid}]`);
  A.query(G.q, Q.it, t('Net, tax and total of each invoice.', 'HT, taxe et TTC de chaque facture.'), `SELECT [${F.iid}], Sum([${F.lnet}]) AS [${F.net}], Sum([${F.ltax}]) AS [${F.tax}], Sum([${F.lgross}]) AS [${F.gross}] FROM [${Q.ila}] GROUP BY [${F.iid}]`);
  A.query(G.q, Q.qt, t('Net, tax and total of each quote.', 'HT, taxe et TTC de chaque devis.'), `SELECT [${F.qid}], Sum([${F.lnet}]) AS [${F.net}], Sum([${F.ltax}]) AS [${F.tax}], Sum([${F.lgross}]) AS [${F.gross}] FROM [${Q.lam}] GROUP BY [${F.qid}]`);
  A.query(G.q, Q.qi, t('Quotes with customer and totals.', 'Devis avec client et totaux.'), `SELECT [${T.quo}].[${F.qid}], [${T.cus}].[${F.cus}], [${T.quo}].[${F.qdate}], [${T.quo}].[${F.status}], [${Q.qt}].[${F.net}], [${Q.qt}].[${F.tax}], [${Q.qt}].[${F.gross}] FROM ([${T.cus}] INNER JOIN [${T.quo}] ON [${T.cus}].[${F.cid}] = [${T.quo}].[${F.cid}]) INNER JOIN [${Q.qt}] ON [${T.quo}].[${F.qid}] = [${Q.qt}].[${F.qid}]`);
  A.query(G.q, Q.pp, t('Total paid on each invoice.', 'Total payé sur chaque facture.'), `SELECT [${F.iid}], Sum([${F.amount}]) AS [${F.paid}] FROM [${T.pay}] GROUP BY [${F.iid}]`);
  A.query(G.q, Q.ib, t('Invoices with customer and totals.', 'Factures avec client et totaux.'), `SELECT [${T.inv}].[${F.iid}], "INV-" & Format([${T.inv}].[${F.iid}], "0000") AS [${F.inum}], [${T.cus}].[${F.cus}], [${T.cus}].[${F.addr}], ${t(`[${T.cus}].[${F.city}] & ", " & [${T.cus}].[${F.state}] & " " & [${T.cus}].[${F.postal}]`, `[${T.cus}].[${F.postal}] & " " & [${T.cus}].[${F.city}]`)} AS [${F.cline}], [${T.inv}].[${F.idate}], [${T.inv}].[${F.due}], [${Q.it}].[${F.net}], [${Q.it}].[${F.tax}], [${Q.it}].[${F.gross}] FROM ([${T.cus}] INNER JOIN [${T.inv}] ON [${T.cus}].[${F.cid}] = [${T.inv}].[${F.cid}]) INNER JOIN [${Q.it}] ON [${T.inv}].[${F.iid}] = [${Q.it}].[${F.iid}]`);
  A.query(G.q, Q.ii, t('Invoices with what was paid, the balance and the days late.', 'Factures avec le payé, le solde et les jours de retard.'), `SELECT [${Q.ib}].[${F.iid}], [${Q.ib}].[${F.inum}], [${Q.ib}].[${F.cus}], [${Q.ib}].[${F.idate}], [${Q.ib}].[${F.due}], [${Q.ib}].[${F.net}], [${Q.ib}].[${F.tax}], [${Q.ib}].[${F.gross}], Nz([${Q.pp}].[${F.paid}], 0) AS [${F.paid}], [${Q.ib}].[${F.gross}] - Nz([${Q.pp}].[${F.paid}], 0) AS [${F.bal}], DateDiff("d", [${Q.ib}].[${F.due}], Date()) AS [${F.late}] FROM [${Q.ib}] LEFT JOIN [${Q.pp}] ON [${Q.ib}].[${F.iid}] = [${Q.pp}].[${F.iid}]`);
  A.query(G.q, Q.unp, t('Unpaid invoices with their ageing band.', 'Factures impayées avec leur tranche d\'échéance.'), `SELECT [${F.iid}], [${F.inum}], [${F.cus}], [${F.due}], [${F.gross}], [${F.bal}], [${F.late}], IIf([${F.late}] > 0, [${F.late}], 0) AS [${F.dover}], IIf([${F.late}] <= 0, "${BK[0]}", IIf([${F.late}] <= 30, "${BK[1]}", IIf([${F.late}] <= 60, "${BK[2]}", "${BK[3]}"))) AS [${F.bucket}] FROM [${Q.ii}] WHERE [${F.bal}] > 0.5 ORDER BY [${F.due}]`);
  A.query(G.q, Q.age, t('Unpaid balance per ageing band.', 'Solde impayé par tranche d\'échéance.'), `SELECT [${F.bucket}], Count([${F.iid}]) AS [${F.n}], Sum([${F.bal}]) AS [${F.bal}] FROM [${Q.unp}] GROUP BY [${F.bucket}] ORDER BY [${F.bucket}]`);
  A.query(G.q, Q.top, t('The three biggest unpaid balances.', 'Les trois plus gros soldes impayés.'), `SELECT TOP 3 [${F.inum}] & " · " & [${F.cus}] AS [${F.label}], ${t(`Format([${F.bal}], "$#,##0.00")`, `Format([${F.bal}], "#,##0.00") & " €"`)} AS [${t('Display', 'Affichage')}] FROM [${Q.unp}] ORDER BY [${F.bal}] DESC`);
  A.query(G.q, Q.open, t('Quotes sent and still waiting for an answer.', 'Devis envoyés qui attendent une réponse.'), `SELECT [${F.qid}], [${F.cus}], [${F.qdate}], [${F.gross}] FROM [${Q.qi}] WHERE [${F.status}] = "${ST.sent}" ORDER BY [${F.qdate}]`);
  A.query(G.q, Q.il, t('Invoice lines for the invoice report.', 'Lignes de facture pour l\'état facture.'), `SELECT [${Q.ib}].[${F.iid}], [${Q.ib}].[${F.inum}] & " · " & [${Q.ib}].[${F.cus}] AS [${F.title}], [${Q.ib}].[${F.addr}], [${Q.ib}].[${F.cline}], [${Q.ib}].[${F.due}], [${Q.ila}].[${F.pro}], [${Q.ila}].[${F.qty}], [${Q.ila}].[${F.price}], [${Q.ila}].[${F.rate}], [${Q.ila}].[${F.lnet}], [${Q.ila}].[${F.ltax}], [${Q.ila}].[${F.lgross}] FROM [${Q.ib}] INNER JOIN [${Q.ila}] ON [${Q.ib}].[${F.iid}] = [${Q.ila}].[${F.iid}]`);
  A.direct(G.q, Q.mk, t('Append query: makes an invoice (due in 30 days) for every accepted quote that has none.', 'Requête ajout : crée une facture (échéance à 30 jours) pour chaque devis accepté qui n\'en a pas.'), `INSERT INTO [${T.inv}] ([${F.qid}], [${F.cid}], [${F.idate}], [${F.due}]) SELECT [${T.quo}].[${F.qid}], [${T.quo}].[${F.cid}], Date(), Date() + 30 FROM [${T.quo}] LEFT JOIN [${T.inv}] ON [${T.quo}].[${F.qid}] = [${T.inv}].[${F.qid}] WHERE [${T.quo}].[${F.status}] = "${ST.acc}" AND [${T.inv}].[${F.iid}] IS NULL`);
  A.direct(G.q, Q.mkl, t('Append query: copies the lines of every accepted quote onto its new invoice.', 'Requête ajout : copie les lignes de chaque devis accepté sur sa nouvelle facture.'), `INSERT INTO [${T.il}] ([${F.iid}], [${F.pid}], [${F.qty}], [${F.price}], [${F.rate}]) SELECT [${T.inv}].[${F.iid}], [${T.lin}].[${F.pid}], [${T.lin}].[${F.qty}], [${T.lin}].[${F.price}], [${T.lin}].[${F.rate}] FROM ([${T.quo}] INNER JOIN [${T.inv}] ON [${T.quo}].[${F.qid}] = [${T.inv}].[${F.qid}]) INNER JOIN [${T.lin}] ON [${T.quo}].[${F.qid}] = [${T.lin}].[${F.qid}] WHERE [${T.quo}].[${F.status}] = "${ST.acc}"`);
  A.direct(G.q, Q.mku, t('Update query: marks the accepted quotes as invoiced.', 'Requête mise à jour : marque les devis acceptés comme facturés.'), `UPDATE [${T.quo}] SET [${F.status}] = "${ST.inv}" WHERE [${F.status}] = "${ST.acc}"`);
  A.macro(G.data, MCR, t('Invoices the accepted quotes: creates the invoices, copies the quote lines onto them, then marks the quotes as invoiced.', 'Facture les devis acceptés : crée les factures, y copie les lignes du devis, puis marque les devis comme facturés.'), [act('OpenQuery', { QueryName: Q.mk }), act('OpenQuery', { QueryName: Q.mkl }), act('OpenQuery', { QueryName: Q.mku })]);

  // --- Forms ---
  for (const [name, tbl, desc] of [[FORM.subL, T.lin, t('Lines of a quote (subform).', 'Lignes d\'un devis (sous-formulaire).')], [FORM.subIL, T.il, t('Lines of an invoice (subform).', 'Lignes d\'une facture (sous-formulaire).')]]) {
    const op = listForm(k, name, desc, table(tbl), [[t('Product', 'Produit'), F.pid, 6.4], [t('Qty', 'Qté'), F.qty, 1.8, A.right], [t('Unit price', 'Prix unitaire'), F.price, 3, A.money], [t('Tax', 'Taxe'), F.rate, 2, { Format: 'percent', TextAlign: 'right' }]]);
    const cell = op.doc.sections.find((x) => x.kind === 'detail').controls[0]; cell.kind = 'comboBox';   // the cell shows the product name, not the id
    Object.assign(cell.props, { RowSourceType: 'tableQuery', RowSource: `SELECT [${F.pid}], [${F.pro}] FROM [${T.pro}] ORDER BY [${F.pro}]`, ColumnCount: 2, ColumnWidths: '0;4400', BoundColumn: 1, LimitToList: true });
    A.form(A.hidden, op);
  }
  A.subForm(A.hidden, FORM.subP, t('Payments of an invoice (subform).', 'Paiements d\'une facture (sous-formulaire).'), table(T.pay), [[t('Date', 'Date'), F.ydate, 3, { Format: 'shortDate' }], [t('Method', 'Mode'), F.method, 3.4, {}], [t('Amount', 'Montant'), F.amount, 3, A.money]]);
  // a read-only total read from a totals query for the record on screen
  const tot = (query, field, key, cap, w = 4.4) => fld(`=IIf(IsNull([${key}]), 0, Nz(DLookUp("${field}", "${query}", "${key} = " & [${key}]), 0))`, cap, w, { name: `txt${field}${query.length}`, props: { ...A.money, Locked: true, TabStop: false } });
  const AL = k.S.alert, WN = k.S.warn, OK = k.S.ok;
  const cusCombo = () => combo(F.cid, t('Customer', 'Client'), 9, `SELECT [${F.cid}], [${F.cus}] FROM [${T.cus}] ORDER BY [${F.cus}]`, '0;6200');
  A.card(G.entry, FORM.quo, t('One quote with its lines', 'Un devis avec ses lignes'), table(T.quo), t('Quote', 'Devis'), t('Customer, status and the lines to bill', 'Client, statut et lignes à facturer'),
    [cusCombo(), fld(F.qdate, t('Date', 'Date'), 4.2, { props: A.date }), fld(F.status, t('Status', 'Statut'), 4, { kind: 'comboBox', props: { RowSourceType: 'valueList', RowSource: Object.values(ST).join(';'), ColumnCount: 1 } }), fld(F.notes, t('Notes', 'Remarques'), 14), tot(Q.qt, F.net, F.qid, t('Net', 'Total HT')), tot(Q.qt, F.tax, F.qid, t('Tax', 'Taxe')), tot(Q.qt, F.gross, F.qid, t('Total', 'Total TTC'))],
    A.withSub(t('LINES', 'LIGNES'), FORM.subL, F.qid, 4.4));
  A.card(G.entry, FORM.inv, t('One invoice with its payments', 'Une facture avec ses paiements'), table(T.inv), t('Invoice', 'Facture'), t('Dates and the payments received', 'Dates et paiements reçus'),
    [combo(F.qid, t('Quote', 'Devis'), 8, `SELECT [${F.qid}], "#" & [${F.qid}] & " · " & [${F.cus}] AS [${F.label}] FROM [${Q.qi}] ORDER BY [${F.qid}] DESC`, '0;6000'), cusCombo(), fld(F.idate, t('Invoice date', 'Date de facture'), 4.2, { props: A.date }), fld(F.due, t('Due date', 'Échéance'), 4.2, { props: A.date }),
      tot(Q.ii, F.gross, F.iid, t('Total', 'Total TTC'), 4), tot(Q.ii, F.paid, F.iid, t('Paid', 'Payé'), 4), tot(Q.ii, F.bal, F.iid, t('Balance', 'Solde'), 4)],
    (y) => { const a = A.withSub(t('LINES', 'LIGNES'), FORM.subIL, F.iid, 3.4, 'subLines')(y), b = A.withSub(t('PAYMENTS', 'PAIEMENTS'), FORM.subP, F.iid, 3, 'subMain')(y + a.height); return { height: a.height + b.height, controls: [...a.controls, ...b.controls] }; });
  A.card(G.entry, FORM.pay, t('One payment', 'Un paiement'), table(T.pay), t('Payment', 'Paiement'), t('Record money received on an invoice', 'Notez l\'argent reçu sur une facture'),
    [combo(F.iid, t('Invoice', 'Facture'), 7, `SELECT [${F.iid}], [${F.inum}] & " · " & [${F.cus}] AS [${F.label}] FROM [${Q.ib}] ORDER BY [${F.iid}] DESC`, '0;5000'), fld(F.ydate, t('Date', 'Date'), 4.2, { props: A.date }), fld(F.amount, t('Amount', 'Montant'), 3.6, { props: A.money }), fld(F.method, t('Method', 'Mode'), 5, { kind: 'comboBox', props: { RowSourceType: 'valueList', RowSource: METHOD.join(';'), ColumnCount: 1 } })]);
  A.card(G.entry, FORM.cus, t('One customer', 'Un client'), table(T.cus), t('Customer', 'Client'), t('Who you bill', 'Qui vous facturez'),
    [fld(F.cus, t('Customer', 'Client'), 9), fld(F.contact, t('Contact', 'Contact'), 7), fld(F.email, t('Email', 'Courriel'), 8), fld(F.phone, t('Phone', 'Téléphone'), 5), fld(F.addr, t('Address', 'Adresse'), 9), fld(F.city, t('City', 'Ville'), 5), fld(F.state, t('State', 'Département'), 4), fld(F.postal, t('ZIP code', 'Code postal'), 3)]);
  A.card(G.entry, FORM.pro, t('One product', 'Un produit'), table(T.pro), t('Product', 'Produit'), t('Price and tax rate', 'Prix et taux de taxe'),
    [fld(F.pro, t('Product', 'Produit'), 10), fld(F.price, t('Unit price', 'Prix unitaire'), 3.6, { props: A.money }), fld(F.rate, t('Tax rate', 'Taux de taxe'), 3, { props: { Format: 'percent' } })]);
  A.list(G.lists, FORM.ql, t('Quotes with their totals', 'Devis avec leurs totaux'), query(Q.qi), t('Quotes', 'Devis'), t('Newest first', 'Les plus récents d\'abord'),
    [[t('No.', 'N°'), F.qid, 1.6, A.right], [t('Customer', 'Client'), F.cus, 5, { FontWeight: 'bold' }], [t('Date', 'Date'), F.qdate, 2.6, { Format: 'shortDate' }], [t('Status', 'Statut'), F.status, 2.6, { FormatConditions: A.fc({ op: 'expression', a: `[${F.status}] = "${ST.acc}"`, fore: OK.fore, back: OK.back, bold: true }, { op: 'expression', a: `[${F.status}] = "${ST.dec}"`, fore: AL.fore, back: AL.back }) }], [t('Net', 'HT'), F.net, 2.6, A.money], [t('Total', 'TTC'), F.gross, 2.8, A.money]],
    { props: { OrderBy: `${F.qdate} DESC` }, totals: [[t('Total incl. tax', 'Total TTC'), `=Sum([${F.gross}])`, 1.2, 4, A.money]] });
  A.list(G.lists, FORM.il, t('Invoices with what is left to pay', 'Factures avec le reste à payer'), query(Q.ii), t('Invoices', 'Factures'), t('Balance in red when late', 'Solde en rouge si en retard'),
    [[t('Invoice', 'Facture'), F.inum, 2.6, { FontWeight: 'bold' }], [t('Customer', 'Client'), F.cus, 4.4, {}], [t('Due', 'Échéance'), F.due, 2.6, { Format: 'shortDate' }], [t('Total', 'TTC'), F.gross, 2.6, A.money], [t('Paid', 'Payé'), F.paid, 2.6, A.money], [t('Balance', 'Solde'), F.bal, 2.6, { ...A.money, FormatConditions: A.fc({ op: 'expression', a: `[${F.bal}] > 0.5 AND [${F.late}] > 0`, fore: AL.fore, back: AL.back, bold: true }, { op: 'expression', a: `[${F.bal}] <= 0.5`, fore: OK.fore, back: OK.back }) }]],
    { props: { OrderBy: `${F.idate} DESC` }, totals: [[t('Balance due', 'Solde dû'), `=Sum([${F.bal}])`, 1.2, 4, A.money]] });
  A.list(G.lists, FORM.ul, t('Unpaid invoices by ageing band', 'Factures impayées par tranche'), query(Q.unp), t('Unpaid', 'Impayées'), t('Oldest due date first', 'Échéance la plus ancienne d\'abord'),
    [[t('Invoice', 'Facture'), F.inum, 2.6, { FontWeight: 'bold' }], [t('Customer', 'Client'), F.cus, 4.4, {}], [t('Due', 'Échéance'), F.due, 2.6, { Format: 'shortDate' }], [t('Days overdue', 'Jours de retard'), F.dover, 2.6, { ...A.right, FormatConditions: A.fc({ op: 'expression', a: `[${F.dover}] > 60`, fore: AL.fore, back: AL.back, bold: true }, { op: 'expression', a: `[${F.dover}] > 0`, fore: WN.fore, back: WN.back }) }], [t('Balance', 'Solde'), F.bal, 2.8, A.money], [t('Band', 'Tranche'), F.bucket, 3.2, {}]],
    { props: { OrderBy: `${F.due}` }, totals: [[t('Total unpaid', 'Total impayé'), `=Sum([${F.bal}])`, 1.2, 4, A.money]] });
  A.list(G.lists, FORM.cl, t('Customers', 'Clients'), table(T.cus), t('Customers', 'Clients'), t('Contacts', 'Contacts'),
    [[t('Customer', 'Client'), F.cus, 5.2, { FontWeight: 'bold' }], [t('Contact', 'Contact'), F.contact, 3.8, {}], [t('Email', 'Courriel'), F.email, 5.2, {}], [t('City', 'Ville'), F.city, 3, {}]], { props: { OrderBy: F.cus } });
  A.list(G.lists, FORM.pl, t('Products and services', 'Produits et services'), table(T.pro), t('Products', 'Produits'), t('Prices before tax', 'Prix hors taxe'),
    [[t('Product', 'Produit'), F.pro, 8, { FontWeight: 'bold' }], [t('Unit price', 'Prix unitaire'), F.price, 3, A.money], [t('Tax', 'Taxe'), F.rate, 2.4, { Format: 'percent', TextAlign: 'right' }]], { props: { OrderBy: F.pro } });

  // --- Reports and charts ---
  A.reportAdd(G.reports, RPT.inv, t('Every invoice with its lines, tax and total', 'Chaque facture avec ses lignes, sa taxe et son total'), query(Q.il), t('Invoices', 'Factures'),
    [[t('Product', 'Produit'), F.pro, 5.4, {}], [t('Qty', 'Qté'), F.qty, 1.4, A.right], [t('Unit price', 'Prix unitaire'), F.price, 2.4, A.money], [t('Net', 'HT'), F.lnet, 2.6, A.money], [t('Tax', 'Taxe'), F.ltax, 2.4, A.money], [t('Total', 'TTC'), F.lgross, 2.6, A.money]],
    { group: F.title, sum: [3, 4, 5], orderBy: `${F.iid}`, noBold: true, newPage: true, groupH: 2.1, grand: t('All invoices', 'Toutes les factures'),
      groupExtra: [[`=[${F.addr}] & " · " & [${F.cline}]`, 0.3, 1.0, 12, {}], [`="${t('Due', 'Échéance')} " & Format([${F.due}], "${t('mm/dd/yyyy', 'dd/mm/yyyy')}")`, 0.3, 1.5, 8, { FontWeight: 'bold' }]], subtitle: t('Net, tax and total, invoice by invoice', 'HT, taxe et TTC, facture par facture') });
  A.reportAdd(G.reports, RPT.unp, t('Unpaid invoices grouped by ageing band', 'Factures impayées regroupées par tranche'), query(Q.unp), t('Unpaid and ageing', 'Impayés et échéancier'),
    [[t('Invoice', 'Facture'), F.inum, 2.6, {}], [t('Customer', 'Client'), F.cus, 5.4, {}], [t('Due', 'Échéance'), F.due, 2.8, { Format: 'shortDate' }], [t('Days overdue', 'Jours de retard'), F.dover, 2.4, A.right], [t('Balance', 'Solde'), F.bal, 3, A.money]],
    { group: F.bucket, sum: [4], orderBy: `${F.bucket}, ${F.due}`, noBold: true, grand: t('Total unpaid', 'Total impayé'), subtitle: t('Who owes what, and for how long', 'Qui doit quoi, et depuis combien de temps') });
  A.reportAdd(G.reports, RPT.quo, t('Quotes grouped by customer, with totals', 'Devis regroupés par client, avec totaux'), query(Q.qi), t('Quotes by customer', 'Devis par client'),
    [[t('No.', 'N°'), F.qid, 1.6, A.right], [t('Date', 'Date'), F.qdate, 2.8, { Format: 'shortDate' }], [t('Status', 'Statut'), F.status, 3.2, {}], [t('Net', 'HT'), F.net, 3, A.money], [t('Total', 'TTC'), F.gross, 3.2, A.money]],
    { group: F.cus, sum: [3, 4], orderBy: `${F.cus}, ${F.qdate}`, noBold: true, grand: t('All quotes', 'Tous les devis'), subtitle: t('What you proposed to each customer', 'Ce que vous avez proposé à chaque client') });
  A.chartPage(G.reports, FORM.charts, t('Unpaid by ageing band and billing by month', 'Impayés par tranche et facturation par mois'), t('Billing charts', 'Graphiques de facturation'), t('Money owed and money billed', 'Argent dû et argent facturé'), [
    ['chtAge', { type: 'columnClustered', source: query(Q.age), axis: F.bucket, group: 'none', values: [F.bal], title: t('Unpaid balance by ageing band', 'Solde impayé par tranche d\'échéance'), h: 9, series: [A.ser(F.bal, t('Balance', 'Solde'), A.colors[3])] }],
    ['chtMonth', { type: 'columnClustered', source: query(Q.ii), axis: F.idate, group: 'month', values: [F.gross], title: t('Invoiced per month', 'Facturé par mois'), h: 9, series: [A.ser(F.gross, t('Total incl. tax', 'Total TTC'), A.colors[0])] }]]);

  // --- Dashboard ---
  const open = (n) => A.openForm(n), rep = A.openReport;
  A.dashboard(G.start, { name: FORM.home, description: t('Home of quotes and invoices', 'Accueil devis et factures'), appTitle: meta.title[lang],
    sub: `=DCount("${F.iid}","${T.inv}") & " ${t('invoices · ', 'factures · ')}" & DCount("${F.qid}","${T.quo}") & " ${t('quotes · biggest unpaid balances', 'devis · plus gros impayés')}"`,
    nav: [[t('Overview', 'Accueil'), open(FORM.home)], [t('New quote', 'Nouveau devis'), open(FORM.quo)], [t('New invoice', 'Nouvelle facture'), open(FORM.inv)], [t('Record a payment', 'Noter un paiement'), open(FORM.pay)], [t('Quotes', 'Devis'), open(FORM.ql)], [t('Invoices', 'Factures'), open(FORM.il)], [t('Unpaid', 'Impayées'), open(FORM.ul)],
      [t('Customers', 'Clients'), open(FORM.cl)], [t('Invoice report', 'Factures imprimées'), rep(RPT.inv)], [t('Charts', 'Graphiques'), open(FORM.charts)]],
    kpis: [[t('Unpaid', 'Impayé'), `=Format(DSum("${F.bal}","${Q.unp}"),"${t('$#,##0', '#,##0')}")${t('', ' & " €"')}`], [t('Late invoices', 'Factures en retard'), `=DCount("${F.iid}","${Q.unp}","${F.late} > 0")`], [t('Quotes sent', 'Devis envoyés'), `=DCount("${F.qid}","${T.quo}","${F.status} = '${ST.sent}'")`]],
    list: { source: Q.top, name: F.label, qty: t('Display', 'Affichage'), unit: '', qtyWidth: 96 },
    buttons: [[t('+ Invoice accepted quotes', '+ Facturer les devis acceptés'), run(act('RunMacro', { MacroName: MCR }))], [t('Unpaid', 'Impayées'), open(FORM.ul)]], close: [t('Close', 'Fermer'), run(act('CloseDatabase'))] });
  return A.result();
}
