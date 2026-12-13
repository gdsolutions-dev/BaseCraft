// M02 Bank accounts and reconciliation (Guichet): accounts, statements and entries; a reconciliation form with check boxes and a running balance report.
import { auto, text, money, date, yes, long, table, query, today, DAY, run, act, iff, CATEGORIES } from '../lib.mjs';
import { fk } from '../data/helpers.mjs';
import { start, monthStart, cond, ctlName } from '../data/batch-m1.mjs';

export const meta = {
  id: 'm02', series: 'template', order: 2, style: 'guichet', icon: 'Landmark',
  category: CATEGORIES.personalFinance,
  title: { en: 'Bank accounts and reconciliation', fr: 'Comptes bancaires et rapprochement' },
  description: { en: 'Keep your bank accounts, enter every transaction and match them against the monthly statements: tick the entries that appear on the statement, see the difference at once and mark the statement reconciled. A running balance report prints the ledger of each account.',
    fr: 'Tenez vos comptes bancaires, saisissez chaque opération et pointez-les avec les relevés mensuels : cochez les écritures présentes sur le relevé, voyez l\'écart tout de suite et marquez le relevé rapproché. Un état de solde cumulé imprime le journal de chaque compte.' },
  tags: { en: ['bank', 'reconciliation', 'statements', 'ledger', 'balance'], fr: ['banque', 'rapprochement', 'relevés', 'journal', 'solde'] },
};

export function build(lang) {
  const c = start(lang, meta, 2102), { t, h, r } = c, { fld, combo, chk, raw, shortDate } = h;
  const money0 = c.money0;
  const T = { acc: t('BankAccounts', 'ComptesBancaires'), st: t('Statements', 'Relevés'), en: t('Entries', 'Écritures') };
  const F = { accId: t('AccountID', 'CompteID'), acc: t('AccountName', 'NomCompte'), bank: t('Bank', 'Banque'), number: t('AccountNumber', 'NuméroCompte'), stId: t('StatementID', 'RelevéID'), stDate: t('StatementDate', 'DateRelevé'),
    start: t('StartBalance', 'SoldeDébut'), end: t('EndBalance', 'SoldeFin'), rec: t('Reconciled', 'Rapproché'), enId: t('EntryID', 'ÉcritureID'), date: t('EntryDate', 'DateÉcriture'), desc: t('Description', 'Libellé'),
    ref: t('Reference', 'Référence'), amount: t('Amount', 'Montant'), cleared: t('Cleared', 'Pointée'), account: t('Account', 'Compte'), balance: t('Balance', 'Solde'), uncleared: t('Uncleared', 'Non pointées'),
    clearedTotal: t('ClearedTotal', 'TotalPointé'), diff: t('Difference', 'Écart'), entries: t('Entries', 'Écritures'), statement: t('Statement', 'Relevé') };

  // ---- data ----
  const accounts = [[t('Everyday account', 'Compte courant'), t('Harbor Bank', 'Banque du Port'), 'FR76 3000 1234 5678', 1800], [t('Savings account', 'Compte épargne'), t('Harbor Bank', 'Banque du Port'), 'FR76 3000 8765 4321', 5200],
    [t('Joint account', 'Compte joint'), t('Maple Credit Union', 'Caisse de l\'Érable'), 'FR76 1700 5566 7788', 900]].map((a, i) => (lang === 'fr' ? a : [a[0], a[1], `${4021 + i * 1111}-${88130 + i * 7}`, a[3]]));
  const pools = [
    [[t('Card payment, Green Basket', 'Carte, Le Panier Vert'), -25, -110, 9], [t('Card payment, Pasta Corner', 'Carte, Chez Lucia'), -12, -55, 4], [t('Fuel, North Station', 'Carburant, Station Nord'), -35, -80, 2], [t('Pharmacy', 'Pharmacie'), -8, -45, 1.5],
      [t('Online order', 'Commande en ligne'), -15, -140, 2], [t('Cash withdrawal', 'Retrait distributeur'), -20, -100, 2]],
    [[t('Interest', 'Intérêts'), 2, 9, 1]], [[t('Card payment, Corner Market', 'Carte, Marché du Coin'), -18, -80, 6], [t('Card payment, Cinema', 'Carte, Cinéma'), -10, -40, 2], [t('Home supplies', 'Bricolage'), -20, -120, 2]]];
  const nowMs = today(), todayIso = new Date(nowMs).toISOString().slice(0, 10);
  const entries = [], statements = [];
  accounts.forEach(([, , , open], a) => {
    let bal = 0;
    for (let b = 12; b >= 0; b--) {
      const m0 = Date.parse(monthStart(nowMs, b)), day = (d) => new Date(m0 + (d - 1) * DAY).toISOString().slice(0, 10), list = [];
      const put = (d, desc, amt) => { if (day(d) <= todayIso) list.push({ d: day(d), desc, amt: Math.round(amt * 100) / 100 }); };
      if (b === 12) put(1, t('Opening balance', 'Solde d\'ouverture'), open);
      if (a === 0) { put(1, t('Salary, Northwind Payroll', 'Salaire, Les Ateliers du Nord'), 3050); put(3, t('Rent', 'Loyer'), -1100); put(5, t('Insurance', 'Assurance'), -96); put(10, t('Transfer to savings', 'Virement vers épargne'), -300); }
      if (a === 1) put(10, t('Transfer from everyday account', 'Virement du compte courant'), 300);
      if (a === 2) { put(2, t('Contribution, everyday account', 'Participation compte courant'), 750); put(6, t('Electricity', 'Électricité'), -r.between(60, 130)); put(8, t('Internet and phone', 'Internet et téléphone'), -49.9); }
      for (const [desc, lo, hi, per] of pools[a]) { const n = Math.floor(per) + (r.chance(per - Math.floor(per)) ? 1 : 0); for (let i = 0; i < n; i++) put(r.between(2, 28), desc, lo + r.rand() * (hi - lo)); }
      list.sort((x, y) => (x.d < y.d ? -1 : 1));
      const sum = list.reduce((s, e) => s + e.amt, 0);
      const open1 = b === 1, current = b === 0, stId = a * 12 + (13 - b);
      if (!current) statements.push({ [F.accId]: a + 1, [F.stDate]: day(1).slice(0, 8) + '28', [F.start]: Math.round(bal * 100) / 100, [F.end]: Math.round((bal + sum) * 100) / 100, [F.rec]: !open1 });
      list.forEach((e, i) => entries.push({ [F.accId]: a + 1, [F.stId]: current || (open1 && (i + 1) % 7 === 0) ? null : stId, [F.date]: e.d, [F.desc]: e.desc, [F.ref]: `${['EV', 'SV', 'JT'][a]}-${e.d.slice(2, 4)}${e.d.slice(5, 7)}-${String(i + 1).padStart(2, '0')}`,
        [F.amount]: e.amt, [F.cleared]: current ? false : open1 ? (i + 1) % 7 !== 0 : true }));
      bal += sum;
    }
  });
  c.table(T.acc, t('The bank accounts.', 'Les comptes bancaires.'), [auto(F.accId), text(F.acc, 40, { required: true }), text(F.bank, 40), text(F.number, 34)], accounts.map(([n, b, nb]) => ({ [F.acc]: n, [F.bank]: b, [F.number]: nb })));
  c.table(T.st, t('One bank statement per account and month.', 'Un relevé bancaire par compte et par mois.'), [auto(F.stId), fk(F.accId), date(F.stDate, { required: true }), money(F.start, { format: 'Currency' }), money(F.end, { format: 'Currency' }), yes(F.rec, { defaultValue: 'False' })], statements,
    { indexes: [{ name: t('StatementIndex', 'IndexRelevé'), fields: [F.accId, F.stDate] }] });
  c.table(T.en, t('Every transaction of the accounts; Cleared means it appears on a statement.', 'Chaque opération des comptes ; Pointée signifie qu\'elle figure sur un relevé.'),
    [auto(F.enId), fk(F.accId), fk(F.stId, { required: false }), date(F.date, { required: true, indexed: 'yesDuplicates', defaultValue: 'Date()' }), text(F.desc, 80, { required: true }), text(F.ref, 20), money(F.amount, { required: true, format: 'Currency' }), yes(F.cleared, { defaultValue: 'False' })], entries);
  c.rel(T.acc, F.accId, T.st, F.accId, 'AccountsStatements'); c.rel(T.acc, F.accId, T.en, F.accId, 'AccountsEntries'); c.rel(T.st, F.stId, T.en, F.stId, 'StatementsEntries');

  // ---- queries ----
  const Q = { en: t('qryEntries', 'qryÉcritures'), bal: t('qryAccountBalances', 'qrySoldesComptes'), stat: t('qryStatementStatus', 'qryÉtatRelevés'), unc: t('qryUnclearedEntries', 'qryÉcrituresNonPointées'), ledger: t('qryLedger', 'qryJournal'), rec: t('qryReconcileEntries', 'qryÉcrituresÀPointer'), top: t('qryTopBalances', 'qryPlusGrosSoldes') };
  const e = (f) => `[${T.en}].[${f}]`, a = (f) => `[${T.acc}].[${f}]`;
  c.query(Q.en, t('Entries with the account name, latest first.', 'Les écritures avec le nom du compte, les plus récentes d\'abord.'),
    `SELECT ${e(F.enId)}, ${e(F.accId)}, ${e(F.stId)}, ${e(F.date)}, ${a(F.acc)} AS [${F.account}], ${e(F.desc)}, ${e(F.ref)}, ${e(F.amount)}, ${e(F.cleared)} FROM [${T.en}] INNER JOIN [${T.acc}] ON ${e(F.accId)} = ${a(F.accId)} ORDER BY ${e(F.date)} DESC`);
  c.query(Q.bal, t('Balance of each account and its entries not yet on a statement, the largest balance first.', 'Solde de chaque compte et écritures pas encore sur un relevé, le plus gros solde d\'abord.'),
    `SELECT ${a(F.acc)} AS [${F.account}], Round(Sum(${e(F.amount)}), 2) AS [${F.balance}], Sum(IIf(${e(F.cleared)} = False, 1, 0)) AS [${F.uncleared}] FROM [${T.acc}] INNER JOIN [${T.en}] ON ${a(F.accId)} = ${e(F.accId)} GROUP BY ${a(F.acc)} ORDER BY Sum(${e(F.amount)}) DESC`);
  c.query(Q.stat, t('Each statement with the total of its cleared entries and the difference left to explain.', 'Chaque relevé avec le total de ses écritures pointées et l\'écart restant à expliquer.'),
    `SELECT [${T.st}].[${F.stId}], ${a(F.acc)} AS [${F.account}], [${T.st}].[${F.stDate}], [${T.st}].[${F.start}], [${T.st}].[${F.end}], Nz(Sum(IIf(${e(F.cleared)}, ${e(F.amount)}, 0)), 0) AS [${F.clearedTotal}], [${T.st}].[${F.end}] - [${T.st}].[${F.start}] - Nz(Sum(IIf(${e(F.cleared)}, ${e(F.amount)}, 0)), 0) AS [${F.diff}], [${T.st}].[${F.rec}] FROM ([${T.st}] INNER JOIN [${T.acc}] ON [${T.st}].[${F.accId}] = ${a(F.accId)}) LEFT JOIN [${T.en}] ON [${T.st}].[${F.stId}] = ${e(F.stId)} GROUP BY [${T.st}].[${F.stId}], ${a(F.acc)}, [${T.st}].[${F.stDate}], [${T.st}].[${F.start}], [${T.st}].[${F.end}], [${T.st}].[${F.rec}] ORDER BY [${T.st}].[${F.stDate}] DESC, ${a(F.acc)}`);
  c.query(Q.unc, t('Entries not yet ticked on a statement.', 'Écritures pas encore pointées sur un relevé.'),
    `SELECT ${e(F.enId)}, ${e(F.date)}, ${a(F.acc)} AS [${F.account}], ${e(F.desc)}, ${e(F.amount)} FROM [${T.en}] INNER JOIN [${T.acc}] ON ${e(F.accId)} = ${a(F.accId)} WHERE ${e(F.cleared)} = False ORDER BY ${e(F.date)} DESC`);
  c.query(Q.ledger, t('The ledger of every account, in date order (source of the running balance report).', 'Le journal de chaque compte, par date (source de l\'état de solde cumulé).'),
    `SELECT ${a(F.acc)} AS [${F.account}], ${e(F.date)}, ${e(F.enId)}, ${e(F.desc)}, ${e(F.amount)} FROM [${T.en}] INNER JOIN [${T.acc}] ON ${e(F.accId)} = ${a(F.accId)} ORDER BY ${a(F.acc)}, ${e(F.date)}, ${e(F.enId)}`);

  c.query(Q.top, t('The balance of each account as a formatted text for the home list.', 'Le solde de chaque compte en texte formaté pour la liste de l\'accueil.'),
    `SELECT ${a(F.acc)} AS [${F.account}], ${c.fmt(`Sum(${e(F.amount)})`, 2)} AS [${F.balance}] FROM [${T.acc}] INNER JOIN [${T.en}] ON ${a(F.accId)} = ${e(F.accId)} GROUP BY ${a(F.acc)} ORDER BY Sum(${e(F.amount)}) DESC`);
  // forms are named here because the reconcile query reads their controls
  const FMREC = t('frmReconcile', 'frmRapprochement'), sdate = `[Forms]![${FMREC}]![${ctlName('txt', F.stDate)}]`, sid = `[Forms]![${FMREC}]![${ctlName('txt', F.stId)}]`, sacc = `[Forms]![${FMREC}]![${ctlName('cbo', F.accId)}]`;
  c.query(Q.rec, t('The entries a statement can take: those already on it, and the account entries up to its date that are on no statement yet.', 'Les écritures que peut prendre un relevé : celles qui y sont déjà et les écritures du compte jusqu\'à sa date qui ne sont sur aucun relevé.'),
    `SELECT ${e(F.enId)}, ${e(F.accId)}, ${e(F.stId)}, ${e(F.date)}, ${e(F.desc)}, ${e(F.ref)}, ${e(F.amount)}, ${e(F.cleared)} FROM [${T.en}] WHERE ${e(F.accId)} = ${sacc} AND (${e(F.stId)} = ${sid} OR (${e(F.stId)} Is Null AND ${e(F.date)} <= ${sdate})) ORDER BY ${e(F.date)}, ${e(F.enId)}`);

  // ---- forms ----
  const FM = { rec: FMREC, entry: t('frmEntry', 'frmÉcriture'), acc: t('frmBankAccount', 'frmCompteBancaire'), unc: t('frmUncleared', 'frmNonPointées'), stat: t('frmStatements', 'frmRelevés'), sub: t('subStatementEntries', 'sfrmÉcrituresRelevé'),
    sub2: t('subAccountStatements', 'sfrmRelevésCompte'), charts: t('frmBalanceChart', 'frmGraphiqueSoldes') };
  const red = '#b42318', num = { TextAlign: 'right', Format: 'currency' };
  const tick = run(act('SetValue', { Item: '[txt5]', Expression: `IIf([chk4], ${sid}, Null)` }), act('SaveRecord'), act('SetValue', { Item: `[Forms]![${FMREC}]![${ctlName('txt', F.end)}]`, Expression: `[Forms]![${FMREC}]![${ctlName('txt', F.end)}]` }));
  c.sub(FM.sub, t('Entries of a statement, with the Cleared check box', 'Écritures d\'un relevé, avec la case Pointée'), query(Q.rec), [[t('Date', 'Date'), F.date, 2.6, { Format: 'shortDate' }], [t('Description', 'Libellé'), F.desc, 7.4], [t('Reference', 'Référence'), F.ref, 2.6], [t('Amount', 'Montant'), F.amount, 2.8, num], [t('Cleared', 'Pointée'), F.cleared, 1.6, { check: true, props: { AfterUpdate: tick } }], ['', F.stId, 0.1, { Visible: false }]]);
  const newStatement = run(iff([{ cond: `IsNull([${ctlName('txt', F.stId)}])`, items: [
    act('SetValue', { Item: `[${ctlName('txt', F.start)}]`, Expression: `Nz(DSum("${F.amount}","${T.en}","${F.accId}=" & [${ctlName('cbo', F.accId)}] & " AND ${F.stId} Is Not Null"),0)` }),
    act('SetValue', { Item: `[${ctlName('txt', F.stDate)}]`, Expression: 'DateSerial(Year(Date()),Month(Date()),28)' }), act('SaveRecord')] }]), act('Requery'));
  const differenceName = 'txtDifference', recName = ctlName('chk', F.rec);
  const reconcile = run(iff([{ cond: `Round([${differenceName}], 2) = 0`, items: [act('SetValue', { Item: `[Forms]![${FM.rec}]![${recName}]`, Expression: 'True' }), act('SaveRecord'),
    act('MessageBox', { Message: t('The statement is reconciled.', 'Le relevé est rapproché.'), Type: 'information', Title: meta.title[lang] })] }],
    [act('MessageBox', { Message: t('The cleared entries do not add up to the statement: tick the missing entries or check the amounts.', 'Les écritures pointées ne correspondent pas au relevé : cochez les écritures manquantes ou vérifiez les montants.'), Type: 'warning', Title: meta.title[lang] })]));
  c.entry(FM.rec, t('Reconcile a statement: tick the entries that appear on it', 'Rapprocher un relevé : cochez les écritures qui y figurent'), table(T.st), t('Reconciliation', 'Rapprochement'), t('Tick every entry that appears on the statement until the difference is zero', 'Cochez chaque écriture du relevé jusqu\'à ce que l\'écart soit nul'), [
    combo(F.accId, t('Account', 'Compte'), 6, `SELECT [${F.accId}], [${F.acc}] FROM [${T.acc}] ORDER BY [${F.acc}]`, '0;3800', { AfterUpdate: newStatement }), fld(F.stId, t('Statement no.', 'Relevé n°'), 2.6, { props: { Locked: true, TabStop: false } }), fld(F.stDate, t('Statement date', 'Date du relevé'), 4, { props: shortDate }),
    fld(F.start, t('Start balance', 'Solde de début'), 3.4, { props: num }), fld(F.end, t('End balance', 'Solde de fin'), 3.4, { props: num }),
    fld(`=Nz(DSum("${F.amount}","${T.en}","${F.stId}=" & [${F.stId}] & " AND ${F.cleared}=True"),0)`, t('Cleared total', 'Total pointé'), 4, { name: 'txtClearedTotal', props: { ...num, Locked: true, TabStop: false } }),
    fld(`=[${F.end}]-[${F.start}]-[txtClearedTotal]`, t('Difference', 'Écart'), 4, { name: differenceName, props: { ...num, Locked: true, TabStop: false, FontWeight: 'bold', FormatConditions: cond({ op: 'expression', a: `Round([${differenceName}],2)<>0`, ...c.S.alert }) } }),
    chk(F.rec, t('Reconciled', 'Rapproché'), 4), raw(5, 1.3, (x, y) => c.k.button('btnNewStatement', x, y + 0.2, 5, t('New statement', 'Nouveau relevé'), run(act('GoToRecord', { Record: 'new' })), { secondary: true })), raw(5, 1.3, (x, y) => c.k.button('btnReconcile', x, y + 0.2, 5, t('Reconcile', 'Rapprocher'), reconcile))], c.below(t('Entries of this statement', 'Écritures de ce relevé'), FM.sub, F.accId, 8), { OrderBy: `${F.stDate} DESC` });
  c.entry(FM.entry, t('Enter an entry', 'Saisir une écriture'), table(T.en), t('Entry', 'Écriture'), t('A deposit is positive, a payment is negative', 'Un dépôt est positif, un paiement est négatif'), [
    combo(F.accId, t('Account', 'Compte'), 6.6, `SELECT [${F.accId}], [${F.acc}] FROM [${T.acc}] ORDER BY [${F.acc}]`, '0;4000'), fld(F.date, t('Date', 'Date'), 4.2, { props: shortDate }), fld(F.amount, t('Amount', 'Montant'), 4, { props: num }),
    fld(F.desc, t('Description', 'Libellé'), 12), fld(F.ref, t('Reference', 'Référence'), 5), chk(F.cleared, t('Cleared', 'Pointée'), 4)]);
  c.sub(FM.sub2, t('Statements of an account', 'Relevés d\'un compte'), table(T.st), [[t('Date', 'Date'), F.stDate, 2.6, { Format: 'shortDate' }], [t('Start', 'Début'), F.start, 3, num], [t('End', 'Fin'), F.end, 3, num],
    [t('Movement', 'Mouvement'), `=[${F.end}]-[${F.start}]`, 3, num], [t('Reconciled', 'Rapproché'), F.rec, 2.4, { check: true }]]);
  c.entry(FM.acc, t('A bank account and its statements', 'Un compte bancaire et ses relevés'), table(T.acc), t('Bank account', 'Compte bancaire'), t('Each account with its statements', 'Chaque compte avec ses relevés'), [fld(F.acc, t('Name', 'Nom'), 8), fld(F.bank, t('Bank', 'Banque'), 5), fld(F.number, t('Account number', 'Numéro de compte'), 5)], c.below(t('Statements', 'Relevés'), FM.sub2, F.accId, 8));
  c.list(FM.unc, t('Entries not yet cleared', 'Écritures pas encore pointées'), query(Q.unc), t('Uncleared entries', 'Écritures non pointées'), t('Latest first; these still wait for a statement', 'Les plus récentes d\'abord ; elles attendent un relevé'), [
    [t('Date', 'Date'), F.date, 2.8, { Format: 'shortDate' }], [t('Account', 'Compte'), F.account, 5], [t('Description', 'Libellé'), F.desc, 8], [t('Amount', 'Montant'), F.amount, 3.4, { ...num, FormatConditions: cond({ op: 'expression', a: `[${F.amount}]<0`, ...c.S.alert }) }]],
    { totals: [[t('Total', 'Total'), `=DSum("${F.amount}","${Q.unc}")`, 13.5, 4, { Format: 'currency', TextAlign: 'right' }]], props: { OrderBy: `${F.date} DESC` } });
  c.list(FM.stat, t('Every statement and its difference', 'Tous les relevés et leur écart'), query(Q.stat), t('Statements', 'Relevés'), t('A difference in red means the statement is not reconciled', 'Un écart en rouge signifie que le relevé n\'est pas rapproché'), [
    [t('Date', 'Date'), F.stDate, 2.6, { Format: 'shortDate' }], [t('Account', 'Compte'), F.account, 4.6], [t('Start', 'Début'), F.start, 3.2, num], [t('End', 'Fin'), F.end, 3.2, num], [t('Cleared', 'Pointé'), F.clearedTotal, 3.2, num],
    [t('Difference', 'Écart'), F.diff, 3.2, { ...num, FormatConditions: cond({ op: 'expression', a: `Round([${F.diff}],2)<>0`, ...c.S.alert }) }]], { props: { OrderBy: `${F.stDate} DESC` } });
  c.page(FM.charts, t('Balance of each account', 'Solde de chaque compte'), t('Balances', 'Soldes'), t('The balance of each account today', 'Le solde de chaque compte aujourd\'hui'), [
    c.chart('chtBalances', 0.6, 0.3, 22.8, 9.2, { type: 'columnClustered', source: query(Q.bal), axis: F.account, values: [F.balance], names: [t('Balance', 'Solde')], title: t('Balance by account', 'Solde par compte') })], 9.8);

  // ---- reports ----
  c.report({ name: t('rptLedger', 'rptJournal'), description: t('The ledger of each account with a running balance', 'Le journal de chaque compte avec un solde cumulé'), source: Q.ledger, title: t('Account ledger', 'Journal des comptes'), sub: t('Every entry in date order with the running balance', 'Chaque écriture par date avec le solde cumulé'), group: { field: F.account },
    cols: [[t('Date', 'Date'), F.date, 2.6, { Format: 'shortDate' }], [t('Description', 'Libellé'), F.desc, 7.4], [t('Amount', 'Montant'), F.amount, 3.6, { ...num, sum: true }], [t('Balance', 'Solde'), F.amount, 3.6, { ...num, RunningSum: 'overGroup', FontWeight: 'bold' }]], order: `${F.account}, ${F.date}`, grand: t('All accounts', 'Tous les comptes') });
  c.report({ name: t('rptStatements', 'rptRelevés'), description: t('Statements by account with their difference', 'Les relevés par compte avec leur écart'), source: Q.stat, title: t('Statements', 'Relevés'), sub: t('Start, end, cleared total and difference', 'Début, fin, total pointé et écart'), group: { field: F.account },
    cols: [[t('Date', 'Date'), F.stDate, 2.6, { Format: 'shortDate' }], [t('Start', 'Début'), F.start, 3.4, num], [t('End', 'Fin'), F.end, 3.4, num], [t('Cleared', 'Pointé'), F.clearedTotal, 3.4, num], [t('Difference', 'Écart'), F.diff, 3.4, num]], order: `${F.account}, ${F.stDate}` });

  // ---- dashboard ----
  c.dash({ name: t('frmHome', 'frmAccueil'), appTitle: t('Bank accounts', 'Comptes bancaires'), sub: `="${t('Reconciliation', 'Rapprochement')} · " & DCount("*","${T.en}") & " ${t('entries on', 'écritures sur')} " & DCount("*","${T.acc}") & " ${t('accounts', 'comptes')}"`,
    nav: [[t('Overview', 'Vue d\'ensemble'), run(act('Beep'))], [t('Reconcile', 'Rapprocher'), c.open(FM.rec)], [t('New entry', 'Nouvelle écriture'), c.open(FM.entry)], [t('Statements', 'Relevés'), c.open(FM.stat)], [t('Uncleared', 'Non pointées'), c.open(FM.unc)],
      [t('Balances', 'Soldes'), c.open(FM.charts)], [t('Ledger report', 'État du journal'), c.openRpt(t('rptLedger', 'rptJournal'))], [t('Accounts', 'Comptes'), c.open(FM.acc)]],
    kpis: [[t('Total balance', 'Solde total'), money0(`DSum("${F.amount}","${T.en}")`)], [t('Open statements', 'Relevés à rapprocher'), `=DCount("*","${T.st}","${F.rec}=False")`], [t('Uncleared', 'Non pointées'), `=DCount("*","${T.en}","${F.cleared}=False")`]],
    list: { source: Q.top, name: F.account, qty: F.balance, unit: '', qtyWidth: 130 },
    buttons: [[t('Reconcile', 'Rapprocher'), c.open(FM.rec)], [t('New entry', 'Nouvelle écriture'), run(act('OpenForm', { FormName: FM.entry, DataMode: 'add' }))]] });
  return c.finish({ relationsLayout: { [T.acc]: { x: 30, y: 60 }, [T.st]: { x: 330, y: 30 }, [T.en]: { x: 330, y: 230 } } });
}
