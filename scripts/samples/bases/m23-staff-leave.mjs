// M23 Staff and leave (Grille): employees, departments, leave requests and trainings, with leave balances, an absence calendar and training deadlines.
import { appBuilder, gridLayout, personName, emailOf, addDays, dow, dayOffset, auto, text, int, date, yes, memo, fk, lk, table, query } from '../data/batch-m3.mjs';
import { rng, CATEGORIES } from '../lib.mjs';

export const meta = {
  id: 'm23', series: 'template', order: 23, style: 'grille', icon: 'Users',
  category: CATEGORIES.business,
  title: { en: 'Staff and leave', fr: 'Personnel et congés' },
  description: { en: 'Keep the staff list, log leave requests, see each person\'s leave balance, who is away and which trainings are due, and approve a request with the balance checked.',
    fr: 'Tenez la liste du personnel, saisissez les demandes de congé, voyez le solde de chacun, qui est absent et quelles formations arrivent à échéance, et approuvez une demande avec le solde vérifié.' },
  tags: { en: ['staff', 'leave', 'time off', 'absences', 'training', 'HR'], fr: ['personnel', 'congés', 'absences', 'formations', 'RH', 'ressources humaines'] },
};

export function build(lang) {
  const A = appBuilder(meta, lang);
  const { t, k, h, S, fc, alert, warn } = A;
  const { fld, chk, combo, shortDate } = h;
  const r = rng(2301);
  const J = JSON.stringify;

  const T = { dept: t('Departments', 'Services'), emp: t('Employees', 'Salariés'), types: t('LeaveTypes', 'TypesCongé'), leave: t('Leave', 'Congés'), train: t('Trainings', 'Formations'), rec: t('TrainingRecords', 'SuiviFormations') };
  const F = {
    deptId: t('DepartmentID', 'ServiceID'), dept: t('DepartmentName', 'NomService'), empId: t('EmployeeID', 'SalariéID'), emp: t('FullName', 'NomComplet'), title: t('JobTitle', 'Poste'), hire: t('HireDate', 'DateEmbauche'), email: t('Email', 'Courriel'),
    allow: t('AnnualAllowance', 'DroitsAnnuels'), active: t('Active', 'Actif'), typeId: t('TypeID', 'TypeID'), type: t('LeaveType', 'TypeCongé'), counts: t('CountsAgainstAllowance', 'DéduitDesDroits'),
    leaveId: t('LeaveID', 'CongéID'), from: t('StartDate', 'DateDébut'), to: t('EndDate', 'DateFin'), days: t('WorkingDays', 'JoursOuvrés'), status: t('Status', 'Statut'), notes: t('Notes', 'Remarques'),
    trainId: t('TrainingID', 'FormationID'), train: t('TrainingName', 'NomFormation'), valid: t('ValidityMonths', 'ValiditéMois'), mand: t('Mandatory', 'Obligatoire'),
    recId: t('RecordID', 'SuiviID'), done: t('CompletedOn', 'RéaliséeLe'), dueOn: t('DueOn', 'ÉchéanceLe'),
    month: t('Month', 'Mois'), used: t('DaysUsed', 'JoursPris'), left: t('DaysLeft', 'JoursRestants'), label: t('Label', 'Libellé'), toDue: t('DaysToDue', 'JoursAvantÉchéance'), state: t('State', 'État'), tag: t('Tag', 'Repère'),
  };
  const LS = { ok: t('Approved', 'Approuvé'), wait: t('Pending', 'En attente'), no: t('Declined', 'Refusé') };
  const TS = { over: t('Overdue', 'En retard'), soon: t('Due soon', 'Bientôt'), ok: t('Valid', 'Valide') };
  const Q = {
    detail: t('qryLeaveDetail', 'qryDétailCongés'), used: t('qryLeaveUsed', 'qryCongésPris'), bal: t('qryLeaveBalance', 'qrySoldeCongés'), away: t('qryAwayNow', 'qryAbsentsAujourdhui'), next: t('qryUpcomingAbsences', 'qryAbsencesÀVenir'),
    pend: t('qryPendingRequests', 'qryDemandesEnAttente'), tr: t('qryTrainingStatus', 'qryÉtatFormations'), trDue: t('qryTrainingDue', 'qryFormationsÀRenouveler'), byType: t('qryLeaveByType', 'qryCongésParType'), byMonth: t('qryLeaveByMonth', 'qryCongésParMois'),
    byDept: t('qryLeaveByDepartment', 'qryCongésParService'), cross: t('qryLeaveDaysDeptMonth', 'qryJoursCongésServiceMois'), empLeave: t('qryEmployeeLeave', 'qryCongésSalarié'),
  };
  const N = {
    dash: t('frmDashboard', 'frmTableauDeBord'), leave: t('frmLeaveRequest', 'frmDemandeCongé'), emp: t('frmEmployees', 'frmSalariés'), rec: t('frmTrainingRecord', 'frmSuiviFormation'), bal: t('frmLeaveBalance', 'frmSoldeCongés'), pend: t('frmPending', 'frmEnAttente'),
    next: t('frmWhoIsAway', 'frmQuiEstAbsent'), tr: t('frmTrainingDue', 'frmFormationsÀRenouveler'), charts: t('frmLeaveCharts', 'frmGraphiquesCongés'), subLeave: t('sfrEmployeeLeave', 'sfrCongésSalarié'),
    rCal: t('rptAbsenceCalendar', 'rptCalendrierAbsences'), rBal: t('rptLeaveBalance', 'rptSoldeCongés'), rTr: t('rptTrainingDue', 'rptFormationsÀRenouveler'), mod: t('leave', 'conges'),
  };

  // --- Data ---
  const deptNames = [t('Operations', 'Exploitation'), t('Finance', 'Finance'), t('Sales', 'Ventes'), t('Engineering', 'Technique'), t('Customer care', 'Relation client'), t('People and culture', 'Ressources humaines')];
  const titles = [[t('Operations manager', 'Responsable d\'exploitation'), t('Planner', 'Planificateur'), t('Coordinator', 'Coordinateur')], [t('Accountant', 'Comptable'), t('Controller', 'Contrôleur de gestion'), t('Payroll clerk', 'Gestionnaire de paie')],
    [t('Account executive', 'Chargé de clientèle'), t('Sales assistant', 'Assistant commercial'), t('Sales lead', 'Responsable des ventes')], [t('Engineer', 'Ingénieur'), t('Technician', 'Technicien'), t('Team lead', 'Chef d\'équipe')],
    [t('Support agent', 'Conseiller clientèle'), t('Support lead', 'Responsable du support'), t('Onboarding specialist', 'Chargé d\'accueil')], [t('HR generalist', 'Généraliste RH'), t('Recruiter', 'Chargé de recrutement'), t('Trainer', 'Formateur')]];
  const used = new Set();
  const emps = [];
  for (let i = 0; i < 66; i++) {
    let p, name; do { p = personName(lang, r); name = `${p.first} ${p.last}`; } while (used.has(name)); used.add(name);
    const d = i % 6;
    emps.push({ name, first: p.first, last: p.last, dept: d + 1, title: r.pick(titles[d]), hire: -r.between(90, 3600), allow: lang === 'fr' ? r.pick([25, 25, 25, 27, 30]) : r.pick([15, 20, 20, 25]) });
  }
  const types = [[t('Vacation', 'Congés payés'), true], [t('Sick leave', 'Maladie'), false], [t('Personal day', 'Congé personnel'), false], [t('Parental leave', 'Congé parental'), false], [t('Unpaid leave', 'Sans solde'), false]];
  const todayIso = dayOffset(0);
  const bd = (a, b) => { let n = 0; for (let d = a; d <= b; d = addDays(d, 1)) if (dow(d) !== 0 && dow(d) !== 6) n++; return n; };
  const leave = [], taken_ = {};
  const add = (e, ty, off, len) => {
    let s = addDays(todayIso, off); while (dow(s) === 0 || dow(s) === 6) s = addDays(s, 1);
    const end = addDays(s, len - 1), days = bd(s, end); if (!days) return;
    if (s < dayOffset(emps[e - 1].hire)) return;   // nobody takes leave before being hired
    const past = end < todayIso, future = s > todayIso;
    const status = past ? (r.chance(0.96) ? LS.ok : LS.no) : future ? (r.chance(0.5) ? LS.ok : LS.wait) : LS.ok;
    if (ty === 1 && status === LS.ok) {   // approved vacation never goes over the yearly allowance
      const key = `${e}|${s.slice(0, 4)}`, taken = (taken_[key] ?? 0) + days;
      if (taken > emps[e - 1].allow) return;
      taken_[key] = taken;
    }
    leave.push({ e, ty, s, end, days, status, notes: ty === 2 ? t('Medical certificate', 'Arrêt de travail') : null });
  };
  emps.forEach((_, i) => {
    for (let n = r.between(3, 6); n > 0; n--) add(i + 1, 1, r.between(-420, 110), r.between(2, 12));
    for (let n = r.between(1, 4); n > 0; n--) add(i + 1, 2, r.between(-420, 20), r.between(1, 3));
    if (r.chance(0.3)) add(i + 1, 3, r.between(-300, 60), 1);
    if (r.chance(0.04)) add(i + 1, 4, r.between(-300, -30), r.between(20, 40));
    if (r.chance(0.05)) add(i + 1, 5, r.between(-200, 30), r.between(3, 9));
  });
  // a few people away today
  for (let n = 0; n < 5; n++) add(r.between(1, 66), r.pick([1, 1, 2]), -r.between(0, 2), r.between(3, 6));
  const trains = [[t('Fire safety', 'Sécurité incendie'), 12, true], [t('First aid', 'Premiers secours'), 36, false], [t('Data protection', 'Protection des données'), 12, true], [t('Harassment prevention', 'Prévention du harcèlement'), 24, true],
    [t('Cybersecurity awareness', 'Sensibilisation à la cybersécurité'), 12, true], [t('Workplace ergonomics', 'Ergonomie du poste de travail'), 36, false]];
  const recs = [];
  emps.forEach((_, i) => trains.forEach(([, months, must], j) => {
    if (!must && !r.chance(0.35)) return;
    const done = -r.between(20, Math.round(months * 30.4 * 1.15)), due = done + Math.round(months * 30.4);
    if (done < emps[i].hire) return;   // not trained before being hired
    recs.push({ e: i + 1, tr: j + 1, done, due });
  }));

  // --- Tables ---
  const vl = (vals) => ({ kind: 'values', values: vals, limitToList: true });
  const empLk = lk(`SELECT [${F.empId}], [${F.emp}] FROM [${T.emp}] ORDER BY [${F.emp}]`, [0, 4200]);
  A.table({ op: 'table.create', name: T.dept, description: t('Departments of the company.', 'Services de l\'entreprise.'), fields: [auto(F.deptId), text(F.dept, 50, { required: true })] });
  A.table({ op: 'table.create', name: T.emp, description: t('The staff list with the yearly leave allowance of each person.', 'La liste du personnel avec les droits annuels à congés de chacun.'),
    fields: [auto(F.empId), text(F.emp, 60, { required: true, indexed: 'yesDuplicates' }), fk(F.deptId, { lookup: lk(`SELECT [${F.deptId}], [${F.dept}] FROM [${T.dept}]`, [0, 3200]) }), text(F.title, 50), date(F.hire), text(F.email, 80),
      int(F.allow, { defaultValue: t('20', '25'), validationRule: 'Between 0 And 60', validationText: t('The allowance is between 0 and 60 days.', 'Les droits sont compris entre 0 et 60 jours.') }), yes(F.active, { defaultValue: 'True' })] });
  A.table({ op: 'table.create', name: T.types, description: t('Kinds of leave; only the ones that count against the allowance reduce the balance.', 'Types de congé ; seuls ceux qui sont déduits des droits réduisent le solde.'), fields: [auto(F.typeId), text(F.type, 40, { required: true }), yes(F.counts, { defaultValue: 'False' })] });
  A.table({ op: 'table.create', name: T.leave, description: t('Leave requests with their working days and status.', 'Demandes de congé avec leurs jours ouvrés et leur statut.'),
    fields: [auto(F.leaveId), fk(F.empId, { lookup: empLk }), fk(F.typeId, { lookup: lk(`SELECT [${F.typeId}], [${F.type}] FROM [${T.types}]`, [0, 3200]) }), date(F.from, { required: true, indexed: 'yesDuplicates', defaultValue: 'Date()' }), date(F.to, { required: true, defaultValue: 'Date()' }),
      int(F.days, { required: true, validationRule: 'Between 1 And 90', validationText: t('Between 1 and 90 working days.', 'Entre 1 et 90 jours ouvrés.') }), text(F.status, 20, { defaultValue: `"${LS.wait}"`, indexed: 'yesDuplicates', lookup: vl([LS.ok, LS.wait, LS.no]) }), text(F.notes, 120)],
    validationRule: `[${F.to}]>=[${F.from}]`, validationText: t('The end date cannot be before the start date.', 'La date de fin ne peut pas précéder la date de début.') });
  A.table({ op: 'table.create', name: T.train, description: t('Trainings, with how long each stays valid.', 'Formations, avec leur durée de validité.'), fields: [auto(F.trainId), text(F.train, 60, { required: true }), int(F.valid, { validationRule: '>0' }), yes(F.mand, { defaultValue: 'True' })] });
  A.table({ op: 'table.create', name: T.rec, description: t('Latest completion of each training per employee, with the date it must be renewed.', 'Dernière réalisation de chaque formation par salarié, avec la date de renouvellement.'),
    fields: [auto(F.recId), fk(F.empId, { lookup: empLk }), fk(F.trainId, { lookup: lk(`SELECT [${F.trainId}], [${F.train}] FROM [${T.train}]`, [0, 4200]) }), date(F.done, { required: true, defaultValue: 'Date()' }), date(F.dueOn, { required: true, indexed: 'yesDuplicates' })],
    validationRule: `[${F.dueOn}]>[${F.done}]`, validationText: t('The renewal date must be after the completion date.', 'La date de renouvellement doit suivre la date de réalisation.') });
  A.rows(T.dept, deptNames.map((n) => ({ [F.dept]: n })));
  A.rows(T.emp, emps.map((e) => ({ [F.emp]: e.name, [F.deptId]: e.dept, [F.title]: e.title, [F.hire]: dayOffset(e.hire), [F.email]: emailOf(e.first, e.last, 'company.example'), [F.allow]: e.allow, [F.active]: true })));
  A.rows(T.types, types.map(([n, c]) => ({ [F.type]: n, [F.counts]: c })));
  A.rows(T.leave, leave.map((l) => ({ [F.empId]: l.e, [F.typeId]: l.ty, [F.from]: l.s, [F.to]: l.end, [F.days]: l.days, [F.status]: l.status, [F.notes]: l.notes })));
  A.rows(T.train, trains.map(([n, m, must]) => ({ [F.train]: n, [F.valid]: m, [F.mand]: must })));
  A.rows(T.rec, recs.map((x) => ({ [F.empId]: x.e, [F.trainId]: x.tr, [F.done]: dayOffset(x.done), [F.dueOn]: dayOffset(x.due) })));
  A.rel(T.dept, F.deptId, T.emp, F.deptId, 'DepartmentsEmployees'); A.rel(T.emp, F.empId, T.leave, F.empId, 'EmployeesLeave'); A.rel(T.types, F.typeId, T.leave, F.typeId, 'TypesLeave');
  A.rel(T.emp, F.empId, T.rec, F.empId, 'EmployeesRecords'); A.rel(T.train, F.trainId, T.rec, F.trainId, 'TrainingsRecords');

  // --- Queries ---
  const lv = (f) => `[${T.leave}].[${f}]`;
  A.query(Q.detail, t('Every leave request with the employee, department and type.', 'Chaque demande de congé avec le salarié, le service et le type.'),
    `SELECT ${lv(F.leaveId)}, [${T.emp}].[${F.empId}], [${T.emp}].[${F.emp}], [${T.dept}].[${F.dept}], [${T.types}].[${F.type}], [${T.types}].[${F.counts}], ${lv(F.from)}, ${lv(F.to)}, ${lv(F.days)}, ${lv(F.status)}, ${lv(F.notes)}, Format(${lv(F.from)}, "yyyy-mm") AS [${F.month}] FROM (([${T.leave}] INNER JOIN [${T.emp}] ON ${lv(F.empId)} = [${T.emp}].[${F.empId}]) INNER JOIN [${T.dept}] ON [${T.emp}].[${F.deptId}] = [${T.dept}].[${F.deptId}]) INNER JOIN [${T.types}] ON ${lv(F.typeId)} = [${T.types}].[${F.typeId}]`);
  A.query(Q.used, t('Allowance days taken this year (approved leave of the types that count).', 'Jours pris cette année sur les droits (congés approuvés des types déduits).'),
    `SELECT [${F.empId}], Sum([${F.days}]) AS [${F.used}] FROM [${Q.detail}] WHERE [${F.counts}] = True AND [${F.status}] = "${LS.ok}" AND Year([${F.from}]) = Year(Date()) GROUP BY [${F.empId}]`);
  A.query(Q.bal, t('Leave balance of every employee: allowance, days taken and days left this year.', 'Solde de congés de chaque salarié : droits, jours pris et jours restants cette année.'),
    `SELECT [${T.emp}].[${F.empId}], [${T.emp}].[${F.emp}], [${T.dept}].[${F.dept}], [${T.emp}].[${F.allow}], Nz([${Q.used}].[${F.used}], 0) AS [${F.used}], [${T.emp}].[${F.allow}] - Nz([${Q.used}].[${F.used}], 0) AS [${F.left}] FROM ([${T.emp}] INNER JOIN [${T.dept}] ON [${T.emp}].[${F.deptId}] = [${T.dept}].[${F.deptId}]) LEFT JOIN [${Q.used}] ON [${T.emp}].[${F.empId}] = [${Q.used}].[${F.empId}] WHERE [${T.emp}].[${F.active}] = True`, 'lists');
  A.query(Q.away, t('Who is away today.', 'Qui est absent aujourd\'hui.'), `SELECT * FROM [${Q.detail}] WHERE [${F.status}] = "${LS.ok}" AND [${F.from}] <= Date() AND [${F.to}] >= Date()`, 'lists');
  A.query(Q.next, t('Absences starting in the next 30 days, soonest first (approved or pending).', 'Absences qui commencent dans les 30 prochains jours, les plus proches d\'abord (approuvées ou en attente).'),
    `SELECT [${F.emp}], [${F.dept}], [${F.type}], [${F.from}], [${F.to}], [${F.days}], [${F.status}], [${F.emp}] & " · " & Format([${F.from}], "${t('mm/dd', 'dd/mm')}") AS [${F.label}] FROM [${Q.detail}] WHERE [${F.status}] <> "${LS.no}" AND [${F.from}] >= Date() AND [${F.from}] <= Date() + 30`, 'lists');
  A.query(Q.pend, t('Leave requests waiting for an answer, with the balance of the employee.', 'Demandes de congé en attente de réponse, avec le solde du salarié.'),
    `SELECT [${Q.detail}].[${F.leaveId}], [${Q.detail}].[${F.emp}], [${Q.detail}].[${F.type}], [${Q.detail}].[${F.from}], [${Q.detail}].[${F.to}], [${Q.detail}].[${F.days}], IIf([${Q.detail}].[${F.counts}] = True, [${T.emp}].[${F.allow}] - Nz(DSum("[${F.days}]", "${Q.detail}", "[${F.empId}] = " & [${Q.detail}].[${F.empId}] & " AND [${F.counts}] = True AND [${F.status}] = '${LS.ok}' AND Year([${F.from}]) = " & Year([${Q.detail}].[${F.from}])), 0), [${T.emp}].[${F.allow}]) AS [${F.left}] FROM [${Q.detail}] INNER JOIN [${T.emp}] ON [${Q.detail}].[${F.empId}] = [${T.emp}].[${F.empId}] WHERE [${Q.detail}].[${F.status}] = "${LS.wait}"`, 'lists');
  A.query(Q.tr, t('Every training record with the days to the renewal date and its state.', 'Chaque suivi de formation avec les jours avant le renouvellement et son état.'),
    `SELECT [${T.rec}].[${F.recId}], [${T.emp}].[${F.emp}], [${T.dept}].[${F.dept}], [${T.train}].[${F.train}], [${T.rec}].[${F.done}], [${T.rec}].[${F.dueOn}], DateDiff("d", Date(), [${T.rec}].[${F.dueOn}]) AS [${F.toDue}], IIf([${T.rec}].[${F.dueOn}] < Date(), "${TS.over}", IIf([${T.rec}].[${F.dueOn}] <= Date() + 60, "${TS.soon}", "${TS.ok}")) AS [${F.state}] FROM ((([${T.rec}] INNER JOIN [${T.emp}] ON [${T.rec}].[${F.empId}] = [${T.emp}].[${F.empId}]) INNER JOIN [${T.dept}] ON [${T.emp}].[${F.deptId}] = [${T.dept}].[${F.deptId}]) INNER JOIN [${T.train}] ON [${T.rec}].[${F.trainId}] = [${T.train}].[${F.trainId}]) WHERE [${T.emp}].[${F.active}] = True`);
  A.query(Q.trDue, t('Trainings overdue or due within 60 days.', 'Formations en retard ou à renouveler sous 60 jours.'), `SELECT * FROM [${Q.tr}] WHERE [${F.state}] <> "${TS.ok}"`, 'lists');
  A.query(Q.byType, t('Leave days per type (source of a chart).', 'Jours de congé par type (source d\'un graphique).'), `SELECT [${F.type}], Sum([${F.days}]) AS [${F.days}] FROM [${Q.detail}] WHERE [${F.status}] = "${LS.ok}" GROUP BY [${F.type}]`);
  A.query(Q.byMonth, t('Approved leave days per month (source of a chart).', 'Jours de congé approuvés par mois (source d\'un graphique).'), `SELECT [${F.month}], Sum([${F.days}]) AS [${F.days}] FROM [${Q.detail}] WHERE [${F.status}] = "${LS.ok}" GROUP BY [${F.month}]`);
  A.query(Q.byDept, t('Approved leave days per department.', 'Jours de congé approuvés par service.'), `SELECT [${F.dept}], Sum([${F.days}]) AS [${F.days}] FROM [${Q.detail}] WHERE [${F.status}] = "${LS.ok}" GROUP BY [${F.dept}]`);
  A.query(Q.empLeave, t('Leave of an employee, latest first (subform source).', 'Congés d\'un salarié, les plus récents d\'abord (source de sous-formulaire).'), `SELECT [${F.empId}], [${F.type}], [${F.from}], [${F.to}], [${F.days}], [${F.status}] FROM [${Q.detail}]`);
  A.direct(Q.cross, `TRANSFORM Sum([${F.days}]) AS [${F.days}] SELECT [${F.dept}] FROM [${Q.detail}] WHERE [${F.status}] = "${LS.ok}" GROUP BY [${F.dept}] PIVOT [${F.month}]`, t('Leave days of each department by month: a crosstab.', 'Jours de congé de chaque service par mois : une analyse croisée.'), 'lists');

  // --- Python: approve a request when the balance allows it ---
  A.module({ name: N.mod, description: t('Approves the leave request shown on the form when the balance allows it.', 'Approuve la demande de congé affichée dans le formulaire quand le solde le permet.'),
    code: `import basecraft

TITLE = ${J(t('Approve leave', 'Approuver le congé'))}


def approve_leave():
    ${J(t('Button: sets the status to Approved if the days fit in the balance of the employee, then asks to save.', 'Bouton : passe le statut à Approuvé si les jours tiennent dans le solde du salarié, puis demande d\'enregistrer.'))}
    employee = me[${J('cbo' + F.empId.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]/g, ''))}].value
    kind = me[${J('cbo' + F.typeId.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]/g, ''))}].value
    days = me[${J('txt' + F.days.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]/g, ''))}].value
    start = me[${J('txt' + F.from.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]/g, ''))}].value
    this_id = me[${J('txt' + F.leaveId.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]/g, ''))}].value or 0
    if employee is None or kind is None or not days or start is None:
        msgbox(${J(t('Choose the employee and the type, and fill in the start date and the working days.', 'Choisissez le salarié et le type, et renseignez la date de début et les jours ouvrés.'))}, icon="warning", title=TITLE)
        return
    counts = [row[${J(F.counts)}] for row in db.open_recordset(${J(`SELECT [${F.counts}] FROM [${T.types}] WHERE [${F.typeId}] = `)} + str(int(kind)))]
    if counts and counts[0]:
        try:
            # the balance of the year of the request, without this request itself
            allowance = [row[${J(F.allow)}] for row in db.open_recordset(${J(`SELECT [${F.allow}] FROM [${T.emp}] WHERE [${F.empId}] = `)} + str(int(employee)))]
            taken = [row["n"] for row in db.open_recordset(${J(`SELECT Nz(Sum([${F.days}]), 0) AS n FROM [${Q.detail}] WHERE [${F.counts}] = True AND [${F.status}] = '${LS.ok}' AND [${F.empId}] = `)} + str(int(employee)) + ${J(` AND Year([${F.from}]) = `)} + str(start.year) + ${J(` AND [${F.leaveId}] <> `)} + str(int(this_id)))]
            left = [allowance[0] - taken[0]] if allowance else []
        except basecraft.BaseCraftError as e:
            msgbox(${J(t('The balance could not be read: ', 'Le solde n\'a pas pu être lu : '))} + e.description, icon="critical", title=TITLE)
            return
        if left and days > left[0]:
            msgbox(${J(t('Not enough days left in ', 'Pas assez de jours restants en '))} + str(start.year) + ": " + str(left[0]) + ${J(t(' left, ', ' restants, '))} + str(days) + ${J(t(' asked.', ' demandés.'))}, icon="warning", title=TITLE)
            return
    me[${J('cbo' + F.status.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]/g, ''))}].value = ${J(LS.ok)}
    msgbox(${J(t('Status set to Approved. Save the record to keep it.', 'Statut passé à Approuvé. Enregistrez la fiche pour le conserver.'))}, title=TITLE)
` });

  // --- Forms ---
  const num = { TextAlign: 'right' };
  const dmy = { Format: 'shortDate' };
  const statusBox = (vals) => ({ kind: 'comboBox', props: { RowSourceType: 'valueList', RowSource: vals.join(';'), LimitToList: true } });
  A.sub({ name: N.subLeave, desc: t('Leave of an employee (subform)', 'Congés d\'un salarié (sous-formulaire)'), source: query(Q.empLeave), order: `${F.from} DESC`,
    cols: [[t('Type', 'Type'), F.type, 3.6], [t('From', 'Du'), F.from, 2.6, dmy], [t('To', 'Au'), F.to, 2.6, dmy], [t('Days', 'Jours'), F.days, 1.6, num], [t('Status', 'Statut'), F.status, 2.8]] });
  A.card({ name: N.leave, desc: t('Enter a leave request and approve it against the balance', 'Saisir une demande de congé et l\'approuver selon le solde'), tbl: T.leave, title: t('Leave request', 'Demande de congé'),
    sub: t('Dates and working days, then Approve (needs Enable Content)', 'Dates et jours ouvrés, puis Approuver (demande Activer le contenu)'),
    items: [combo(F.empId, t('Employee', 'Salarié'), 8.6, `SELECT [${F.empId}], [${F.emp}] FROM [${T.emp}] WHERE [${F.active}] = True ORDER BY [${F.emp}]`, '0;5000'), combo(F.typeId, t('Type', 'Type'), 5.6, `SELECT [${F.typeId}], [${F.type}] FROM [${T.types}]`, '0;3200'), fld(F.leaveId, t('No.', 'N°'), 3.4, { props: { Locked: true, TextAlign: 'right' } }),
      fld(F.status, t('Status', 'Statut'), 3.4, statusBox([LS.ok, LS.wait, LS.no])),
      fld(F.from, t('From', 'Du'), 4.2, { props: shortDate }), fld(F.to, t('To', 'Au'), 4.2, { props: shortDate }), fld(F.days, t('Working days', 'Jours ouvrés'), 3.4, { props: num }), fld(F.notes, t('Notes', 'Remarques'), 17.6)],
    extra: (top) => ({ controls: [k.button('btnApprove', 1.2, top + 0.2, 5.6, t('Approve', 'Approuver'), '=approve_leave()')], height: 1.8 }) });
  A.card({ name: N.emp, desc: t('Staff list and the leave of each person', 'Liste du personnel et congés de chacun'), tbl: T.emp, title: t('Employees', 'Salariés'), sub: t('Department, allowance and the leave of the person below', 'Service, droits et congés de la personne en dessous'),
    items: [fld(F.emp, t('Name', 'Nom'), 8.6), combo(F.deptId, t('Department', 'Service'), 8.8, `SELECT [${F.deptId}], [${F.dept}] FROM [${T.dept}]`, '0;4200'), fld(F.title, t('Job title', 'Poste'), 8.6), fld(F.email, t('Email', 'Courriel'), 8.8),
      fld(F.hire, t('Hired', 'Embauché le'), 4.2, { props: shortDate }), fld(F.allow, t('Allowance (days)', 'Droits (jours)'), 4.2, { props: num }), chk(F.active, t('Active', 'Actif'), 4)],
    subform: { name: N.subLeave, caption: t('Leave', 'Congés'), height: 5, link: F.empId } });
  A.card({ name: N.rec, desc: t('Record a completed training', 'Enregistrer une formation réalisée'), tbl: T.rec, title: t('Training record', 'Suivi de formation'), sub: t('When it was done and when it must be renewed', 'Quand elle a été faite et quand elle doit être renouvelée'),
    items: [combo(F.empId, t('Employee', 'Salarié'), 8.6, `SELECT [${F.empId}], [${F.emp}] FROM [${T.emp}] WHERE [${F.active}] = True ORDER BY [${F.emp}]`, '0;5000'), combo(F.trainId, t('Training', 'Formation'), 8.8, `SELECT [${F.trainId}], [${F.train}] FROM [${T.train}]`, '0;5000'),
      fld(F.done, t('Completed on', 'Réalisée le'), 4.2, { props: shortDate }), fld(F.dueOn, t('Renew by', 'À renouveler avant'), 4.2, { props: shortDate })] });
  A.list({ name: N.bal, desc: t('Leave balance of every employee', 'Solde de congés de chaque salarié'), source: query(Q.bal), title: t('Leave balances', 'Soldes de congés'), sub: t('A balance of 3 days or less is highlighted', 'Un solde de 3 jours ou moins est mis en évidence'), order: F.left,
    cols: [[t('Employee', 'Salarié'), F.emp, 6], [t('Department', 'Service'), F.dept, 4.4], [t('Allowance', 'Droits'), F.allow, 2.4, num], [t('Taken', 'Pris'), F.used, 2.4, num], [t('Left', 'Restant'), F.left, 2.4, { ...num, FormatConditions: fc({ op: 'lessEqual', a: '3', ...warn }) }]] });
  A.list({ name: N.pend, desc: t('Requests waiting for an answer', 'Demandes en attente de réponse'), source: query(Q.pend), title: t('Pending requests', 'Demandes en attente'), sub: t('Days left shows the balance of the person; a request above it is highlighted', 'Jours restants montre le solde de la personne ; une demande qui le dépasse est mise en évidence'), order: F.from,
    cols: [[t('Employee', 'Salarié'), F.emp, 5.4], [t('Type', 'Type'), F.type, 3.4], [t('From', 'Du'), F.from, 2.6, dmy], [t('To', 'Au'), F.to, 2.6, dmy], [t('Days', 'Jours'), F.days, 1.8, { ...num, FormatConditions: fc({ op: 'expression', a: `[${F.days}] > [${F.left}]`, ...alert }) }], [t('Days left', 'Jours restants'), F.left, 2.4, num]] });
  A.list({ name: N.next, desc: t('Absences in the next 30 days', 'Absences des 30 prochains jours'), source: query(Q.next), title: t('Who is away', 'Qui est absent'), sub: t('Absences starting in the next 30 days, soonest first', 'Absences qui commencent dans les 30 prochains jours, les plus proches d\'abord'), order: F.from,
    cols: [[t('Employee', 'Salarié'), F.emp, 5.4], [t('Department', 'Service'), F.dept, 4], [t('Type', 'Type'), F.type, 3.4], [t('From', 'Du'), F.from, 2.6, dmy], [t('To', 'Au'), F.to, 2.6, dmy], [t('Days', 'Jours'), F.days, 1.4, num], [t('Status', 'Statut'), F.status, 2.6, { FormatConditions: fc({ op: 'expression', a: `[${F.status}] = "${LS.wait}"`, ...warn }) }]] });
  A.list({ name: N.tr, desc: t('Trainings to renew, the most urgent first', 'Formations à renouveler, les plus urgentes d\'abord'), source: query(Q.trDue), title: t('Trainings to renew', 'Formations à renouveler'), sub: t('Overdue or due within 60 days', 'En retard ou à renouveler sous 60 jours'), order: F.toDue,
    cols: [[t('Employee', 'Salarié'), F.emp, 4.6], [t('Training', 'Formation'), F.train, 4.2], [t('Done', 'Réalisée'), F.done, 2.6, dmy], [t('Renew by', 'À renouveler'), F.dueOn, 2.8, dmy], [t('Time left', 'Délai'), F.toDue, 3.4, { ...num, Format: t('0" days left";0" days overdue"', '0" j restants";"en retard de "0" j"') }], [t('State', 'État'), F.state, 2.4, { FormatConditions: fc({ op: 'expression', a: `[${F.state}] = "${TS.over}"`, ...alert }) }]] });
  A.chartForm({ name: N.charts, desc: t('Leave days by month, type and department', 'Jours de congé par mois, type et service'), title: t('Leave charts', 'Graphiques des congés'), sub: t('Approved leave days', 'Jours de congé approuvés'), chartHeight: 8.4,
    charts: [{ name: 'chtMonth', o: { type: 'columnClustered', source: query(Q.byMonth), axis: F.month, values: [F.days], title: t('Leave days per month', 'Jours de congé par mois') } },
      { name: 'chtType', o: { type: 'doughnut', source: query(Q.byType), axis: F.type, values: [F.days], title: t('Leave days per type', 'Jours de congé par type') } },
      { name: 'chtDept', o: { type: 'barClustered', source: query(Q.byDept), axis: F.dept, values: [F.days], title: t('Leave days per department', 'Jours de congé par service') } },
      { name: 'chtBal', o: { type: 'columnClustered', source: query(Q.bal), axis: F.dept, values: [F.used, F.left], names: [t('Taken', 'Pris'), t('Left', 'Restant')], title: t('Allowance taken and left per department', 'Droits pris et restants par service') } }] });

  // --- Reports ---
  A.report({ name: N.rCal, desc: t('Absence calendar: every leave by month (print-ready)', 'Calendrier des absences : tous les congés par mois (prêt à imprimer)'), source: query(Q.detail), title: t('Absence calendar', 'Calendrier des absences'),
    sub: t('Approved and pending leave, grouped by month of departure', 'Congés approuvés et en attente, regroupés par mois de départ'), group: { field: F.month }, order: `${F.month}, ${F.from}`, countWord: t('absences', 'absences'),
    cols: [[t('Employee', 'Salarié'), F.emp, 4.4], [t('Department', 'Service'), F.dept, 3.4], [t('Type', 'Type'), F.type, 3], [t('From', 'Du'), F.from, 2.2, dmy], [t('To', 'Au'), F.to, 2.2, dmy], [t('Days', 'Jours'), F.days, 1.4, { TextAlign: 'right', sum: true }]] });
  A.report({ name: N.rBal, desc: t('Leave balances per department (print-ready)', 'Soldes de congés par service (prêt à imprimer)'), source: query(Q.bal), title: t('Leave balances', 'Soldes de congés'), sub: t('Allowance, days taken and days left this year, grouped by department', 'Droits, jours pris et jours restants cette année, regroupés par service'),
    group: { field: F.dept }, order: `${F.dept}, ${F.emp}`, countWord: t('employees', 'salariés'),
    cols: [[t('Employee', 'Salarié'), F.emp, 6], [t('Allowance', 'Droits'), F.allow, 2.4, { TextAlign: 'right', sum: true }], [t('Taken', 'Pris'), F.used, 2.4, { TextAlign: 'right', sum: true }], [t('Left', 'Restant'), F.left, 2.4, { TextAlign: 'right', sum: true }]] });
  A.report({ name: N.rTr, desc: t('Trainings to renew per training (print-ready)', 'Formations à renouveler par formation (prêt à imprimer)'), source: query(Q.trDue), title: t('Trainings to renew', 'Formations à renouveler'), sub: t('Overdue or due within 60 days, grouped by training', 'En retard ou à renouveler sous 60 jours, regroupées par formation'),
    group: { field: F.train }, order: `${F.train}, ${F.dueOn}`, countWord: t('people', 'personnes'),
    cols: [[t('Employee', 'Salarié'), F.emp, 5], [t('Department', 'Service'), F.dept, 3.6], [t('Done', 'Réalisée'), F.done, 2.4, dmy], [t('Renew by', 'À renouveler'), F.dueOn, 2.4, dmy], [t('State', 'État'), F.state, 2.4]] });

  // --- Dashboard ---
  A.home({ name: N.dash, desc: t('Home: people away today, pending requests and trainings to renew', 'Accueil : absents aujourd\'hui, demandes en attente et formations à renouveler'), appTitle: t('Staff and leave', 'Personnel et congés'),
    sub: `=DCount("*","${T.emp}","[${F.active}]=True") & " ${t('employees', 'salariés')} · " & DCount("*","${T.dept}") & " ${t('departments', 'services')} · ${t('approving needs Enable Content', 'approbation : Activer le contenu')}"`,
    nav: [[t('Overview', 'Vue d\'ensemble'), 'form', N.dash], [t('Leave request', 'Demande de congé'), 'form', N.leave], [t('Employees', 'Salariés'), 'form', N.emp], [t('Balances', 'Soldes'), 'form', N.bal], [t('Trainings', 'Formations'), 'form', N.tr], [t('Calendar', 'Calendrier'), 'report', N.rCal]],
    kpis: [[t('Away today', 'Absents aujourd\'hui'), `=DCount("*","${Q.away}")`], [t('Pending requests', 'Demandes en attente'), `=DCount("*","${Q.pend}")`], [t('Trainings to renew', 'Formations à renouveler'), `=DCount("*","${Q.trDue}")`]],
    list: { source: Q.next, name: F.label, qty: F.days, unit: t('days', 'jours'), qtyWidth: 76, rows: 4, orderBy: F.from, caption: t('Next absences, soonest first', 'Prochaines absences, les plus proches d\'abord') },
    buttons: [[t('+ New leave request', '+ Nouvelle demande'), 'form', N.leave, { DataMode: 'add' }], [t('Who is away', 'Qui est absent'), 'form', N.next]] });

  return A.finish({ startupForm: N.dash, appTitle: meta.title[lang], relationsLayout: gridLayout([T.dept, T.emp, T.leave, T.types, T.rec, T.train], 3) });
}
