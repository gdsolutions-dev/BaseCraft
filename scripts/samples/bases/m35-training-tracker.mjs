// M35 Course and training tracker (Encre). English and French from one structure: t(en, fr) picks the text.
// Sessions of a course catalog, learners enrolled in them, results, an attendance rate per session and certificates; Python closes a finished session.
import { CATEGORIES } from '../lib.mjs';
import { toolbox, todayIso, J, run, act, table, query, auto, text, int, money, dbl, date, yes, fk, lk, pickW, addDays, round2 } from '../data/batch-m4.mjs';

export const meta = {
  id: 'm35', series: 'template', order: 35, style: 'encre', icon: 'GraduationCap',
  category: CATEGORIES.education,
  title: { en: 'Course and training tracker', fr: 'Suivi de formations' },
  description: { en: 'A training catalog, a year of sessions, learners and their results: seats left per session, attendance rate, hours trained, certificates to print, satisfaction ratings, and a button that closes a finished session.',
    fr: 'Un catalogue de formations, un an de sessions, des stagiaires et leurs résultats : places restantes par session, taux de présence, heures de formation, attestations à imprimer, notes de satisfaction, et un bouton qui clôture une session terminée.' },
  tags: { en: ['training', 'courses', 'sessions', 'attendance', 'certificates', 'learners'], fr: ['formation', 'cours', 'sessions', 'présence', 'attestations', 'stagiaires'] },
};

export function build(lang) {
  const x = toolbox(lang, meta.style, 3501);
  const { t, r, k, S, N, tb, q, dq, rows, fc, bad, warn, good, open, rg, entry, lst, sublist, subctl, kick, page, chart, ser, colors, fld, combo, shortDate, rels, cur } = x;
  const T = N({ course: ['Courses', 'Formations'], trainer: ['Trainers', 'Formateurs'], learner: ['Learners', 'Stagiaires'], session: ['Sessions', 'Sessions'], enr: ['Enrollments', 'Inscriptions'], ev: ['Evaluations', 'Évaluations'] });
  const F = N({ courseId: ['CourseID', 'FormationID'], code: ['CourseCode', 'CodeFormation'], title: ['CourseTitle', 'Intitulé'], cat: ['Category', 'Catégorie'], hours: ['Hours', 'Heures'], price: ['Price', 'Prix'], trId: ['TrainerID', 'FormateurID'], trName: ['TrainerName', 'NomFormateur'], spec: ['Specialty', 'Spécialité'],
    lrId: ['LearnerID', 'StagiaireID'], first: ['FirstName', 'Prénom'], last: ['LastName', 'Nom'], dept: ['Department', 'Service'], email: ['Email', 'Courriel'], sesId: ['SessionID', 'SessionID'], start: ['StartDate', 'Début'], place: ['Location', 'Lieu'], cap: ['Capacity', 'Capacité'],
    enrId: ['EnrollmentID', 'InscriptionID'], status: ['Status', 'Statut'], score: ['Score', 'Résultat'], lrName: ['LearnerName', 'NomStagiaire'], label: ['SessionLabel', 'LibelléSession'], reg: ['Registered', 'Inscrits'], att: ['Attended', 'Présents'], done: ['Completed', 'Réussis'],
    left: ['SeatsLeft', 'PlacesRestantes'], rate: ['AttendanceRate', 'TauxPrésence'], comp: ['CompletionRate', 'TauxRéussite'], avg: ['AverageScore', 'RésultatMoyen'], month: ['Month', 'Mois'], hrsDone: ['HoursTrained', 'HeuresFormées'], evId: ['EvaluationID', 'ÉvaluationID'], rating: ['Rating', 'Note'], comment: ['Comment', 'Commentaire'], sat: ['Satisfaction', 'Satisfaction'], nRatings: ['Ratings', 'Avis'], nCourses: ['CoursesCompleted', 'FormationsSuivies'] });
  const ST = { enr: t('Enrolled', 'Inscrit'), com: t('Completed', 'Réussi'), fail: t('Failed', 'Échoué'), nos: t('No-show', 'Absent') };
  const q2 = (s) => s.replace(/'/g, "''");
  const c = (a, b) => `[${a}].[${b}]`;

  // --- Data ---
  const base0 = todayIso();
  const cats = [t('Safety', 'Sécurité'), t('Software', 'Informatique'), t('Management', 'Management'), t('Languages', 'Langues')];
  const courses = [[t('Fire safety', 'Sécurité incendie'), 0, 4, 180], [t('First aid at work', 'Premiers secours'), 0, 14, 420], [t('Working at height', 'Travail en hauteur'), 0, 7, 350], [t('Spreadsheet basics', 'Tableur : les bases'), 1, 7, 290], [t('Spreadsheet advanced', 'Tableur avancé'), 1, 14, 520],
    [t('Database basics', 'Bases de données'), 1, 14, 560], [t('Data privacy', 'Protection des données'), 1, 3.5, 210], [t('Team leadership', 'Animer une équipe'), 2, 14, 690], [t('Project planning', 'Gestion de projet'), 2, 14, 640], [t('Difficult conversations', 'Entretiens difficiles'), 2, 7, 380],
    [t('Business English', 'Anglais professionnel'), 3, 21, 480], [t('Business Spanish', 'Espagnol professionnel'), 3, 21, 480], [t('Presentation skills', 'Prise de parole'), 2, 7, 360], [t('Time management', 'Gestion du temps'), 2, 3.5, 190]];
  const trainers = Array.from({ length: 5 }, (_, i) => { const p = x.person(i + 11); return { [F.trName]: `${p.first} ${p.last}`, [F.spec]: [cats[0], cats[1], cats[2], cats[3], cats[2]][i] }; });
  const depts = [t('Operations', 'Exploitation'), t('Finance', 'Finance'), t('Sales', 'Ventes'), t('IT', 'Informatique'), t('Human resources', 'Ressources humaines'), t('Logistics', 'Logistique')];
  const learners = Array.from({ length: 64 }, (_, i) => { const p = x.person(i + 21); return { [F.first]: p.first, [F.last]: p.last, [F.dept]: depts[i % depts.length], [F.email]: x.email(p.first, p.last, 'company.example') }; });
  const places = [t('Room A', 'Salle A'), t('Room B', 'Salle B'), t('Training lab', 'Salle informatique'), t('Online', 'À distance')];
  const sessions = [], enrolls = [];
  for (let i = 0; i < 44; i++) {
    const ci = i % courses.length, off = i < 36 ? -250 + Math.round(i * 7.2) : i === 36 ? -3 : i === 37 ? -1 : 3 + (i - 38) * 9, cap = [8, 10, 12, 12, 16][r.rnd(5)];
    sessions.push({ course: ci + 1, trainer: courses[ci][1] === 0 ? 1 : courses[ci][1] === 1 ? 2 : courses[ci][1] === 2 ? 3 + (i % 2) * 2 : 4, start: addDays(base0, off), place: i % 3 === 2 ? places[3] : places[i % 3], cap });
    const past = off < -1 ? true : false, n = Math.min(cap, Math.round(cap * (0.55 + r.rand() * 0.5)));
    const pool = r.shuffle(learners.map((_, li) => li + 1)).slice(0, n);
    pool.forEach((lid) => {
      const status = !past ? ST.enr : r.chance(0.08) ? ST.nos : r.chance(0.12) ? ST.fail : ST.com;
      enrolls.push({ ses: i + 1, lr: lid, status, score: status === ST.com ? r.between(60, 98) : status === ST.fail ? r.between(30, 55) : null });
    });
  }
  const comments = [[t('Clear and useful', 'Clair et utile')], [t('Good pace, good examples', 'Bon rythme, bons exemples')], [t('Too fast for me', 'Trop rapide pour moi')], [t('Would recommend', 'Je recommande')], [t('Room was too cold', 'Salle trop froide')], [t('More practice please', 'Plus de pratique svp')]].map((c) => c[0]);
  const evals = [];
  enrolls.forEach((e, i) => { if ((e.status === ST.com || e.status === ST.fail) && r.chance(0.7)) evals.push({ enr: i + 1, rating: e.status === ST.fail ? r.between(2, 4) : pickW(r, [[3, 1], [4, 4], [5, 3]]), comment: r.chance(0.5) ? comments[r.rnd(comments.length)] : null }); });
  tb(T.course, t('The course catalog.', 'Le catalogue des formations.'), [auto(F.courseId), text(F.code, 10, { required: true, indexed: 'yesNoDuplicates' }), text(F.title, 80, { required: true }), text(F.cat, 30, { required: true, lookup: { kind: 'values', values: cats, limitToList: true } }),
    dbl(F.hours, { required: true, format: 'Standard', validationRule: '>0', validationText: t('Hours must be above zero.', 'Les heures doivent être supérieures à zéro.') }), money(F.price, { format: 'Currency', validationRule: '>=0', validationText: t('A price cannot be negative.', 'Un prix ne peut pas être négatif.') })]);
  tb(T.trainer, t('Trainers and their specialty.', 'Formateurs et leur spécialité.'), [auto(F.trId), text(F.trName, 60, { required: true }), text(F.spec, 30)]);
  tb(T.learner, t('The people who attend the courses.', 'Les personnes qui suivent les formations.'), [auto(F.lrId), text(F.first, 40, { required: true }), text(F.last, 40, { required: true, indexed: 'yesDuplicates' }), text(F.dept, 40), text(F.email, 80)]);
  tb(T.session, t('A course held on a date, with a trainer, a place and a number of seats.', 'Une formation tenue à une date, avec un formateur, un lieu et un nombre de places.'), [auto(F.sesId),
    fk(F.courseId, { lookup: lk(`SELECT ${F.courseId}, ${F.title} FROM ${T.course} ORDER BY ${F.title}`, [0, 4000]) }), fk(F.trId, { lookup: lk(`SELECT ${F.trId}, ${F.trName} FROM ${T.trainer} ORDER BY ${F.trName}`, [0, 3400]) }),
    date(F.start, { required: true, indexed: 'yesDuplicates' }), text(F.place, 40), int(F.cap, { required: true, defaultValue: '12', validationRule: 'Between 1 And 100', validationText: t('Capacity is between 1 and 100 seats.', 'La capacité est comprise entre 1 et 100 places.') })]);
  tb(T.enr, t('A learner in a session, and the result. Attendance is the status: Completed and Failed attended, No-show did not.', 'Un stagiaire dans une session, et son résultat. La présence est le statut : Réussi et Échoué étaient présents, Absent non.'), [auto(F.enrId), fk(F.sesId), fk(F.lrId, { lookup: lk(`SELECT ${F.lrId}, ${F.last} & ', ' & ${F.first} FROM ${T.learner} ORDER BY ${F.last}, ${F.first}`, [0, 4000]) }),
    text(F.status, 20, { required: true, defaultValue: `"${ST.enr}"`, lookup: { kind: 'values', values: Object.values(ST), limitToList: true } }), int(F.score, { validationRule: 'Is Null Or Between 0 And 100', validationText: t('A result is between 0 and 100.', 'Un résultat est compris entre 0 et 100.') })]);
  tb(T.ev, t('The rating of a course taken: 1 (poor) to 5 (excellent).', 'La note donnée par un stagiaire sur une formation suivie : 1 (mauvais) à 5 (excellent).'), [auto(F.evId), fk(F.enrId, { required: true, indexed: 'yesDuplicates' }), int(F.rating, { required: true, validationRule: 'Between 1 And 5', validationText: t('A rating is between 1 and 5.', 'Une note est comprise entre 1 et 5.') }), text(F.comment, 200)]);
  rows[T.ev] = evals.map((e) => ({ [F.enrId]: e.enr, [F.rating]: e.rating, [F.comment]: e.comment }));
  rows[T.course] = courses.map(([n, cat, h, p], i) => ({ [F.code]: `TR-${String(100 + i)}`, [F.title]: n, [F.cat]: cats[cat], [F.hours]: h, [F.price]: p })); rows[T.trainer] = trainers; rows[T.learner] = learners;
  rows[T.session] = sessions.map((s) => ({ [F.courseId]: s.course, [F.trId]: s.trainer, [F.start]: s.start, [F.place]: s.place, [F.cap]: s.cap }));
  rows[T.enr] = enrolls.map((e) => ({ [F.sesId]: e.ses, [F.lrId]: e.lr, [F.status]: e.status, [F.score]: e.score }));
  rels(T.course, F.courseId, T.session, F.courseId); rels(T.trainer, F.trId, T.session, F.trId); rels(T.session, F.sesId, T.enr, F.sesId); rels(T.learner, F.lrId, T.enr, F.lrId); rels(T.enr, F.enrId, T.ev, F.enrId);

  // --- Queries ---
  const Q = { enr: t('qryEnrollmentDetail', 'qryDétailInscriptions'), fill: t('qrySessionFill', 'qryRemplissageSessions'), ses: t('qrySessionDetail', 'qryDétailSessions'), up: t('qryUpcomingSessions', 'qrySessionsÀVenir'), course: t('qryCourseStats', 'qryStatistiquesFormations'),
    month: t('qryHoursByMonth', 'qryHeuresParMois'), lrn: t('qryLearnerHours', 'qryHeuresStagiaires'), cert: t('qryCertificates', 'qryAttestations'), sat: t('qrySessionSatisfaction', 'qrySatisfactionSessions'), past: t('qryPastSessions', 'qrySessionsPassées'), matrix: t('qryCompletionsByDepartment', 'qryRéussitesParService') };
  q(Q.enr, t('Every enrollment with the learner, course and session date.', 'Chaque inscription avec le stagiaire, la formation et la date de session.'),
    `SELECT ${c(T.enr, F.enrId)}, ${c(T.enr, F.sesId)}, ${c(T.learner, F.lrId)}, ${c(T.learner, F.last)} & ', ' & ${c(T.learner, F.first)} AS [${F.lrName}], ${c(T.learner, F.dept)}, ${c(T.course, F.title)}, ${c(T.course, F.cat)}, ${c(T.session, F.start)}, ${c(T.course, F.hours)}, ${c(T.enr, F.status)}, ${c(T.enr, F.score)} FROM ((([${T.enr}] INNER JOIN [${T.session}] ON ${c(T.enr, F.sesId)} = ${c(T.session, F.sesId)}) INNER JOIN [${T.course}] ON ${c(T.session, F.courseId)} = ${c(T.course, F.courseId)}) INNER JOIN [${T.learner}] ON ${c(T.enr, F.lrId)} = ${c(T.learner, F.lrId)})`);
  q(Q.fill, t('Registered, attended and completed learners of each session (totals query).', 'Inscrits, présents et réussis de chaque session (requête d\'analyse).'),
    `SELECT [${F.sesId}], Count(*) AS [${F.reg}], Sum(IIf([${F.status}] = '${q2(ST.com)}' Or [${F.status}] = '${q2(ST.fail)}', 1, 0)) AS [${F.att}], Sum(IIf([${F.status}] = '${q2(ST.com)}', 1, 0)) AS [${F.done}] FROM [${T.enr}] GROUP BY [${F.sesId}]`);
  q(Q.sat, t('Average rating and number of ratings of each session.', "Note moyenne et nombre d'avis de chaque session."),
    `SELECT ${c(T.enr, F.sesId)}, Round(Avg(${c(T.ev, F.rating)}), 1) AS [${F.sat}], Count(*) AS [${F.nRatings}] FROM [${T.ev}] INNER JOIN [${T.enr}] ON ${c(T.ev, F.enrId)} = ${c(T.enr, F.enrId)} GROUP BY ${c(T.enr, F.sesId)}`);
  q(Q.ses, t('Sessions with the course, trainer, seats left and attendance rate.', 'Sessions avec la formation, le formateur, les places restantes et le taux de présence.'),
    `SELECT ${c(T.session, F.sesId)}, ${c(T.course, F.title)}, ${c(T.course, F.cat)}, ${c(T.trainer, F.trName)}, ${c(T.session, F.start)}, ${c(T.session, F.place)}, ${c(T.session, F.cap)}, Nz([${F.reg}], 0) AS [${F.reg}], ${c(T.session, F.cap)} - Nz([${F.reg}], 0) AS [${F.left}], Nz([${F.att}], 0) AS [${F.att}], IIf(Nz([${F.reg}], 0) > 0, Nz([${F.att}], 0) / [${F.reg}], 0) AS [${F.rate}], ${c(T.course, F.title)} & ' - ' & Format(${c(T.session, F.start)}, 'Short Date') AS [${F.label}], [${Q.sat}].[${F.sat}], [${Q.sat}].[${F.nRatings}] FROM (((([${T.session}] INNER JOIN [${T.course}] ON ${c(T.session, F.courseId)} = ${c(T.course, F.courseId)}) INNER JOIN [${T.trainer}] ON ${c(T.session, F.trId)} = ${c(T.trainer, F.trId)}) LEFT JOIN [${Q.fill}] ON ${c(T.session, F.sesId)} = [${Q.fill}].[${F.sesId}]) LEFT JOIN [${Q.sat}] ON ${c(T.session, F.sesId)} = [${Q.sat}].[${F.sesId}])`);
  q(Q.past, t('Sessions already started: the source of the attendance report (a session to come has nobody present yet).', "Sessions déjà commencées : source de l'état de présence (une session à venir n'a encore aucun présent)."), `SELECT * FROM [${Q.ses}] WHERE [${F.start}] < Date()`);
  q(Q.up, t('Sessions that have not started, with the seats left.', 'Sessions pas encore commencées, avec les places restantes.'), `SELECT [${F.sesId}], [${F.label}], [${F.title}], [${F.start}], [${F.cap}], [${F.reg}], [${F.left}] FROM [${Q.ses}] WHERE [${F.start}] >= Date()`);
  q(Q.course, t('Registrations, completions and average result of each course (source of the chart).', 'Inscriptions, réussites et résultat moyen de chaque formation (source du graphique).'),
    `SELECT [${F.title}], Count(*) AS [${F.reg}], Sum(IIf([${F.status}] = '${q2(ST.com)}', 1, 0)) AS [${F.done}], Sum(IIf([${F.status}] = '${q2(ST.com)}', 1, 0)) / Count(*) AS [${F.comp}], Round(Avg([${F.score}]), 0) AS [${F.avg}] FROM [${Q.enr}] WHERE [${F.start}] < Date() GROUP BY [${F.title}]`);
  q(Q.month, t('Hours of training delivered per month (source of the chart).', 'Heures de formation données par mois (source du graphique).'), `SELECT Format([${F.start}], "yyyy-mm") AS [${F.month}], Sum(IIf([${F.status}] = '${q2(ST.com)}', [${F.hours}], 0)) AS [${F.hrsDone}] FROM [${Q.enr}] GROUP BY Format([${F.start}], "yyyy-mm")`);
  q(Q.lrn, t('Courses completed and hours trained of each learner.', 'Formations suivies et heures de chaque stagiaire.'), `SELECT [${F.lrId}], [${F.lrName}], [${F.dept}], Count(*) AS [${F.nCourses}], Sum([${F.hours}]) AS [${F.hrsDone}] FROM [${Q.enr}] WHERE [${F.status}] = '${q2(ST.com)}' GROUP BY [${F.lrId}], [${F.lrName}], [${F.dept}]`);
  q(Q.cert, t('Completed courses: the lines of the certificates.', 'Formations réussies : les lignes des attestations.'), `SELECT [${F.lrId}], [${F.lrName}], [${F.title}], [${F.start}], [${F.hours}], [${F.score}] FROM [${Q.enr}] WHERE [${F.status}] = '${q2(ST.com)}'`);
  dq(Q.matrix, t('Completed courses of each department (rows) by category (columns): a crosstab.', 'Formations réussies de chaque service (lignes) par catégorie (colonnes) : une analyse croisée.'), `TRANSFORM Count(*) AS [${F.done}] SELECT [${F.dept}] FROM [${Q.enr}] WHERE [${F.status}] = '${q2(ST.com)}' GROUP BY [${F.dept}] PIVOT [${F.cat}]`);

  // --- Python: close a finished session ---
  const MOD = t('SessionClosing', 'ClôtureSession');
  const pre = [{ op: 'module.create', name: MOD, description: t('Closes the session shown: everybody still enrolled is marked completed.', 'Clôture la session affichée : tous les inscrits restants sont marqués réussis.'),
    code: `${J(t('The Close session button of the session form.', 'Le bouton Clôturer la session du formulaire de session.'))}
import basecraft


def close_session():
    ${J(t('Marks as completed every learner still enrolled in the session shown, once the session has started.', 'Marque comme réussis tous les stagiaires encore inscrits à la session affichée, une fois la session commencée.'))}
    sid = me["txtSessionID"].value
    started = list(db.open_recordset(${J(`SELECT [${F.sesId}] FROM [${T.session}] WHERE [${F.start}] <= Date() AND [${F.sesId}] = `)} + str(sid)))
    if not started:
        msgbox(${J(t('This session has not started yet.', "Cette session n'a pas encore commencé."))}, icon="warning", title=${J(meta.title[lang])})
        return
    try:
        with transaction():
            db.execute(${J(`UPDATE [${T.enr}] SET [${F.status}] = '${q2(ST.com)}' WHERE [${F.status}] = '${q2(ST.enr)}' AND [${F.sesId}] = `)} + str(sid))
    except basecraft.BaseCraftError as e:
        msgbox(${J(t('The session could not be closed: ', 'La session n\'a pas pu être clôturée : '))} + e.description, icon="critical", title=${J(meta.title[lang])})
        return
    me.requery()
    msgbox(${J(t('Session closed.', 'Session clôturée.'))}, title=${J(meta.title[lang])})
` }];

  // --- Names ---
  const FRM = { dash: t('frmDashboard', 'frmTableauDeBord'), ses: t('frmSession', 'frmSession'), enr: t('frmEnrollment', 'frmInscription'), lrn: t('frmLearner', 'frmStagiaire'), ev: t('frmEvaluation', 'frmÉvaluation'), sesList: t('frmSessionList', 'frmListeSessions'), lrnList: t('frmLearnerList', 'frmListeStagiaires'), chart: t('frmTrainingCharts', 'frmGraphiquesFormation'),
    sub: t('sfrSessionLearners', 'sfrStagiairesSession'), subL: t('sfrLearnerCourses', 'sfrFormationsStagiaire') };
  const RPT = { cert: t('rptCertificates', 'rptAttestations'), att: t('rptAttendance', 'rptPrésence') };
  const num = { TextAlign: 'right' }, pct = { Format: 'Percent', TextAlign: 'right' }, one = { Format: 'Standard', TextAlign: 'right' };
  const statusFmt = (src) => ({ FormatConditions: fc(good(`[${src}]='${q2(ST.com)}'`, { bold: false }), bad(`[${src}]='${q2(ST.fail)}' Or [${src}]='${q2(ST.nos)}'`, { bold: false })) });

  // --- Forms ---
  sublist(FRM.sub, t('Learners of a session (subform)', 'Stagiaires d\'une session (sous-formulaire)'), query(Q.enr), [[t('Learner', 'Stagiaire'), F.lrName, 5.4], [t('Department', 'Service'), F.dept, 3.6], [t('Status', 'Statut'), F.status, 2.8, statusFmt(F.status)], [t('Result', 'Résultat'), F.score, 1.8, num]]);
  sublist(FRM.subL, t('Courses of a learner (subform)', 'Formations d\'un stagiaire (sous-formulaire)'), query(Q.enr), [[t('Course', 'Formation'), F.title, 5.4], [t('Start', 'Début'), F.start, 2.6, { Format: 'shortDate' }], [t('Hours', 'Heures'), F.hours, 1.8, one], [t('Status', 'Statut'), F.status, 2.8, statusFmt(F.status)], [t('Result', 'Résultat'), F.score, 1.8, num]]);
  entry(FRM.ses, t('Session with its learners', 'Session avec ses stagiaires'), table(T.session), t('Session', 'Session'), t('When, where, with whom; close a finished session in one click', 'Quand, où, avec qui ; clôturez une session terminée en un clic'),
    [fld(F.sesId, t('No.', 'N°'), 2, { name: 'txtSessionID', props: { Locked: true, TabStop: false } }), combo(F.courseId, t('Course', 'Formation'), 8, `SELECT ${F.courseId}, ${F.title} FROM ${T.course} ORDER BY ${F.title}`), combo(F.trId, t('Trainer', 'Formateur'), 5.6, `SELECT ${F.trId}, ${F.trName} FROM ${T.trainer} ORDER BY ${F.trName}`),
      fld(F.start, t('Start', 'Début'), 3.4, { props: shortDate }), fld(F.place, t('Location', 'Lieu'), 4.6), fld(F.cap, t('Seats', 'Places'), 2.4, { props: num })],
    (y) => ({ height: 5.8, controls: [kick('lblLearners', y + 0.1, t('LEARNERS', 'STAGIAIRES')), subctl('subLearners', 1.2, y + 0.8, 13.8, 4.4, FRM.sub, F.sesId), k.button('btnClose2', 15.6, y + 0.85, 4.6, t('Close the session', 'Clôturer la session'), '=close_session()')] }));
  entry(FRM.enr, t('Enroll a learner in a session', 'Inscrire un stagiaire à une session'), table(T.enr), t('Enrollment', 'Inscription'), t('Pick the session and the learner; set the result when the course is over', 'Choisissez la session et le stagiaire ; saisissez le résultat à la fin de la formation'),
    [combo(F.sesId, t('Session', 'Session'), 9, `SELECT ${F.sesId}, ${F.label} FROM ${Q.ses} ORDER BY ${F.start} DESC`), combo(F.lrId, t('Learner', 'Stagiaire'), 6.4, `SELECT ${F.lrId}, ${F.last} & ', ' & ${F.first} FROM ${T.learner} ORDER BY ${F.last}, ${F.first}`),
      fld(F.status, t('Status', 'Statut'), 3.6, { kind: 'comboBox', props: { RowSourceType: 'valueList', RowSource: Object.values(ST).join(';'), ColumnCount: 1, BoundColumn: 1, LimitToList: true } }), fld(F.score, t('Result (/100)', 'Résultat (/100)'), 3, { props: num })]);
  entry(FRM.ev, t('Rate a course taken', 'Noter une formation suivie'), table(T.ev), t('Evaluation', 'Évaluation'), t('One enrollment, a rating from 1 to 5 and a comment', 'Une inscription, une note de 1 à 5 et un commentaire'),
    [combo(F.enrId, t('Enrollment', 'Inscription'), 12, `SELECT ${F.enrId}, ${F.lrName} & ' - ' & ${F.title} FROM ${Q.enr} WHERE ${F.start} < Date() AND ${F.status} <> '${q2(ST.nos)}' ORDER BY ${F.start} DESC`), fld(F.rating, t('Rating (1-5)', 'Note (1-5)'), 3.4, { props: num }), fld(F.comment, t('Comment', 'Commentaire'), 11)]);
  entry(FRM.lrn, t('Learner file with the courses followed', 'Fiche stagiaire avec les formations suivies'), table(T.learner), t('Learners', 'Stagiaires'), t('Identity, department and every course', 'Identité, service et toutes les formations'),
    [fld(F.lrId, t('No.', 'N°'), 2, { name: 'txtLearnerID', props: { Locked: true, TabStop: false } }), fld(F.first, t('First name', 'Prénom'), 5.6), fld(F.last, t('Last name', 'Nom'), 5.6), fld(F.dept, t('Department', 'Service'), 5), fld(F.email, t('Email', 'Courriel'), 7.4)],
    (y) => ({ height: 5.8, controls: [kick('lblCourses', y + 0.1, t('COURSES', 'FORMATIONS')), subctl('subCourses', 1.2, y + 0.8, 17.6, 4.4, FRM.subL, F.lrId)] }));
  lst(FRM.sesList, t('Sessions with their seats and attendance; red when full, amber when almost', 'Sessions avec places et présence ; rouge si complet, ambre si presque'), query(Q.ses), t('Sessions', 'Sessions'), t('Latest first. Seats left in red at zero, amber under three', 'Les plus récentes d\'abord. Places restantes en rouge à zéro, en ambre sous trois'),
    [[t('Start', 'Début'), F.start, 2.4, { Format: 'shortDate' }], [t('Course', 'Formation'), F.title, 5.4, {}], [t('Trainer', 'Formateur'), F.trName, 3.4], [t('Seats', 'Places'), F.cap, 1.6, num], [t('Registered', 'Inscrits'), F.reg, 2, num], [t('Left', 'Restantes'), F.left, 2.2, { ...num, FormatConditions: fc(bad(`[${F.left}]<=0 And [${F.start}]>=Date()`), warn(`[${F.left}]<3 And [${F.start}]>=Date()`)) }], [t('Attendance', 'Présence'), F.rate, 2.4, pct], [t('Rating', 'Note'), F.sat, 1.6, one]],
    { totals: [[t('Sessions', 'Sessions'), `=DCount("*","${Q.ses}")`, 0.8, 3, {}]], props: { OrderBy: `${F.start} DESC` } });
  lst(FRM.lrnList, t('Hours of training of each learner', 'Heures de formation de chaque stagiaire'), query(Q.lrn), t('Learners', 'Stagiaires'), t('Completed courses only', 'Formations réussies seulement'),
    [[t('Learner', 'Stagiaire'), F.lrName, 6.4], [t('Department', 'Service'), F.dept, 4.4], [t('Courses', 'Formations'), F.nCourses, 2.6, num], [t('Hours', 'Heures'), F.hrsDone, 2.4, { ...one, FormatConditions: fc(good(`[${F.hrsDone}]>=40`, { bold: false })) }]],
    { totals: [[t('Hours trained', 'Heures de formation'), `=Format(DSum("${F.hrsDone}","${Q.lrn}"),"#,##0")`, 0.8, 4.4, { TextAlign: 'right' }]], props: { OrderBy: `${F.hrsDone} DESC` } });
  const cw = (W2) => (W2 - 2 * x.g - 0.4) / 2;
  page(FRM.chart, t('Hours trained per month and completion rate per course', 'Heures formées par mois et taux de réussite par formation'), t('Training charts', 'Graphiques de formation'), t('How much training is delivered, and how well it works', 'Combien de formation est donnée, et comment elle réussit'), [
    chart('chtHours', x.g, 0.3, cw(x.W), 8.6, { type: 'line', source: query(Q.month), axis: F.month, values: [F.hrsDone], title: t('Hours trained per month', 'Heures formées par mois'), series: [ser(F.hrsDone, t('Hours', 'Heures'), colors[0])] }),
    chart('chtCourse', x.g + cw(x.W) + 0.4, 0.3, cw(x.W), 8.6, { type: 'barClustered', source: query(Q.course), axis: F.title, values: [F.reg], title: t('Registrations per course', 'Inscriptions par formation'), sort: 'valueDesc', top: 8, series: [ser(F.reg, t('Registered', 'Inscrits'), colors[1])] })], 9.4);

  // --- Reports ---
  const reports = [
    rg({ name: RPT.cert, desc: t('Certificates: completed courses by learner', 'Attestations : formations réussies par stagiaire'), source: query(Q.cert), title: t('Training certificates', 'Attestations de formation'), sub: t('Courses completed, with hours and result', 'Formations réussies, avec heures et résultat'),
      group: { field: F.lrName, newPage: true }, orderBy: `${F.lrName}, ${F.start}`, grandLabel: t('All learners', 'Tous les stagiaires'), cols: [{ cap: t('Course', 'Formation'), src: F.title, w: 8 }, { cap: t('Date', 'Date'), src: F.start, w: 3, fmt: 'Short Date' }, { cap: t('Hours', 'Heures'), src: F.hours, w: 2.4, align: 'right', fmt: 'Standard', sum: true }, { cap: t('Result', 'Résultat'), src: F.score, w: 2.4, align: 'right', avg: true, fmt: 'Standard' }] }),
    rg({ name: RPT.att, desc: t('Attendance of past sessions, grouped by course', 'Présence des sessions passées, par formation'), source: query(Q.past), title: t('Attendance', 'Présence'), sub: t('Registered, attended and attendance rate of every session', 'Inscrits, présents et taux de présence de chaque session'),
      group: { field: F.title }, orderBy: `${F.title}, ${F.start}`, grandLabel: t('All courses', 'Toutes les formations'), cols: [{ cap: t('Start', 'Début'), src: F.start, w: 3, fmt: 'Short Date' }, { cap: t('Trainer', 'Formateur'), src: F.trName, w: 5.4 }, { cap: t('Registered', 'Inscrits'), src: F.reg, w: 2.4, align: 'right', sum: true }, { cap: t('Attended', 'Présents'), src: F.att, w: 2.4, align: 'right', sum: true }, { cap: t('Rate', 'Taux'), src: F.rate, w: 2.4, align: 'right', fmt: 'Percent', avg: true }, { cap: t('Rating', 'Note'), src: F.sat, w: 2, align: 'right', fmt: 'Standard', avg: true }] }),
  ];

  // --- Dashboard ---
  const dashOps = x.dash({ name: FRM.dash, description: t('The training dashboard', 'Le tableau de bord des formations'), appTitle: t('Training', 'Formations'),
    sub: t(`=DCount("*","Courses") & " courses · " & DCount("*","Sessions") & " sessions · " & DCount("*","Learners") & " learners"`, `=DCount("*","Formations") & " formations · " & DCount("*","Sessions") & " sessions · " & DCount("*","Stagiaires") & " stagiaires"`),
    nav: [[t('Overview', 'Vue d\'ensemble'), open(FRM.dash)], [t('Sessions', 'Sessions'), open(FRM.sesList)], [t('Session file', 'Fiche session'), open(FRM.ses)], [t('Learners', 'Stagiaires'), open(FRM.lrnList)], [t('Learner file', 'Fiche stagiaire'), open(FRM.lrn)], [t('Charts', 'Graphiques'), open(FRM.chart)], [t('Certificates', 'Attestations'), x.openR(RPT.cert)]],
    kpis: [[t('Upcoming sessions', 'Sessions à venir'), `=DCount("*","${Q.up}")`], [t('Satisfaction (/5)', 'Satisfaction (/5)'), `=Format(DAvg("${F.rating}","${T.ev}"),"0.0")`], [t('Hours trained', 'Heures formées'), `=Format(DSum("${F.hrsDone}","${Q.lrn}"),"#,##0")`]],
    list: { source: Q.up, name: F.label, qty: F.left, unit: t('seats', 'places'), qtyWidth: 110, orderBy: `${F.start}`, caption: t('Next sessions and the seats left', 'Prochaines sessions et places restantes') },
    buttons: [[t('+ Enroll a learner', '+ Inscrire un stagiaire'), open(FRM.enr, { DataMode: 'add' })], [t('Attendance report', 'État de présence'), x.openR(RPT.att)]], close: [t('Close', 'Fermer'), run(act('CloseDatabase'))] });

  const out = x.finish({ title: meta.title[lang], startupForm: FRM.dash, pre, post: reports,
    nav: [[t('Start', 'Pour commencer'), [`form:${FRM.dash}`]], [t('Data entry', 'Saisie'), [`form:${FRM.ses}`, `form:${FRM.enr}`, `form:${FRM.ev}`, `form:${FRM.lrn}`]], [t('Lists and charts', 'Listes et graphiques'), [`form:${FRM.sesList}`, `form:${FRM.lrnList}`, `form:${FRM.chart}`]],
      [t('Reports', 'États'), [`report:${RPT.cert}`, `report:${RPT.att}`]], [t('Queries', 'Requêtes'), [Q.enr, Q.fill, Q.sat, Q.ses, Q.past, Q.up, Q.course, Q.month, Q.lrn, Q.cert, Q.matrix].map((n) => `query:${n}`)],
      [t('Data', 'Données'), [T.session, T.enr, T.ev, T.learner, T.course, T.trainer].map((n) => `table:${n}`)], [t('Behind the scenes', 'Dans les coulisses'), [`form:${FRM.dash}List`, `form:${FRM.sub}`, `form:${FRM.subL}`, `module:${MOD}`]]] });
  out.ops.push(...dashOps);
  return out;
}
