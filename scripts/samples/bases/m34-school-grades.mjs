// M34 School: students and grades (Guichet). English and French from one structure: t(en, fr) picks the text.
// Scores are out of 20; the pass mark is 10. A student's average weights each grade by its weight and its subject's coefficient.
import { CATEGORIES } from '../lib.mjs';
import { toolbox, weekday, todayIso, J, run, act, table, query, auto, text, int, dbl, date, yes, fk, lk, addDays, round2 } from '../data/batch-m4.mjs';

export const meta = {
  id: 'm34', series: 'template', order: 34, style: 'guichet', icon: 'GraduationCap',
  category: CATEGORIES.education,
  title: { en: 'School: students and grades', fr: 'École : élèves et notes' },
  description: { en: 'Four classes, 88 students, eight subjects and three terms of grades: weighted averages, ranking, students at risk, absences, and a report card you print for one student from his or her file.',
    fr: 'Quatre classes, 88 élèves, huit matières et trois trimestres de notes : moyennes pondérées, classement, élèves en difficulté, absences, et un bulletin que l\'on imprime pour un élève depuis sa fiche.' },
  tags: { en: ['school', 'students', 'grades', 'report card', 'classes', 'absences'], fr: ['école', 'élèves', 'notes', 'bulletin', 'classes', 'absences'] },
};

export function build(lang) {
  const x = toolbox(lang, meta.style, 3401);
  const { t, r, k, S, N, tb, q, dq, rows, fc, bad, warn, good, open, rg, entry, lst, sublist, subctl, kick, page, chart, ser, colors, fld, combo, shortDate, rels } = x;
  const T = N({ cls: ['Classes', 'Classes'], stu: ['Students', 'Élèves'], sub: ['Subjects', 'Matières'], term: ['Terms', 'Trimestres'], grade: ['Grades', 'Notes'], abs: ['Absences', 'Absences'], teach: ['Teachers', 'Enseignants'] });
  const F = N({ clsId: ['ClassID', 'ClasseID'], clsName: ['ClassName', 'NomClasse'], level: ['Level', 'Niveau'], tutor: ['TutorID', 'ProfesseurPrincipalID'], teId: ['TeacherID', 'EnseignantID'], teName: ['TeacherName', 'NomEnseignant'], stuId: ['StudentID', 'ÉlèveID'], first: ['FirstName', 'Prénom'], last: ['LastName', 'Nom'], birth: ['BirthDate', 'Naissance'], email: ['Email', 'Courriel'], active: ['Active', 'Actif'],
    subId: ['SubjectID', 'MatièreID'], subName: ['SubjectName', 'NomMatière'], coef: ['Coefficient', 'Coefficient'], termId: ['TermID', 'TrimestreID'], termName: ['TermName', 'NomTrimestre'], start: ['StartDate', 'Début'], end: ['EndDate', 'Fin'],
    gradeId: ['GradeID', 'NoteID'], gDate: ['GradeDate', 'DateNote'], score: ['Score', 'Note'], weight: ['Weight', 'Poids'], absId: ['AbsenceID', 'AbsenceID'], absDate: ['AbsenceDate', 'DateAbsence'], just: ['Justified', 'Justifiée'],
    stuName: ['StudentName', 'NomÉlève'], avg: ['Average', 'Moyenne'], pts: ['Points', 'Points'], n: ['Grades', 'NbNotes'], absN: ['Absences', 'NbAbsences'], unj: ['Unjustified', 'NonJustifiées'], rank: ['Rank', 'Rang'] });
  const c = (a, b) => `[${a}].[${b}]`;
  const stuName = (tb2) => `${c(tb2, F.last)} & ', ' & ${c(tb2, F.first)}`;

  // --- Data ---
  const base0 = todayIso();
  const classes = [['6A', t('Grade 6', '6e')], ['6B', t('Grade 6', '6e')], [t('7A', '5A'), t('Grade 7', '5e')], [t('7B', '5B'), t('Grade 7', '5e')]];   // the older pair is Grade 7 in English, 5e in French
  const teachers = Array.from({ length: 8 }, (_, i) => x.person(i * 5 + 4));
  const subs = [[t('Mathematics', 'Mathématiques'), 4], [t('Language arts', 'Français'), 4], [t('History', 'Histoire'), 2], [t('Science', 'Sciences'), 3], [t('Art', 'Arts plastiques'), 1], [t('Physical education', 'EPS'), 1], [t('Music', 'Musique'), 1], [t('Technology', 'Technologie'), 2]];
  const terms = [[t('Term 1', 'Trimestre 1'), -250, -160], [t('Term 2', 'Trimestre 2'), -150, -60], [t('Term 3', 'Trimestre 3'), -50, 40]];
  const studs = [];
  for (let ci = 0; ci < 4; ci++) for (let n = 0; n < 22; n++) {
    const i = ci * 22 + n, p = x.person(i + 40), ability = r.between(84, 176) / 10;
    studs.push({ cls: ci + 1, first: p.first, last: p.last, birth: addDays(base0, -(365 * (11 + (ci >> 1)) + 250 + r.rnd(330))), email: x.email(p.first, p.last, 'school.example'), ability, aff: subs.map(() => r.between(-25, 25) / 10) });
  }
  const grades = [];
  studs.forEach((s, si) => terms.forEach(([, a, b], ti) => subs.forEach((sub, subi) => {
    for (let g = 0; g < 2; g++) {
      const day = a + Math.round(((b > 0 ? 0 : b) - a) * (g + 0.5 + r.rand() * 0.4) / 2.2) ;
      if (day > 0) continue;
      grades.push({ stu: si + 1, sub: subi + 1, term: ti + 1, date: weekday(addDays(base0, day)), score: Math.max(0, Math.min(20, round2(Math.round((s.ability + s.aff[subi] + r.between(-30, 30) / 10) * 2) / 2))), weight: r.chance(0.3) ? 2 : 1 });
    }
  })));
  const absences = [];
  studs.forEach((s, si) => { const n = r.chance(0.2) ? 8 + r.rnd(6) : r.rnd(6); for (let a = 0; a < n; a++) { let d = weekday(addDays(base0, -r.between(1, 250))); absences.push({ stu: si + 1, date: d, just: r.chance(0.6) }); } });

  tb(T.sub, t('Subjects and their coefficient in the average.', 'Matières et leur coefficient dans la moyenne.'), [auto(F.subId), text(F.subName, 40, { required: true }), int(F.coef, { required: true, defaultValue: '1', validationRule: 'Between 1 And 10', validationText: t('The coefficient is between 1 and 10.', 'Le coefficient est compris entre 1 et 10.') })]);
  tb(T.teach, t('The teachers, each with a subject.', 'Les enseignants, chacun avec une matière.'), [auto(F.teId), text(F.teName, 60, { required: true }), fk(F.subId, { lookup: lk(`SELECT ${F.subId}, ${F.subName} FROM ${T.sub} ORDER BY ${F.subName}`, [0, 3400]) }), text(F.email, 80)]);
  tb(T.cls, t('The classes of the year.', 'Les classes de l\'année.'), [auto(F.clsId), text(F.clsName, 10, { required: true, indexed: 'yesNoDuplicates' }), text(F.level, 20), fk(F.tutor, { lookup: lk(`SELECT ${F.teId}, ${F.teName} FROM ${T.teach} ORDER BY ${F.teName}`, [0, 3600]) })]);
  tb(T.stu, t('The students, each in one class.', 'Les élèves, chacun dans une classe.'), [auto(F.stuId), text(F.first, 40, { required: true }), text(F.last, 40, { required: true, indexed: 'yesDuplicates' }), date(F.birth),
    fk(F.clsId, { lookup: lk(`SELECT ${F.clsId}, ${F.clsName} FROM ${T.cls} ORDER BY ${F.clsName}`, [0, 2000]) }), text(F.email, 80), yes(F.active, { defaultValue: 'True' })]);
  tb(T.term, t('The three terms of the school year.', 'Les trois trimestres de l\'année scolaire.'), [auto(F.termId), text(F.termName, 20, { required: true }), date(F.start), date(F.end)]);
  tb(T.grade, t('Every grade: a score out of 20 for a student in a subject, with its weight.', 'Chaque note : un résultat sur 20 pour un élève dans une matière, avec son poids.'), [auto(F.gradeId),
    fk(F.stuId, { lookup: lk(`SELECT ${F.stuId}, ${F.last} & ', ' & ${F.first} FROM ${T.stu} ORDER BY ${F.last}, ${F.first}`, [0, 4000]) }), fk(F.subId, { lookup: lk(`SELECT ${F.subId}, ${F.subName} FROM ${T.sub} ORDER BY ${F.subName}`, [0, 3400]) }),
    fk(F.termId, { lookup: lk(`SELECT ${F.termId}, ${F.termName} FROM ${T.term} ORDER BY ${F.termId}`, [0, 2400]) }), date(F.gDate, { required: true, defaultValue: 'Date()', indexed: 'yesDuplicates' }),
    dbl(F.score, { required: true, format: 'Fixed', validationRule: 'Between 0 And 20', validationText: t('A score is between 0 and 20.', 'Une note est comprise entre 0 et 20.') }), int(F.weight, { defaultValue: '1', validationRule: 'Between 1 And 5', validationText: t('The weight is between 1 and 5.', 'Le poids est compris entre 1 et 5.') })]);
  tb(T.abs, t('Absences, justified or not.', 'Absences, justifiées ou non.'), [auto(F.absId), fk(F.stuId), date(F.absDate, { required: true, defaultValue: 'Date()', indexed: 'yesDuplicates' }), yes(F.just)]);
  rows[T.cls] = classes.map(([n, l], i) => ({ [F.clsName]: n, [F.level]: l, [F.tutor]: i + 1 }));
  rows[T.teach] = teachers.map((p, i) => ({ [F.teName]: `${p.first} ${p.last}`, [F.subId]: i + 1, [F.email]: x.email(p.first, p.last, 'school.example') }));
  rows[T.stu] = studs.map((s) => ({ [F.first]: s.first, [F.last]: s.last, [F.birth]: s.birth, [F.clsId]: s.cls, [F.email]: s.email, [F.active]: true }));
  rows[T.sub] = subs.map(([n, cf]) => ({ [F.subName]: n, [F.coef]: cf })); rows[T.term] = terms.map(([n, a, b]) => ({ [F.termName]: n, [F.start]: addDays(base0, a), [F.end]: addDays(base0, b) }));
  rows[T.grade] = grades.map((g) => ({ [F.stuId]: g.stu, [F.subId]: g.sub, [F.termId]: g.term, [F.gDate]: g.date, [F.score]: g.score, [F.weight]: g.weight }));
  rows[T.abs] = absences.map((a) => ({ [F.stuId]: a.stu, [F.absDate]: a.date, [F.just]: a.just }));
  rels(T.sub, F.subId, T.teach, F.subId); rels(T.teach, F.teId, T.cls, F.tutor); rels(T.cls, F.clsId, T.stu, F.clsId); rels(T.stu, F.stuId, T.grade, F.stuId); rels(T.sub, F.subId, T.grade, F.subId); rels(T.term, F.termId, T.grade, F.termId); rels(T.stu, F.stuId, T.abs, F.stuId);

  // --- Queries ---
  const Q = { detail: t('qryGradeDetail', 'qryDétailNotes'), subAvg: t('qrySubjectAverages', 'qryMoyennesMatières'), stuAvg: t('qryStudentAverages', 'qryMoyennesÉlèves'), risk: t('qryAtRisk', 'qryEnDifficulté'), clsAvg: t('qryClassAverages', 'qryMoyennesClasses'),
    subAll: t('qrySubjectOverall', 'qryMatièresGlobal'), abs: t('qryAbsenceCount', 'qryNombreAbsences'), matrix: t('qryGradeMatrix', 'qryMatriceNotes') };
  q(Q.detail, t('Every grade with the student, class, subject and term.', 'Chaque note avec l\'élève, la classe, la matière et le trimestre.'),
    `SELECT ${c(T.grade, F.gradeId)}, ${c(T.stu, F.stuId)}, ${stuName(T.stu)} AS [${F.stuName}], ${c(T.cls, F.clsName)}, ${c(T.sub, F.subName)}, ${c(T.sub, F.coef)}, ${c(T.term, F.termName)}, ${c(T.grade, F.gDate)}, ${c(T.grade, F.score)}, ${c(T.grade, F.weight)} FROM (((([${T.grade}] INNER JOIN [${T.stu}] ON ${c(T.grade, F.stuId)} = ${c(T.stu, F.stuId)}) INNER JOIN [${T.cls}] ON ${c(T.stu, F.clsId)} = ${c(T.cls, F.clsId)}) INNER JOIN [${T.sub}] ON ${c(T.grade, F.subId)} = ${c(T.sub, F.subId)}) INNER JOIN [${T.term}] ON ${c(T.grade, F.termId)} = ${c(T.term, F.termId)})`);
  q(Q.subAvg, t('Average of each student in each subject, over the year (source of the report card).', 'Moyenne de chaque élève dans chaque matière, sur l\'année (source du bulletin).'), `SELECT [${F.stuId}], [${F.stuName}], [${F.clsName}], [${F.subName}], [${F.coef}], Round(Avg([${F.score}]), 1) AS [${F.avg}] FROM [${Q.detail}] GROUP BY [${F.stuId}], [${F.stuName}], [${F.clsName}], [${F.subName}], [${F.coef}]`);
  q(Q.stuAvg, t('Weighted average of each student: each grade counts by its weight and its subject coefficient.', 'Moyenne pondérée de chaque élève : chaque note compte selon son poids et le coefficient de sa matière.'),
    `SELECT [${F.stuId}], [${F.stuName}], [${F.clsName}], Round(Sum([${F.score}] * [${F.coef}] * [${F.weight}]) / Sum([${F.coef}] * [${F.weight}]), 1) AS [${F.avg}], Count(*) AS [${F.n}] FROM [${Q.detail}] GROUP BY [${F.stuId}], [${F.stuName}], [${F.clsName}]`);
  q(Q.risk, t('Students whose average is under the pass mark of 10.', 'Élèves dont la moyenne est sous la barre de 10.'), `SELECT [${F.stuId}], [${F.stuName}], [${F.clsName}], Round([${F.avg}], 1) AS [${F.avg}] FROM [${Q.stuAvg}] WHERE [${F.avg}] < 10`);
  q(Q.clsAvg, t('Average score of each class (source of the chart).', 'Note moyenne de chaque classe (source du graphique).'), `SELECT [${F.clsName}], Round(Avg([${F.score}]), 1) AS [${F.avg}] FROM [${Q.detail}] GROUP BY [${F.clsName}]`);
  q(Q.subAll, t('Average score of each subject (source of the chart).', 'Note moyenne de chaque matière (source du graphique).'), `SELECT [${F.subName}], Round(Avg([${F.score}]), 1) AS [${F.avg}] FROM [${Q.detail}] GROUP BY [${F.subName}]`);
  q(Q.abs, t('Absences of each student, and how many are not justified.', 'Absences de chaque élève, et combien ne sont pas justifiées.'),
    `SELECT ${c(T.stu, F.stuId)}, ${stuName(T.stu)} AS [${F.stuName}], ${c(T.cls, F.clsName)}, Count(*) AS [${F.absN}], Sum(IIf(${c(T.abs, F.just)} = False, 1, 0)) AS [${F.unj}] FROM ([${T.abs}] INNER JOIN [${T.stu}] ON ${c(T.abs, F.stuId)} = ${c(T.stu, F.stuId)}) INNER JOIN [${T.cls}] ON ${c(T.stu, F.clsId)} = ${c(T.cls, F.clsId)} GROUP BY ${c(T.stu, F.stuId)}, ${stuName(T.stu)}, ${c(T.cls, F.clsName)}`);
  dq(Q.matrix, t('Average of each student (rows) in each subject (columns): a crosstab.', 'Moyenne de chaque élève (lignes) dans chaque matière (colonnes) : une analyse croisée.'), `TRANSFORM Round(Avg([${F.score}]), 1) AS [${F.avg}] SELECT [${F.stuName}], [${F.clsName}] FROM [${Q.detail}] GROUP BY [${F.stuName}], [${F.clsName}] PIVOT [${F.subName}]`);

  // --- Names ---
  const FRM = { dash: t('frmDashboard', 'frmTableauDeBord'), stu: t('frmStudents', 'frmÉlèves'), grade: t('frmGradeEntry', 'frmSaisieNote'), list: t('frmStudentList', 'frmListeÉlèves'), abs: t('frmAbsenceList', 'frmListeAbsences'), chart: t('frmSchoolCharts', 'frmGraphiquesÉcole'), sub: t('sfrStudentGrades', 'sfrNotesÉlève') };
  const RPT = { card: t('rptReportCard', 'rptBulletin'), rank: t('rptClassRanking', 'rptClassement') };
  const num = { TextAlign: 'right' }, one = { Format: 'Fixed', DecimalPlaces: '1', TextAlign: 'right' };
  const SC = (src) => ({ ...one, FormatConditions: fc(bad(`[${src}]<10`), warn(`[${src}]<12`)) });

  // --- Forms ---
  sublist(FRM.sub, t('The grades of a student (subform)', 'Les notes d\'un élève (sous-formulaire)'), query(Q.detail), [[t('Date', 'Date'), F.gDate, 2.6, { Format: 'shortDate' }], [t('Subject', 'Matière'), F.subName, 4.6], [t('Term', 'Trimestre'), F.termName, 3], [t('Score', 'Note'), F.score, 2, SC(F.score)], [t('Weight', 'Poids'), F.weight, 1.8, num]]);
  entry(FRM.stu, t('Student file with the grades and the report card', 'Dossier de l\'élève avec ses notes et son bulletin'), table(T.stu), t('Students', 'Élèves'), t('Identity, class and every grade; print the report card for this student', 'Identité, classe et toutes les notes ; imprimez le bulletin de cet élève'),
    [fld(F.stuId, t('No.', 'N°'), 2, { name: 'txtStudentID', props: { Locked: true, TabStop: false } }), fld(F.first, t('First name', 'Prénom'), 5.6), fld(F.last, t('Last name', 'Nom'), 5.6), combo(F.clsId, t('Class', 'Classe'), 3, `SELECT ${F.clsId}, ${F.clsName} FROM ${T.cls} ORDER BY ${F.clsName}`),
      fld(F.birth, t('Born', 'Naissance'), 3.4, { props: shortDate }), fld(F.email, t('Email', 'Courriel'), 7), x.chk(F.active, t('Active', 'Actif'), 3)],
    (y) => ({ height: 5.8, controls: [kick('lblGrades', y + 0.1, t('GRADES', 'NOTES')), subctl('subGrades', 1.2, y + 0.8, 15.4, 4.4, FRM.sub, F.stuId),
      k.button('btnCard', 17, y + 0.85, 3.4, t('Report card', 'Bulletin'), run(act('OpenReport', { ReportName: RPT.card, View: 'preview', WhereCondition: `[${F.stuId}] = [Forms]![${FRM.stu}]![txtStudentID]` })))] }));
  entry(FRM.grade, t('Record a grade', 'Saisir une note'), table(T.grade), t('Grade', 'Note'), t('A score out of 20; a weight of 2 counts double', 'Une note sur 20 ; un poids de 2 compte double'),
    [combo(F.stuId, t('Student', 'Élève'), 8, `SELECT ${F.stuId}, ${F.last} & ', ' & ${F.first} FROM ${T.stu} ORDER BY ${F.last}, ${F.first}`), combo(F.subId, t('Subject', 'Matière'), 5.6, `SELECT ${F.subId}, ${F.subName} FROM ${T.sub} ORDER BY ${F.subName}`), combo(F.termId, t('Term', 'Trimestre'), 3.6, `SELECT ${F.termId}, ${F.termName} FROM ${T.term} ORDER BY ${F.termId}`),
      fld(F.gDate, t('Date', 'Date'), 3.6, { props: shortDate }), fld(F.score, t('Score (/20)', 'Note (/20)'), 3, { props: one }), fld(F.weight, t('Weight', 'Poids'), 2.4, { props: num })]);
  lst(FRM.list, t('Students with their weighted average; red under 10, amber under 12', 'Élèves avec leur moyenne pondérée ; rouge sous 10, ambre sous 12'), query(Q.stuAvg), t('Averages', 'Moyennes'), t('Weighted by grade weight and subject coefficient', 'Pondérées par le poids de la note et le coefficient de la matière'),
    [[t('Student', 'Élève'), F.stuName, 7], [t('Class', 'Classe'), F.clsName, 2.6], [t('Grades', 'Notes'), F.n, 2.2, num], [t('Average', 'Moyenne'), F.avg, 2.8, SC(F.avg)]],
    { totals: [[t('Students', 'Élèves'), `=DCount("*","${Q.stuAvg}")`, 0.8, 3, {}], [t('School average', 'Moyenne de l\'école'), `=Format(DAvg("${F.avg}","${Q.stuAvg}"),"0.0")`, 5, 4, { TextAlign: 'right' }]], props: { OrderBy: `${F.avg} DESC` } });
  lst(FRM.abs, t('Absences per student; red when three or more are not justified', 'Absences par élève ; en rouge à partir de trois non justifiées'), query(Q.abs), t('Absences', 'Absences'), t('Most absent first', 'Les plus absents d\'abord'),
    [[t('Student', 'Élève'), F.stuName, 7], [t('Class', 'Classe'), F.clsName, 2.6], [t('Absences', 'Absences'), F.absN, 2.4, num], [t('Not justified', 'Non justifiées'), F.unj, 3, { ...num, FormatConditions: fc(bad(`[${F.unj}]>=3`)) }]],
    { totals: [[t('Students absent', 'Élèves absents'), `=DCount("*","${Q.abs}")`, 0.8, 3.4, {}]], props: { OrderBy: `${F.absN} DESC` } });
  const cw = (W2) => (W2 - 2 * x.g - 0.4) / 2;
  page(FRM.chart, t('Average score per class and per subject', 'Note moyenne par classe et par matière'), t('School charts', 'Graphiques de l\'école'), t('How the classes and subjects compare', 'Comparaison des classes et des matières'), [
    chart('chtClass', x.g, 0.3, cw(x.W), 8.6, { type: 'columnClustered', source: query(Q.clsAvg), axis: F.clsName, values: [F.avg], agg: 'avg', title: t('Average per class', 'Moyenne par classe'), series: [ser(F.avg, t('Average', 'Moyenne'), colors[0])] }),
    chart('chtSub', x.g + cw(x.W) + 0.4, 0.3, cw(x.W), 8.6, { type: 'barClustered', source: query(Q.subAll), axis: F.subName, values: [F.avg], agg: 'avg', title: t('Average per subject', 'Moyenne par matière'), sort: 'valueDesc', series: [ser(F.avg, t('Average', 'Moyenne'), colors[1])] })], 9.4);

  // --- Reports ---
  const reports = [
    rg({ name: RPT.card, desc: t('Report card: the average of a student in each subject (print for one student from the student file)', 'Bulletin : la moyenne d\'un élève dans chaque matière (à imprimer pour un élève depuis son dossier)'), source: query(Q.subAvg), title: t('Report card', 'Bulletin'), sub: t('Averages over the school year, out of 20', 'Moyennes sur l\'année scolaire, sur 20'),
      group: { field: F.stuName, label: `=[${F.stuName}] & "  ·  " & [${F.clsName}]` }, orderBy: `${F.stuName}, ${F.subName}`, grand: false, cols: [{ cap: t('Subject', 'Matière'), src: F.subName, w: 9 }, { cap: t('Coefficient', 'Coefficient'), src: F.coef, w: 3, align: 'right' }, { cap: t('Average', 'Moyenne'), src: F.avg, w: 3.4, align: 'right', fmt: 'Fixed', avg: true, props: { FormatConditions: fc(bad(`[${F.avg}]<10`)) } }] }),
    rg({ name: RPT.rank, desc: t('Ranking of the students of each class by weighted average', 'Classement des élèves de chaque classe par moyenne pondérée'), source: query(Q.stuAvg), title: t('Class ranking', 'Classement des classes'), sub: t('Weighted average, best first', 'Moyenne pondérée, meilleure d\'abord'),
      group: { field: F.clsName, label: t(`="Class " & [${F.clsName}]`, `="Classe " & [${F.clsName}]`) }, orderBy: `${F.clsName}, ${F.avg} DESC`, grandLabel: t('All classes', 'Toutes les classes'), cols: [{ cap: t('Student', 'Élève'), src: F.stuName, w: 9 }, { cap: t('Grades', 'Notes'), src: F.n, w: 2.4, align: 'right' }, { cap: t('Average', 'Moyenne'), src: F.avg, w: 3.4, align: 'right', fmt: 'Fixed', avg: true, props: { FormatConditions: fc(bad(`[${F.avg}]<10`)) } }] }),
  ];

  // --- Dashboard ---
  const dashOps = x.dash({ name: FRM.dash, description: t('The school dashboard', 'Le tableau de bord de l\'école'), appTitle: t('The school', 'L\'école'),
    sub: t(`=DCount("*","Students") & " students · " & DCount("*","Grades") & " grades"`, `=DCount("*","Élèves") & " élèves · " & DCount("*","Notes") & " notes"`),
    nav: [[t('Overview', 'Vue d\'ensemble'), open(FRM.dash)], [t('Students', 'Élèves'), open(FRM.stu)], [t('Averages', 'Moyennes'), open(FRM.list)], [t('Absences', 'Absences'), open(FRM.abs)], [t('Charts', 'Graphiques'), open(FRM.chart)], [t('Class ranking', 'Classement'), x.openR(RPT.rank)]],
    kpis: [[t('Students', 'Élèves'), `=DCount("*","${T.stu}")`], [t('School average', 'Moyenne générale'), `=Format(DAvg("${F.avg}","${Q.stuAvg}"),"0.0")`], [t('Under 10', 'Sous 10'), `=DCount("*","${Q.risk}")`]],
    list: { source: Q.risk, name: F.stuName, qty: F.avg, unit: ' ', qtyFormat: '0.0', qtyWidth: 70, rows: 4, orderBy: `${F.avg}`, caption: t('Students at risk (lowest average first)', 'Élèves en difficulté (moyenne la plus basse d\'abord)') },
    buttons: [[t('+ Record a grade', '+ Saisir une note'), open(FRM.grade, { DataMode: 'add' })], [t('Class ranking', 'Classement'), x.openR(RPT.rank)]], close: [t('Close', 'Fermer'), run(act('CloseDatabase'))] });

  const out = x.finish({ title: meta.title[lang], startupForm: FRM.dash, post: reports,
    nav: [[t('Start', 'Pour commencer'), [`form:${FRM.dash}`]], [t('Data entry', 'Saisie'), [`form:${FRM.stu}`, `form:${FRM.grade}`]], [t('Lists and charts', 'Listes et graphiques'), [`form:${FRM.list}`, `form:${FRM.abs}`, `form:${FRM.chart}`]],
      [t('Reports', 'États'), [`report:${RPT.card}`, `report:${RPT.rank}`]], [t('Queries', 'Requêtes'), [Q.detail, Q.subAvg, Q.stuAvg, Q.risk, Q.clsAvg, Q.subAll, Q.abs, Q.matrix].map((n) => `query:${n}`)],
      [t('Data', 'Données'), [T.stu, T.grade, T.abs, T.cls, T.teach, T.sub, T.term].map((n) => `table:${n}`)], [t('Behind the scenes', 'Dans les coulisses'), [`form:${FRM.dash}List`, `form:${FRM.sub}`]]] });
  out.ops.push(...dashOps);
  return out;
}
