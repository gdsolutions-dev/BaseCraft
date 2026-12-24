// M20 Small business bookkeeping (Guichet): chart of accounts, journals and double-entry lines, with the balance check, trial balance, ledger and VAT summary. English and French from one structure: t(en, fr).
import { CATEGORIES, rng, dayOffset, auto, text, int, money, date, table, query, run, act } from '../lib.mjs';
import { fk } from '../data/helpers.mjs';
import { app } from '../data/batch-m2.mjs';

export const meta = {
  id: 'm20', series: 'template', order: 20, style: 'guichet', icon: 'Calculator',
  category: CATEGORIES.business,
  title: { en: 'Small business bookkeeping', fr: 'Comptabilité de petite entreprise' },
  description: { en: 'Keep double-entry books for a small business: chart of accounts, journals and entries, a check that every entry balances, the trial balance, the general ledger and a monthly sales tax summary.',
    fr: 'Tenez une comptabilité en partie double pour une petite entreprise : plan comptable, journaux et écritures, contrôle de l\'équilibre de chaque écriture, balance, grand livre et récapitulatif mensuel de la TVA.' },
  tags: { en: ['bookkeeping', 'accounting', 'double entry', 'sales tax', 'ledger'], fr: ['comptabilité', 'partie double', 'TVA', 'grand livre', 'balance'] },
};

export function build(lang) {
  const A = app(meta, lang), { t, k, h } = A, { fld, combo } = h;
  const T = { acc: t('Accounts', 'Comptes'), jou: t('Journals', 'Journaux'), ent: t('Entries', 'Écritures') };
  const F = { aid: t('AccountID', 'CompteID'), code: t('AccountCode', 'NumCompte'), name: t('AccountName', 'NomCompte'), type: t('AccountType', 'TypeCompte'),
    jid: t('JournalID', 'JournalID'), jcode: t('JournalCode', 'CodeJournal'), jname: t('JournalName', 'NomJournal'),
    eid: t('LineID', 'LigneID'), piece: t('EntryNo', 'NumÉcriture'), edate: t('EntryDate', 'DateÉcriture'), ref: t('Reference', 'Référence'), label: t('Label', 'Libellé'), debit: t('Debit', 'Débit'), credit: t('Credit', 'Crédit'),
    period: t('Period', 'Période'), dbal: t('DebitBalance', 'SoldeDébiteur'), cbal: t('CreditBalance', 'SoldeCréditeur'), diff: t('Difference', 'Écart'), income: t('Income', 'Produits'), exp: t('Expenses', 'Charges'),
    vc: t('TaxCollected', 'TVACollectée'), vd: t('TaxPaid', 'TVADéductible'), vdue: t('TaxDue', 'TVAÀPayer'), title: t('AccountTitle', 'TitreCompte'), disp: t('Display', 'Affichage'), amt: t('Amount', 'Montant') };
  const TY = { as: t('Asset', 'Actif'), li: t('Liability', 'Passif'), eq: t('Equity', 'Capitaux'), inc: t('Income', 'Produit'), ex: t('Expense', 'Charge') };
  const Q = { info: t('qryEntryInfo', 'qryInfoÉcritures'), unb: t('qryUnbalancedEntries', 'qryÉcrituresDéséquilibrées'), tb: t('qryTrialBalance', 'qryBalance'), pl: t('qryEntryProfitLoss', 'qryRésultatÉcritures'), vat: t('qryTaxSummary', 'qryRécapTVA'),
    exp: t('qryExpensesByAccount', 'qryChargesParCompte'), top: t('qryTopExpenses', 'qryPlusGrosCharges') };
  const G = { start: t('Start', 'Accueil'), entry: t('Data entry', 'Saisie'), lists: t('Lists', 'Listes'), reports: t('Reports and charts', 'États et graphiques'), q: t('Queries', 'Requêtes'), data: t('Data', 'Données') };
  A.order(G.start, G.entry, G.lists, G.reports, G.q, G.data, A.hidden);
  const FORM = { acc: t('frmAccount', 'frmCompte'), jou: t('frmJournal', 'frmJournal'), ent: t('frmEntry', 'frmÉcriture'), al: t('lstAccounts', 'lstComptes'), el: t('lstEntries', 'lstÉcritures'), tl: t('lstTrialBalance', 'lstBalance'), ul: t('lstUnbalanced', 'lstDéséquilibrées'),
    charts: t('frmBooksCharts', 'frmGraphiquesComptables'), subA: t('sfrmAccountEntries', 'sfrmÉcrituresCompte'), subJ: t('sfrmJournalEntries', 'sfrmÉcrituresJournal'), home: t('frmBooksHome', 'frmAccueilCompta') };
  const RPT = { gl: t('rptGeneralLedger', 'rptGrandLivre'), tb: t('rptTrialBalance', 'rptBalanceGénérale'), vat: t('rptTaxSummary', 'rptRécapTVA') };
  const MCR = t('mcrCheckBalance', 'mcrContrôlerÉquilibre');

  // --- Data: a year of a small design studio's books ---
  const r = rng(2001), r2 = (x) => Math.round(x * 100) / 100;
  // [US code, French plan code (PCG), English name, French name, type]
  const accts = [['1000', '512', 'Bank', 'Banque', TY.as], ['1010', '530', 'Cash', 'Caisse', TY.as], ['1100', '411', 'Accounts receivable', 'Clients', TY.as], ['1200', '215', 'Equipment', 'Matériel', TY.as], ['1300', '44566', 'Sales tax paid', 'TVA déductible', TY.as],
    ['2000', '401', 'Accounts payable', 'Fournisseurs', TY.li], ['2100', '44571', 'Sales tax payable', 'TVA collectée', TY.li], ['2200', '164', 'Bank loan', 'Emprunt bancaire', TY.li], ['3000', '101', 'Capital', 'Capital', TY.eq],
    ['4000', '706', 'Service sales', 'Prestations de services', TY.inc], ['4010', '707', 'Goods sales', 'Ventes de marchandises', TY.inc], ['4900', '758', 'Other income', 'Produits divers', TY.inc],
    ['5000', '607', 'Goods purchased', 'Achats de marchandises', TY.ex], ['5100', '613', 'Rent', 'Loyer', TY.ex], ['5110', '606', 'Utilities', 'Eau et énergie', TY.ex], ['5120', '616', 'Insurance', 'Assurances', TY.ex], ['5130', '651', 'Software and subscriptions', 'Logiciels et abonnements', TY.ex],
    ['5140', '626', 'Phone and internet', 'Téléphone et internet', TY.ex], ['5150', '625', 'Travel', 'Déplacements', TY.ex], ['5160', '6064', 'Office supplies', 'Fournitures de bureau', TY.ex], ['5170', '623', 'Marketing', 'Publicité', TY.ex], ['5180', '627', 'Bank fees', 'Frais bancaires', TY.ex], ['5190', '641', 'Salaries', 'Salaires', TY.ex]];
  const cd = (us) => accts.find((a) => a[0] === us)[lang === 'fr' ? 1 : 0];   // the code of an account in this language
  const accounts = accts.map((a) => ({ [F.code]: cd(a[0]), [F.name]: t(a[2], a[3]), [F.type]: a[4] }));
  const id = Object.fromEntries(accts.map((a, i) => [cd(a[0]), i + 1]));
  const journals = [[t('SAL', 'VTE'), t('Sales', 'Ventes')], [t('PUR', 'ACH'), t('Purchases', 'Achats')], [t('BNK', 'BQE'), t('Bank', 'Banque')], [t('CSH', 'CAI'), t('Cash', 'Caisse')], [t('GEN', 'OD'), t('General', 'Opérations diverses')]].map((j) => ({ [F.jcode]: j[0], [F.jname]: j[1] }));
  const SAL = 1, PUR = 2, BNK = 3, CSH = 4, GEN = 5;
  const cust = [t('Harbor Bakery', 'Boulangerie du Port'), t('Maple Dental', 'Cabinet Érable'), t('Elm Street Cycles', 'Cycles de l\'Orme'), t('Blue Door Cafe', 'Café Porte Bleue'), t('Willow Florist', 'Fleuriste du Saule'), t('Copper Garage', 'Garage Cuivre')];
  const supp = { 5110: t('Power and water', 'Eau et électricité'), 5120: t('Insurance premium', 'Prime d\'assurance'), 5130: t('Design software', 'Logiciel de création'), 5140: t('Phone and internet', 'Téléphone et internet'), 5150: t('Train tickets', 'Billets de train'), 5160: t('Paper and ink', 'Papier et encre'), 5170: t('Online ads', 'Publicité en ligne'), 5000: t('Printing stock', 'Stock d\'impression') };
  const TAX = lang === 'fr' ? 0.2 : 0;   // French VAT is charged on every purchase and sale; in the US sales tax is paid on goods only (a cost, not recoverable)
  const ev = [];
  const add = (off, j, lines) => { if (off < 0) ev.push({ off, j, lines }); };
  ev.push({ off: -365, j: GEN, lines: [['1000', 22000, 0, t('Opening: cash in bank', 'Ouverture : trésorerie en banque')], ['1200', 6000, 0, t('Opening: equipment', 'Ouverture : matériel')], ['3000', 0, 20000, t('Opening: capital', 'Ouverture : capital')], ['2200', 0, 8000, t('Opening: bank loan', 'Ouverture : emprunt')]] });
  for (let m = 0; m < 12; m++) {
    const base = -360 + m * 30;
    const buy = (off, code, net, label) => { const vat = r2(net * TAX), gross = r2(net + vat); add(off, PUR, [[code, net, 0, label], ...(vat ? [['1300', vat, 0, t('Sales tax on ', 'TVA sur ') + label]] : []), ['2000', 0, gross, label]]); add(off + r.between(5, 25), BNK, [['2000', gross, 0, t('Payment: ', 'Règlement : ') + label], ['1000', 0, gross, t('Payment: ', 'Règlement : ') + label]]); };
    buy(base + 1, '5100', 1400, t('Studio rent', 'Loyer de l\'atelier'));
    for (let s = r.between(3, 4); s > 0; s--) {
      const off = base + r.between(2, 27), net = r.between(7, 42) * 100, who = r.pick(cust), code = r.chance(0.8) ? '4000' : '4010', vat = r2(net * (lang === 'fr' ? 0.2 : code === '4010' ? 0.0825 : 0)), gross = r2(net + vat), lab = t('Invoice ', 'Facture ') + who;
      add(off, SAL, [['1100', gross, 0, lab], [code, 0, net, lab], ...(vat ? [['2100', 0, vat, t('Sales tax on ', 'TVA sur ') + lab]] : [])]);
      add(off + r.between(12, 40), BNK, [['1000', gross, 0, t('Payment: ', 'Règlement : ') + who], ['1100', 0, gross, t('Payment: ', 'Règlement : ') + who]]);
    }
    const codes = ['5110', '5130', '5140', '5150', '5160', '5170', '5000', '5120'];
    for (let p = 0; p < 4; p++) { const c = r.pick(codes); if (c === '5120' && m % 3 !== 0) continue; buy(base + r.between(2, 27), c, c === '5120' ? 360 : r.between(4, 80) * 10, supp[c]); }
    add(base + 27, BNK, [['5180', 14, 0, t('Account fees', 'Frais de tenue de compte')], ['1000', 0, 14, t('Account fees', 'Frais de tenue de compte')]]);
    add(base + 28, BNK, [['5190', 2400, 0, t('Owner salary', 'Salaire du dirigeant')], ['1000', 0, 2400, t('Owner salary', 'Salaire du dirigeant')]]);
    if (m % 2 === 0) { add(base + 10, CSH, [['1010', 200, 0, t('Cash withdrawal', 'Retrait d\'espèces')], ['1000', 0, 200, t('Cash withdrawal', 'Retrait d\'espèces')]]); add(base + 14, CSH, [['5160', 62, 0, t('Stamps and small supplies', 'Timbres et petites fournitures')], ['1010', 0, 62, t('Stamps and small supplies', 'Timbres et petites fournitures')]]); }
  }
  ev.sort((a, b) => a.off - b.off);
  const cnt = {}, pre = { [SAL]: 'S', [PUR]: 'P', [BNK]: 'B', [CSH]: 'C', [GEN]: 'G' }, entries = [];
  ev.forEach((e, i) => {
    cnt[e.j] = (cnt[e.j] ?? 0) + 1; const ref = `${pre[e.j]}-${String(cnt[e.j]).padStart(4, '0')}`;
    for (const [code, d, c, lab] of e.lines) entries.push({ [F.piece]: i + 1, [F.jid]: e.j, [F.edate]: dayOffset(e.off), [F.ref]: ref, [F.aid]: id[cd(code)], [F.label]: lab, [F.debit]: d, [F.credit]: c });
  });

  A.table(G.data, T.acc, t('The chart of accounts.', 'Le plan comptable.'), [auto(F.aid), text(F.code, 10, { required: true, indexed: 'yesNoDuplicates' }), text(F.name, 60, { required: true }), text(F.type, 20, { indexed: 'yesDuplicates' })], accounts);
  A.table(G.data, T.jou, t('Journals group the entries by kind.', 'Les journaux regroupent les écritures par nature.'), [auto(F.jid), text(F.jcode, 10, { required: true, indexed: 'yesNoDuplicates' }), text(F.jname, 40, { required: true })], journals);
  A.table(G.data, T.ent, t('Every debit and credit line. Lines with the same entry number must balance.', 'Chaque ligne de débit et de crédit. Les lignes d\'un même numéro d\'écriture doivent s\'équilibrer.'),
    [auto(F.eid), int(F.piece, { required: true, indexed: 'yesDuplicates' }), fk(F.jid), date(F.edate, { required: true, indexed: 'yesDuplicates' }), text(F.ref, 20), fk(F.aid), text(F.label, 80), money(F.debit, { format: 'Currency', validationRule: '>=0', validationText: t('The debit cannot be negative.', 'Le débit ne peut pas être négatif.') }), money(F.credit, { format: 'Currency', validationRule: '>=0', validationText: t('The credit cannot be negative.', 'Le crédit ne peut pas être négatif.') })], entries);
  A.rel(T.acc, F.aid, T.ent, F.aid, 'AccountsEntries'); A.rel(T.jou, F.jid, T.ent, F.jid, 'JournalsEntries');

  // --- Queries ---
  const sd = (x) => `Sum([${x}])`;
  A.query(G.q, Q.info, t('Every line with its account, journal and period.', 'Chaque ligne avec son compte, son journal et sa période.'), `SELECT [${T.ent}].[${F.eid}], [${T.ent}].[${F.piece}], [${T.ent}].[${F.edate}], Format([${T.ent}].[${F.edate}], "yyyy-mm") AS [${F.period}], [${T.jou}].[${F.jcode}], [${T.ent}].[${F.ref}], [${T.acc}].[${F.code}], [${T.acc}].[${F.name}], [${T.acc}].[${F.type}], [${T.acc}].[${F.code}] & " " & [${T.acc}].[${F.name}] AS [${F.title}], [${T.ent}].[${F.label}], [${T.ent}].[${F.debit}], [${T.ent}].[${F.credit}] FROM ([${T.acc}] INNER JOIN [${T.ent}] ON [${T.acc}].[${F.aid}] = [${T.ent}].[${F.aid}]) INNER JOIN [${T.jou}] ON [${T.jou}].[${F.jid}] = [${T.ent}].[${F.jid}]`);
  A.query(G.q, Q.unb, t('Balance check: entry numbers whose debits differ from their credits (none when the books are right).', 'Contrôle : numéros d\'écriture dont les débits diffèrent des crédits (aucun quand les comptes sont justes).'), `SELECT [${F.piece}], ${sd(F.debit)} AS [${F.debit}], ${sd(F.credit)} AS [${F.credit}], ${sd(F.debit)} - ${sd(F.credit)} AS [${F.diff}] FROM [${T.ent}] GROUP BY [${F.piece}] HAVING Round(${sd(F.debit)} - ${sd(F.credit)}, 2) <> 0`);
  A.query(G.q, Q.tb, t('Trial balance: totals and balance of every account.', 'Balance : totaux et solde de chaque compte.'), `SELECT [${F.code}], [${F.name}], [${F.type}], ${sd(F.debit)} AS [${F.debit}], ${sd(F.credit)} AS [${F.credit}], IIf(Sum([${F.debit}]) > Sum([${F.credit}]), Sum([${F.debit}]) - Sum([${F.credit}]), 0) AS [${F.dbal}], IIf(Sum([${F.credit}]) > Sum([${F.debit}]), Sum([${F.credit}]) - Sum([${F.debit}]), 0) AS [${F.cbal}] FROM [${Q.info}] GROUP BY [${F.code}], [${F.name}], [${F.type}]`);
  A.query(G.q, Q.pl, t('Income and expenses per line, for the monthly chart.', 'Produits et charges par ligne, pour le graphique mensuel.'), `SELECT [${F.edate}], IIf([${F.type}] = '${TY.inc}', [${F.credit}] - [${F.debit}], 0) AS [${F.income}], IIf([${F.type}] = '${TY.ex}', [${F.debit}] - [${F.credit}], 0) AS [${F.exp}] FROM [${Q.info}]`);
  A.query(G.q, Q.vat, t('Sales tax collected, paid and due, month by month.', 'TVA collectée, TVA déductible et TVA à payer, mois par mois.'), `SELECT [${F.period}], Sum(IIf([${F.code}] = '${cd('2100')}', [${F.credit}] - [${F.debit}], 0)) AS [${F.vc}], Sum(IIf([${F.code}] = '${cd('1300')}', [${F.debit}] - [${F.credit}], 0)) AS [${F.vd}], Sum(IIf([${F.code}] = '${cd('2100')}', [${F.credit}] - [${F.debit}], 0)) - Sum(IIf([${F.code}] = '${cd('1300')}', [${F.debit}] - [${F.credit}], 0)) AS [${F.vdue}] FROM [${Q.info}] WHERE [${F.code}] IN ('${cd('2100')}', '${cd('1300')}') GROUP BY [${F.period}]`);
  A.query(G.q, Q.exp, t('Expenses per account, for the pie chart.', 'Charges par compte, pour le graphique en secteurs.'), `SELECT [${F.name}], Sum([${F.debit}]) - Sum([${F.credit}]) AS [${F.amt}] FROM [${Q.info}] WHERE [${F.type}] = '${TY.ex}' GROUP BY [${F.name}]`);
  A.query(G.q, Q.top, t('The three biggest expense accounts.', 'Les trois plus gros comptes de charges.'), `SELECT TOP 3 [${F.name}] AS [${F.label}], ${t(`Format([${F.amt}], "$#,##0")`, `Format([${F.amt}], "#,##0") & " €"`)} AS [${F.disp}] FROM [${Q.exp}] ORDER BY [${F.amt}] DESC`);
  A.macro(G.data, MCR, t('Opens the balance check: it lists the entries that do not balance.', 'Ouvre le contrôle : il liste les écritures qui ne s\'équilibrent pas.'), [act('OpenQuery', { QueryName: Q.unb })]);

  // --- Forms ---
  A.subForm(A.hidden, FORM.subA, t('Entries of an account (subform).', 'Écritures d\'un compte (sous-formulaire).'), table(T.ent), [[t('Date', 'Date'), F.edate, 2.6, { Format: 'shortDate' }], [t('Entry', 'Écriture'), F.piece, 1.8, A.right], [t('Label', 'Libellé'), F.label, 6.4, {}], [t('Debit', 'Débit'), F.debit, 2.6, A.money], [t('Credit', 'Crédit'), F.credit, 2.6, A.money]]);
  A.subForm(A.hidden, FORM.subJ, t('Entries of a journal (subform).', 'Écritures d\'un journal (sous-formulaire).'), table(T.ent), [[t('Date', 'Date'), F.edate, 2.6, { Format: 'shortDate' }], [t('Ref.', 'Réf.'), F.ref, 2.2, {}], [t('Label', 'Libellé'), F.label, 6, {}], [t('Debit', 'Débit'), F.debit, 2.6, A.money], [t('Credit', 'Crédit'), F.credit, 2.6, A.money]]);
  A.card(G.entry, FORM.acc, t('One account with its entries', 'Un compte avec ses écritures'), table(T.acc), t('Account', 'Compte'), t('Number, name, type and every line posted', 'Numéro, nom, type et chaque ligne passée'),
    [fld(F.code, t('Number', 'Numéro'), 3.6), fld(F.name, t('Name', 'Nom'), 9), fld(F.type, t('Type', 'Type'), 4.4, { kind: 'comboBox', props: { RowSourceType: 'valueList', RowSource: Object.values(TY).join(';'), ColumnCount: 1 } })],
    A.withSub(t('ENTRIES', 'ÉCRITURES'), FORM.subA, F.aid, 4.6));
  A.card(G.entry, FORM.jou, t('One journal with its entries', 'Un journal avec ses écritures'), table(T.jou), t('Journal', 'Journal'), t('Code, name and every line posted', 'Code, nom et chaque ligne passée'),
    [fld(F.jcode, t('Code', 'Code'), 3, {}), fld(F.jname, t('Name', 'Nom'), 9)], A.withSub(t('ENTRIES', 'ÉCRITURES'), FORM.subJ, F.jid, 4.6));
  A.card(G.entry, FORM.ent, t('One debit or credit line', 'Une ligne de débit ou de crédit'), table(T.ent), t('Entry line', 'Ligne d\'écriture'), t('Use the same entry number on every line of an entry', 'Gardez le même numéro d\'écriture sur toutes les lignes'),
    [fld(F.piece, t('Entry no.', 'N° d\'écriture'), 3.6), combo(F.jid, t('Journal', 'Journal'), 5, `SELECT [${F.jid}], [${F.jname}] FROM [${T.jou}] ORDER BY [${F.jid}]`, '0;3400'), fld(F.edate, t('Date', 'Date'), 4.2, { props: A.date }), fld(F.ref, t('Reference', 'Référence'), 3.6),
      combo(F.aid, t('Account', 'Compte'), 9, `SELECT [${F.aid}], [${F.code}] & " " & [${F.name}] AS [${F.title}] FROM [${T.acc}] ORDER BY [${F.code}]`, '0;6600'), fld(F.label, t('Label', 'Libellé'), 14), fld(F.debit, t('Debit', 'Débit'), 3.6, { props: A.money }), fld(F.credit, t('Credit', 'Crédit'), 3.6, { props: A.money })]);
  A.list(G.lists, FORM.al, t('Chart of accounts', 'Plan comptable'), table(T.acc), t('Accounts', 'Comptes'), t('Number, name and type', 'Numéro, nom et type'),
    [[t('Number', 'Numéro'), F.code, 2.6, { FontWeight: 'bold' }], [t('Name', 'Nom'), F.name, 8, {}], [t('Type', 'Type'), F.type, 3.4, {}]], { props: { OrderBy: F.code } });
  A.list(G.lists, FORM.el, t('Entries', 'Écritures'), query(Q.info), t('Entries', 'Écritures'), t('Newest first', 'Les plus récentes d\'abord'),
    [[t('Date', 'Date'), F.edate, 2.6, { Format: 'shortDate' }], [t('Entry', 'Écriture'), F.piece, 1.6, A.right], [t('Journal', 'Journal'), F.jcode, 1.8, {}], [t('Account', 'Compte'), F.title, 5, {}], [t('Label', 'Libellé'), F.label, 5.4, {}], [t('Debit', 'Débit'), F.debit, 2.4, A.money], [t('Credit', 'Crédit'), F.credit, 2.4, A.money]],
    { props: { OrderBy: `${F.edate} DESC, ${F.piece} DESC` }, totals: [[t('Debits', 'Débits'), `=Sum([${F.debit}])`, 1.2, 3.4, A.money], [t('Credits', 'Crédits'), `=Sum([${F.credit}])`, 6, 3.4, A.money]] });
  A.list(G.lists, FORM.tl, t('Trial balance', 'Balance'), query(Q.tb), t('Trial balance', 'Balance'), t('Debit and credit balance of each account', 'Solde débiteur et créditeur de chaque compte'),
    [[t('Number', 'Numéro'), F.code, 2.2, { FontWeight: 'bold' }], [t('Account', 'Compte'), F.name, 5.4, {}], [t('Debits', 'Débits'), F.debit, 2.8, A.money], [t('Credits', 'Crédits'), F.credit, 2.8, A.money], [t('Debit balance', 'Solde débiteur'), F.dbal, 3, A.money], [t('Credit balance', 'Solde créditeur'), F.cbal, 3, A.money]],
    { props: { OrderBy: F.code }, totals: [[t('Debit balances', 'Soldes débiteurs'), `=Sum([${F.dbal}])`, 1.2, 4, A.money], [t('Credit balances', 'Soldes créditeurs'), `=Sum([${F.cbal}])`, 6, 4, A.money]] });
  A.list(G.lists, FORM.ul, t('Balance check', 'Contrôle d\'équilibre'), query(Q.unb), t('Balance check', 'Contrôle d\'équilibre'), t('Entry numbers whose debits and credits differ: empty means the books balance', 'Écritures dont débits et crédits diffèrent : vide, c\'est que les comptes sont équilibrés'),
    [[t('Entry', 'Écriture'), F.piece, 2.4, A.right], [t('Debits', 'Débits'), F.debit, 3, A.money], [t('Credits', 'Crédits'), F.credit, 3, A.money], [t('Difference', 'Écart'), F.diff, 3, { ...A.money, FormatConditions: A.fc({ op: 'expression', a: `[${F.diff}] <> 0`, fore: k.S.alert.fore, back: k.S.alert.back, bold: true }) }]], { props: { OrderBy: F.piece } });

  // --- Reports and charts ---
  A.reportAdd(G.reports, RPT.gl, t('General ledger: every line grouped by account', 'Grand livre : chaque ligne regroupée par compte'), query(Q.info), t('General ledger', 'Grand livre'),
    [[t('Date', 'Date'), F.edate, 2.2, { Format: 'shortDate' }], [t('Ref.', 'Réf.'), F.ref, 1.8, {}], [t('Label', 'Libellé'), F.label, 4.4, {}], [t('Debit', 'Débit'), F.debit, 2.8, A.money], [t('Credit', 'Crédit'), F.credit, 2.8, A.money], [t('Balance', 'Solde'), `=[${F.debit}] - [${F.credit}]`, 2.8, { ...A.money, RunningSum: 'overGroup' }]],
    { group: F.title, sum: [3, 4], orderBy: `${F.code}, ${F.edate}, ${F.piece}`, noBold: true, grand: t('All accounts', 'Tous les comptes'), subtitle: t('Every posting, account by account', 'Chaque écriture, compte par compte') });
  A.reportAdd(G.reports, RPT.tb, t('Trial balance with totals', 'Balance avec totaux'), query(Q.tb), t('Trial balance', 'Balance'),
    [[t('Number', 'Numéro'), F.code, 2, {}], [t('Account', 'Compte'), F.name, 6, {}], [t('Type', 'Type'), F.type, 2.6, {}], [t('Debit balance', 'Solde débiteur'), F.dbal, 3.2, A.money], [t('Credit balance', 'Solde créditeur'), F.cbal, 3.2, A.money]],
    { sum: [3, 4], orderBy: F.code, noBold: true, grand: t('Totals', 'Totaux'), subtitle: t('Equal columns mean balanced books', 'Deux colonnes égales : comptes équilibrés') });
  A.reportAdd(G.reports, RPT.vat, t('Sales tax collected and paid by month', 'TVA collectée et déductible par mois'), query(Q.vat), t('Sales tax summary', 'Récapitulatif de TVA'),
    [[t('Month', 'Mois'), F.period, 3.2, {}], [t('Tax collected', 'TVA collectée'), F.vc, 4.2, A.money], [t('Tax paid', 'TVA déductible'), F.vd, 4.2, A.money], [t('Tax due', 'TVA à payer'), F.vdue, 4.2, A.money]],
    { sum: [1, 2, 3], orderBy: F.period, noBold: true, grand: t('Year', 'Année'), subtitle: t('What you collected, what you may deduct, what you owe', 'Ce que vous avez collecté, déduit, et devez') });
  A.chartPage(G.reports, FORM.charts, t('Income and expenses by month, expenses by account', 'Produits et charges par mois, charges par compte'), t('Books charts', 'Graphiques comptables'), t('How the year went', 'Comment s\'est passée l\'année'), [
    ['chtMonth', { type: 'columnClustered', source: query(Q.pl), axis: F.edate, group: 'month', values: [F.income, F.exp], title: t('Income and expenses by month', 'Produits et charges par mois'), h: 9, series: [A.ser(F.income, t('Income', 'Produits'), A.colors[1]), A.ser(F.exp, t('Expenses', 'Charges'), A.colors[3])] }],
    ['chtExp', { type: 'pie', source: query(Q.exp), axis: F.name, group: 'none', values: [F.amt], title: t('Expenses by account', 'Charges par compte'), h: 9 }]]);

  // --- Dashboard ---
  const open = (n) => A.openForm(n), rep = A.openReport;
  const bal = (code, side) => `DSum("${side}","${Q.info}","${F.code}='${cd(code)}'")`;
  const cur = (x) => t(`=Format(${x},"$#,##0")`, `=Format(${x},"#,##0") & " €"`);
  A.dashboard(G.start, { name: FORM.home, description: t('Home of the books', 'Accueil de la comptabilité'), appTitle: t('Bookkeeping', 'Comptabilité'),
    sub: `=DCount("${F.eid}","${T.ent}") & " ${t('lines · biggest expenses', 'lignes · plus grosses charges')}"`,
    nav: [[t('Overview', 'Accueil'), open(FORM.home)], [t('New entry line', 'Nouvelle ligne'), open(FORM.ent)], [t('Accounts', 'Comptes'), open(FORM.al)], [t('Account detail', 'Fiche compte'), open(FORM.acc)], [t('Journals', 'Journaux'), open(FORM.jou)], [t('Entries', 'Écritures'), open(FORM.el)],
      [t('Balance check', 'Contrôle'), open(FORM.ul)], [t('Trial balance', 'Balance'), open(FORM.tl)], [t('General ledger', 'Grand livre'), rep(RPT.gl)], [t('Sales tax', 'Récap TVA'), rep(RPT.vat)], [t('Charts', 'Graphiques'), open(FORM.charts)]],
    kpis: [[t('Bank', 'Banque'), cur(`${bal('1000', F.debit)} - ${bal('1000', F.credit)}`)], [t('Unpaid sales', 'Ventes à encaisser'), cur(`${bal('1100', F.debit)} - ${bal('1100', F.credit)}`)], [t('Out of balance', 'Déséquilibrées'), `=DCount("${F.piece}","${Q.unb}")`]],
    list: { source: Q.top, name: F.label, qty: F.disp, unit: '', qtyWidth: 96 },
    buttons: [[t('+ New entry line', '+ Nouvelle ligne'), open(FORM.ent)], [t('Trial balance', 'Balance'), open(FORM.tl)]], close: [t('Close', 'Fermer'), run(act('CloseDatabase'))] });
  return A.result({ allowEmpty: [Q.unb] });
}
