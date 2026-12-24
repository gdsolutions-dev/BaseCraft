// M22 Projects and tasks (Studio): projects, milestones, people and tasks, with a status board, late tasks, workload per person and a Gantt-like report.
import { appBuilder, gridLayout, personName, emailOf, addDays, dayOffset, auto, text, dbl, date, yes, fk, lk, table, query } from '../data/batch-m3.mjs';
import { rng, CATEGORIES } from '../lib.mjs';

export const meta = {
  id: 'm22', series: 'template', order: 22, style: 'studio', icon: 'KanbanSquare',
  category: CATEGORIES.business,
  title: { en: 'Projects and tasks', fr: 'Projets et tâches' },
  description: { en: 'Plan projects with milestones and tasks, follow them on a status board, spot late tasks, balance the workload of each person and print a Gantt-like schedule.',
    fr: 'Planifiez des projets avec jalons et tâches, suivez-les sur un tableau d\'avancement, repérez les tâches en retard, équilibrez la charge de chacun et imprimez un planning de type Gantt.' },
  tags: { en: ['projects', 'tasks', 'kanban', 'gantt', 'milestones', 'workload'], fr: ['projets', 'tâches', 'kanban', 'gantt', 'jalons', 'charge de travail'] },
};

export function build(lang) {
  const A = appBuilder(meta, lang);
  const { t, k, h, S, fc, alert } = A;
  const { fld, combo, shortDate } = h;
  const r = rng(2201);

  const T = { people: t('People', 'Personnes'), projects: t('Projects', 'Projets'), miles: t('Milestones', 'Jalons'), tasks: t('Tasks', 'Tâches') };
  const F = {
    personId: t('PersonID', 'PersonneID'), person: t('FullName', 'NomComplet'), role: t('Role', 'Fonction'), email: t('Email', 'Courriel'),
    projectId: t('ProjectID', 'ProjetID'), project: t('ProjectName', 'NomProjet'), owner: t('OwnerID', 'ResponsableID'), status: t('Status', 'Statut'), start: t('StartDate', 'DateDébut'), end: t('EndDate', 'DateFin'),
    mileId: t('MilestoneID', 'JalonID'), mile: t('MilestoneName', 'NomJalon'), due: t('DueDate', 'Échéance'), done: t('Done', 'Terminé'),
    taskId: t('TaskID', 'TâcheID'), task: t('TaskName', 'NomTâche'), assignee: t('AssigneeID', 'AssigneID'), priority: t('Priority', 'Priorité'), est: t('EstimateHours', 'HeuresEstimées'),
    assigneeName: t('Assignee', 'Assigné'), pstart: t('ProjectStart', 'DébutProjet'), late: t('DaysLate', 'JoursRetard'), tasks: t('Tasks', 'Tâches'), doneTasks: t('DoneTasks', 'TâchesTerminées'), pct: t('PercentDone', 'PourcentageFait'),
    open: t('OpenTasks', 'TâchesOuvertes'), openH: t('OpenHours', 'HeuresOuvertes'), lateTasks: t('LateTasks', 'TâchesEnRetard'), bar: t('Schedule', 'Planning'),
  };
  const ST = { todo: t('To do', 'À faire'), doing: t('In progress', 'En cours'), review: t('In review', 'En revue'), done: t('Done', 'Terminé') };
  const PR = { low: t('Low', 'Faible'), mid: t('Medium', 'Moyenne'), high: t('High', 'Haute') };
  const PS = { planned: t('Planned', 'Prévu'), active: t('Active', 'En cours'), done: t('Completed', 'Terminé') };
  const Q = {
    detail: t('qryTaskDetail', 'qryDétailTâches'), late: t('qryLateTasks', 'qryTâchesEnRetard'), work: t('qryWorkload', 'qryChargeParPersonne'), prog: t('qryProjectProgress', 'qryAvancementProjets'), stat: t('qryTasksByStatus', 'qryTâchesParStatut'),
    gantt: t('qryGantt', 'qryGantt'), cross: t('qryTasksByPersonStatus', 'qryTâchesParPersonneStatut'), b1: t('qryBoardTodo', 'qryTableauAFaire'), b2: t('qryBoardDoing', 'qryTableauEnCours'), b3: t('qryBoardReview', 'qryTableauEnRevue'), b4: t('qryBoardDone', 'qryTableauTerminé'),
    projTasks: t('qryProjectTasks', 'qryTâchesProjet'),
  };
  const N = {
    dash: t('frmDashboard', 'frmTableauDeBord'), task: t('frmTask', 'frmTâche'), projects: t('frmProjects', 'frmProjets'), board: t('frmBoard', 'frmTableauAvancement'), tasks: t('frmTaskList', 'frmListeTâches'), late: t('frmLateTasks', 'frmTâchesEnRetard'),
    work: t('frmWorkload', 'frmCharge'), subTasks: t('sfrProjectTasks', 'sfrTâchesProjet'), b: [t('sfrBoardTodo', 'sfrAFaire'), t('sfrBoardDoing', 'sfrEnCours'), t('sfrBoardReview', 'sfrEnRevue'), t('sfrBoardDone', 'sfrTerminé')],
    rGantt: t('rptGantt', 'rptGantt'), rLate: t('rptLateTasks', 'rptTâchesEnRetard'), rWork: t('rptWorkload', 'rptCharge'),
  };

  // --- Data ---
  const roles = [t('Project manager', 'Chef de projet'), t('Designer', 'Designer'), t('Developer', 'Développeur'), t('Developer', 'Développeuse'), t('Analyst', 'Analyste'), t('Tester', 'Testeur'), t('Writer', 'Rédactrice'), t('Coordinator', 'Coordinateur')];
  const people = roles.map((role) => { const p = personName(lang, r); return { [F.person]: `${p.first} ${p.last}`, [F.role]: role, [F.email]: emailOf(p.first, p.last, 'team.example') }; });
  const pnames = [t('Website relaunch', 'Refonte du site'), t('Mobile app v2', 'Application mobile v2'), t('Office move', 'Déménagement des bureaux'), t('Customer portal', 'Portail client'), t('Data warehouse', 'Entrepôt de données'), t('Annual conference', 'Conférence annuelle')];
  const mnames = [t('Kickoff', 'Lancement du projet'), t('Design approved', 'Conception validée'), t('Build complete', 'Réalisation terminée'), t('Launch', 'Mise en service')];
  const plan = [[-230, 160], [-180, 210], [-140, 150], [-100, 220], [-60, 200], [-25, 230]];
  const projects = plan.map(([s, len], i) => ({ name: pnames[i], start: s, end: s + len, owner: (i % 3) + 1, status: s + len < 0 ? PS.done : PS.active }));
  const miles = [];
  projects.forEach((p, i) => mnames.forEach((m, j) => { const len = p.end - p.start, due = p.start + Math.round(len * (j + 1) / 4); miles.push({ pid: i + 1, name: m, due, done: due < -3, from: p.start + Math.round(len * j / 4) }); }));
  const verbs = [t('Draft', 'Rédiger'), t('Review', 'Relire'), t('Prepare', 'Préparer'), t('Test', 'Tester'), t('Update', 'Mettre à jour'), t('Plan', 'Planifier'), t('Validate', 'Valider'), t('Document', 'Documenter')];
  const objs = [t('the requirements', 'les exigences'), t('the wireframes', 'les maquettes'), t('the budget', 'le budget'), t('the supplier contract', 'le contrat fournisseur'), t('the launch checklist', 'la liste de contrôle du lancement'),
    t('the training deck', 'le support de formation'), t('the data import', 'l\'import des données'), t('the user guide', 'le guide utilisateur'), t('the security review', 'la revue de sécurité'), t('the release notes', 'les notes de version'),
    t('the workshop', 'l\'atelier'), t('the status report', 'le rapport d\'avancement')];
  const tasks = [];
  miles.forEach((m, mi) => {
    const n = r.between(20, 26);
    for (let i = 0; i < n; i++) {
      const start = m.from + r.between(0, Math.max(1, m.due - m.from - 5)), dur = r.between(3, 20), due = Math.min(start + dur, m.due + 12);
      let status;
      const closed = projects[m.pid - 1].status === PS.done;
      if (closed) status = ST.done;   // a completed project has no open task
      else if (due < -7) status = r.chance(0.93) ? ST.done : r.pick([ST.doing, ST.todo, ST.review]);
      else if (start <= 0) status = r.pick([ST.doing, ST.doing, ST.doing, ST.review, ST.review, ST.todo]);
      else status = ST.todo;
      if (status === ST.done && due > -1 && !closed) status = ST.review;
      if ((status === ST.doing || status === ST.review) && start > 0) status = ST.todo;   // nothing is in progress before it starts
      tasks.push({ pid: m.pid, mid: mi + 1, name: `${r.pick(verbs)} ${r.pick(objs)}`, who: r.between(1, 8), status, prio: r.pick([PR.low, PR.mid, PR.mid, PR.high]), start, due, est: r.pick([2, 4, 6, 8, 12, 16, 24, 40]) });
    }
  });

  // --- Tables ---
  const personLk = lk(`SELECT [${F.personId}], [${F.person}] FROM [${T.people}] ORDER BY [${F.person}]`, [0, 3600]);
  const projLk = lk(`SELECT [${F.projectId}], [${F.project}] FROM [${T.projects}] ORDER BY [${F.project}]`, [0, 4200]);
  const vl = (vals) => ({ kind: 'values', values: vals, limitToList: true });
  A.table({ op: 'table.create', name: T.people, description: t('The people who work on the projects.', 'Les personnes qui travaillent sur les projets.'), fields: [auto(F.personId), text(F.person, 60, { required: true, indexed: 'yesDuplicates' }), text(F.role, 40), text(F.email, 80)] });
  A.table({ op: 'table.create', name: T.projects, description: t('Projects with an owner and a planned period.', 'Projets avec un responsable et une période prévue.'),
    fields: [auto(F.projectId), text(F.project, 80, { required: true, indexed: 'yesDuplicates' }), fk(F.owner, { lookup: personLk }), text(F.status, 20, { defaultValue: `"${PS.active}"`, lookup: vl([PS.planned, PS.active, PS.done]) }), date(F.start, { required: true }), date(F.end)],
    validationRule: `[${F.end}]>=[${F.start}]`, validationText: t('The end date cannot be before the start date.', 'La date de fin ne peut pas précéder la date de début.') });
  A.table({ op: 'table.create', name: T.miles, description: t('Milestones: the key dates of each project.', 'Jalons : les dates clés de chaque projet.'),
    fields: [auto(F.mileId), fk(F.projectId, { lookup: projLk }), text(F.mile, 60, { required: true }), date(F.due, { required: true, indexed: 'yesDuplicates' }), yes(F.done, { defaultValue: 'False' })] });
  A.table({ op: 'table.create', name: T.tasks, description: t('Tasks of the projects, each with an assignee, a status and dates.', 'Tâches des projets, chacune avec un assigné, un statut et des dates.'),
    fields: [auto(F.taskId), fk(F.projectId, { lookup: projLk }), fk(F.mileId, { lookup: lk(`SELECT [${F.mileId}], [${F.mile}] FROM [${T.miles}] ORDER BY [${F.projectId}], [${F.due}]`, [0, 4200]) }), text(F.task, 100, { required: true, indexed: 'yesDuplicates' }),
      fk(F.assignee, { lookup: personLk }), text(F.status, 20, { defaultValue: `"${ST.todo}"`, indexed: 'yesDuplicates', lookup: vl([ST.todo, ST.doing, ST.review, ST.done]) }), text(F.priority, 20, { defaultValue: `"${PR.mid}"`, lookup: vl([PR.low, PR.mid, PR.high]) }),
      date(F.start, { required: true, defaultValue: 'Date()' }), date(F.due, { required: true, indexed: 'yesDuplicates' }), dbl(F.est, { decimalPlaces: 1, validationRule: '>=0', validationText: t('Hours cannot be negative.', 'Les heures ne peuvent pas être négatives.') })],
    validationRule: `[${F.due}]>=[${F.start}]`, validationText: t('The due date cannot be before the start date.', 'L\'échéance ne peut pas précéder la date de début.') });
  A.rows(T.people, people);
  A.rows(T.projects, projects.map((p) => ({ [F.project]: p.name, [F.owner]: p.owner, [F.status]: p.status, [F.start]: dayOffset(p.start), [F.end]: dayOffset(p.end) })));
  A.rows(T.miles, miles.map((m) => ({ [F.projectId]: m.pid, [F.mile]: m.name, [F.due]: dayOffset(m.due), [F.done]: m.done })));
  A.rows(T.tasks, tasks.map((x) => ({ [F.projectId]: x.pid, [F.mileId]: x.mid, [F.task]: x.name, [F.assignee]: x.who, [F.status]: x.status, [F.priority]: x.prio, [F.start]: dayOffset(x.start), [F.due]: dayOffset(x.due), [F.est]: x.est })));
  A.rel(T.people, F.personId, T.projects, F.owner, 'PeopleProjects'); A.rel(T.people, F.personId, T.tasks, F.assignee, 'PeopleTasks'); A.rel(T.projects, F.projectId, T.miles, F.projectId, 'ProjectsMilestones');
  A.rel(T.projects, F.projectId, T.tasks, F.projectId, 'ProjectsTasks'); A.rel(T.miles, F.mileId, T.tasks, F.mileId, 'MilestonesTasks');

  // --- Queries ---
  const tk = (f) => `[${T.tasks}].[${f}]`;
  A.query(Q.detail, t('Every task with its project, milestone, assignee and the days it is late.', 'Chaque tâche avec son projet, son jalon, son assigné et ses jours de retard.'),
    `SELECT ${tk(F.taskId)}, [${T.projects}].[${F.projectId}], [${T.projects}].[${F.project}], [${T.projects}].[${F.start}] AS [${F.pstart}], [${T.miles}].[${F.mile}], ${tk(F.task)}, [${T.people}].[${F.person}] AS [${F.assigneeName}], ${tk(F.status)}, ${tk(F.priority)}, ${tk(F.start)}, ${tk(F.due)}, ${tk(F.est)}, IIf(${tk(F.status)} <> "${ST.done}" AND ${tk(F.due)} < Date(), DateDiff("d", ${tk(F.due)}, Date()), 0) AS [${F.late}] FROM ((([${T.tasks}] INNER JOIN [${T.projects}] ON ${tk(F.projectId)} = [${T.projects}].[${F.projectId}]) INNER JOIN [${T.miles}] ON ${tk(F.mileId)} = [${T.miles}].[${F.mileId}]) INNER JOIN [${T.people}] ON ${tk(F.assignee)} = [${T.people}].[${F.personId}])`);
  A.query(Q.late, t('Open tasks past their due date, the latest first.', 'Tâches ouvertes dont l\'échéance est dépassée, les plus en retard d\'abord.'), `SELECT * FROM [${Q.detail}] WHERE [${F.late}] > 0`, 'lists');
  A.query(Q.work, t('Open tasks, open hours and late tasks of each person.', 'Tâches ouvertes, heures ouvertes et tâches en retard de chaque personne.'),
    `SELECT [${F.assigneeName}], Count(*) AS [${F.open}], Sum([${F.est}]) AS [${F.openH}], Sum(IIf([${F.late}] > 0, 1, 0)) AS [${F.lateTasks}] FROM [${Q.detail}] WHERE [${F.status}] <> "${ST.done}" GROUP BY [${F.assigneeName}]`, 'lists');
  A.query(Q.prog, t('Progress of each project: tasks, done and late.', 'Avancement de chaque projet : tâches, terminées et en retard.'),
    `SELECT [${F.projectId}], [${F.project}], Count(*) AS [${F.tasks}], Sum(IIf([${F.status}] = "${ST.done}", 1, 0)) AS [${F.doneTasks}], Round(100 * Sum(IIf([${F.status}] = "${ST.done}", 1, 0)) / Count(*), 0) AS [${F.pct}], Sum(IIf([${F.late}] > 0, 1, 0)) AS [${F.lateTasks}] FROM [${Q.detail}] GROUP BY [${F.projectId}], [${F.project}]`, 'lists');
  A.query(Q.stat, t('Number of tasks per status (source of a chart).', 'Nombre de tâches par statut (source d\'un graphique).'), `SELECT [${F.status}], Count(*) AS [${F.tasks}] FROM [${Q.detail}] GROUP BY [${F.status}]`);
  A.query(Q.gantt, t('Tasks with a text bar: dots for the weeks since the project start, blocks for the weeks of the task.', 'Tâches avec une barre en texte : des points pour les semaines depuis le début du projet, des blocs pour les semaines de la tâche.'),
    `SELECT [${F.project}], [${F.task}], [${F.assigneeName}], [${F.start}], [${F.due}], [${F.status}], String(Int(DateDiff("d", [${F.pstart}], [${F.start}]) / 7), "·") & String(Int(DateDiff("d", [${F.start}], [${F.due}]) / 7) + 1, "█") AS [${F.bar}] FROM [${Q.detail}]`);
  const board = (name, st, extra = '', top = '') => A.query(name, t(`Tasks "${st}" for the board.`, `Tâches « ${st} » pour le tableau.`), `SELECT ${top}[${F.task}], [${F.assigneeName}], [${F.due}], [${F.late}], [${F.priority}] FROM [${Q.detail}] WHERE [${F.status}] = "${st}"${extra}`);
  // Done: the ten latest, not a window before today (a window empties some days after the build).
  board(Q.b1, ST.todo, ` AND [${F.start}] <= Date() + 14`); board(Q.b2, ST.doing); board(Q.b3, ST.review); board(Q.b4, ST.done, ` ORDER BY [${F.due}] DESC, [${F.taskId}] DESC`, 'TOP 10 ');
  A.query(Q.projTasks, t('Open tasks of a project (subform source).', 'Tâches d\'un projet (source de sous-formulaire).'), `SELECT [${F.projectId}], [${F.task}], [${F.assigneeName}], [${F.status}], [${F.due}], [${F.late}] FROM [${Q.detail}]`);
  A.direct(Q.cross, `TRANSFORM Count(*) AS [${F.tasks}] SELECT [${F.assigneeName}] FROM [${Q.detail}] GROUP BY [${F.assigneeName}] PIVOT [${F.status}]`, t('Tasks of each person by status: a crosstab.', 'Tâches de chaque personne par statut : une analyse croisée.'), 'lists');

  // --- Forms ---
  const num = { TextAlign: 'right' };
  const lateRule = (f = F.late) => ({ FormatConditions: fc({ op: 'greaterEqual', a: '1', ...alert }) });
  A.sub({ name: N.subTasks, desc: t('Tasks of a project (subform)', 'Tâches d\'un projet (sous-formulaire)'), source: query(Q.projTasks), order: F.due,
    cols: [[t('Task', 'Tâche'), F.task, 5.8], [t('Assignee', 'Assigné'), F.assigneeName, 3.4], [t('Status', 'Statut'), F.status, 2.6], [t('Due', 'Échéance'), F.due, 2.4, { Format: 'shortDate' }], [t('Days late', 'Jours de retard'), F.late, 2, { ...num, FormatConditions: fc({ op: 'greaterEqual', a: '1', ...alert }) }]] });
  const boardCols = [[t('Task', 'Tâche'), F.task, 2.9], [t('Due', 'Échéance'), F.due, 1.8, { Format: t('mm/dd', 'dd/mm'), FormatConditions: fc({ op: 'expression', a: `[${F.late}] > 0`, ...alert }) }]];
  [Q.b1, Q.b2, Q.b3, Q.b4].forEach((q, i) => A.sub({ name: N.b[i], desc: t('Board column (subform)', 'Colonne du tableau (sous-formulaire)'), source: query(q), order: F.due, cols: boardCols }));
  A.card({ name: N.task, desc: t('Enter or update a task', 'Saisir ou mettre à jour une tâche'), tbl: T.tasks, title: t('Task', 'Tâche'), sub: t('What, who, when: the status moves the task across the board', 'Quoi, qui, quand : le statut déplace la tâche sur le tableau'),
    items: [fld(F.task, t('Task', 'Tâche'), 17.6),
      combo(F.projectId, t('Project', 'Projet'), 8.6, `SELECT [${F.projectId}], [${F.project}] FROM [${T.projects}] WHERE [${F.status}] <> "${PS.done}" ORDER BY [${F.project}]`, '0;5000'),
      combo(F.mileId, t('Milestone', 'Jalon'), 8.8, `SELECT [${F.mileId}], [${F.mile}] FROM [${T.miles}] ORDER BY [${F.projectId}], [${F.due}]`, '0;5200'),
      combo(F.assignee, t('Assignee', 'Assigné'), 8.6, `SELECT [${F.personId}], [${F.person}] FROM [${T.people}] ORDER BY [${F.person}]`, '0;4800'),
      fld(F.status, t('Status', 'Statut'), 4.2, { kind: 'comboBox', props: { RowSourceType: 'valueList', RowSource: `${ST.todo};${ST.doing};${ST.review};${ST.done}`, LimitToList: true } }),
      fld(F.priority, t('Priority', 'Priorité'), 4.2, { kind: 'comboBox', props: { RowSourceType: 'valueList', RowSource: `${PR.low};${PR.mid};${PR.high}`, LimitToList: true } }),
      fld(F.start, t('Start', 'Début'), 4.2, { props: shortDate }), fld(F.due, t('Due', 'Échéance'), 4.2, { props: shortDate }), fld(F.est, t('Estimate (h)', 'Estimation (h)'), 3.4, { props: num })] });
  A.card({ name: N.projects, desc: t('Projects and their tasks', 'Les projets et leurs tâches'), tbl: T.projects, title: t('Projects', 'Projets'), sub: t('Dates, owner and every task of the project below', 'Dates, responsable et toutes les tâches du projet en dessous'),
    items: [fld(F.project, t('Project', 'Projet'), 17.6), combo(F.owner, t('Owner', 'Responsable'), 8.6, `SELECT [${F.personId}], [${F.person}] FROM [${T.people}] ORDER BY [${F.person}]`, '0;4800'),
      fld(F.status, t('Status', 'Statut'), 4.2, { kind: 'comboBox', props: { RowSourceType: 'valueList', RowSource: `${PS.planned};${PS.active};${PS.done}`, LimitToList: true } }), fld(F.start, t('Start', 'Début'), 4.2, { props: shortDate }), fld(F.end, t('End', 'Fin'), 4.2, { props: shortDate })],
    subform: { name: N.subTasks, caption: t('Tasks', 'Tâches'), height: 7, link: F.projectId } });
  // the status board: four columns of tasks
  {
    const W = 24, g = S.gutter, cw = (W - 2 * g - 0.9) / 4, titles = [ST.todo, ST.doing, ST.review, ST.done];
    const counts = [`[${F.status}]='${ST.todo}'`, `[${F.status}]='${ST.doing}'`, `[${F.status}]='${ST.review}'`, `[${F.status}]='${ST.done}'`];
    const controls = titles.flatMap((ti, i) => [
      k.ctl('textBox', `txtBoardHead${i}`, g + i * (cw + 0.3), 0.2, cw, 0.8, { ControlSource: i === 3 ? `="${ti} · " & IIf(DCount("*","${Q.detail}","${counts[i]}") > 10, 10, DCount("*","${Q.detail}","${counts[i]}"))` : `="${ti} · " & DCount("*","${Q.detail}","${counts[i]}")`, FontName: S.fontHead, FontSize: 12, FontWeight: 'bold', ForeColor: S.accent, BorderStyle: 'transparent', BackStyle: 'transparent' }),
      k.ctl('subform', `sub${i}`, g + i * (cw + 0.3), 1.1, cw, 13, { SourceObject: N.b[i], BorderStyle: 'solid', BorderColor: S.panelBorder })]);
    A.form({ op: 'form.create', name: N.board, layout: 'doc', description: t('Status board: tasks by status, late ones highlighted', 'Tableau d\'avancement : les tâches par statut, celles en retard en évidence'),
      doc: k.formDoc(null, W, [k.header(2.5, k.title(t('Status board', 'Tableau d\'avancement'), W, t('To do, in progress, in review and recently done; late tasks stand out', 'À faire, en cours, en revue et terminées récemment ; les tâches en retard ressortent'))), k.detail(15, controls),
        k.footer(1.6, [k.button('btnClose', W - g - 3, 0.3, 3, t('Close', 'Fermer'), A.run(A.act('CloseWindow')), { secondary: true })])], { NavigationButtons: false, AllowAdditions: false, AllowDeletions: false, Caption: t('Status board', 'Tableau d\'avancement') }) }, 'entry');
  }
  A.list({ name: N.tasks, desc: t('All tasks by due date', 'Toutes les tâches par échéance'), source: query(Q.detail), title: t('All tasks', 'Toutes les tâches'), sub: t('Late tasks are highlighted', 'Les tâches en retard sont mises en évidence'), order: `${F.due}`,
    cols: [[t('Project', 'Projet'), F.project, 4.4], [t('Task', 'Tâche'), F.task, 6.4], [t('Assignee', 'Assigné'), F.assigneeName, 3.4], [t('Status', 'Statut'), F.status, 2.4], [t('Priority', 'Priorité'), F.priority, 2.2], [t('Due', 'Échéance'), F.due, 2.4, { Format: 'shortDate' }], [t('Late', 'Retard'), F.late, 1.6, { ...num, ...lateRule() }]] });
  A.list({ name: N.late, desc: t('Late tasks, the latest first', 'Tâches en retard, les plus en retard d\'abord'), source: query(Q.late), title: t('Late tasks', 'Tâches en retard'), sub: t('Open tasks past their due date', 'Tâches ouvertes dont l\'échéance est dépassée'), order: `${F.late} DESC`,
    cols: [[t('Project', 'Projet'), F.project, 4.4], [t('Task', 'Tâche'), F.task, 6.4], [t('Assignee', 'Assigné'), F.assigneeName, 3.4], [t('Priority', 'Priorité'), F.priority, 2.2], [t('Due', 'Échéance'), F.due, 2.4, { Format: 'shortDate' }], [t('Days late', 'Jours de retard'), F.late, 2.2, { ...num, ...lateRule() }]] });
  A.chartForm({ name: N.work, desc: t('Workload per person and tasks by status', 'Charge par personne et tâches par statut'), title: t('Workload', 'Charge de travail'), sub: t('Open work of each person, late tasks and the status mix', 'Travail ouvert de chacun, tâches en retard et répartition des statuts'), chartHeight: 8.4,
    charts: [{ name: 'chtHours', o: { type: 'barClustered', source: query(Q.work), axis: F.assigneeName, values: [F.openH], title: t('Open hours per person', 'Heures ouvertes par personne') } },
      { name: 'chtLate', o: { type: 'columnClustered', source: query(Q.work), axis: F.assigneeName, values: [F.lateTasks], title: t('Late tasks per person', 'Tâches en retard par personne') } },
      { name: 'chtStatus', o: { type: 'doughnut', source: query(Q.stat), axis: F.status, values: [F.tasks], title: t('Tasks by status', 'Tâches par statut') } },
      { name: 'chtProjects', o: { type: 'columnClustered', source: query(Q.prog), axis: F.project, values: [F.tasks, F.doneTasks], names: [t('Tasks', 'Tâches'), t('Done', 'Terminées')], title: t('Tasks and done per project', 'Tâches et terminées par projet') } }] });

  // --- Reports ---
  const mono = { FontName: 'JetBrains Mono', FontSize: 8, ForeColor: S.accent };
  A.report({ name: N.rGantt, desc: t('Gantt-like schedule: one text bar per task, grouped by project (print-ready)', 'Planning de type Gantt : une barre de texte par tâche, regroupé par projet (prêt à imprimer)'), source: query(Q.gantt), title: t('Schedule', 'Planning'),
    sub: t('One block is one week; dots are the weeks since the start of the project', 'Un bloc représente une semaine ; les points sont les semaines depuis le début du projet'), group: { field: F.project }, order: `${F.project}, ${F.start}`, landscape: true, countWord: t('tasks', 'tâches'),
    cols: [[t('Task', 'Tâche'), F.task, 5.4], [t('Assignee', 'Assigné'), F.assigneeName, 3.2], [t('Status', 'Statut'), F.status, 2.2], [t('Start', 'Début'), F.start, 2.1, { Format: 'shortDate' }], [t('Due', 'Échéance'), F.due, 2.1, { Format: 'shortDate' }], [t('Weeks', 'Semaines'), F.bar, 8.2, mono]] });
  A.report({ name: N.rLate, desc: t('Late tasks per person (print-ready)', 'Tâches en retard par personne (prêt à imprimer)'), source: query(Q.late), title: t('Late tasks', 'Tâches en retard'),
    sub: t('Open tasks past their due date, grouped by assignee', 'Tâches ouvertes dont l\'échéance est dépassée, regroupées par assigné'), group: { field: F.assigneeName }, order: `${F.assigneeName}, ${F.due}`, countWord: t('late tasks', 'tâches en retard'),
    cols: [[t('Project', 'Projet'), F.project, 4.4], [t('Task', 'Tâche'), F.task, 6], [t('Priority', 'Priorité'), F.priority, 2], [t('Due', 'Échéance'), F.due, 2.2, { Format: 'shortDate' }], [t('Days late', 'Jours de retard'), F.late, 1.8, { TextAlign: 'right', sum: true }]] });
  A.report({ name: N.rWork, desc: t('Workload per person, with a chart', 'Charge par personne, avec un graphique'), source: query(Q.work), title: t('Workload', 'Charge de travail'), sub: t('Open tasks, open hours and late tasks of each person', 'Tâches ouvertes, heures ouvertes et tâches en retard de chacun'), order: F.assigneeName,
    chart: { type: 'columnClustered', source: query(Q.work), axis: F.assigneeName, values: [F.openH], title: t('Open hours per person', 'Heures ouvertes par personne'), height: 6.2 },
    cols: [[t('Person', 'Personne'), F.assigneeName, 5], [t('Open tasks', 'Tâches ouvertes'), F.open, 3, { TextAlign: 'right', sum: true }], [t('Open hours', 'Heures ouvertes'), F.openH, 3, { TextAlign: 'right', sum: true }], [t('Late tasks', 'Tâches en retard'), F.lateTasks, 3, { TextAlign: 'right', sum: true }]] });

  // --- Dashboard ---
  A.home({ name: N.dash, desc: t('Home: open and late tasks, tasks due this week and the late tasks per person', 'Accueil : tâches ouvertes et en retard, échéances de la semaine et retards par personne'), appTitle: t('Projects and tasks', 'Projets et tâches'), themed: true,
    sub: `=DCount("*","${T.tasks}") & " ${t('tasks', 'tâches')} · " & DCount("*","${T.projects}","[${F.status}]='${PS.active}'") & " ${t('active projects', 'projets actifs')} · " & DCount("*","${T.people}") & " ${t('people', 'personnes')}"`,
    nav: [[t('Overview', 'Vue d\'ensemble'), 'form', N.dash], [t('Status board', 'Tableau d\'avancement'), 'form', N.board], [t('All tasks', 'Toutes les tâches'), 'form', N.tasks], [t('Projects', 'Projets'), 'form', N.projects], [t('Workload', 'Charge'), 'form', N.work], [t('Schedule', 'Planning'), 'report', N.rGantt]],
    kpis: [[t('Open tasks', 'Tâches ouvertes'), `=DCount("*","${Q.detail}","[${F.status}]<>'${ST.done}'")`], [t('Late tasks', 'Tâches en retard'), `=DCount("*","${Q.detail}","[${F.late}]>0")`],
      [t('Due in 7 days', 'Dues sous 7 jours'), `=DCount("*","${Q.detail}","[${F.status}]<>'${ST.done}' AND [${F.due}]>=Date() AND [${F.due}]<Date()+7")`]],
    list: { source: Q.work, name: F.assigneeName, qty: F.lateTasks, unit: t('late', 'en retard'), qtyWidth: 76, rows: 4, orderBy: `${F.lateTasks} DESC`, caption: t('Late tasks per person, most first', 'Tâches en retard par personne, les plus nombreuses d\'abord') },
    buttons: [[t('+ New task', '+ Nouvelle tâche'), 'form', N.task, { DataMode: 'add' }], [t('Late tasks', 'Tâches en retard'), 'form', N.late]] });

  return A.finish({ startupForm: N.dash, appTitle: meta.title[lang], relationsLayout: gridLayout([T.projects, T.tasks, T.miles, T.people], 2) });
}
