// M04 Loans and mortgages (Guichet): loans and their payment schedules; a Python function builds the amortization schedule; remaining balance, next due and overdue installments.
import { auto, text, money, dbl, int, date, yes, table, query, today, DAY, run, act, CATEGORIES } from '../lib.mjs';
import { fk } from '../data/helpers.mjs';
import { start, cond, J, ctlName } from '../data/batch-m1.mjs';

export const meta = {
  id: 'm04', series: 'template', order: 4, style: 'guichet', icon: 'Banknote',
  category: CATEGORIES.personalFinance,
  title: { en: 'Loans and mortgages', fr: 'Prêts et crédits immobiliers' },
  description: { en: 'Keep every loan with its amortization schedule: a button builds the schedule from the amount, the rate and the term, you tick each installment as it is paid, and you always see the remaining balance, the interest paid and the next due dates.',
    fr: 'Gardez chaque prêt avec son tableau d\'amortissement : un bouton construit l\'échéancier à partir du montant, du taux et de la durée, vous cochez chaque échéance payée, et vous voyez toujours le capital restant dû, les intérêts payés et les prochaines échéances.' },
  tags: { en: ['loans', 'mortgage', 'amortization', 'schedule', 'interest'], fr: ['prêts', 'crédit immobilier', 'amortissement', 'échéancier', 'intérêts'] },
};

const round2 = (x) => Math.round(x * 100) / 100;
/** The amortization schedule: [{ no, due, payment, interest, principal, balance }] with the last installment settling the balance. */
export function schedule(principal, annualRate, months, startIso) {
  const r = annualRate / 1200, pay = r === 0 ? round2(principal / months) : round2((principal * r) / (1 - (1 + r) ** -months));
  let bal = principal; const out = [];
  for (let i = 1; i <= months; i++) {
    const [y0, m0, d0] = startIso.split('-').map(Number), tm = m0 - 1 + i - 1, ty = y0 + Math.floor(tm / 12), tmo = ((tm % 12) + 12) % 12;
    const d = new Date(Date.UTC(ty, tmo, Math.min(d0, new Date(Date.UTC(ty, tmo + 1, 0)).getUTCDate())));   // a 31st falls on the last day of a shorter month
    const interest = round2(bal * r); let principalPart = round2(pay - interest); if (i === months) principalPart = bal;
    bal = round2(bal - principalPart);
    out.push({ no: i, due: d.toISOString().slice(0, 10), payment: round2(principalPart + interest), interest, principal: principalPart, balance: bal });
  }
  return { monthly: pay, rows: out };
}

export function build(lang) {
  const c = start(lang, meta, 2104), { t, h } = c, { fld, combo, chk, raw, shortDate } = h;
  const money0 = c.money0;
  const T = { loan: t('Loans', 'Prêts'), pay: t('Payments', 'Échéances') };
  const KINDS = [t('Mortgage', 'Prêt immobilier'), t('Car loan', 'Crédit auto'), t('Personal loan', 'Prêt personnel'), t('Student loan', 'Prêt étudiant')];
  const F = { id: t('LoanID', 'PrêtID'), name: t('LoanName', 'NomPrêt'), lender: t('Lender', 'Prêteur'), kind: t('Kind', 'Nature'), principal: t('Principal', 'Capital'), rate: t('AnnualRate', 'TauxAnnuel'), months: t('Months', 'Mois'),
    start: t('StartDate', 'DatePremièreÉchéance'), monthly: t('MonthlyPayment', 'Mensualité'), payId: t('PaymentID', 'ÉchéanceID'), no: t('No', 'Numéro'), due: t('DueDate', 'DateÉchéance'), amount: t('Payment', 'Versement'),
    interest: t('Interest', 'Intérêts'), part: t('PrincipalPart', 'CapitalAmorti'), balance: t('Balance', 'CapitalRestant'), paid: t('Paid', 'Payée'), loan: t('Loan', 'Prêt'), remaining: t('Remaining', 'ResteDû'),
    paidCount: t('InstallmentsPaid', 'ÉchéancesPayées'), interestPaid: t('InterestPaid', 'IntérêtsPayés'), next: t('NextDue', 'ProchaineÉchéance'), year: t('Year', 'Année') };

  // ---- data ----
  const nowMs = today(), todayIso = new Date(nowMs).toISOString().slice(0, 10);
  const startAgo = (m) => { const d = new Date(nowMs); d.setUTCMonth(d.getUTCMonth() - m); d.setUTCDate(5); return d.toISOString().slice(0, 10); };
  const loans = [
    [t('Family home', 'Maison familiale'), t('Harbor Mortgage Bank', 'Banque Hypothécaire du Port'), 0, 240000, 3.1, 300, startAgo(36)],
    [t('Family car', 'Voiture familiale'), t('Maple Auto Finance', 'Crédit Auto Érable'), 1, 18500, 4.9, 60, startAgo(20)],
    [t('Kitchen works', 'Travaux de cuisine'), t('Northwind Credit', 'Crédit du Nord'), 2, 7200, 6.5, 36, startAgo(14)],
    [t('Student loan', 'Prêt d\'études'), t('Education Fund', 'Fonds Études'), 3, 12000, 2.2, 96, startAgo(40)]];
  const loanRows = [], payRows = [];
  loans.forEach(([name, lender, kind, principal, rate, months, start], i) => {
    const s = schedule(principal, rate, months, start);
    loanRows.push({ [F.name]: name, [F.lender]: lender, [F.kind]: KINDS[kind], [F.principal]: principal, [F.rate]: rate, [F.months]: months, [F.start]: start, [F.monthly]: s.monthly });
    s.rows.forEach((x) => payRows.push({ [F.id]: i + 1, [F.no]: x.no, [F.due]: x.due, [F.amount]: x.payment, [F.interest]: x.interest, [F.part]: x.principal, [F.balance]: x.balance, [F.paid]: x.due <= todayIso }));
  });
  c.table(T.loan, t('The loans: amount, yearly rate and number of monthly installments.', 'Les prêts : montant, taux annuel et nombre de mensualités.'),
    [auto(F.id), text(F.name, 60, { required: true }), text(F.lender, 60), text(F.kind, 30, { required: true }), money(F.principal, { required: true, format: 'Currency', validationRule: '>0', validationText: t('The principal must be above 0.', 'Le capital doit être supérieur à 0.') }),
      dbl(F.rate, { required: true, validationRule: 'Between 0 And 30', validationText: t('The yearly rate is between 0 and 30 %.', 'Le taux annuel est compris entre 0 et 30 %.') }), int(F.months, { required: true, validationRule: 'Between 1 And 480', validationText: t('The term is 1 to 480 months.', 'La durée est de 1 à 480 mois.') }),
      date(F.start, { required: true }), money(F.monthly, { format: 'Currency' })], loanRows);
  c.table(T.pay, t('The amortization schedule: one row per monthly installment, with the interest and principal parts.', 'Le tableau d\'amortissement : une ligne par mensualité, avec la part d\'intérêts et la part de capital.'),
    [auto(F.payId), fk(F.id), int(F.no, { required: true }), date(F.due, { required: true, indexed: 'yesDuplicates' }), money(F.amount, { format: 'Currency' }), money(F.interest, { format: 'Currency' }), money(F.part, { format: 'Currency' }), money(F.balance, { format: 'Currency' }), yes(F.paid)],
    payRows, { indexes: [{ name: t('InstallmentIndex', 'IndexÉchéance'), fields: [F.id, F.no] }] });
  c.rel(T.loan, F.id, T.pay, F.id, 'LoansPayments', { cascadeDelete: true });

  // ---- queries ----
  const Q = { status: t('qryLoanStatus', 'qryÉtatPrêts'), next: t('qryNextDue', 'qryProchainesÉchéances'), over: t('qryOverdue', 'qryEnRetard'), sched: t('qrySchedule', 'qryÉchéancier'), pivot: t('qryXtabInterestByYear', 'qryAnalyseIntérêtsParAnnée') };
  const l = (f) => `[${T.loan}].[${f}]`, p = (f) => `[${T.pay}].[${f}]`;
  c.query(Q.status, t('Each loan with the installments paid, the principal still owed, the interest paid and the next due date; the largest balance first.', 'Chaque prêt avec les échéances payées, le capital restant dû, les intérêts payés et la prochaine échéance ; le plus gros reste dû d\'abord.'),
    `SELECT ${l(F.id)}, ${l(F.name)}, ${l(F.kind)}, ${l(F.principal)}, ${l(F.monthly)}, Sum(IIf(${p(F.paid)}, 1, 0)) AS [${F.paidCount}], Round(${l(F.principal)} - Sum(IIf(${p(F.paid)}, ${p(F.part)}, 0)), 2) AS [${F.remaining}], Round(Sum(IIf(${p(F.paid)}, ${p(F.interest)}, 0)), 2) AS [${F.interestPaid}], Min(IIf(${p(F.paid)} = False, ${p(F.due)}, Null)) AS [${F.next}] FROM [${T.loan}] INNER JOIN [${T.pay}] ON ${l(F.id)} = ${p(F.id)} GROUP BY ${l(F.id)}, ${l(F.name)}, ${l(F.kind)}, ${l(F.principal)}, ${l(F.monthly)} ORDER BY ${l(F.principal)} - Sum(IIf(${p(F.paid)}, ${p(F.part)}, 0)) DESC`);
  c.query(Q.next, t('The three loans whose next installment is due first (the dashboard list).', 'Les trois prêts dont la prochaine échéance tombe en premier, avec sa date et la mensualité en texte (la liste de l\'accueil).'),
    `SELECT TOP 3 ${l(F.name)}, Format(Min(${p(F.due)}), "Short Date") & " · " & ${c.fmt(l(F.monthly))} AS [${F.next}] FROM [${T.loan}] INNER JOIN [${T.pay}] ON ${l(F.id)} = ${p(F.id)} WHERE ${p(F.paid)} = False GROUP BY ${l(F.name)}, ${l(F.monthly)} ORDER BY Min(${p(F.due)}), ${l(F.name)}`);
  c.query(Q.over, t('Installments past their due date and not ticked as paid, the oldest first.', 'Échéances dépassées et non cochées comme payées, les plus anciennes d\'abord.'),
    `SELECT ${p(F.payId)}, ${l(F.name)} AS [${F.loan}], ${p(F.no)}, ${p(F.due)}, ${p(F.amount)} FROM [${T.loan}] INNER JOIN [${T.pay}] ON ${l(F.id)} = ${p(F.id)} WHERE ${p(F.paid)} = False AND ${p(F.due)} < Date() ORDER BY ${p(F.due)}`);
  c.query(Q.sched, t('The full schedule of every loan (source of the schedule report).', 'L\'échéancier complet de chaque prêt (source de l\'état échéancier).'),
    `SELECT ${l(F.name)} AS [${F.loan}], ${p(F.no)}, ${p(F.due)}, ${p(F.amount)}, ${p(F.interest)}, ${p(F.part)}, ${p(F.balance)}, ${p(F.paid)} FROM [${T.loan}] INNER JOIN [${T.pay}] ON ${l(F.id)} = ${p(F.id)} ORDER BY ${l(F.name)}, ${p(F.no)}`);
  c.direct(Q.pivot, t('Interest due each year, one row per loan.', 'Intérêts dus chaque année, une ligne par prêt.'),
    `TRANSFORM Sum(${p(F.interest)}) SELECT ${l(F.name)} FROM [${T.loan}] INNER JOIN [${T.pay}] ON ${l(F.id)} = ${p(F.id)} GROUP BY ${l(F.name)} PIVOT Year(${p(F.due)})`);

  // ---- Python: build the amortization schedule of the loan shown on the form ----
  const TITLE = meta.title[lang], ctl = (f) => ctlName('txt', f);
  c.module(t('Amortization', 'Amortissement'), t('Builds the amortization schedule of the loan shown on the form.', 'Construit le tableau d\'amortissement du prêt affiché dans le formulaire.'), `import basecraft


def build_schedule():
    ${J(t('Rebuilds the schedule of the current loan; installments already paid keep their tick.', 'Reconstruit l\'échéancier du prêt affiché ; les échéances déjà payées gardent leur coche.'))}
    loan_id = me[${J(ctl(F.id))}].value
    principal = me[${J(ctl(F.principal))}].value
    rate = me[${J(ctl(F.rate))}].value
    months = me[${J(ctl(F.months))}].value
    first = me[${J(ctl(F.start))}].value
    if not loan_id or not principal or rate is None or not months or not first:
        msgbox(${J(t('Fill in and save the amount, the rate, the term and the first due date first.', 'Renseignez et enregistrez d\'abord le capital, le taux, la durée et la première échéance.'))}, icon="warning", title=${J(TITLE)})
        return
    monthly_rate = rate / 1200
    if monthly_rate == 0:
        payment = round(principal / months, 2)
    else:
        payment = round(principal * monthly_rate / (1 - (1 + monthly_rate) ** -months), 2)
    try:
        with transaction():
            paid_numbers = set()
            for row in db.open_recordset(${J(`SELECT [${F.no}] FROM [${T.pay}] WHERE [${F.paid}] = True AND [${F.id}] = `)} + str(int(loan_id))):
                paid_numbers.add(int(row[${J(F.no)}]))
            db.execute(${J(`DELETE FROM [${T.pay}] WHERE [${F.id}] = `)} + str(int(loan_id)))
            balance = float(principal)
            for number in range(1, int(months) + 1):
                interest = round(balance * monthly_rate, 2)
                part = round(payment - interest, 2)
                if number == months:
                    part = round(balance, 2)
                balance = round(balance - part, 2)
                year = first.year + (first.month - 1 + number - 1) // 12
                month = (first.month - 1 + number - 1) % 12 + 1
                leap = year % 4 == 0 and (year % 100 != 0 or year % 400 == 0)
                last_day = [31, 29 if leap else 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1]
                due = f"{year:04d}-{month:02d}-{min(first.day, last_day):02d}"
                db.execute(${J(`INSERT INTO [${T.pay}] ([${F.id}], [${F.no}], [${F.due}], [${F.amount}], [${F.interest}], [${F.part}], [${F.balance}], [${F.paid}]) VALUES (`)} + f"{int(loan_id)}, {number}, #{due}#, {round(part + interest, 2)}, {interest}, {part}, {balance}, {number in paid_numbers})")
            db.execute(${J(`UPDATE [${T.loan}] SET [${F.monthly}] = `)} + str(payment) + ${J(` WHERE [${F.id}] = `)} + str(int(loan_id)))
    except basecraft.BaseCraftError as e:
        msgbox(${J(t('The schedule was not built: ', 'L\'échéancier n\'a pas été construit : '))} + e.description, icon="critical", title=${J(TITLE)})
        return
    me.requery()
    msgbox(f${J(t('Schedule built: {months} installments of {payment:.2f}.', 'Échéancier construit : {months} mensualités de {payment:.2f}.'))}, title=${J(TITLE)})
`);

  // ---- forms ----
  const FM = { loan: t('frmLoan', 'frmPrêt'), pay: t('frmInstallment', 'frmÉchéance'), loans: t('frmLoans', 'frmPrêts'), over: t('frmOverdue', 'frmEnRetard'), charts: t('frmLoanCharts', 'frmGraphiquesPrêts'), sub: t('subLoanPayments', 'sfrmÉchéancesPrêt') };
  const red = '#b42318', num = { TextAlign: 'right', Format: 'currency' };
  c.sub(FM.sub, t('The schedule of a loan with the Paid check box', 'L\'échéancier d\'un prêt avec la case Payée'), table(T.pay), [[t('No', 'N°'), F.no, 1.2, { TextAlign: 'right' }], [t('Due', 'Échéance'), F.due, 2.6, { Format: 'shortDate' }], [t('Payment', 'Versement'), F.amount, 2.8, num], [t('Interest', 'Intérêts'), F.interest, 2.6, num],
    [t('Principal', 'Capital'), F.part, 2.6, num], [t('Balance', 'Reste'), F.balance, 3, num], [t('Paid', 'Payée'), F.paid, 1.4, { check: true }]], { OrderBy: `${F.no}` });
  c.entry(FM.loan, t('A loan with its schedule', 'Un prêt avec son échéancier'), table(T.loan), t('Loan', 'Prêt'), t('Build schedule needs Enable Content; tick each installment when it is paid', 'Construire l\'échéancier demande Activer le contenu ; cochez chaque échéance payée'), [
    fld(F.id, t('Loan no.', 'N° de prêt'), 2.4, { props: { Locked: true, TabStop: false } }), fld(F.name, t('Name', 'Nom'), 7), fld(F.lender, t('Lender', 'Prêteur'), 7), combo(F.kind, t('Kind', 'Nature'), 4.4, KINDS.join(';'), '4000', { RowSourceType: 'valueList', ColumnCount: 1, BoundColumn: 1 }),
    fld(F.principal, t('Principal', 'Capital'), 3.6, { props: num }), fld(F.rate, t('Yearly rate (%)', 'Taux annuel (%)'), 3.4), fld(F.months, t('Months', 'Mois'), 2.6), fld(F.start, t('First due date', 'Première échéance'), 3.8, { props: shortDate }), fld(F.monthly, t('Monthly payment', 'Mensualité'), 3.6, { props: { ...num, Locked: true, TabStop: false } }),
    fld(`=DLookup("${F.remaining}","${Q.status}","${F.id}=" & [${F.id}])`, t('Still owed', 'Reste dû'), 3.6, { name: 'txtRemaining', props: { ...num, Locked: true, TabStop: false, FontWeight: 'bold' } }),
    raw(5, 1.3, (x, y) => c.k.button('btnSchedule', x, y + 0.2, 5, t('Build schedule', 'Construire l\'échéancier'), '=build_schedule()'))],
  (top) => ({ controls: [h.kick('lblSubHead', top + 0.2, t('Amortization schedule', 'Tableau d\'amortissement')), h.sub('subPayments', 1.2, top + 0.9, 18.4, 7.4, FM.sub, F.id)], height: 9 }));
  c.entry(FM.pay, t('Enter or correct one installment', 'Saisir ou corriger une échéance'), table(T.pay), t('Installment', 'Échéance'), t('Tick Paid when the installment has left your account', 'Cochez Payée quand l\'échéance a été prélevée'), [
    combo(F.id, t('Loan', 'Prêt'), 8, `SELECT [${F.id}], [${F.name}] FROM [${T.loan}] ORDER BY [${F.name}]`, '0;6000'), fld(F.no, t('Installment no.', 'N° d\'échéance'), 3.4), fld(F.due, t('Due date', 'Échéance'), 4, { props: shortDate }),
    fld(F.amount, t('Payment', 'Versement'), 3.6, { props: num }), fld(F.interest, t('Interest', 'Intérêts'), 3.6, { props: num }), fld(F.part, t('Principal', 'Capital'), 3.6, { props: num }), chk(F.paid, t('Paid', 'Payée'), 3)]);
  c.list(FM.loans, t('Every loan and what is left to pay', 'Chaque prêt et ce qui reste à payer'), query(Q.status), t('Loans', 'Prêts'), t('The largest remaining balance first', 'Le plus gros reste dû d\'abord'), [
    [t('Loan', 'Prêt'), F.name, 4.6, { FontWeight: 'bold' }], [t('Kind', 'Nature'), F.kind, 3.2], [t('Principal', 'Capital'), F.principal, 2.8, num], [t('Monthly', 'Mensualité'), F.monthly, 2.6, num], [t('Paid', 'Payées'), F.paidCount, 1.6, { TextAlign: 'right' }], [t('Still owed', 'Reste dû'), F.remaining, 3, { ...num, FontWeight: 'bold' }], [t('Next due', 'Prochaine'), F.next, 2.4, { Format: 'shortDate' }]],
    { totals: [[t('Total still owed', 'Total restant dû'), `=DSum("${F.remaining}","${Q.status}")`, 11.5, 4.6, { Format: 'currency', TextAlign: 'right' }]] });
  c.list(FM.over, t('Installments past due and not paid', 'Échéances dépassées non payées'), query(Q.over), t('Overdue installments', 'Échéances en retard'), t('Tick them as paid in the loan form once settled', 'Cochez-les comme payées dans le formulaire du prêt une fois réglées'), [
    [t('Loan', 'Prêt'), F.loan, 6, { FontWeight: 'bold' }], [t('No', 'N°'), F.no, 1.6, { TextAlign: 'right' }], [t('Due', 'Échéance'), F.due, 3, { Format: 'shortDate', FormatConditions: cond({ op: 'expression', a: `[${F.due}]<Date()`, ...c.S.alert }) }], [t('Payment', 'Versement'), F.amount, 3.4, num]]);
  c.page(FM.charts, t('Interest against principal and balance by loan', 'Intérêts et capital, reste dû par prêt'), t('Charts', 'Graphiques'), t('How each year\'s payments split, and what is still owed on every loan', 'La répartition des versements de chaque année et ce qui reste dû sur chaque prêt'), [
    c.chart('chtSplit', 0.6, 0.3, 22.8, 8, { type: 'columnStacked', source: table(T.pay), axis: F.due, group: 'year', values: [F.part, F.interest], names: [t('Principal', 'Capital'), t('Interest', 'Intérêts')], title: t('Yearly payments: principal and interest', 'Versements annuels : capital et intérêts') }),
    c.chart('chtOwed', 0.6, 8.6, 22.8, 7, { type: 'columnClustered', source: query(Q.status), axis: F.name, values: [F.remaining], names: [t('Still owed', 'Reste dû')], title: t('Still owed by loan', 'Reste dû par prêt') })], 15.4);

  // ---- reports ----
  c.report({ name: t('rptLoanSummary', 'rptSynthèsePrêts'), description: t('The loans by kind with what is still owed', 'Les prêts par nature avec ce qui reste dû'), source: Q.status, title: t('Loan summary', 'Synthèse des prêts'), sub: t('By kind, with the remaining balance', 'Par nature, avec le capital restant dû'), group: { field: F.kind },
    cols: [[t('Loan', 'Prêt'), F.name, 4.8, { FontWeight: 'bold' }], [t('Principal', 'Capital'), F.principal, 3.2, { ...num, sum: true }], [t('Paid', 'Payées'), F.paidCount, 1.6, { TextAlign: 'right' }], [t('Interest paid', 'Intérêts payés'), F.interestPaid, 3.2, num], [t('Still owed', 'Reste dû'), F.remaining, 3.2, { ...num, sum: true }]],
    order: `${F.kind}, ${F.remaining} DESC`, grand: t('All loans', 'Tous les prêts') });
  c.report({ name: t('rptSchedule', 'rptÉchéancier'), description: t('The amortization schedule of every loan', 'Le tableau d\'amortissement de chaque prêt'), source: Q.sched, title: t('Amortization schedule', 'Tableau d\'amortissement'), sub: t('One block per loan with interest and principal totals', 'Un bloc par prêt avec les totaux d\'intérêts et de capital'), group: { field: F.loan },
    cols: [[t('No', 'N°'), F.no, 1.2, { TextAlign: 'right' }], [t('Due', 'Échéance'), F.due, 2.6, { Format: 'shortDate' }], [t('Payment', 'Versement'), F.amount, 3, num], [t('Interest', 'Intérêts'), F.interest, 2.8, { ...num, sum: true }], [t('Principal', 'Capital'), F.part, 3, { ...num, sum: true }], [t('Balance', 'Reste'), F.balance, 3, num]],
    order: `${F.loan}, ${F.no}` });

  // ---- dashboard ----
  c.dash({ name: t('frmHome', 'frmAccueil'), appTitle: t('Loans', 'Prêts'), sub: `=DCount("*","${T.loan}") & " ${t('loans · next installments due first below', 'prêts · prochaines échéances ci-dessous')}"`,
    nav: [[t('Overview', 'Vue d\'ensemble'), run(act('Beep'))], [t('Loans', 'Prêts'), c.open(FM.loans)], [t('Loan form', 'Fiche prêt'), c.open(FM.loan)], [t('Overdue', 'En retard'), c.open(FM.over)], [t('Installment', 'Échéance'), c.open(FM.pay)],
      [t('Charts', 'Graphiques'), c.open(FM.charts)], [t('Summary', 'Synthèse'), c.openRpt(t('rptLoanSummary', 'rptSynthèsePrêts'))], [t('Schedule', 'Échéancier'), c.openRpt(t('rptSchedule', 'rptÉchéancier'))]],
    kpis: [[t('Still owed', 'Reste dû'), money0(`DSum("${F.remaining}","${Q.status}")`)], [t('Per month', 'Par mois'), money0(`DSum("${F.monthly}","${T.loan}")`)], [t('Overdue', 'En retard'), `=DCount("*","${Q.over}")`]],
    list: { source: Q.next, name: F.name, qty: F.next, unit: '', qtyWidth: 170 },
    buttons: [[t('Loans', 'Prêts'), c.open(FM.loans)], [t('Overdue', 'En retard'), c.open(FM.over)]] });
  return c.finish({ allowEmpty: [Q.over], relationsLayout: { [T.loan]: { x: 30, y: 60 }, [T.pay]: { x: 340, y: 60 } } });
}
