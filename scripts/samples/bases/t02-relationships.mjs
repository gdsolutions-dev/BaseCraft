// T02 "Relationships" (theme: a music school). English and French from one structure: t(en, fr) picks the text.
import { rng, dayOffset, kit, STYLES, auto, text, long, int, date, yes, memo, table, query } from '../lib.mjs';
import { tutorial } from '../tutorial.mjs';
import { commonTexts, lessonNames } from '../data/tutorial-texts.mjs';
import { listForm } from '../data/subforms.mjs';
import { formHelpers } from '../data/forms.mjs';
import { solName, ex, lk, fk, rel } from '../data/helpers.mjs';

export const meta = {
  id: 't02', series: 'tutorial', order: 2, style: 'studio', icon: 'Network',
  category: { en: 'Tutorials', fr: 'Tutoriels' },
  title: { en: 'Relationships', fr: 'Relations' },
  description: { en: 'Seven short lessons on one-to-many and many-to-many relationships, referential integrity, cascades, the Relationships window and lookups, with a music school as the example.',
    fr: 'Sept courtes leçons sur les relations un-à-plusieurs et plusieurs-à-plusieurs, l\'intégrité référentielle, les mises à jour et suppressions en cascade, la fenêtre Relations et les listes de choix, avec une école de musique en exemple.' },
  tags: { en: ['tutorial', 'relationships', 'referential integrity', 'junction table', 'lookup', 'beginner'], fr: ['tutoriel', 'relations', 'intégrité référentielle', 'table de jonction', 'liste de choix', 'débutant'] },
};

export function build(lang) {
  const t = (en, fr) => (lang === 'fr' ? fr : en);
  const k = kit(STYLES[meta.style]);
  const r = rng(1002);
  const { sub, kick, close } = formHelpers(k, t);
  const sol = solName(t);

  // --- Names ---
  const T = { instruments: 'Instruments', teachers: t('Teachers', 'Professeurs'), pupils: t('Pupils', 'Élèves'), teachInst: t('TeacherInstruments', 'ProfesseursInstruments'), enrollments: t('Enrollments', 'Inscriptions'),
    rooms: t('Rooms', 'Salles'), sessions: t('Sessions', 'Séances'), absences: 'Absences', levels: t('Levels', 'Niveaux') };
  const F = { instId: 'InstrumentID', instName: t('InstrumentName', 'NomInstrument'), family: t('Family', 'Famille'), teacherId: t('TeacherID', 'ProfesseurID'), pupilId: t('PupilID', 'ÉlèveID'),
    first: t('FirstName', 'Prénom'), last: t('LastName', 'Nom'), email: t('Email', 'Courriel'), hired: t('HireDate', 'DateEmbauche'), birth: t('BirthDate', 'DateNaissance'),
    enrolId: t('EnrollmentID', 'InscriptionID'), start: t('StartDate', 'DateDébut'), level: t('Level', 'Niveau'), roomId: t('RoomID', 'SalleID'), roomName: t('RoomName', 'NomSalle'), capacity: t('Capacity', 'Capacité'),
    sessionId: t('SessionID', 'SéanceID'), sessionDate: t('SessionDate', 'DateSéance'), minutes: t('Minutes', 'Durée'), paid: t('Paid', 'Payée'), absenceId: 'AbsenceID', reason: t('Reason', 'Motif'),
    returned: t('Returned', 'Rendu'), rentalId: t('RentalID', 'LocationID'), homeworkId: t('HomeworkID', 'DevoirID'), task: t('Task', 'Tâche'), pupil: t('Pupil', 'Élève'), teacher: t('Teacher', 'Professeur') };
  const Q = { teachInst: t('qryTeachersInstruments', 'qryProfesseursInstruments'), pupilEnrol: t('qryPupilEnrollments', 'qryInscriptionsÉlèves'), teacherSessions: t('qryTeacherSessions', 'qrySéancesProfesseur'),
    roomSessions: t('qryRoomSessions', 'qrySéancesSalle'), teacherInst: t('qryInstrumentsOfTeacher', 'qryInstrumentsDuProfesseur') };
  const FORM = { pupils: t('frmPupils', 'frmÉlèves'), teachers: t('frmTeachers', 'frmProfesseurs'), teacherSessions: t('frmTeacherSessions', 'frmSéancesProfesseur') };
  const SUB = { enrol: t('sfrPupilEnrollments', 'sfrInscriptionsÉlève'), inst: t('sfrTeacherInstruments', 'sfrInstrumentsProfesseur'), sessions: t('sfrTeacherSessions', 'sfrSéancesProfesseur'), room: t('sfrRoomSessions', 'sfrSéancesSalle') };

  // --- Data ---
  // [en, fr, family en, family fr]
  const insts = [['Piano', 'Piano', 'Keys', 'Claviers'], ['Guitar', 'Guitare', 'Strings', 'Cordes'], ['Violin', 'Violon', 'Strings', 'Cordes'], ['Cello', 'Violoncelle', 'Strings', 'Cordes'], ['Flute', 'Flûte', 'Woodwind', 'Bois'],
    ['Clarinet', 'Clarinette', 'Woodwind', 'Bois'], ['Saxophone', 'Saxophone', 'Woodwind', 'Bois'], ['Trumpet', 'Trompette', 'Brass', 'Cuivres'], ['Drums', 'Batterie', 'Percussion', 'Percussions'], ['Voice', 'Chant', 'Voice', 'Voix']];
  const teachers = [['Helena', 'Brandt'], ['Marco', 'Villani'], ['Sofia', 'Andersen'], ['Julien', 'Roche'], ['Amara', 'Diallo'], ['Peter', 'Kowalski'], ['Lucie', 'Ferrand'], ['Oskar', 'Lindqvist']];
  const teaches = [[0, 9], [1], [2, 3], [4, 5], [6, 5], [8], [9, 0], [0, 1]];   // instrument indexes per teacher (nobody teaches the trumpet)
  const firsts = ['Ada', 'Ben', 'Cleo', 'Dario', 'Emma', 'Felix', 'Gaia', 'Hugo', 'Ines', 'Jules', 'Kira', 'Liam', 'Maya', 'Nils', 'Opal', 'Paul', 'Rita', 'Sven', 'Tilda', 'Yann'];
  const lasts = ['Abbott', 'Bellamy', 'Cortez', 'Duval', 'Eriksen', 'Fournier', 'Garnier', 'Holt', 'Iverson', 'Jacobs', 'Keller', 'Laurent', 'Mercier', 'Nash', 'Ortega', 'Pelletier', 'Quincy', 'Rossi'];
  const levels = [t('Beginner', 'Débutant'), t('Intermediate', 'Intermédiaire'), t('Advanced', 'Avancé')];
  const rooms = [['Studio A', 3], ['Studio B', 3], [t('Concert hall', 'Salle de concert'), 40], [t('Percussion room', 'Salle de percussions'), 6], [t('Practice cabin', 'Cabine de travail'), 2]];
  const reasons = [t('Ill', 'Malade'), t('School trip', 'Sortie scolaire'), t('Forgot the lesson', 'A oublié la séance'), t('Family event', 'Événement familial')];
  const pupils = Array.from({ length: 40 }, (_, i) => ({ first: firsts[i % firsts.length], last: lasts[(i * 5 + (i >> 2)) % lasts.length], birth: `${2004 + (i % 14)}-${String(1 + (i * 7) % 12).padStart(2, '0')}-${String(1 + (i * 11) % 28).padStart(2, '0')}` }));
  const learnable = [0, 1, 2, 3, 4, 5, 8, 9];   // nobody has enrolled for the saxophone or the trumpet yet (the "no enrollment" query finds them)
  const enrols = [];
  pupils.forEach((_, p) => { const n = p % 5 === 0 ? 2 : 1; const used = new Set(); for (let j = 0; j < n; j++) { let i; do { i = r.pick(learnable); } while (used.has(i)); used.add(i);
    const ts = teaches.map((x, ti) => (x.includes(i) ? ti : -1)).filter((x) => x >= 0); enrols.push({ pupil: p, inst: i, teacher: r.pick(ts), level: r.rnd(3), start: -r.between(20, 700) }); } });

  // --- Tables ---
  const pupilLookup = lk(`SELECT ${F.pupilId}, ${F.first} & " " & ${F.last} FROM ${T.pupils} ORDER BY ${F.last}`, [0, 3400]);
  const instLookup = lk(`SELECT ${F.instId}, ${F.instName} FROM ${T.instruments} ORDER BY ${F.instName}`, [0, 2800]);
  const teacherLookup = lk(`SELECT ${F.teacherId}, ${F.first} & " " & ${F.last} FROM ${T.teachers} ORDER BY ${F.last}`, [0, 3400]);
  const ops = [
    { op: 'table.create', name: T.instruments, description: t('The instruments taught.', 'Les instruments enseignés.'), fields: [auto(F.instId), text(F.instName, 40, { required: true }), text(F.family, 30)] },
    { op: 'table.create', name: T.teachers, description: t('The teachers.', 'Les professeurs.'), fields: [auto(F.teacherId), text(F.first, 40, { required: true }), text(F.last, 40, { required: true }), text(F.email, 80), date(F.hired)] },
    { op: 'table.create', name: T.pupils, description: t('The pupils.', 'Les élèves.'), fields: [auto(F.pupilId), text(F.first, 40, { required: true }), text(F.last, 40, { required: true }), date(F.birth), text(F.email, 80)] },
    { op: 'table.create', name: T.teachInst, description: t('Junction table: which teacher teaches which instrument (many-to-many).', 'Table de jonction : quel professeur enseigne quel instrument (plusieurs-à-plusieurs).'),
      fields: [long(F.teacherId, { primaryKey: true, lookup: teacherLookup }), long(F.instId, { primaryKey: true, lookup: instLookup })] },
    { op: 'table.create', name: T.levels, description: t('The levels: the key is the name itself, so it can be renamed (cascade update).', 'Les niveaux : la clé est le nom lui-même, on peut donc le renommer (mise à jour en cascade).'), fields: [text(F.level, 20, { primaryKey: true })] },
    { op: 'table.create', name: T.enrollments, description: t('A pupil learning an instrument: the lookups show names, the tables store numbers.', 'Un élève qui apprend un instrument : les listes de choix montrent des noms, les tables stockent des numéros.'),
      fields: [auto(F.enrolId), fk(F.pupilId, { lookup: pupilLookup }), fk(F.instId, { lookup: instLookup }), date(F.start), text(F.level, 20)] },
    { op: 'table.create', name: T.rooms, description: t('The rooms.', 'Les salles.'), fields: [auto(F.roomId), text(F.roomName, 40, { required: true }), int(F.capacity)] },
    { op: 'table.create', name: T.sessions, description: t('Lessons given: no lookup yet on the teacher or the room.', 'Séances données : pas encore de liste de choix pour le professeur ni la salle.'),
      fields: [auto(F.sessionId), fk(F.enrolId), fk(F.teacherId), fk(F.roomId), date(F.sessionDate, { required: true }), int(F.minutes, { defaultValue: '30' }), yes(F.paid, { defaultValue: 'False' })] },
    { op: 'table.create', name: T.absences, description: t('Absences: deleted with their session (cascade).', 'Absences : supprimées avec leur séance (cascade).'), fields: [auto(F.absenceId), fk(F.sessionId), text(F.reason, 60)] },
  ];
  // Solutions: each exercise builds a new table and relates it; the solution is that table, with its relations.
  const solTable = (i, key, fields, description) => ({ op: 'table.create', name: sol(i), description, fields: [auto(key), ...fields] });
  ops.push(
    solTable(1, F.rentalId, [fk(F.pupilId), fk(F.instId), date(F.start, { defaultValue: 'Date()' }), yes(F.returned, { defaultValue: 'False' })], t('Solution of lesson 1: instrument rentals, related to Pupils and Instruments (one-to-many).', 'Solution de la leçon 1 : locations d\'instruments, reliées à Élèves et Instruments (un-à-plusieurs).')),
    { op: 'table.create', name: sol(2), description: t('Solution of lesson 2: the junction table of rooms and instruments (primary key of two fields).', 'Solution de la leçon 2 : la table de jonction des salles et des instruments (clé primaire de deux champs).'),
      fields: [long(F.roomId, { primaryKey: true }), long(F.instId, { primaryKey: true })] },
    solTable(4, F.homeworkId, [fk(F.sessionId), memo(F.task)], t('Solution of lesson 4: homework, deleted with its session.', 'Solution de la leçon 4 : devoirs, supprimés avec leur séance.')),
    { op: 'table.create', name: sol(6), description: t('Solution of lesson 6: the teacher is a lookup that shows names.', 'Solution de la leçon 6 : le professeur est une liste de choix qui montre des noms.'),
      fields: [auto(F.sessionId), fk(F.teacherId, { lookup: teacherLookup }), date(F.sessionDate)] },
  );

  // --- Rows ---
  ops.push(
    { op: 'rows.insert', table: T.levels, rows: levels.map((l) => ({ [F.level]: l })) },
    { op: 'rows.insert', table: T.instruments, rows: insts.map((x) => ({ [F.instName]: t(x[0], x[1]), [F.family]: t(x[2], x[3]) })) },
    { op: 'rows.insert', table: T.teachers, rows: teachers.map(([a, b], i) => ({ [F.first]: a, [F.last]: b, [F.email]: `${a.toLowerCase()}.${b.toLowerCase()}@example.org`, [F.hired]: dayOffset(-1800 + i * 150) })) },
    { op: 'rows.insert', table: T.pupils, rows: pupils.map((p, i) => ({ [F.first]: p.first, [F.last]: p.last, [F.birth]: p.birth, [F.email]: i % 3 === 0 ? `${p.first.toLowerCase()}.${p.last.toLowerCase()}@example.org` : null })) },
    { op: 'rows.insert', table: T.teachInst, rows: teaches.flatMap((x, ti) => x.map((i) => ({ [F.teacherId]: ti + 1, [F.instId]: i + 1 }))) },
    { op: 'rows.insert', table: T.enrollments, rows: enrols.map((e) => ({ [F.pupilId]: e.pupil + 1, [F.instId]: e.inst + 1, [F.start]: dayOffset(e.start), [F.level]: levels[e.level] })) },
    { op: 'rows.insert', table: T.rooms, rows: rooms.map(([n, c]) => ({ [F.roomName]: n, [F.capacity]: c })) });
  const sessions = [], absent = [];
  enrols.forEach((e, ei) => { const n = r.between(3, 8); for (let j = 0; j < n; j++) { const d = -77 + j * 7 + r.rnd(3); const room = e.inst === 8 ? 3 : e.inst === 9 ? 2 : r.pick([0, 1, 4]);
    sessions.push({ [F.enrolId]: ei + 1, [F.teacherId]: e.teacher + 1, [F.roomId]: room + 1, [F.sessionDate]: dayOffset(d), [F.minutes]: r.pick([30, 30, 45, 60]), [F.paid]: d < -14 || r.chance(0.5) });
    if (d < 0 && r.chance(0.08)) absent.push({ [F.sessionId]: sessions.length, [F.reason]: r.pick(reasons) }); } });
  ops.push({ op: 'rows.insert', table: T.sessions, rows: sessions }, { op: 'rows.insert', table: T.absences, rows: absent });
  ops.push(
    rel(T.pupils, F.pupilId, T.enrollments, F.pupilId, 'PupilsEnrollments', { cascadeDelete: true }), rel(T.levels, F.level, T.enrollments, F.level, 'LevelsEnrollments', { cascadeUpdate: true }), rel(T.instruments, F.instId, T.enrollments, F.instId, 'InstrumentsEnrollments'),
    rel(T.teachers, F.teacherId, T.teachInst, F.teacherId, 'TeachersTeacherInstruments', { cascadeDelete: true }), rel(T.instruments, F.instId, T.teachInst, F.instId, 'InstrumentsTeacherInstruments', { cascadeDelete: true }),
    rel(T.enrollments, F.enrolId, T.sessions, F.enrolId, 'EnrollmentsSessions', { cascadeDelete: true }), rel(T.teachers, F.teacherId, T.sessions, F.teacherId, 'TeachersSessions'), rel(T.rooms, F.roomId, T.sessions, F.roomId, 'RoomsSessions'),
    rel(T.sessions, F.sessionId, T.absences, F.sessionId, 'SessionsAbsences', { cascadeDelete: true }),
    rel(T.pupils, F.pupilId, sol(1), F.pupilId, 'Solution1Pupils'), rel(T.instruments, F.instId, sol(1), F.instId, 'Solution1Instruments'),
    rel(T.rooms, F.roomId, sol(2), F.roomId, 'Solution2Rooms', { cascadeDelete: true }), rel(T.instruments, F.instId, sol(2), F.instId, 'Solution2Instruments', { cascadeDelete: true }),
    rel(T.sessions, F.sessionId, sol(4), F.sessionId, 'Solution4Sessions', { cascadeDelete: true }),
    rel(T.teachers, F.teacherId, sol(6), F.teacherId, 'Solution6Teachers'));

  // --- Queries ---
  const person = (tb) => `${tb}.${F.first} & " " & ${tb}.${F.last}`;
  const sessionJoin = `(${T.sessions} INNER JOIN ${T.enrollments} ON ${T.sessions}.${F.enrolId} = ${T.enrollments}.${F.enrolId}) INNER JOIN ${T.pupils} ON ${T.enrollments}.${F.pupilId} = ${T.pupils}.${F.pupilId}`;
  const qrys = [
    [Q.teachInst, t('Which teacher teaches which instrument (three tables, two relationships).', 'Quel professeur enseigne quel instrument (trois tables, deux relations).'),
      `SELECT ${T.teachers}.${F.last}, ${T.teachers}.${F.first}, ${T.instruments}.${F.instName} FROM ${T.instruments} INNER JOIN (${T.teachers} INNER JOIN ${T.teachInst} ON ${T.teachers}.${F.teacherId} = ${T.teachInst}.${F.teacherId}) ON ${T.instruments}.${F.instId} = ${T.teachInst}.${F.instId} ORDER BY ${T.teachers}.${F.last}, ${T.instruments}.${F.instName}`],
    [Q.pupilEnrol, t('The enrollments of each pupil, with the instrument name.', 'Les inscriptions de chaque élève, avec le nom de l\'instrument.'),
      `SELECT ${T.enrollments}.${F.enrolId}, ${T.enrollments}.${F.pupilId}, ${T.instruments}.${F.instName}, ${T.enrollments}.${F.start}, ${T.enrollments}.${F.level} FROM ${T.instruments} INNER JOIN ${T.enrollments} ON ${T.instruments}.${F.instId} = ${T.enrollments}.${F.instId}`],
    [Q.teacherInst, t('The instruments a teacher teaches (subform source).', 'Les instruments d\'un professeur (source de sous-formulaire).'),
      `SELECT ${T.teachInst}.${F.teacherId}, ${T.instruments}.${F.instName}, ${T.instruments}.${F.family} FROM ${T.instruments} INNER JOIN ${T.teachInst} ON ${T.instruments}.${F.instId} = ${T.teachInst}.${F.instId}`],
    [Q.teacherSessions, t('The sessions of each teacher, with the pupil and the instrument.', 'Les séances de chaque professeur, avec l\'élève et l\'instrument.'),
      `SELECT ${T.sessions}.${F.sessionId}, ${T.sessions}.${F.teacherId}, ${T.sessions}.${F.sessionDate}, ${T.sessions}.${F.minutes}, ${person(T.pupils)} AS ${F.pupil}, ${T.instruments}.${F.instName}, ${T.sessions}.${F.paid} FROM (${sessionJoin}) INNER JOIN ${T.instruments} ON ${T.enrollments}.${F.instId} = ${T.instruments}.${F.instId}`],
    [Q.roomSessions, t('The sessions held in each room, with the pupil and the teacher.', 'Les séances données dans chaque salle, avec l\'élève et le professeur.'),
      `SELECT ${T.sessions}.${F.sessionId}, ${T.sessions}.${F.roomId}, ${T.sessions}.${F.sessionDate}, ${T.sessions}.${F.minutes}, ${person(T.pupils)} AS ${F.pupil}, ${T.teachers}.${F.last} AS ${F.teacher} FROM (${sessionJoin}) INNER JOIN ${T.teachers} ON ${T.sessions}.${F.teacherId} = ${T.teachers}.${F.teacherId}`],
    [sol(3), t('Solution of lesson 3: instruments no pupil has enrolled in (they can be deleted).', 'Solution de la leçon 3 : instruments où aucun élève n\'est inscrit (on peut les supprimer).'),
      `SELECT ${T.instruments}.${F.instName} FROM ${T.instruments} LEFT JOIN ${T.enrollments} ON ${T.instruments}.${F.instId} = ${T.enrollments}.${F.instId} WHERE ${T.enrollments}.${F.enrolId} IS NULL`],
    [sol(5), t('Solution of lesson 5: instruments nobody teaches (outer join).', 'Solution de la leçon 5 : instruments que personne n\'enseigne (jointure externe).'),
      `SELECT ${T.instruments}.${F.instName} FROM ${T.instruments} LEFT JOIN ${T.teachInst} ON ${T.instruments}.${F.instId} = ${T.teachInst}.${F.instId} WHERE ${T.teachInst}.${F.teacherId} IS NULL`],
  ];
  for (const [name, description, sql] of qrys) ops.push({ op: 'query.create', name, description, sql });

  // --- Forms ---
  const instr = t('Instrument', 'Instrument'), dateCap = 'Date';
  const forms = [
    listForm(k, SUB.enrol, t('Enrollments of a pupil (subform)', 'Inscriptions d\'un élève (sous-formulaire)'), query(Q.pupilEnrol), [[instr, F.instName, 5], [t('Started', 'Début'), F.start, 3, { Format: 'shortDate' }], [t('Level', 'Niveau'), F.level, 4]]),
    listForm(k, SUB.inst, t('Instruments of a teacher (subform)', 'Instruments d\'un professeur (sous-formulaire)'), query(Q.teacherInst), [[instr, F.instName, 6], [t('Family', 'Famille'), F.family, 5]]),
    listForm(k, SUB.sessions, t('Sessions of a teacher (subform)', 'Séances d\'un professeur (sous-formulaire)'), query(Q.teacherSessions),
      [[dateCap, F.sessionDate, 3, { Format: 'shortDate' }], [t('Pupil', 'Élève'), F.pupil, 5], [instr, F.instName, 4], [t('Min', 'Min'), F.minutes, 1.6, { TextAlign: 'right' }]], { OrderBy: `${F.sessionDate} DESC` }),
    listForm(k, SUB.room, t('Sessions of a room (subform)', 'Séances d\'une salle (sous-formulaire)'), query(Q.roomSessions),
      [[dateCap, F.sessionDate, 3, { Format: 'shortDate' }], [t('Pupil', 'Élève'), F.pupil, 5], [t('Teacher', 'Professeur'), F.teacher, 4], [t('Min', 'Min'), F.minutes, 1.6, { TextAlign: 'right' }]], { OrderBy: `${F.sessionDate} DESC` }),
  ];
  const fn = k.field(F.first, 1.2, 0.5, 5.6, {}, t('First name', 'Prénom')), ln = k.field(F.last, 7.2, 0.5, 5.6, {}, t('Last name', 'Nom'));
  forms.push(
    k.recordForm(FORM.pupils, t('Pupil card with the enrollments of the pupil', 'Fiche élève avec ses inscriptions'), { source: table(T.pupils), width: 20, title: t('Pupils', 'Élèves'), sub: t('One pupil, many enrollments: the subform follows the relationship', 'Un élève, plusieurs inscriptions : le sous-formulaire suit la relation'), height: 7.6, close, fields: [
      fn, ln, k.field(F.birth, 13.2, 0.5, 5.4, { props: { Format: 'shortDate', ShowDatePicker: 'forDates' } }, t('Birth date', 'Date de naissance')),
      kick('lblSubEnrol', 2.5, t('ENROLLMENTS', 'INSCRIPTIONS')), sub('subEnrollments', 1.2, 3.2, 13, 3.8, SUB.enrol, F.pupilId)] }),
    k.recordForm(FORM.teachers, t('Teacher card with the instruments taught (many-to-many)', 'Fiche professeur avec les instruments enseignés (plusieurs-à-plusieurs)'), { source: table(T.teachers), width: 20, title: t('Teachers', 'Professeurs'),
      sub: t('Each teacher teaches several instruments, each instrument has several teachers', 'Chaque professeur enseigne plusieurs instruments, chaque instrument a plusieurs professeurs'), height: 7.6, close, fields: [
      fn, ln, k.field(F.hired, 13.2, 0.5, 5.4, { props: { Format: 'shortDate', ShowDatePicker: 'forDates' } }, t('Hired', 'Embauche')),
      kick('lblSubInst', 2.5, t('INSTRUMENTS TAUGHT', 'INSTRUMENTS ENSEIGNÉS')), sub('subInstruments', 1.2, 3.2, 12, 3.8, SUB.inst, F.teacherId)] }),
    k.recordForm(FORM.teacherSessions, t('A teacher and their sessions', 'Un professeur et ses séances'), { source: table(T.teachers), width: 20, title: t('Sessions per teacher', 'Séances par professeur'), sub: t('A subform linked on the teacher number', 'Un sous-formulaire relié sur le numéro du professeur'), height: 9.6, close, fields: [
      fn, ln, kick('lblSubSessions', 2.5, t('SESSIONS', 'SÉANCES')), sub('subSessions', 1.2, 3.2, 16.4, 5.8, SUB.sessions, F.teacherId)] }),
    k.recordForm(sol(7), t('Solution of lesson 7: a room and its sessions', 'Solution de la leçon 7 : une salle et ses séances'), { source: table(T.rooms), width: 20, title: t('Sessions per room', 'Séances par salle'), sub: t('The same idea, linked on the room number', 'La même idée, reliée sur le numéro de la salle'), height: 9.6, close, fields: [
      k.field(F.roomName, 1.2, 0.5, 8, {}, t('Room', 'Salle')), k.field(F.capacity, 9.6, 0.5, 3.4, { props: { TextAlign: 'right' } }, t('Capacity', 'Capacité')),
      kick('lblSubSessions', 2.5, t('SESSIONS', 'SÉANCES')), sub('subSessions', 1.2, 3.2, 16.4, 5.8, SUB.room, F.roomId)] }));

  // --- Lessons ---
  const lessons = [
    { title: t('One-to-many', 'Un-à-plusieurs'), example: ex('form', FORM.pupils), solution: ex('table', sol(1)),
      explanation: t('One pupil has many enrollments, but each enrollment belongs to one pupil. The "one" side is the parent table (Pupils), the "many" side the child table (Enrollments), which stores the pupil\'s number: the foreign key. In a form, a subform shows the children of the record on screen.',
        'Un élève a plusieurs inscriptions, mais chaque inscription appartient à un seul élève. Le côté « un » est la table parente (Élèves), le côté « plusieurs » la table enfant (Inscriptions), qui stocke le numéro de l\'élève : la clé étrangère. Dans un formulaire, un sous-formulaire affiche les enfants de la fiche à l\'écran.'),
      exercise: t('The school rents out instruments. Create a table Rentals (RentalID, PupilID, InstrumentID, StartDate, Returned) and relate Pupils and Instruments to it in the Relationships window.',
        'L\'école loue des instruments. Créez une table Locations (LocationID, ÉlèveID, InstrumentID, DateDébut, Rendu) et reliez-lui Élèves et Instruments dans la fenêtre Relations.') },
    { title: t('Many-to-many', 'Plusieurs-à-plusieurs'), example: ex('form', FORM.teachers), solution: ex('table', sol(2)),
      explanation: t('A teacher teaches several instruments and an instrument has several teachers: that is many-to-many, and no single table can hold it. A junction table (TeacherInstruments) holds one row per pair; its primary key is made of the two foreign keys together, so a pair cannot appear twice.',
        'Un professeur enseigne plusieurs instruments et un instrument a plusieurs professeurs : c\'est du plusieurs-à-plusieurs, qu\'aucune table seule ne peut contenir. Une table de jonction (ProfesseursInstruments) contient une ligne par couple ; sa clé primaire réunit les deux clés étrangères, donc un couple ne peut pas apparaître deux fois.'),
      exercise: t('Which instruments can each room host? Create a junction table RoomInstruments with RoomID and InstrumentID as a two-field primary key, and relate it to Rooms and to Instruments.',
        'Quels instruments chaque salle peut-elle accueillir ? Créez une table de jonction SallesInstruments avec SalleID et InstrumentID comme clé primaire de deux champs, et reliez-la à Salles et à Instruments.') },
    { title: t('Referential integrity', 'Intégrité référentielle'), example: ex('table', T.enrollments), solution: ex('query', sol(3)),
      explanation: t('With "Enforce Referential Integrity" the database refuses an enrollment for a pupil or an instrument that does not exist, and refuses to delete a parent that still has children (except where cascade delete is on: next lesson). Orphan rows can never appear.',
        'Avec « Appliquer l\'intégrité référentielle », la base refuse une inscription pour un élève ou un instrument qui n\'existe pas, et refuse de supprimer un parent qui a encore des enfants (sauf si la suppression en cascade est active : leçon suivante). Il ne peut jamais y avoir de lignes orphelines.'),
      exercise: t('In the Enrollments table, try to change a PupilID to 999 (refused), then try to delete the Piano in Instruments (refused). Which instruments could be deleted? Write a query that finds them.',
        'Dans la table Inscriptions, essayez de remplacer un ÉlèveID par 999 (refusé), puis de supprimer le Piano dans Instruments (refusé). Quels instruments pourraient être supprimés ? Écrivez une requête qui les trouve.') },
    { title: t('Cascade update and delete', 'Cascades : MAJ et suppression'), example: ex('table', T.absences), solution: ex('table', sol(4)),
      explanation: t('"Cascade Delete Related Records" deletes the children with the parent: deleting a session also deletes its absences. "Cascade Update Related Fields" follows a changed key: rename the level Beginner in Levels and every enrollment follows (it needs a key you can edit, so not an AutoNumber). Use cascade delete only where the children make no sense without the parent.',
        '« Effacer en cascade les enregistrements correspondants » supprime les enfants avec le parent : supprimer une séance supprime aussi ses absences. « Mettre à jour en cascade les champs correspondants » suit une clé modifiée : renommez le niveau Débutant dans Niveaux et toutes les inscriptions suivent (il faut une clé modifiable, donc pas un NuméroAuto). N\'utilisez la suppression en cascade que lorsque les enfants n\'ont aucun sens sans leur parent.'),
      exercise: t('Create a table Homework (HomeworkID, SessionID, Task) and relate Sessions to it so that deleting a session deletes its homework, and a changed SessionID is followed.',
        'Créez une table Devoirs (DevoirID, SéanceID, Tâche) et reliez Séances à cette table de façon que la suppression d\'une séance supprime ses devoirs, et qu\'un SéanceID modifié soit suivi.') },
    { title: t('The Relationships window', 'La fenêtre Relations'), example: ex('query', Q.teachInst), solution: ex('query', sol(5)),
      explanation: t('Database Tools > Relationships draws every table with a line for each relationship: 1 at the parent end, the infinity sign at the child end. Double-click a line to see its options and its join type. A query that joins related tables follows these lines.',
        'Outils de base de données > Relations dessine chaque table avec un trait par relation : 1 du côté parent, le signe infini du côté enfant. Un double-clic sur un trait ouvre ses options et son type de jointure. Une requête qui joint des tables reliées suit ces traits.'),
      exercise: t('Open the Relationships window and find the junction table. Then write a query listing the instruments nobody teaches (outer join from Instruments to the TeacherInstruments junction, Is Null on the junction).',
        'Ouvrez la fenêtre Relations et repérez la table de jonction. Puis écrivez une requête listant les instruments que personne n\'enseigne (jointure externe de Instruments vers la jonction ProfesseursInstruments, Est Null côté jonction).') },
    { title: t('Lookups that follow relations', 'Listes de choix et relations'), example: ex('table', T.enrollments), solution: ex('table', sol(6)),
      explanation: t('A lookup field shows names but stores the number of the related row. In Enrollments, PupilID shows the pupil\'s name and InstrumentID the instrument\'s name, read from the parent tables. The relationship still works on the stored number.',
        'Une liste de choix montre des noms mais stocke le numéro de la ligne liée. Dans Inscriptions, ÉlèveID montre le nom de l\'élève et InstrumentID celui de l\'instrument, lus dans les tables parentes. La relation continue de s\'appuyer sur le numéro stocké.'),
      exercise: t('In Sessions, the TeacherID field shows only numbers. Change it into a lookup that shows each teacher\'s first and last name from Teachers (bound column: the number).',
        'Dans Séances, le champ ProfesseurID n\'affiche que des numéros. Transformez-le en liste de choix qui affiche le prénom et le nom de chaque professeur de la table Professeurs (colonne liée : le numéro).') },
    { title: t('Subforms follow relationships', 'Sous-formulaires et relations'), example: ex('form', FORM.teacherSessions), solution: ex('form', sol(7)),
      explanation: t('A subform control shows the child rows of the current parent row. Link Master Fields names the parent key, Link Child Fields the foreign key: they come from the relationship. Move to another teacher and the subform follows.',
        'Un contrôle sous-formulaire affiche les lignes enfants de la ligne parente courante. « Champs pères » nomme la clé parente, « Champs fils » la clé étrangère : ils viennent de la relation. Passez à un autre professeur et le sous-formulaire suit.'),
      exercise: t('Build a form on Rooms with a subform listing the sessions held in each room (use the query of the room\'s sessions as the subform source).',
        'Créez un formulaire sur Salles avec un sous-formulaire listant les séances données dans chaque salle (utilisez la requête des séances de la salle comme source du sous-formulaire).') },
  ];

  const names = lessonNames(t);
  const texts = commonTexts(t, meta.title[lang], t('Music school: how tables relate to each other', 'École de musique : comment les tables se relient'));
  const tut = tutorial(k, names, texts, lessons);
  ops.push(...tut.ops, ...forms, tut.home);
  const solutions = [`table:${sol(1)}`, `table:${sol(2)}`, `query:${sol(3)}`, `table:${sol(4)}`, `query:${sol(5)}`, `table:${sol(6)}`, `form:${sol(7)}`];
  const nav = [
    [t('Start here', 'Pour commencer'), [`form:${names.form}`, `table:${names.table}`]],
    [t('Examples', 'Exemples'), [`form:${FORM.pupils}`, `form:${FORM.teachers}`, `form:${FORM.teacherSessions}`, ...[T.pupils, T.teachers, T.instruments, T.teachInst, T.levels, T.enrollments, T.rooms, T.sessions, T.absences].map((x) => `table:${x}`),
      `query:${Q.teachInst}`, `query:${Q.pupilEnrol}`, `query:${Q.teacherInst}`, `query:${Q.teacherSessions}`, `query:${Q.roomSessions}`]],
    [t('Solutions', 'Solutions'), solutions],
    [t('Behind the scenes', 'Dans les coulisses'), [...Object.values(SUB).map((x) => `form:${x}`), `query:${names.query}`, `macro:${names.macroExample}`, `macro:${names.macroSolution}`, `module:${names.module}`]],
  ];
  const relationsLayout = { [T.pupils]: { x: 24, y: 24 }, [T.enrollments]: { x: 290, y: 24 }, [T.instruments]: { x: 556, y: 24 }, [T.teachInst]: { x: 822, y: 24 }, [T.teachers]: { x: 822, y: 250 },
    [T.sessions]: { x: 290, y: 280 }, [T.rooms]: { x: 24, y: 330 }, [T.absences]: { x: 556, y: 330 }, [T.levels]: { x: 556, y: 180 },
    [sol(1)]: { x: 24, y: 600 }, [sol(2)]: { x: 290, y: 600 }, [sol(4)]: { x: 556, y: 600 }, [sol(6)]: { x: 822, y: 600 } };
  return { title: meta.title[lang], ops, startup: { appTitle: meta.title[lang], startupForm: names.form }, nav, relationsLayout };
}
