// M36 Music or sports lessons (Dragée). English and French from one structure: t(en, fr) picks the text.
// A school of private lessons: weekly lessons per student, teachers, payments and a balance; Python settles a student's balance.
import { CATEGORIES } from '../lib.mjs';
import { toolbox, dow, todayIso, J, run, act, table, query, auto, text, int, money, dbl, date, fk, lk, addDays, round2 } from '../data/batch-m4.mjs';

export const meta = {
  id: 'm36', series: 'template', order: 36, style: 'dragee', icon: 'Music',
  category: CATEGORIES.education,
  title: { en: 'Music and sports lessons', fr: 'Cours de musique et de sport' },
  description: { en: 'A school of private lessons: weekly lessons for each student, teachers, payments and balances, a month of upcoming lessons, and a button that settles a student\'s balance.',
    fr: 'Une école de cours particuliers : cours hebdomadaires de chaque élève, professeurs, paiements et soldes, un mois de cours à venir, et un bouton qui règle le solde d\'un élève.' },
  tags: { en: ['lessons', 'music', 'sports', 'students', 'payments', 'schedule'], fr: ['cours', 'musique', 'sport', 'élèves', 'paiements', 'planning'] },
};

export function build(lang) {
  const x = toolbox(lang, meta.style, 3601);
  const { t, r, k, N, tb, q, dq, rows, fc, bad, warn, good, open, rg, entry, lst, sublist, subctl, kick, page, chart, ser, colors, fld, combo, shortDate, rels } = x;
  const T = N({ disc: ['Disciplines', 'Disciplines'], teacher: ['Teachers', 'Professeurs'], student: ['Students', 'Élèves'], lesson: ['LessonBookings', 'Cours'], pay: ['Payments', 'Paiements'] });
  const F = N({ dId: ['DisciplineID', 'DisciplineID'], dName: ['Discipline', 'Discipline'], family: ['Family', 'Famille'], rate: ['HourlyRate', 'TarifHoraire'], tId: ['TeacherID', 'ProfesseurID'], tName: ['TeacherName', 'NomProfesseur'],
    sId: ['StudentID', 'ÉlèveID'], first: ['FirstName', 'Prénom'], last: ['LastName', 'Nom'], email: ['Email', 'Courriel'], phone: ['Phone', 'Téléphone'], sName: ['StudentName', 'NomÉlève'],
    lId: ['LessonID', 'CoursID'], day: ['LessonDate', 'DateCours'], min: ['Minutes', 'Minutes'], status: ['Status', 'Statut'], price: ['Price', 'Montant'], label: ['LessonLabel', 'LibelléCours'],
    pId: ['PaymentID', 'PaiementID'], pDate: ['PaymentDate', 'DatePaiement'], amount: ['Amount', 'Somme'], method: ['Method', 'Moyen'], billed: ['Billed', 'Facturé'], paid: ['Paid', 'Réglé'], bal: ['Balance', 'Solde'], hours: ['Hours', 'Heures'], nLes: ['Lessons', 'NbCours'], month: ['Month', 'Mois'], note: ['Note', 'Remarque'], owed: ['Owed', 'Dû'], credit: ['Credit', 'Avoir'] });
  const ST = { plan: t('Planned', 'Prévu'), done: t('Done', 'Donné'), canc: t('Cancelled', 'Annulé') };
  const MET = [t('Card', 'Carte'), t('Transfer', 'Virement'), t('Cash', 'Espèces')];
  const q2 = (s) => s.replace(/'/g, "''");
  const c = (a, b) => `[${a}].[${b}]`;
  const cur = t('$', '€');
  const fmtMoney = (expr) => t(`Format(${expr},"$#,##0")`, `Format(${expr},"#,##0") & " €"`);

  // --- Data ---
  const base0 = todayIso();
  const discs = [[t('Piano', 'Piano'), t('Music', 'Musique'), 48], [t('Guitar', 'Guitare'), t('Music', 'Musique'), 42], [t('Violin', 'Violon'), t('Music', 'Musique'), 50], [t('Singing', 'Chant'), t('Music', 'Musique'), 45],
    [t('Tennis', 'Tennis'), t('Sports', 'Sport'), 40], [t('Swimming', 'Natation'), t('Sports', 'Sport'), 36], [t('Yoga', 'Yoga'), t('Sports', 'Sport'), 32], [t('Climbing', 'Escalade'), t('Sports', 'Sport'), 38]];
  const teachers = Array.from({ length: 8 }, (_, i) => { const p = x.person(i + 5); return { [F.tName]: `${p.first} ${p.last}` }; });
  const students = Array.from({ length: 44 }, (_, i) => { const p = x.person(i + 40); return { [F.first]: p.first, [F.last]: p.last, [F.email]: x.email(p.first, p.last, 'mail.example'), [F.phone]: x.phone(i + 7) }; });
  const lessons = [], pays = [];
  students.forEach((_, si) => {
    const d = (si * 3 + r.rnd(2)) % discs.length, mins = [30, 45, 60][r.rnd(3)], wd = 1 + r.rnd(6);   // Monday to Saturday, never Sunday
    let first = -133 + r.rnd(40); while (dow(addDays(base0, first)) !== wd) first++;
    let off = first;
    const perMonth = {};
    for (; off <= 28; off += 7) {
      const canc = off < 0 && r.chance(0.09);
      const status = off >= 0 ? ST.plan : canc ? ST.canc : ST.done;
      const price = round2(discs[d][2] * mins / 60);
      lessons.push({ stu: si + 1, tea: d + 1, dis: d + 1, day: addDays(base0, off), min: mins, status, price });
      if (status === ST.done) { const m = addDays(base0, off).slice(0, 7); perMonth[m] = (perMonth[m] || 0) + price; }
    }
    const cut = base0.slice(0, 7);
    if (si % 9 === 4) pays.push({ stu: si + 1, day: addDays(base0, first - 1), amount: round2(discs[d][2] * mins / 60 * 4), method: MET[1] });   // paid in advance: the student keeps a credit of four lessons
    const lagger = si % 4 === 1;
    Object.keys(perMonth).sort().forEach((m) => {
      if (m >= cut) return;
      const prev = new Date(Date.UTC(+cut.slice(0, 4), +cut.slice(5, 7) - 2, 1)).toISOString().slice(0, 7);
      if (lagger && m >= prev) return;
      pays.push({ stu: si + 1, day: ((d2) => (d2 > base0 ? base0 : d2))(addDays(`${m}-28`, 3 + r.rnd(6))), amount: round2(perMonth[m]), method: MET[r.rnd(3)] });
    });
  });
  const teacherOf = (di) => di;
  tb(T.disc, t('Disciplines and their hourly rate.', 'Disciplines et leur tarif horaire.'), [auto(F.dId), text(F.dName, 30, { required: true, indexed: 'yesNoDuplicates' }), text(F.family, 20, { required: true, lookup: { kind: 'values', values: [t('Music', 'Musique'), t('Sports', 'Sport')], limitToList: true } }),
    money(F.rate, { format: 'Currency', required: true, validationRule: '>0', validationText: t('The rate must be above zero.', 'Le tarif doit être supérieur à zéro.') })]);
  tb(T.teacher, t('The teachers.', 'Les professeurs.'), [auto(F.tId), text(F.tName, 60, { required: true })]);
  tb(T.student, t('The students.', 'Les élèves.'), [auto(F.sId), text(F.first, 40, { required: true }), text(F.last, 40, { required: true, indexed: 'yesDuplicates' }), text(F.email, 80), text(F.phone, 30)]);
  tb(T.lesson, t('One lesson: a student, a teacher, a discipline, a day and a length.', 'Un cours : un élève, un professeur, une discipline, un jour et une durée.'), [auto(F.lId),
    fk(F.sId, { lookup: lk(`SELECT ${F.sId}, ${F.last} & ', ' & ${F.first} FROM ${T.student} ORDER BY ${F.last}, ${F.first}`, [0, 4000]) }), fk(F.tId, { lookup: lk(`SELECT ${F.tId}, ${F.tName} FROM ${T.teacher} ORDER BY ${F.tName}`, [0, 3400]) }),
    fk(F.dId, { lookup: lk(`SELECT ${F.dId}, ${F.dName} FROM ${T.disc} ORDER BY ${F.dName}`, [0, 3000]) }), date(F.day, { required: true, indexed: 'yesDuplicates' }),
    int(F.min, { required: true, defaultValue: '45', validationRule: 'Between 15 And 180', validationText: t('A lesson lasts 15 to 180 minutes.', 'Un cours dure de 15 à 180 minutes.') }),
    text(F.status, 20, { required: true, defaultValue: `"${ST.plan}"`, lookup: { kind: 'values', values: Object.values(ST), limitToList: true } }), money(F.price, { format: 'Currency', validationRule: '>=0', validationText: t('A price cannot be negative.', 'Un montant ne peut pas être négatif.') })]);
  tb(T.pay, t('Money received from a student.', 'Argent reçu d\'un élève.'), [auto(F.pId), fk(F.sId, { lookup: lk(`SELECT ${F.sId}, ${F.last} & ', ' & ${F.first} FROM ${T.student} ORDER BY ${F.last}, ${F.first}`, [0, 4000]) }),
    date(F.pDate, { required: true, defaultValue: 'Date()' }), money(F.amount, { format: 'Currency', required: true, validationRule: '>0', validationText: t('A payment must be above zero.', 'Un paiement doit être supérieur à zéro.') }),
    text(F.method, 20, { lookup: { kind: 'values', values: MET, limitToList: true } })]);
  rows[T.disc] = discs.map(([n, f, p]) => ({ [F.dName]: n, [F.family]: f, [F.rate]: p })); rows[T.teacher] = teachers; rows[T.student] = students;
  rows[T.lesson] = lessons.map((l) => ({ [F.sId]: l.stu, [F.tId]: teacherOf(l.tea), [F.dId]: l.dis, [F.day]: l.day, [F.min]: l.min, [F.status]: l.status, [F.price]: l.price }));
  rows[T.pay] = pays.map((p) => ({ [F.sId]: p.stu, [F.pDate]: p.day, [F.amount]: p.amount, [F.method]: p.method }));
  rels(T.student, F.sId, T.lesson, F.sId); rels(T.teacher, F.tId, T.lesson, F.tId); rels(T.disc, F.dId, T.lesson, F.dId); rels(T.student, F.sId, T.pay, F.sId);

  // --- Queries ---
  const Q = { det: t('qryLessonDetail', 'qryDétailCours'), billed: t('qryBilledByStudent', 'qryFacturéParÉlève'), paid: t('qryPaidByStudent', 'qryRéglésParÉlève'), bal: t('qryBalances', 'qrySoldes'), up: t('qryUpcomingLessons', 'qryCoursÀVenir'),
    month: t('qryTakingsByMonth', 'qryRecettesParMois'), disc: t('qryDisciplineStats', 'qryStatistiquesDisciplines'), teach: t('qryTeacherHours', 'qryHeuresProfesseurs'), matrix: t('qryLessonsByTeacher', 'qryCoursParProfesseur') };
  q(Q.det, t('Every lesson with the student, teacher and discipline.', 'Chaque cours avec l\'élève, le professeur et la discipline.'),
    `SELECT ${c(T.lesson, F.lId)}, ${c(T.lesson, F.sId)}, ${c(T.student, F.last)} & ', ' & ${c(T.student, F.first)} AS [${F.sName}], ${c(T.teacher, F.tName)}, ${c(T.disc, F.dName)}, ${c(T.disc, F.family)}, ${c(T.lesson, F.day)}, ${c(T.lesson, F.min)}, ${c(T.lesson, F.status)}, ${c(T.lesson, F.price)}, Format(${c(T.lesson, F.day)}, 'Short Date') & ' - ' & ${c(T.student, F.last)} & ' (' & ${c(T.disc, F.dName)} & ')' AS [${F.label}] FROM ((([${T.lesson}] INNER JOIN [${T.student}] ON ${c(T.lesson, F.sId)} = ${c(T.student, F.sId)}) INNER JOIN [${T.teacher}] ON ${c(T.lesson, F.tId)} = ${c(T.teacher, F.tId)}) INNER JOIN [${T.disc}] ON ${c(T.lesson, F.dId)} = ${c(T.disc, F.dId)})`);
  q(Q.billed, t('Amount billed to each student: lessons given (totals query).', 'Montant facturé à chaque élève : cours donnés (requête d\'analyse).'), `SELECT [${F.sId}], Sum([${F.price}]) AS [${F.billed}] FROM [${T.lesson}] WHERE [${F.status}] = '${q2(ST.done)}' GROUP BY [${F.sId}]`);
  q(Q.paid, t('Amount paid by each student (totals query).', 'Montant réglé par chaque élève (requête d\'analyse).'), `SELECT [${F.sId}], Sum([${F.amount}]) AS [${F.paid}] FROM [${T.pay}] GROUP BY [${F.sId}]`);
  q(Q.bal, t('Billed, paid and balance of each student.', 'Facturé, réglé et solde de chaque élève.'),
    `SELECT ${c(T.student, F.sId)}, ${c(T.student, F.last)} & ', ' & ${c(T.student, F.first)} AS [${F.sName}], Nz([${F.billed}], 0) AS [${F.billed}], Nz([${F.paid}], 0) AS [${F.paid}], Nz([${F.billed}], 0) - Nz([${F.paid}], 0) AS [${F.bal}], IIf(Nz([${F.billed}], 0) > Nz([${F.paid}], 0), Nz([${F.billed}], 0) - Nz([${F.paid}], 0), 0) AS [${F.owed}], IIf(Nz([${F.paid}], 0) > Nz([${F.billed}], 0), Nz([${F.paid}], 0) - Nz([${F.billed}], 0), 0) AS [${F.credit}] FROM (([${T.student}] LEFT JOIN [${Q.billed}] ON ${c(T.student, F.sId)} = [${Q.billed}].[${F.sId}]) LEFT JOIN [${Q.paid}] ON ${c(T.student, F.sId)} = [${Q.paid}].[${F.sId}])`);
  q(Q.up, t('Lessons planned from today on.', 'Cours prévus à partir d\'aujourd\'hui.'), `SELECT [${F.lId}], [${F.label}], [${F.sName}], [${F.tName}], [${F.dName}], [${F.day}], [${F.min}] FROM [${Q.det}] WHERE [${F.status}] = '${q2(ST.plan)}' AND [${F.day}] >= Date()`);
  q(Q.month, t('Takings per month: payments received (source of the chart).', 'Recettes par mois : paiements reçus (source du graphique).'), `SELECT Format([${F.pDate}], "yyyy-mm") AS [${F.month}], Sum([${F.amount}]) AS [${F.amount}] FROM [${T.pay}] GROUP BY Format([${F.pDate}], "yyyy-mm")`);
  q(Q.disc, t('Lessons given and income of each discipline (source of the chart).', 'Cours donnés et recettes de chaque discipline (source du graphique).'), `SELECT [${F.dName}], [${F.family}], Count(*) AS [${F.nLes}], Sum([${F.price}]) AS [${F.billed}] FROM [${Q.det}] WHERE [${F.status}] = '${q2(ST.done)}' GROUP BY [${F.dName}], [${F.family}]`);
  q(Q.teach, t('Hours given by each teacher.', 'Heures données par chaque professeur.'), `SELECT [${F.tName}], Count(*) AS [${F.nLes}], Sum([${F.min}]) / 60 AS [${F.hours}] FROM [${Q.det}] WHERE [${F.status}] = '${q2(ST.done)}' GROUP BY [${F.tName}]`);
  dq(Q.matrix, t('Lessons given by teacher (rows) and discipline (columns): a crosstab.', 'Cours donnés par professeur (lignes) et discipline (colonnes) : une analyse croisée.'), `TRANSFORM Count(*) AS [${F.nLes}] SELECT [${F.tName}] FROM [${Q.det}] WHERE [${F.status}] = '${q2(ST.done)}' GROUP BY [${F.tName}] PIVOT [${F.dName}]`);

  // --- Python: settle a balance ---
  const MOD = t('Settlement', 'Règlement');
  const pre = [{ op: 'module.create', name: MOD, description: t('Records a payment that brings the balance of the student shown to zero.', 'Enregistre un paiement qui ramène à zéro le solde de l\'élève affiché.'),
    code: `${J(t('The Settle balance button of the student form.', 'Le bouton Solder du formulaire élève.'))}
import basecraft


def settle_balance():
    ${J(t('Adds a payment of today equal to the balance of the student shown.', 'Ajoute un paiement du jour égal au solde de l\'élève affiché.'))}
    sid = me["txtStudentID"].value
    rows = list(db.open_recordset(${J(`SELECT [${F.bal}] FROM [${Q.bal}] WHERE [${F.sId}] = `)} + str(sid)))
    due = rows[0][${J(F.bal)}] if rows else 0
    if due <= 0:
        msgbox(${J(t('Nothing is owed.', 'Aucun solde à régler.'))}, title=${J(meta.title[lang])})
        return
    try:
        with transaction():
            db.execute(${J(`INSERT INTO [${T.pay}] ([${F.sId}], [${F.pDate}], [${F.amount}], [${F.method}]) VALUES (`)} + str(sid) + ", Date(), " + str(round(due, 2)) + ", '" + ${J(MET[0])} + "')")
    except basecraft.BaseCraftError as e:
        msgbox(${J(t('The payment could not be saved: ', 'Le paiement n\'a pas pu être enregistré : '))} + e.description, icon="critical", title=${J(meta.title[lang])})
        return
    me.requery()
    amount = format(due, ",.2f")
    msgbox(${J(t('Payment recorded: ', 'Paiement enregistré : '))} + ${t('"$" + amount', 'amount.replace(",", " ").replace(".", ",") + " €"')}, title=${J(meta.title[lang])})
` }];

  // --- Names ---
  const FRM = { dash: t('frmDashboard', 'frmTableauDeBord'), les: t('frmLesson', 'frmCours'), pay: t('frmPayment', 'frmPaiement'), stu: t('frmStudent', 'frmÉlève'), lesList: t('frmLessonList', 'frmListeCours'), balList: t('frmBalanceList', 'frmListeSoldes'), teachList: t('frmTeacherHours', 'frmHeuresProfesseurs'), chart: t('frmLessonCharts', 'frmGraphiquesCours'),
    sub: t('sfrStudentLessons', 'sfrCoursÉlève') };
  const RPT = { stmt: t('rptStatements', 'rptRelevés'), teach: t('rptTeacherSchedule', 'rptPlanningProfesseurs') };
  const num = { TextAlign: 'right' }, mon = { Format: 'Currency', TextAlign: 'right' };
  const statusFmt = (src) => ({ FormatConditions: fc(good(`[${src}]='${q2(ST.done)}'`, { bold: false }), bad(`[${src}]='${q2(ST.canc)}'`, { bold: false })) });

  // --- Forms ---
  sublist(FRM.sub, t('Lessons of a student (subform)', 'Cours d\'un élève (sous-formulaire)'), query(Q.det), [[t('Date', 'Date'), F.day, 2.6, { Format: 'shortDate' }], [t('Discipline', 'Discipline'), F.dName, 3.2], [t('Teacher', 'Professeur'), F.tName, 4], [t('Min.', 'Min.'), F.min, 1.4, num], [t('Status', 'Statut'), F.status, 2.4, statusFmt(F.status)], [t('Price', 'Montant'), F.price, 2.2, mon]]);
  entry(FRM.stu, t('Student file with lessons and balance', 'Fiche élève avec cours et solde'), table(T.student), t('Student', 'Élève'), t('Contact details, every lesson, and one click to settle what is owed',
    'Coordonnées, tous les cours, et un clic pour régler le solde'),
    [fld(F.sId, t('No.', 'N°'), 2, { name: 'txtStudentID', props: { Locked: true, TabStop: false } }), fld(F.first, t('First name', 'Prénom'), 5), fld(F.last, t('Last name', 'Nom'), 5), fld(F.email, t('Email', 'Courriel'), 6.4), fld(F.phone, t('Phone', 'Téléphone'), 4)],
    (y) => ({ height: 5.8, controls: [kick('lblLessons', y + 0.1, t('LESSONS', 'COURS')), subctl('subLessons', 1.2, y + 0.8, 14.4, 4.4, FRM.sub, F.sId), k.button('btnSettle', 16.2, y + 0.85, 4.4, t('Settle the balance', 'Solder le compte'), '=settle_balance()')] }));
  entry(FRM.les, t('Book a lesson', 'Programmer un cours'), table(T.lesson), t('Lesson', 'Cours'), t('Pick the student, teacher and discipline; the price is the rate for the length', 'Choisissez élève, professeur et discipline ; le montant suit le tarif et la durée'),
    [combo(F.sId, t('Student', 'Élève'), 6.4, `SELECT ${F.sId}, ${F.last} & ', ' & ${F.first} FROM ${T.student} ORDER BY ${F.last}, ${F.first}`), combo(F.tId, t('Teacher', 'Professeur'), 5.6, `SELECT ${F.tId}, ${F.tName} FROM ${T.teacher} ORDER BY ${F.tName}`),
      combo(F.dId, t('Discipline', 'Discipline'), 4, `SELECT ${F.dId}, ${F.dName} FROM ${T.disc} ORDER BY ${F.dName}`), fld(F.day, t('Date', 'Date'), 3.4, { props: shortDate }), fld(F.min, t('Minutes', 'Minutes'), 2.4, { props: num }),
      fld(F.status, t('Status', 'Statut'), 3.2, { kind: 'comboBox', props: { RowSourceType: 'valueList', RowSource: Object.values(ST).join(';'), ColumnCount: 1, BoundColumn: 1, LimitToList: true } }), fld(F.price, t('Price', 'Montant'), 3, { props: mon })]);
  entry(FRM.pay, t('Record a payment', 'Enregistrer un paiement'), table(T.pay), t('Payment', 'Paiement'), t('Money received from a student', 'Argent reçu d\'un élève'),
    [combo(F.sId, t('Student', 'Élève'), 7, `SELECT ${F.sId}, ${F.last} & ', ' & ${F.first} FROM ${T.student} ORDER BY ${F.last}, ${F.first}`), fld(F.pDate, t('Date', 'Date'), 3.4, { props: shortDate }), fld(F.amount, t('Amount', 'Somme'), 3.2, { props: mon }),
      fld(F.method, t('Method', 'Moyen'), 3.4, { kind: 'comboBox', props: { RowSourceType: 'valueList', RowSource: MET.join(';'), ColumnCount: 1, BoundColumn: 1, LimitToList: true } })]);
  lst(FRM.lesList, t('Lessons with their status; cancelled in red', 'Cours avec leur statut ; annulés en rouge'), query(Q.det), t('Lessons', 'Cours'), t('Latest first', 'Les plus récents d\'abord'),
    [[t('Date', 'Date'), F.day, 2.4, { Format: 'shortDate' }], [t('Student', 'Élève'), F.sName, 4.4], [t('Discipline', 'Discipline'), F.dName, 2.8], [t('Teacher', 'Professeur'), F.tName, 3.8], [t('Min.', 'Min.'), F.min, 1.4, num], [t('Status', 'Statut'), F.status, 2.2, statusFmt(F.status)], [t('Price', 'Montant'), F.price, 2.2, mon]],
    { totals: [[t('Lessons', 'Cours'), `=DCount("*","${Q.det}")`, 0.8, 3, {}]], props: { OrderBy: `${F.day} DESC` } });
  lst(FRM.balList, t('Billed, paid and balance of each student; red when owed', 'Facturé, réglé et solde de chaque élève ; en rouge si dû'), query(Q.bal), t('Balances', 'Soldes'), t('Highest balance first', 'Plus gros solde d\'abord'),
    [[t('Student', 'Élève'), F.sName, 6.4], [t('Billed', 'Facturé'), F.billed, 3, mon], [t('Paid', 'Réglé'), F.paid, 3, mon], [t('Owed', 'Dû'), F.owed, 3, { ...mon, FormatConditions: fc(bad(`[${F.owed}]>0`)) }], [t('Credit', 'Avoir'), F.credit, 3, { ...mon, FormatConditions: fc(good(`[${F.credit}]>0`, { bold: false })) }]],
    { totals: [[t('Total owed', 'Total dû'), `=${fmtMoney(`DSum("${F.owed}","${Q.bal}")`)}`, 0.8, 4.4, { TextAlign: 'right' }]], props: { OrderBy: `${F.owed} DESC` } });
  lst(FRM.teachList, t('Hours given by each teacher: lessons done', 'Heures données par chaque professeur : cours donnés'), query(Q.teach), t('Teacher hours', 'Heures des professeurs'), t('Lessons given, in hours', 'Cours donnés, en heures'),
    [[t('Teacher', 'Professeur'), F.tName, 7], [t('Lessons', 'Cours'), F.nLes, 3, num], [t('Hours', 'Heures'), F.hours, 3, { Format: 'Standard', TextAlign: 'right' }]], { props: { OrderBy: `${F.hours} DESC` } });
  const cw = (W2) => (W2 - 2 * x.g - 0.4) / 2;
  page(FRM.chart, t('Takings per month and lessons per discipline', 'Recettes par mois et cours par discipline'), t('Lesson charts', 'Graphiques des cours'), t('What comes in, and what is taught', 'Ce qui rentre, et ce qui est enseigné'), [
    chart('chtTakings', x.g, 0.3, cw(x.W), 8.6, { type: 'barClustered', source: query(Q.month), axis: F.month, values: [F.amount], title: t('Takings per month', 'Recettes par mois'), sort: 'nameAsc', series: [ser(F.amount, t('Takings', 'Recettes'), colors[0])] }),
    chart('chtDisc', x.g + cw(x.W) + 0.4, 0.3, cw(x.W), 8.6, { type: 'barClustered', source: query(Q.disc), axis: F.dName, values: [F.nLes], title: t('Lessons given per discipline', 'Cours donnés par discipline'), sort: 'valueDesc', series: [ser(F.nLes, t('Lessons', 'Cours'), colors[1])] })], 9.4);

  // --- Reports ---
  const reports = [
    rg({ name: RPT.stmt, desc: t('Statements: lessons given, one block per student', 'Relevés : cours donnés, un bloc par élève'), source: query(Q.det), title: t('Student statements', 'Relevés des élèves'), sub: t('Lessons given and their price', 'Cours donnés et leur montant'),
      group: { field: F.sName }, orderBy: `${F.sName}, ${F.day}`, grandLabel: t('All students', 'Tous les élèves'), cols: [{ cap: t('Date', 'Date'), src: F.day, w: 3, fmt: 'Short Date' }, { cap: t('Discipline', 'Discipline'), src: F.dName, w: 4 }, { cap: t('Teacher', 'Professeur'), src: F.tName, w: 4.6 }, { cap: t('Min.', 'Min.'), src: F.min, w: 1.8, align: 'right', sum: true, fmt: 'Standard' }, { cap: t('Price', 'Montant'), src: F.price, w: 2.6, align: 'right', fmt: 'Currency', sum: true }] }),
    rg({ name: RPT.teach, desc: t('Planned lessons, one block per teacher', 'Cours prévus, un bloc par professeur'), source: query(Q.up), title: t('Teacher schedule', 'Planning des professeurs'), sub: t('Lessons planned from today on', 'Cours prévus à partir d\'aujourd\'hui'),
      group: { field: F.tName }, orderBy: `${F.tName}, ${F.day}`, grandLabel: t('All teachers', 'Tous les professeurs'), cols: [{ cap: t('Date', 'Date'), src: F.day, w: 3, fmt: 'Short Date' }, { cap: t('Student', 'Élève'), src: F.sName, w: 5.4 }, { cap: t('Discipline', 'Discipline'), src: F.dName, w: 3.6 }, { cap: t('Min.', 'Min.'), src: F.min, w: 1.8, align: 'right', sum: true, fmt: 'Standard' }] }),
  ];

  // --- Dashboard ---
  const dashOps = x.dash({ name: FRM.dash, description: t('The lessons dashboard', 'Le tableau de bord des cours'), appTitle: t('Lessons', 'Cours'),
    sub: t(`=DCount("*","Students") & " students · " & DCount("*","Teachers") & " teachers"`, `=DCount("*","Élèves") & " élèves · " & DCount("*","Professeurs") & " professeurs"`),
    nav: [[t('Overview', 'Vue d\'ensemble'), open(FRM.dash)], [t('Lessons', 'Cours'), open(FRM.lesList)], [t('Book a lesson', 'Programmer un cours'), open(FRM.les, { DataMode: 'add' })], [t('Students', 'Élèves'), open(FRM.stu)], [t('Balances', 'Soldes'), open(FRM.balList)], [t('Charts', 'Graphiques'), open(FRM.chart)], [t('Statements', 'Relevés'), x.openR(RPT.stmt)]],
    kpis: [[t('Lessons this week', 'Cours cette semaine'), `=DCount("*","${Q.up}","[${F.day}]<Date()+7")`], [t('Owed', 'À encaisser'), `=${fmtMoney(`DSum("${F.owed}","${Q.bal}")`)}`], [t('Taken, 30 days', 'Encaissé, 30 jours'), `=${fmtMoney(`DSum("${F.amount}","${T.pay}","[${F.pDate}]>=Date()-30")`)}`]],
    list: { source: Q.up, name: F.label, qty: F.min, unit: t('min', 'min'), qtyWidth: 90, rows: 4, orderBy: `${F.day}`, caption: t('Next lessons', 'Prochains cours') },
    buttons: [[t('+ Record a payment', '+ Enregistrer un paiement'), open(FRM.pay, { DataMode: 'add' })], [t('Teacher schedule', 'Planning'), x.openR(RPT.teach)]], close: [t('Close', 'Fermer'), run(act('CloseDatabase'))] });

  const out = x.finish({ title: meta.title[lang], startupForm: FRM.dash, pre, post: reports,
    nav: [[t('Start', 'Pour commencer'), [`form:${FRM.dash}`]], [t('Data entry', 'Saisie'), [`form:${FRM.les}`, `form:${FRM.stu}`, `form:${FRM.pay}`]], [t('Lists and charts', 'Listes et graphiques'), [`form:${FRM.lesList}`, `form:${FRM.balList}`, `form:${FRM.teachList}`, `form:${FRM.chart}`]],
      [t('Reports', 'États'), [`report:${RPT.stmt}`, `report:${RPT.teach}`]], [t('Queries', 'Requêtes'), [Q.det, Q.billed, Q.paid, Q.bal, Q.up, Q.month, Q.disc, Q.teach, Q.matrix].map((n) => `query:${n}`)],
      [t('Data', 'Données'), [T.lesson, T.pay, T.student, T.teacher, T.disc].map((n) => `table:${n}`)], [t('Behind the scenes', 'Dans les coulisses'), [`form:${FRM.dash}List`, `form:${FRM.sub}`, `module:${MOD}`]]] });
  out.ops.push(...dashOps);
  return out;
}
