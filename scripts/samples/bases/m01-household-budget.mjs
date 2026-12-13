// M01 Household budget (Bento): accounts, categories, transactions and monthly budgets; budget vs actual, crosstab by month, pie chart.
import { auto, text, money, date, memo, long, table, query, dayOffset, today, DAY, run, act, CATEGORIES } from '../lib.mjs';
import { fk } from '../data/helpers.mjs';
import { start, monthStart, cond, q } from '../data/batch-m1.mjs';

export const meta = {
  id: 'm01', series: 'template', order: 1, style: 'bento', icon: 'Wallet',
  category: CATEGORIES.personalFinance,
  title: { en: 'Household budget', fr: 'Budget du foyer' },
  description: { en: 'Track income and spending across your accounts, set a monthly budget per category and see at a glance what is left: budget versus actual, a month-by-month grid and a pie chart of where the money goes. Eighteen months of sample transactions are included.',
    fr: 'Suivez vos recettes et dépenses sur tous vos comptes, fixez un budget mensuel par catégorie et voyez d\'un coup d\'œil ce qu\'il reste : budget et réel, grille mois par mois et camembert des dépenses. Dix-huit mois d\'opérations d\'exemple sont inclus.' },
  tags: { en: ['budget', 'household', 'spending', 'income', 'accounts', 'crosstab', 'chart'], fr: ['budget', 'foyer', 'dépenses', 'recettes', 'comptes', 'analyse croisée', 'graphique'] },
};

export function build(lang) {
  const c = start(lang, meta, 2101), { t, h, k, S, r } = c, { fld, combo } = h;
  const money0 = c.money0;
  const T = { acc: t('Accounts', 'Comptes'), cat: t('Categories', 'Catégories'), tr: t('Transactions', 'Opérations'), bud: t('Budgets', 'Budgets') };
  const F = { accId: t('AccountID', 'CompteID'), acc: t('AccountName', 'NomCompte'), type: t('AccountType', 'TypeCompte'), open: t('OpeningBalance', 'SoldeInitial'),
    catId: t('CategoryID', 'CatégorieID'), cat: t('CategoryName', 'NomCatégorie'), kind: t('Kind', 'Nature'), trId: t('TransactionID', 'OpérationID'), date: t('TransDate', 'DateOpération'), payee: t('Payee', 'Tiers'), amount: t('Amount', 'Montant'), note: t('Note', 'Note'),
    budId: t('BudgetID', 'BudgetID'), month: t('Month', 'Mois'), planned: t('Planned', 'Prévu'), account: t('Account', 'Compte'), category: t('Category', 'Catégorie'), actual: t('Actual', 'Réel'), left: t('Remaining', 'Reste'),
    group: t('ChartGroup', 'GroupeGraphique'), income: t('Income', 'Recettes'), spending: t('Spending', 'Dépenses'), net: t('Net', 'Solde'), spent: t('Spent', 'Dépensé') };
  const INC = t('Income', 'Recette'), EXP = t('Expense', 'Dépense'), TRF = t('Transfer', 'Virement'), OTHER = t('Other', 'Autres');
  const monthOf = (col) => `DateSerial(Year(${col}),Month(${col}),1)`;

  // ---- data ----
  const accounts = [[t('Checking', 'Compte courant'), t('Bank', 'Banque'), 2400], [t('Savings', 'Livret épargne'), t('Bank', 'Banque'), 9000], [t('Credit card', 'Carte bancaire'), t('Card', 'Carte'), 0], [t('Cash', 'Espèces'), t('Cash', 'Espèces'), 150]];
  // name, kind, [monthly count, min, max] for transactions, payees, budget
  const cats = [
    [t('Salary', 'Salaire'), INC, 0, 0, 0, [t('Northwind Payroll', 'Paie Les Ateliers du Nord')], 0, null],
    [t('Freelance', 'Travaux à côté'), INC, 0.4, 150, 600, [t('Client invoice', 'Facture client')], 0, null],
    [t('Interest', 'Intérêts'), INC, 1, 4, 18, [t('Bank interest', 'Intérêts bancaires')], 0, null],
    [t('Rent', 'Loyer'), EXP, 0, 0, 0, [t('Landlord', 'Propriétaire')], 1250, t('Rent','Loyer')],
    [t('Groceries', 'Courses'), EXP, 9, 18, 95, [t('Green Basket', 'Le Panier Vert'), t('Corner Market', 'Marché du Coin'), t('Fresh & Co', 'Frais & Cie')], 520, t('Groceries','Courses')],
    [t('Utilities', 'Énergie et eau'), EXP, 2, 35, 120, [t('City Power', 'Énergie du Val'), t('Water Board', 'Régie des Eaux')], 190, t('Utilities','Énergie et eau')],
    [t('Transport', 'Transports'), EXP, 5, 8, 60, [t('Metro pass', 'Abonnement métro'), t('Fuel stop', 'Station Nord'), t('Taxi', 'Taxi')], 210, t('Transport','Transports')],
    [t('Dining out', 'Restaurants'), EXP, 4, 14, 75, [t('Pasta Corner', 'Chez Lucia'), t('Sushi Bar', 'Bar à Sushis'), t('Burger Hut', 'La Cabane')], 190, t('Dining out','Restaurants')],
    [t('Health', 'Santé'), EXP, 1, 15, 90, [t('Pharmacy', 'Pharmacie'), t('Dr. Moreau', 'Cabinet Moreau')], 80, OTHER],
    [t('Insurance', 'Assurances'), EXP, 0, 0, 0, [t('Shield Insurance', 'Assurances Bouclier')], 145, t('Insurance','Assurances')],
    [t('Entertainment', 'Loisirs'), EXP, 3, 9, 55, [t('Cinema', 'Cinéma'), t('Book Nook', 'Librairie'), t('Game Store', 'Jeux & Co')], 110, OTHER],
    [t('Clothing', 'Vêtements'), EXP, 1.2, 25, 130, [t('Thread & Needle', 'Fil & Aiguille'), t('Urban Wear', 'Mode Urbaine')], 120, OTHER],
    [t('Subscriptions', 'Abonnements'), EXP, 0, 0, 0, [t('StreamBox', 'FluxTV'), t('Cloud storage', 'Stockage en ligne')], 45, OTHER],
    [t('Travel', 'Voyages'), EXP, 0.3, 120, 700, [t('Sunny Trips', 'Soleil Voyages'), t('Rail Europe', 'Rail Express')], 150, t('Travel','Voyages')],
    [t('Gifts', 'Cadeaux'), EXP, 0.6, 20, 90, [t('Gift Shop', 'Boutique Cadeaux')], 60, OTHER],
    [t('Education', 'Éducation'), EXP, 0.5, 20, 150, [t('Learning Hub', 'Centre Savoir')], 70, OTHER],
    [t('Transfers', 'Virements'), TRF, 0, 0, 0, [t('Transfer', 'Virement')], 0, null],
  ];
  const now = today(), todayIso = dayOffset(0);
  const trs = [], MONTHS = 18;
  for (let b = MONTHS - 1; b >= 0; b--) {
    const m0 = Date.parse(monthStart(now, b)), day = (d) => new Date(m0 + (d - 1) * DAY).toISOString().slice(0, 10), mo = [];
    const add = (acc, cat, date, amt, payee, note = null) => { if (date <= todayIso) mo.push({ [F.accId]: acc, [F.catId]: cat, [F.date]: date, [F.payee]: payee, [F.amount]: Math.round(amt * 100) / 100, [F.note]: note }); };
    add(1, 1, day(1), 3150 + (b % 4) * 20, cats[0][5][0], t('Monthly pay', 'Paie du mois'));
    add(1, 4, day(3), -1250, cats[3][5][0], t('Rent', 'Loyer'));
    add(1, 10, day(5), -145, cats[9][5][0]);
    cats[12][5].forEach((p, i) => add(3, 13, day(8 + i * 3), -(i === 0 ? 11.99 : i === 1 ? 4.99 : 9.5), p));
    cats.forEach(([, kind, cnt, lo, hi, payees], ci) => {
      if (!cnt) return;
      const n = Math.floor(cnt) + (r.chance(cnt - Math.floor(cnt)) ? 1 : 0);
      for (let i = 0; i < n; i++) {
        const amt = lo + r.rand() * (hi - lo), seasonal = ci === 13 && b % 6 === 0 ? 1.8 : 1;
        add(kind === INC ? (ci === 1 ? 1 : 2) : r.pick([1, 1, 3, 3, 4]), ci + 1, day(r.between(2, 28)), (kind === INC ? 1 : -1) * amt * seasonal, r.pick(payees));
      }
    });
    // the card is paid from the checking account at the end of the month, and cash is withdrawn at the start: money moves, nothing is earned or spent
    const spent = (acc) => -mo.filter((x) => x[F.accId] === acc && x[F.amount] < 0).reduce((a, x) => a + x[F.amount], 0);
    const card = Math.round(spent(3) * 100) / 100, cash = Math.ceil((spent(4) + 20) / 10) * 10;
    if (card > 0) { add(1, 17, day(27), -card, t('Card payment', 'Paiement carte'), t('Card statement', 'Relevé de carte')); add(3, 17, day(27), card, t('Card payment', 'Paiement carte'), t('Card statement', 'Relevé de carte')); }
    add(1, 17, day(1), -cash, t('Cash withdrawal', 'Retrait d\'espèces')); add(4, 17, day(1), cash, t('Cash withdrawal', 'Retrait d\'espèces'));
    trs.push(...mo);
  }
  trs.sort((a, b) => (a[F.date] < b[F.date] ? -1 : a[F.date] > b[F.date] ? 1 : 0));
  const budgets = [];
  for (let b = MONTHS - 1; b >= 0; b--) cats.forEach(([, kind, , , , , plan], ci) => { if (kind === EXP) budgets.push({ [F.catId]: ci + 1, [F.month]: monthStart(now, b), [F.planned]: plan }); });

  c.table(T.acc, t('The accounts: bank, savings, card and cash.', 'Les comptes : banque, épargne, carte et espèces.'), [auto(F.accId), text(F.acc, 40, { required: true }), text(F.type, 20), money(F.open, { format: 'Currency', defaultValue: '0' })],
    accounts.map(([n, ty, o]) => ({ [F.acc]: n, [F.type]: ty, [F.open]: o })));
  c.table(T.cat, t('Income, expense and transfer categories; the chart group gathers the small ones under Other.', 'Catégories de recettes, de dépenses et de virements ; le groupe du graphique rassemble les petites sous Autres.'), [auto(F.catId), text(F.cat, 40, { required: true, indexed: 'yesNoDuplicates' }), text(F.kind, 12, { required: true, validationRule: `"${INC}" Or "${EXP}" Or "${TRF}"`, validationText: t('The kind is Income, Expense or Transfer.', 'La nature est Recette, Dépense ou Virement.') }), text(F.group, 40)],
    cats.map(([n, kd, , , , , , g]) => ({ [F.cat]: n, [F.kind]: kd, [F.group]: g })));
  c.table(T.tr, t('One row per transaction: positive for income, negative for spending.', 'Une ligne par opération : positif pour une recette, négatif pour une dépense.'),
    [auto(F.trId), fk(F.accId), fk(F.catId), date(F.date, { required: true, indexed: 'yesDuplicates', defaultValue: 'Date()' }), text(F.payee, 60, { indexed: 'yesDuplicates' }), money(F.amount, { required: true, format: 'Currency' }), text(F.note, 80)], trs);
  c.table(T.bud, t('The planned spending of a category for a month.', 'La dépense prévue d\'une catégorie pour un mois.'),
    [auto(F.budId), fk(F.catId), date(F.month, { required: true }), money(F.planned, { required: true, format: 'Currency' })], budgets);
  c.rel(T.acc, F.accId, T.tr, F.accId, 'AccountsTransactions'); c.rel(T.cat, F.catId, T.tr, F.catId, 'CategoriesTransactions'); c.rel(T.cat, F.catId, T.bud, F.catId, 'CategoriesBudgets');

  // ---- queries ----
  const Q = { tr: t('qryTransactions', 'qryOpérations'), bva: t('qryBudgetVsActual', 'qryBudgetRéel'), month: t('qryMonthlyTotals', 'qryTotauxMensuels'), spend: t('qrySpendingByCategory', 'qryDépensesParCatégorie'),
    detail: t('qrySpendingDetail', 'qryDétailDépenses'), now: t('qryThisMonth', 'qryCeMois'), top: t('qryTopSpending', 'qryPlusGrosPostes'), xm: t('qrySpendingByMonth', 'qryDépensesParMois'), x: t('qryXtabCategoryByMonth', 'qryAnalyseCatégorieParMois') };
  const join = `[${T.tr}] INNER JOIN [${T.cat}] ON [${T.tr}].[${F.catId}] = [${T.cat}].[${F.catId}]`;
  c.query(Q.tr, t('Transactions with the account and category names, latest first.', 'Les opérations avec le nom du compte et de la catégorie, les plus récentes d\'abord.'),
    `SELECT [${T.tr}].[${F.trId}], [${T.tr}].[${F.accId}], [${T.tr}].[${F.date}], [${T.acc}].[${F.acc}] AS [${F.account}], [${T.cat}].[${F.cat}] AS [${F.category}], [${T.tr}].[${F.payee}], [${T.tr}].[${F.amount}] FROM ([${T.tr}] INNER JOIN [${T.acc}] ON [${T.tr}].[${F.accId}] = [${T.acc}].[${F.accId}]) INNER JOIN [${T.cat}] ON [${T.tr}].[${F.catId}] = [${T.cat}].[${F.catId}] ORDER BY [${T.tr}].[${F.date}] DESC`);
  c.query(Q.bva, t('Budget against actual spending for the current month, the most over-budget first.', 'Budget et dépenses réelles du mois en cours, les plus dépassés d\'abord.'),
    `SELECT [${T.cat}].[${F.cat}] AS [${F.category}], [${T.bud}].[${F.planned}], Nz(Sum(-[${T.tr}].[${F.amount}]), 0) AS [${F.actual}], [${T.bud}].[${F.planned}] - Nz(Sum(-[${T.tr}].[${F.amount}]), 0) AS [${F.left}] FROM ([${T.bud}] INNER JOIN [${T.cat}] ON [${T.bud}].[${F.catId}] = [${T.cat}].[${F.catId}]) LEFT JOIN [${T.tr}] ON ([${T.tr}].[${F.catId}] = [${T.bud}].[${F.catId}] AND ${monthOf(`[${T.tr}].[${F.date}]`)} = [${T.bud}].[${F.month}]) WHERE [${T.bud}].[${F.month}] = ${monthOf('Date()')} GROUP BY [${T.cat}].[${F.cat}], [${T.bud}].[${F.planned}] ORDER BY [${T.bud}].[${F.planned}] - Nz(Sum(-[${T.tr}].[${F.amount}]), 0)`);
  c.query(Q.month, t('Income, spending and net per month.', 'Recettes, dépenses et solde par mois.'),
    `SELECT ${monthOf(`[${F.date}]`)} AS [${F.month}], Sum(IIf([${F.amount}] > 0, [${F.amount}], 0)) AS [${F.income}], Sum(IIf([${F.amount}] < 0, -[${F.amount}], 0)) AS [${F.spending}], Sum([${F.amount}]) AS [${F.net}] FROM ${join} WHERE [${T.cat}].[${F.kind}] <> '${q(TRF)}' GROUP BY ${monthOf(`[${F.date}]`)} ORDER BY ${monthOf(`[${F.date}]`)}`);
  c.query(Q.spend, t('Spending per chart group (the big categories and Other) over the last three months, for the pie chart.', 'Dépenses par groupe du graphique (les grosses catégories et Autres) sur les trois derniers mois, pour le camembert.'),
    `SELECT [${T.cat}].[${F.group}] AS [${F.category}], Sum(-[${T.tr}].[${F.amount}]) AS [${F.spent}] FROM ${join} WHERE [${T.cat}].[${F.kind}] = '${q(EXP)}' AND [${T.tr}].[${F.date}] >= DateAdd("m", -3, Date()) GROUP BY [${T.cat}].[${F.group}] ORDER BY Sum(-[${T.tr}].[${F.amount}]) DESC`);
  c.query(Q.detail, t('Spending of the last three months, line by line.', 'Les dépenses des trois derniers mois, ligne à ligne.'),
    `SELECT [${T.cat}].[${F.cat}] AS [${F.category}], [${T.tr}].[${F.date}], [${T.tr}].[${F.payee}], -[${T.tr}].[${F.amount}] AS [${F.spent}] FROM ${join} WHERE [${T.cat}].[${F.kind}] = '${q(EXP)}' AND [${T.tr}].[${F.date}] >= DateAdd("m", -3, Date()) ORDER BY [${T.cat}].[${F.cat}], [${T.tr}].[${F.date}]`);
  c.query(Q.now, t('Income, spending and net of the current month (one row, for the dashboard).', 'Recettes, dépenses et solde du mois en cours (une ligne, pour le tableau de bord).'),
    `SELECT Sum(IIf([${F.amount}] > 0, [${F.amount}], 0)) AS [${F.income}], Sum(IIf([${F.amount}] < 0, -[${F.amount}], 0)) AS [${F.spending}], Sum([${F.amount}]) AS [${F.net}] FROM ${join} WHERE [${T.cat}].[${F.kind}] <> '${q(TRF)}' AND ${monthOf(`[${T.tr}].[${F.date}]`)} = ${monthOf('Date()')}`);
  c.query(Q.top, t('The three biggest spending categories this month.', 'Les trois plus gros postes de dépense du mois.'),
    `SELECT TOP 3 [${T.cat}].[${F.cat}] AS [${F.category}], ${c.fmt(`Sum(-[${T.tr}].[${F.amount}])`)} AS [${F.spent}] FROM ${join} WHERE [${T.cat}].[${F.kind}] = '${q(EXP)}' AND ${monthOf(`[${T.tr}].[${F.date}]`)} = ${monthOf('Date()')} GROUP BY [${T.cat}].[${F.cat}] ORDER BY Sum(-[${T.tr}].[${F.amount}]) DESC`);
  const xMonths = [5, 4, 3, 2, 1, 0].map((b) => monthStart(now, b).slice(0, 7));   // the crosstab keeps six fixed month columns so a report can show them
  c.query(Q.xm, t('Spending per category with one column per month of the last six: the same grid as the crosstab, as a plain query a report can use.', 'Dépenses par catégorie avec une colonne par mois des six derniers : la même grille que l\'analyse croisée, en requête simple pour un état.'),
    `SELECT [${T.cat}].[${F.cat}] AS [${F.category}], ${xMonths.map((m) => `Sum(IIf(Format([${T.tr}].[${F.date}], "yyyy-mm") = "${m}", -[${T.tr}].[${F.amount}], 0)) AS [${m}]`).join(', ')} FROM ${join} WHERE [${T.cat}].[${F.kind}] = '${q(EXP)}' GROUP BY [${T.cat}].[${F.cat}]`);
  c.direct(Q.x, t('Spending per category and month (crosstab).', 'Dépenses par catégorie et par mois (analyse croisée).'),
    `TRANSFORM Sum(-[${T.tr}].[${F.amount}]) AS [${F.spent}] SELECT [${T.cat}].[${F.cat}] AS [${F.category}] FROM ${join} WHERE [${T.cat}].[${F.kind}] = '${q(EXP)}' GROUP BY [${T.cat}].[${F.cat}] PIVOT Format([${T.tr}].[${F.date}], "yyyy-mm") IN (${xMonths.map((m) => `"${m}"`).join(', ')})`);

  // ---- forms ----
  const FM = { tr: t('frmTransaction', 'frmOpération'), acc: t('frmAccount', 'frmCompte'), trList: t('frmTransactionList', 'frmListeOpérations'), bva: t('frmBudgetVsActual', 'frmBudgetRéel'), charts: t('frmSpendingCharts', 'frmGraphiquesDépenses'),
    sub: t('subAccountTransactions', 'sfrmOpérationsCompte') };
  const num = { TextAlign: 'right', Format: 'currency' }, red = '#c62d2d', green = '#1a7f4b';
  c.entry(FM.tr, t('Enter a transaction', 'Saisir une opération'), table(T.tr), t('Transaction', 'Opération'), t('Money in is positive, money out is negative', 'Une recette est positive, une dépense est négative'), [
    fld(F.date, t('Date', 'Date'), 4.2, { props: h.shortDate }),
    combo(F.accId, t('Account', 'Compte'), 6.5, `SELECT [${F.accId}], [${F.acc}] FROM [${T.acc}] ORDER BY [${F.acc}]`, '0;4000'),
    combo(F.catId, t('Category', 'Catégorie'), 6.5, `SELECT [${F.catId}], [${F.cat}] FROM [${T.cat}] ORDER BY [${F.cat}]`, '0;4000'),
    fld(F.payee, t('Payee', 'Tiers'), 9), fld(F.amount, t('Amount', 'Montant'), 4.2, { props: num }), fld(F.note, t('Note', 'Note'), 17.6)]);
  c.sub(FM.sub, t('Transactions of an account', 'Opérations d\'un compte'), query(Q.tr), [[t('Date', 'Date'), F.date, 2.8, { Format: 'shortDate' }], [t('Category', 'Catégorie'), F.category, 4.4], [t('Payee', 'Tiers'), F.payee, 6, {}], [t('Amount', 'Montant'), F.amount, 3, { ...num, FormatConditions: cond({ op: 'expression', a: `[${F.amount}]<0`, ...c.S.alert }, { op: 'expression', a: `[${F.amount}]>0`, ...c.S.ok }) }]]);
  c.entry(FM.acc, t('An account and its transactions', 'Un compte et ses opérations'), table(T.acc), t('Account', 'Compte'), t('Each account with its latest transactions', 'Chaque compte avec ses dernières opérations'), [
    fld(F.acc, t('Name', 'Nom'), 8.6), fld(F.type, t('Type', 'Type'), 4.4), fld(F.open, t('Opening balance', 'Solde initial'), 4.2, { props: num })], c.below(t('Transactions', 'Opérations'), FM.sub, F.accId, 8));
  c.list(FM.trList, t('Every transaction', 'Toutes les opérations'), query(Q.tr), t('Transactions', 'Opérations'), t('Latest first; spending in red, income in green', 'Les plus récentes d\'abord ; dépenses en rouge, recettes en vert'), [
    [t('Date', 'Date'), F.date, 2.8, { Format: 'shortDate' }], [t('Account', 'Compte'), F.account, 4.4], [t('Category', 'Catégorie'), F.category, 4.4], [t('Payee', 'Tiers'), F.payee, 6], [t('Amount', 'Montant'), F.amount, 3, { ...num, FormatConditions: cond({ op: 'expression', a: `[${F.amount}]<0`, ...c.S.alert }, { op: 'expression', a: `[${F.amount}]>0`, ...c.S.ok }) }]],
    { totals: [[t('Total', 'Total'), `=DSum("${F.amount}","${Q.tr}")`, 12.5, 4, { Format: 'currency', TextAlign: 'right' }]], props: { OrderBy: `${F.date} DESC` } });
  c.list(FM.bva, t('Budget against actual for the current month', 'Budget et réel du mois en cours'), query(Q.bva), t('Budget vs actual', 'Budget et réel'), t('This month; over-budget categories in red', 'Ce mois-ci ; catégories dépassées en rouge'), [
    [t('Category', 'Catégorie'), F.category, 5.6, { FontWeight: 'bold' }], [t('Planned', 'Prévu'), F.planned, 3.8, num], [t('Actual', 'Réel'), F.actual, 4.2, { ...num, FormatConditions: cond({ op: 'dataBar', a: '', fore: '#c8dfd2' }) }],
    [t('Remaining', 'Reste'), F.left, 3.8, { ...num, FormatConditions: cond({ op: 'expression', a: `[${F.left}]<0`, ...c.S.alert }) }]],
    { totals: [[t('Remaining', 'Reste'), `=DSum("${F.left}","${Q.bva}")`, 12.5, 4, { Format: 'currency', TextAlign: 'right' }]] });
  const half = 11.4;
  c.page(FM.charts, t('Spending charts', 'Graphiques des dépenses'), t('Where the money goes', 'Où va l\'argent'), t('Three months by category, and a year of income against spending', 'Trois mois par catégorie, et un an de recettes et de dépenses'), [
    c.chart('chtSpending', 0.6, 0.3, half, 9.2, { type: 'pie', source: query(Q.spend), axis: F.category, values: [F.spent], title: t('Spending by category, last 3 months', 'Dépenses par catégorie, 3 derniers mois') }),
    c.chart('chtMonthly', 0.6 + half + 0.4, 0.3, half, 9.2, { type: 'columnClustered', source: query(Q.month), axis: F.month, group: 'month', values: [F.income, F.spending], names: [t('Income', 'Recettes'), t('Spending', 'Dépenses')], title: t('Income and spending per month', 'Recettes et dépenses par mois') })], 9.8);

  // ---- reports ----
  c.report({ name: t('rptSpendingByCategory', 'rptDépensesParCatégorie'), description: t('Spending of the last three months, grouped by category with totals', 'Dépenses des trois derniers mois, par catégorie avec totaux'), source: Q.detail,
    title: t('Spending by category', 'Dépenses par catégorie'), sub: t('Last three months', 'Les trois derniers mois'), group: { field: F.category },
    cols: [[t('Date', 'Date'), F.date, 3, { Format: 'shortDate' }], [t('Payee', 'Tiers'), F.payee, 9], [t('Amount', 'Montant'), F.spent, 5, { ...num, sum: true }]], order: `${F.category}, ${F.date}` });
  c.report({ name: t('rptSpendingByMonth', 'rptDépensesParMois'), description: t('Spending per category over the last six months (crosstab)', 'Dépenses par catégorie sur les six derniers mois (analyse croisée)'), source: Q.xm,
    title: t('Spending by month', 'Dépenses par mois'), sub: t('Last six months, by category', 'Six derniers mois, par catégorie'),
    cols: [[t('Category', 'Catégorie'), F.category, 4.4], ...xMonths.map((m) => [m, m, 2.1, { ...num, sum: true }])], order: F.category });
  c.report({ name: t('rptBudgetVsActual', 'rptBudgetRéel'), description: t('Budget against actual for the current month', 'Budget et réel du mois en cours'), source: Q.bva, title: t('Budget vs actual', 'Budget et réel'), sub: t('Current month', 'Mois en cours'),
    cols: [[t('Category', 'Catégorie'), F.category, 6], [t('Planned', 'Prévu'), F.planned, 3.6, { ...num, sum: true }], [t('Actual', 'Réel'), F.actual, 3.6, { ...num, sum: true }], [t('Remaining', 'Reste'), F.left, 3.6, { ...num, sum: true }]] });

  // ---- dashboard ----
  const nowQ = (f) => `DLookup("${f}","${Q.now}")`;
  c.dash({ name: t('frmHome', 'frmAccueil'), appTitle: t('Household budget', 'Budget du foyer'), sub: `=DCount("*","${T.tr}") & " ${t('transactions', 'opérations')}"`,
    nav: [[t('Overview', 'Vue d\'ensemble'), run(act('Beep'))], [t('Transactions', 'Opérations'), c.open(FM.trList)], [t('Budget vs actual', 'Budget et réel'), c.open(FM.bva)], [t('Charts', 'Graphiques'), c.open(FM.charts)], [t('Accounts', 'Comptes'), c.open(FM.acc)],
      [t('Spending report', 'État des dépenses'), c.openRpt(t('rptSpendingByCategory', 'rptDépensesParCatégorie'))], [t('Budget report', 'État du budget'), c.openRpt(t('rptBudgetVsActual', 'rptBudgetRéel'))]],
    kpis: [[t('Income this month', 'Recettes du mois'), money0(nowQ(F.income))], [t('Spent this month', 'Dépensé ce mois'), money0(nowQ(F.spending))], [t('Net this month', 'Solde du mois'), money0(nowQ(F.net), { plus: true })]],
    list: { source: Q.top, name: F.category, qty: F.spent, unit: '', qtyWidth: 90 },
    buttons: [[t('+ New transaction', '+ Nouvelle opération'), run(act('OpenForm', { FormName: FM.tr, DataMode: 'add' }))], [t('Budget vs actual', 'Budget et réel'), c.open(FM.bva)]] });
  return c.finish({ relationsLayout: { [T.acc]: { x: 30, y: 40 }, [T.cat]: { x: 30, y: 230 }, [T.tr]: { x: 320, y: 100 }, [T.bud]: { x: 600, y: 230 } } });
}
