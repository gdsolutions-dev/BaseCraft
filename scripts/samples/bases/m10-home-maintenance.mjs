// M10 Home maintenance and meters (Bento): recurring upkeep tasks with their due dates, a log of what was done, and monthly meter readings with the consumption and the year-on-year comparison.
import { auto, text, money, int, dbl, date, memo, table, query, today, DAY, run, act, CATEGORIES } from '../lib.mjs';
import { fk } from '../data/helpers.mjs';
import { start, cond, ctlName } from '../data/batch-m1.mjs';

export const meta = {
  id: 'm10', series: 'template', order: 10, style: 'bento', icon: 'Wrench',
  category: CATEGORIES.homeFamily,
  title: { en: 'Home maintenance and meters', fr: 'Entretien de la maison et compteurs' },
  description: { en: 'Never forget a recurring chore: each task knows when it is next due and flags itself when late, and one click logs it as done. Record the electricity, gas and water meters and compare each month with last year.',
    fr: 'N\'oubliez plus une corvée récurrente : chaque tâche sait quand elle est due et se signale en retard, et un clic l\'enregistre comme faite. Relevez les compteurs d\'électricité, de gaz et d\'eau et comparez chaque mois à l\'an dernier.' },
  tags: { en: ['maintenance', 'chores', 'meters', 'utilities', 'consumption'], fr: ['entretien', 'tâches', 'compteurs', 'consommation', 'maison'] },
};

export function build(lang) {
  const c = start(lang, meta, 2110), { t, h, r } = c, { fld, combo, raw, shortDate } = h;
  const money0 = c.money0;
  const daysText = (x) => (lang === 'fr' ? `IIf(${x} < 0, "en retard de " & Abs(${x}) & IIf(Abs(${x}) = 1, " jour", " jours"), IIf(${x} = 0, "aujourd'hui", ${x} & IIf(${x} = 1, " jour", " jours")))` : `IIf(${x} < 0, Abs(${x}) & IIf(Abs(${x}) = 1, " day overdue", " days overdue"), IIf(${x} = 0, "today", ${x} & IIf(${x} = 1, " day", " days")))`);
  const T = { task: t('Tasks', 'Tâches'), log: t('TaskLog', 'JournalTâches'), meter: t('Meters', 'Compteurs'), read: t('Readings', 'Relevés') };
  const AR = { hvac: t('Heating and air', 'Chauffage et air'), plumb: t('Plumbing', 'Plomberie'), safety: t('Safety', 'Sécurité'), appl: t('Appliances', 'Électroménager'), ext: t('Exterior', 'Extérieur'), garden: t('Garden', 'Jardin') };
  const F = { taskId: t('TaskID', 'TâcheID'), task: t('Task', 'Tâche'), area: t('Area', 'Domaine'), every: t('EveryMonths', 'TousLesMois'), last: t('LastDone', 'DernièreFois'), who: t('Contractor', 'Intervenant'), notes: t('Notes', 'Remarques'),
    logId: t('LogID', 'JournalID'), doneDate: t('DoneDate', 'DateFaite'), cost: t('Cost', 'Coût'), meterId: t('MeterID', 'CompteurID'), meter: t('Meter', 'Compteur'), unit: t('Unit', 'Unité'), readId: t('ReadingID', 'RelevéID'), readDate: t('ReadDate', 'DateRelevé'),
    value: t('ReadValue', 'Index'), use: t('Consumption', 'Consommation'), next: t('NextDue', 'Échéance'), left: t('DaysLeft', 'JoursRestants'), leftTxt: t('DaysText', 'JoursTexte'), monthNo: t('MonthNo', 'NoMois'), yearNo: t('YearNo', 'Année'), month: t('Month', 'Mois') };

  // ---- data ----
  const nowMs = today(), iso = (ago) => new Date(nowMs - ago * DAY).toISOString().slice(0, 10);
  const tasks = [[t('Replace the HVAC filter', 'Changer le filtre de ventilation'), 'hvac', 3, null], [t('Service the boiler', 'Entretien de la chaudière'), 'hvac', 12, t('Harbor Heating', 'Chauffage du Port')], [t('Bleed the radiators', 'Purger les radiateurs'), 'hvac', 12, null],
    [t('Descale the water heater', 'Détartrer le chauffe-eau'), 'plumb', 12, null], [t('Check under-sink pipes for leaks', 'Vérifier les siphons'), 'plumb', 6, null], [t('Test the smoke detectors', 'Tester les détecteurs de fumée'), 'safety', 6, null],
    [t('Replace smoke detector batteries', 'Changer les piles des détecteurs'), 'safety', 12, null], [t('Check the fire extinguisher', 'Vérifier l\'extincteur'), 'safety', 12, null], [t('Clean the dryer vent', 'Nettoyer le conduit du sèche-linge'), 'appl', 12, null],
    [t('Clean the refrigerator coils', 'Dépoussiérer le dos du réfrigérateur'), 'appl', 6, null], [t('Run a dishwasher cleaning cycle', 'Cycle de nettoyage du lave-vaisselle'), 'appl', 3, null], [t('Clean the gutters', 'Nettoyer les gouttières'), 'ext', 6, t('Roof Care Pros', 'Toitures Martin')],
    [t('Inspect the roof', 'Inspecter la toiture'), 'ext', 12, t('Roof Care Pros', 'Toitures Martin')], [t('Seal the deck', 'Traiter la terrasse'), 'ext', 24, null], [t('Prune the hedges', 'Tailler les haies'), 'garden', 6, null], [t('Aerate and feed the lawn', 'Aérer et nourrir la pelouse'), 'garden', 12, null]];
  const more = [
    [t('Test the sump pump', 'Tester la pompe de relevage'), 'plumb', 6, null], [t('Test the carbon monoxide detector', 'Tester le détecteur de monoxyde de carbone'), 'safety', 6, null], [t('Check the garage door safety sensors', 'Vérifier les capteurs de la porte de garage'), 'safety', 12, null],
    [t('Clean the range hood filter', 'Nettoyer le filtre de la hotte'), 'appl', 3, null], [t('Wash the windows', 'Laver les vitres'), 'ext', 6, null], [t('Pressure-wash the driveway', 'Nettoyer l\'allée au nettoyeur haute pression'), 'ext', 12, null],
    [t('Winterize the outdoor faucets', 'Protéger les robinets extérieurs du gel'), 'plumb', 12, null], [t('Fertilize the flower beds', 'Fertiliser les massifs de fleurs'), 'garden', 6, null], [t('Sweep the chimney', 'Ramoner la cheminée'), 'hvac', 12, t('Harbor Heating', 'Chauffage du Port')]];

  tasks.push(...more);
  const taskRows = [], logRows = [];
  tasks.forEach(([name, ar, every, who], i) => {
    const ago = Math.round(every * 30 * (0.35 + r.rand() * 0.85));
    taskRows.push({ [F.task]: name, [F.area]: AR[ar], [F.every]: every, [F.last]: iso(ago), [F.who]: who });
    for (let k = 0; k < 3 && ago + k * every * 30 < 760; k++) logRows.push({ [F.taskId]: i + 1, [F.doneDate]: iso(ago + k * every * 30 + r.between(-3, 3)), [F.cost]: who ? Math.round(80 + r.rand() * 140) : (r.chance(0.4) ? Math.round(8 + r.rand() * 30) : 0) });
  });
  logRows.sort((a, b) => (a[F.doneDate] < b[F.doneDate] ? -1 : 1));
  const meters = [[t('Electricity', 'Électricité'), t('kWh', 'kWh'), t(52000, 14800), t(880, 330), 0.25, t(80, 30)], [t('Gas', 'Gaz'), t('ccf', 'm³'), t(4200, 2100), t(52, 62), 0.9, 0], [t('Water', 'Eau'), t('gal', 'm³'), t(260000, 560), t(7000, 12), 0.12, t(900, 6)]];
  const reads = [];
  meters.forEach(([, , start0, base, winter, spread], mi) => {
    let val = start0;
    for (let m = 36; m >= 0; m--) {
      const d = new Date(nowMs); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - m);
      const dayOfMonth = Math.min(r.between(1, 3), 28); d.setUTCDate(dayOfMonth);
      const iso1 = d.getTime() > nowMs ? new Date(nowMs).toISOString().slice(0, 10) : d.toISOString().slice(0, 10);
      const monthIdx = new Date(iso1 + 'T00:00:00Z').getUTCMonth(), season = 1 + winter * Math.cos(((monthIdx - 0.5) / 12) * 2 * Math.PI) * (mi === 2 ? 0.4 : 1), yearTrend = m > 24 ? 1.1 : m > 12 ? 1.05 : 1;
      const use = m === 36 ? null : Math.round((base * season * yearTrend + (r.rand() - 0.5) * spread * 2) * 10) / 10;
      if (use !== null) val = Math.round((val + use) * 10) / 10;
      reads.push({ [F.meterId]: mi + 1, [F.readDate]: iso1, [F.value]: val, [F.use]: use });
    }
  });
  c.table(T.task, t('The recurring chores, how often they come back and when they were last done.', 'Les corvées récurrentes, leur fréquence et la dernière fois où elles ont été faites.'),
    [auto(F.taskId), text(F.task, 80, { required: true, indexed: 'yesDuplicates' }), text(F.area, 30, { required: true, validationRule: Object.values(AR).map((x) => `"${x}"`).join(' Or '), validationText: t('Pick one of the areas.', 'Choisissez un des domaines.') }),
      int(F.every, { required: true, defaultValue: '12', validationRule: '>0', validationText: t('Every how many months must be above 0.', 'Le nombre de mois doit être supérieur à 0.') }), date(F.last, { required: true, defaultValue: 'Date()' }), text(F.who, 50), memo(F.notes)], taskRows);
  c.table(T.log, t('Each time a task was done, with what it cost.', 'Chaque fois qu\'une tâche a été faite, avec son coût.'), [auto(F.logId), fk(F.taskId), date(F.doneDate, { required: true, indexed: 'yesDuplicates', defaultValue: 'Date()' }), money(F.cost, { format: 'Currency' }), text(F.notes, 100)], logRows);
  c.table(T.meter, t('The utility meters you read.', 'Les compteurs que vous relevez.'), [auto(F.meterId), text(F.meter, 30, { required: true, indexed: 'yesNoDuplicates' }), text(F.unit, 10, { required: true })], meters.map(([n, u]) => ({ [F.meter]: n, [F.unit]: u })));
  c.table(T.read, t('One reading per meter per month; the consumption is the difference with the previous reading.', 'Un relevé par compteur et par mois ; la consommation est la différence avec le relevé précédent.'),
    [auto(F.readId), fk(F.meterId), date(F.readDate, { required: true, indexed: 'yesDuplicates', defaultValue: 'Date()' }), dbl(F.value, { required: true, format: 'Fixed', validationRule: '>=0', validationText: t('The reading cannot be negative.', 'Le relevé ne peut pas être négatif.') }), dbl(F.use, { format: 'Fixed' })], reads);
  c.rel(T.task, F.taskId, T.log, F.taskId, 'TasksLog', { cascadeDelete: true }); c.rel(T.meter, F.meterId, T.read, F.meterId, 'MetersReadings', { cascadeDelete: true });

  // ---- queries ----
  const Q = { tasks: t('qryTasks', 'qryTâches'), due: t('qryDueIn30Days', 'qryÀFaireSous30Jours'), over: t('qryOverdue', 'qryEnRetard'), next: t('qryNextTasks', 'qryProchainesTâches'), log: t('qryLogHistory', 'qryHistoriqueTâches'), log12: t('qryUpkeepLast12', 'qryEntretien12Mois'),
    use: t('qryConsumption', 'qryConsommation'), elec: t('qryElectricityByMonth', 'qryÉlectricitéParMois'), water: t('qryWaterByMonth', 'qryEauParMois'), pivot: t('qryXtabYearOnYear', 'qryAnalyseAnnéeSurAnnée') };
  const tk = (f) => `[${T.task}].[${f}]`, lg = (f) => `[${T.log}].[${f}]`, mt = (f) => `[${T.meter}].[${f}]`, rd = (f) => `[${T.read}].[${f}]`;
  const nextExpr = `DateAdd("m", ${tk(F.every)}, ${tk(F.last)})`;
  c.query(Q.tasks, t('Every task with its next due date and the days left (as text, overdue when late), the most urgent first.', 'Chaque tâche avec son échéance et les jours restants (en texte, en retard si dépassée), la plus urgente d\'abord.'),
    `SELECT ${tk(F.taskId)}, ${tk(F.task)}, ${tk(F.area)}, ${tk(F.every)}, ${tk(F.last)}, ${nextExpr} AS [${F.next}], ${nextExpr} - Date() AS [${F.left}], ${daysText(`(${nextExpr} - Date())`)} AS [${F.leftTxt}], ${tk(F.who)} FROM [${T.task}] ORDER BY ${nextExpr}, ${tk(F.task)}`);
  c.query(Q.due, t('Tasks due within 30 days or already late, the most urgent first.', 'Tâches à faire dans les 30 jours ou déjà en retard, la plus urgente d\'abord.'),
    `SELECT ${tk(F.taskId)}, ${tk(F.task)}, ${tk(F.area)}, ${nextExpr} AS [${F.next}], ${nextExpr} - Date() AS [${F.left}], ${daysText(`(${nextExpr} - Date())`)} AS [${F.leftTxt}] FROM [${T.task}] WHERE ${nextExpr} <= Date() + 30 ORDER BY ${nextExpr}, ${tk(F.task)}`);
  c.query(Q.over, t('Tasks that are already late.', 'Tâches déjà en retard.'), `SELECT ${tk(F.taskId)}, ${tk(F.task)}, ${nextExpr} AS [${F.next}] FROM [${T.task}] WHERE ${nextExpr} < Date() ORDER BY ${nextExpr}`);
  c.query(Q.next, t('The three tasks that come due first (the dashboard list).', 'Les trois tâches qui arrivent à échéance en premier (la liste de l\'accueil).'),
    `SELECT TOP 3 ${tk(F.task)}, ${daysText(`(${nextExpr} - Date())`)} AS [${F.leftTxt}] FROM [${T.task}] ORDER BY ${nextExpr}, ${tk(F.task)}`);
  c.query(Q.log, t('Every time a task was done, latest first.', 'Chaque fois qu\'une tâche a été faite, la plus récente d\'abord.'),
    `SELECT ${lg(F.logId)}, ${tk(F.area)}, ${tk(F.task)}, ${lg(F.doneDate)}, ${lg(F.cost)} FROM [${T.task}] INNER JOIN [${T.log}] ON ${tk(F.taskId)} = ${lg(F.taskId)} ORDER BY ${lg(F.doneDate)} DESC, ${lg(F.logId)} DESC`);
  c.query(Q.log12, t('What the upkeep cost over the last 12 months.', 'Ce que l\'entretien a coûté sur les 12 derniers mois.'), `SELECT ${lg(F.logId)}, ${lg(F.doneDate)}, ${lg(F.cost)} FROM [${T.log}] WHERE ${lg(F.doneDate)} >= Date() - 365`);
  c.query(Q.use, t('Every meter reading with its consumption, latest first.', 'Chaque relevé de compteur avec sa consommation, le plus récent d\'abord.'),
    `SELECT ${rd(F.readId)}, ${mt(F.meter)}, ${rd(F.readDate)}, ${rd(F.value)}, ${rd(F.use)}, ${mt(F.unit)} FROM [${T.meter}] INNER JOIN [${T.read}] ON ${mt(F.meterId)} = ${rd(F.meterId)} ORDER BY ${rd(F.readDate)} DESC, ${mt(F.meter)}`);
  c.query(Q.elec, t('The electricity consumption by month and year (the year-on-year chart).', 'La consommation d\'électricité par mois et par année (le graphique année sur année).'),
    `SELECT ${rd(F.readId)}, Format(${rd(F.readDate)}, "mm") AS [${F.monthNo}], Format(${rd(F.readDate)}, "yyyy") AS [${F.yearNo}], ${rd(F.use)} FROM [${T.read}] WHERE ${rd(F.meterId)} = 1 AND ${rd(F.use)} IS NOT NULL ORDER BY Format(${rd(F.readDate)}, "mm"), Format(${rd(F.readDate)}, "yyyy")`);
  c.query(Q.water, t('The water consumption of each month.', 'La consommation d\'eau de chaque mois.'), `SELECT ${rd(F.readId)}, ${rd(F.readDate)}, ${rd(F.use)} FROM [${T.read}] WHERE ${rd(F.meterId)} = 3 AND ${rd(F.use)} IS NOT NULL ORDER BY ${rd(F.readDate)}`);
  c.direct(Q.pivot, t('Each meter month by month, one column per year: the year-on-year comparison.', 'Chaque compteur mois par mois, une colonne par année : la comparaison année sur année.'),
    `TRANSFORM Sum(${rd(F.use)}) SELECT ${mt(F.meter)}, Format(${rd(F.readDate)}, "mm") AS [${F.month}] FROM [${T.meter}] INNER JOIN [${T.read}] ON ${mt(F.meterId)} = ${rd(F.meterId)} GROUP BY ${mt(F.meter)}, Format(${rd(F.readDate)}, "mm") PIVOT Format(${rd(F.readDate)}, "yyyy")`);

  // ---- forms ----
  const FM = { task: t('frmTask', 'frmTâche'), done: t('frmTaskDone', 'frmTâcheFaite'), read: t('frmReading', 'frmRelevé'), list: t('frmTasks', 'frmTâches'), due: t('frmDueSoon', 'frmÀFaire'), reads: t('frmReadings', 'frmRelevés'), charts: t('frmConsumptionCharts', 'frmGraphiquesConsommation'), sub: t('subTaskLog', 'sfrmJournalTâche') };
  const red = '#b42318', amber = '#8a5a00', num = { TextAlign: 'right', Format: 'currency' }, dec = { TextAlign: 'right', Format: 'fixed' };
  const taskId = ctlName('txt', F.taskId), lastCtl = ctlName('txt', F.last), valCtl = ctlName('txt', F.value), useCtl = ctlName('txt', F.use), meterCtl = ctlName('cbo', F.meterId);
  const markDone = run(act('SetWarnings', { WarningsOn: 'no' }),
    act('RunSQL', { SQLStatement: `INSERT INTO [${T.log}] ([${F.taskId}], [${F.doneDate}], [${F.cost}]) SELECT [${F.taskId}], Date(), 0 FROM [${T.task}] WHERE [${F.taskId}] = [Forms]![${FM.task}]![${taskId}]` }),
    act('SetWarnings', { WarningsOn: 'yes' }), act('SetValue', { Item: `[Forms]![${FM.task}]![${lastCtl}]`, Expression: 'Date()' }), act('SaveRecord'), act('Requery', { ControlName: 'subLog' }),
    act('MessageBox', { Message: t('The task is logged as done today; its next due date moves on.', 'La tâche est notée comme faite aujourd\'hui ; son échéance avance.'), Type: 'information', Title: meta.title[lang] }));
  const afterRead = run(act('SetValue', { Item: `[Forms]![${FM.read}]![${useCtl}]`, Expression: `[${valCtl}] - DMax("${F.value}","${T.read}","${F.meterId}=" & [${meterCtl}] & " AND ${F.value}<" & [${valCtl}])` }));
  c.sub(FM.sub, t('When a task was done', 'Quand une tâche a été faite'), table(T.log), [[t('Done on', 'Faite le'), F.doneDate, 3.4, { Format: 'shortDate' }], [t('Cost', 'Coût'), F.cost, 3, num]], { OrderBy: `${F.doneDate} DESC` });
  c.entry(FM.task, t('A recurring task with its history', 'Une tâche récurrente avec son historique'), table(T.task), t('Task', 'Tâche'), t('Mark done needs Enable Content: it logs the task today and moves the due date on', 'Marquer faite demande Activer le contenu : elle note la tâche aujourd\'hui et avance l\'échéance'), [
    fld(F.taskId, t('No.', 'N°'), 2, { props: { Locked: true, TabStop: false } }), fld(F.task, t('Task', 'Tâche'), 9), combo(F.area, t('Area', 'Domaine'), 5, Object.values(AR).join(';'), '4500', { RowSourceType: 'valueList', ColumnCount: 1, BoundColumn: 1 }),
    fld(F.every, t('Every (months)', 'Tous les (mois)'), 4, {}), fld(F.last, t('Last done', 'Dernière fois'), 4, { props: shortDate }), fld(F.who, t('Contractor', 'Intervenant'), 6),
    raw(6, 1.3, (x, y) => c.k.button('btnDone', x, y + 0.2, 5.6, t('Mark done today', 'Marquer faite aujourd\'hui'), markDone))],
  (top) => ({ controls: [h.kick('lblSubHead', top + 0.2, t('History', 'Historique')), h.sub('subLog', 1.2, top + 0.9, 8, 5.2, FM.sub, F.taskId)], height: 6.8 }));
  c.entry(FM.done, t('Log a job done', 'Noter une tâche faite'), table(T.log), t('Job done', 'Tâche faite'), t('Pick the task, the day and what it cost', 'Choisissez la tâche, le jour et le coût'), [
    combo(F.taskId, t('Task', 'Tâche'), 10, `SELECT [${F.taskId}], [${F.task}] FROM [${T.task}] ORDER BY [${F.task}]`, '0;8000'), fld(F.doneDate, t('Done on', 'Faite le'), 4, { props: shortDate }), fld(F.cost, t('Cost', 'Coût'), 3.6, { props: num }), fld(F.notes, t('Notes', 'Remarques'), 17.6, {})]);
  c.entry(FM.read, t('Enter a meter reading', 'Saisir un relevé de compteur'), table(T.read), t('Meter reading', 'Relevé de compteur'), t('Enter the reading: the consumption since the previous one is computed (needs Enable Content)', 'Saisissez l\'index : la consommation depuis le relevé précédent est calculée (demande Activer le contenu)'), [
    combo(F.meterId, t('Meter', 'Compteur'), 7, `SELECT [${F.meterId}], [${F.meter}] FROM [${T.meter}] ORDER BY [${F.meterId}]`, '0;5500'), fld(F.readDate, t('Date', 'Date'), 4, { props: shortDate }), fld(F.value, t('Reading', 'Index'), 4, { props: { ...dec, AfterUpdate: afterRead } }),
    fld(F.use, t('Consumption', 'Consommation'), 4, { props: { ...dec, Locked: true, TabStop: false } })]);
  const left = { TextAlign: 'right', FormatConditions: cond({ op: 'expression', a: `[${F.left}]<0`, ...c.S.alert }, { op: 'expression', a: `[${F.left}]<=14`, ...c.S.warn }) };
  c.list(FM.list, t('Every task', 'Toutes les tâches'), query(Q.tasks), t('Tasks', 'Tâches'), t('The most urgent first; late in red, within 14 days in amber', 'Les plus urgentes d\'abord ; en retard en rouge, sous 14 jours en ambre'), [
    [t('Task', 'Tâche'), F.task, 6.4, { FontWeight: 'bold' }], [t('Area', 'Domaine'), F.area, 3.8], [t('Every', 'Tous les'), F.every, 1.8, { TextAlign: 'right' }], [t('Last done', 'Dernière fois'), F.last, 2.6, { Format: 'shortDate' }], [t('Next due', 'Échéance'), F.next, 2.6, { Format: 'shortDate' }], [t('Left', 'Reste'), F.leftTxt, 3.6, left]], {});
  c.list(FM.due, t('Due within 30 days', 'À faire sous 30 jours'), query(Q.due), t('Due soon', 'À faire bientôt'), t('Late or due within 30 days; late ones in red', 'En retard ou à faire sous 30 jours ; les retards en rouge'), [
    [t('Due', 'Échéance'), F.next, 2.8, { Format: 'shortDate' }], [t('Left', 'Reste'), F.leftTxt, 3.6, left], [t('Task', 'Tâche'), F.task, 6, { FontWeight: 'bold' }], [t('Area', 'Domaine'), F.area, 4]], {});
  c.list(FM.reads, t('Every meter reading', 'Tous les relevés'), query(Q.use), t('Meter readings', 'Relevés de compteurs'), t('Latest first', 'Le plus récent d\'abord'), [
    [t('Date', 'Date'), F.readDate, 2.8, { Format: 'shortDate' }], [t('Meter', 'Compteur'), F.meter, 3.8, { FontWeight: 'bold' }], [t('Reading', 'Index'), F.value, 3, dec], [t('Consumption', 'Consommation'), F.use, 3, dec], [t('Unit', 'Unité'), F.unit, 2, {}]], {});
  c.page(FM.charts, t('Electricity year on year and water by month', 'Électricité année sur année et eau par mois'), t('Charts', 'Graphiques'), t('Each month of the electricity meter against the same month a year earlier, and the water used month after month', 'Chaque mois du compteur d\'électricité comparé au même mois un an plus tôt, et l\'eau consommée mois après mois'), [
    c.chart('chtElec', 0.6, 0.3, 22.8, 7.4, { type: 'columnClustered', source: query(Q.elec), axis: F.monthNo, values: [F.use], names: [t('kWh', 'kWh')], title: t('Electricity (kWh) by month, one bar per year', 'Électricité (kWh) par mois, une barre par année'), extra: { ChartLegend: F.yearNo, HasLegend: true, ChartSeries: undefined } }),
    c.chart('chtWater', 0.6, 8.0, 22.8, 7.4, { type: 'line', source: query(Q.water), axis: F.readDate, group: 'month', values: [F.use], names: [t('gal', 'm³')], title: t('Water (gal) by month', 'Eau (m³) par mois') })], 15.6);

  // ---- reports ----
  c.report({ name: t('rptTasksByArea', 'rptTâchesParDomaine'), description: t('The recurring tasks by area with their next due date', 'Les tâches récurrentes par domaine avec leur échéance'), source: Q.tasks, title: t('Tasks by area', 'Tâches par domaine'), sub: t('How often, last done and next due', 'Fréquence, dernière fois et échéance'), group: { field: F.area },
    cols: [[t('Task', 'Tâche'), F.task, 7, { FontWeight: 'bold' }], [t('Every (mo.)', 'Tous les (mois)'), F.every, 2.8, { TextAlign: 'right' }], [t('Last done', 'Dernière fois'), F.last, 3, { Format: 'shortDate' }], [t('Next due', 'Échéance'), F.next, 3, { Format: 'shortDate' }]], order: `${F.area}, ${F.next}` });
  c.report({ name: t('rptMeterReadings', 'rptRelevésCompteurs'), description: t('The readings of each meter with the consumption', 'Les relevés de chaque compteur avec la consommation'), source: Q.use, title: t('Meter readings', 'Relevés de compteurs'), sub: t('By meter with total consumption', 'Par compteur avec la consommation totale'), group: { field: F.meter },
    cols: [[t('Date', 'Date'), F.readDate, 3.4, { Format: 'shortDate' }], [t('Reading', 'Index'), F.value, 4, dec], [t('Consumption', 'Consommation'), F.use, 4, { ...dec, sum: true }], [t('Unit', 'Unité'), F.unit, 2.4, {}]], order: `${F.meter}, ${F.readDate}` });

  // ---- dashboard ----
  c.dash({ name: t('frmHome', 'frmAccueil'), appTitle: t('Home upkeep', 'Entretien'), sub: `=DCount("*","${T.task}") & " ${t('tasks · next due', 'tâches · à venir')}"`,
    nav: [[t('Overview', 'Vue d\'ensemble'), run(act('Beep'))], [t('Tasks', 'Tâches'), c.open(FM.list)], [t('Due soon', 'À faire bientôt'), c.open(FM.due)], [t('Task form', 'Fiche tâche'), c.open(FM.task)], [t('Log a job', 'Noter une tâche'), c.open(FM.done)],
      [t('New reading', 'Nouveau relevé'), c.open(FM.read)], [t('Readings', 'Relevés'), c.open(FM.reads)], [t('Charts', 'Graphiques'), c.open(FM.charts)], [t('Tasks report', 'Tâches (état)'), c.openRpt(t('rptTasksByArea', 'rptTâchesParDomaine'))], [t('Meters report', 'Compteurs (état)'), c.openRpt(t('rptMeterReadings', 'rptRelevésCompteurs'))]],
    kpis: [[t('Late tasks', 'Tâches en retard'), `=DCount("*","${Q.over}")`], [t('Due in 30 days', 'À faire sous 30 jours'), `=DCount("*","${Q.due}","${F.left}>=0")`], [t('Upkeep, 12 months', 'Entretien, 12 mois'), money0(`DSum("${F.cost}","${Q.log12}")`)]],
    list: { source: Q.next, name: F.task, qty: F.leftTxt, unit: '', qtyWidth: 170 },
    buttons: [[t('Due soon', 'À faire bientôt'), c.open(FM.due)], [t('New reading', 'Nouveau relevé'), run(act('OpenForm', { FormName: FM.read, DataMode: 'add' }))]] });
  return c.finish({ allowEmpty: [Q.over, Q.due], relationsLayout: { [T.task]: { x: 30, y: 40 }, [T.log]: { x: 310, y: 40 }, [T.meter]: { x: 30, y: 210 }, [T.read]: { x: 310, y: 210 } } });
}
