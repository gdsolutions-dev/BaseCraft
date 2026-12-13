// M13 Health and fitness log (Brut): activities, workouts, weight, measurements, goals. English and French from one structure: t(en, fr).
import { CATEGORIES, rng, dayOffset, auto, text, int, dbl, money, date, memo, table, query, run, act, today, DAY } from '../lib.mjs';
import { fk } from '../data/helpers.mjs';
import { app } from '../data/batch-m2.mjs';

export const meta = {
  id: 'm13', series: 'template', order: 13, style: 'brut', icon: 'HeartPulse',
  category: CATEGORIES.homeFamily,
  title: { en: 'Health and fitness log', fr: 'Suivi santé et sport' },
  description: { en: 'Log your workouts, your weight and your daily measurements, follow weekly totals against your goals and watch the trends on a chart.',
    fr: 'Notez vos séances de sport, votre poids et vos mesures du jour, suivez vos totaux hebdomadaires face à vos objectifs et regardez les tendances sur un graphique.' },
  tags: { en: ['fitness', 'weight', 'workouts', 'health', 'goals'], fr: ['sport', 'poids', 'séances', 'santé', 'objectifs'] },
};

export function build(lang) {
  const A = app(meta, lang), { t, k, h } = A, { fld, combo } = h;
  const T = { act: t('Activities', 'Activités'), wk: t('Workouts', 'Séances'), wt: t('Weight', 'Poids'), ms: t('Measurements', 'Mesures'), goals: t('Goals', 'Objectifs') };
  const F = { aid: t('ActivityID', 'ActiviteID'), aname: t('Activity', 'Activité'), kcal: t('KcalPerMinute', 'KcalParMinute'),
    wid: t('WorkoutID', 'SeanceID'), wdate: t('WorkoutDate', 'DateSeance'), min: t('Minutes', 'Minutes'), dist: t('DistanceMi', 'DistanceKm'), cal: t('Calories', 'Calories'), effort: t('Effort', 'Effort'), notes: t('Notes', 'Remarques'),
    wtid: t('WeightID', 'PoidsID'), wtdate: t('WeighDate', 'DatePesee'), kg: t('Lb', 'Kg'), fat: t('BodyFatPct', 'MasseGrassePct'),
    mid: t('MeasureID', 'MesureID'), mdate: t('MeasureDate', 'DateMesure'), hr: t('RestingHeartRate', 'FrequenceRepos'), sys: t('Systolic', 'Systolique'), dia: t('Diastolic', 'Diastolique'), sleep: t('SleepHours', 'HeuresSommeil'),
    gid: t('GoalID', 'ObjectifID'), metric: t('Metric', 'Mesure'), target: t('Target', 'Cible'), unit: t('Unit', 'Unité'),
    week: t('WeekStart', 'DebutSemaine'), sess: t('Sessions', 'Séances'), label: t('Label', 'Libellé'), tmin: t('TotalMinutes', 'TotalMinutes'), tcal: t('TotalCalories', 'TotalCalories'), tdist: t('TotalMi', 'TotalKm'), avg: t('AverageKg', 'PoidsMoyen'), mon: t('Month', 'Mois') };
  const Q = { wk: t('qryWorkoutLog', 'qryJournalSeances'), recent: t('qryRecentWorkouts', 'qrySeancesRecentes'), weekly: t('qryWeeklyTotals', 'qryTotauxHebdomadaires'), byAct: t('qryTotalsByActivity', 'qryTotauxParActivite'),
    weekKg: t('qryWeeklyWeight', 'qryPoidsHebdomadaire'), last: t('qryLatestWeight', 'qryDernierePesee'), vital: t('qryVitalsLog', 'qryJournalMesures') };
  const G = { start: t('Start', 'Accueil'), entry: t('Data entry', 'Saisie'), lists: t('Lists', 'Listes'), reports: t('Reports and charts', 'États et graphiques'), q: t('Queries', 'Requêtes'), data: t('Data', 'Données') };
  A.order(G.start, G.entry, G.lists, G.reports, G.q, G.data, A.hidden);
  const FORM = { wk: t('frmWorkout', 'frmSeance'), wt: t('frmWeight', 'frmPoids'), ms: t('frmMeasurement', 'frmMesure'), act: t('frmActivity', 'frmActivite'), wl: t('lstWorkouts', 'lstSeances'), wtl: t('lstWeight', 'lstPoids'),
    ml: t('lstMeasurements', 'lstMesures'), goals: t('lstGoals', 'lstObjectifs'), charts: t('frmTrends', 'frmTendances'), sub: t('sfrmActivityWorkouts', 'sfrmSeancesActivite'), home: t('frmFitnessHome', 'frmAccueilSport') };
  const RPT = { week: t('rptWeeklySummary', 'rptSyntheseHebdomadaire'), act: t('rptWorkoutsByActivity', 'rptSeancesParActivite') };

  // --- Data: 26 weeks of a plausible routine ---
  const r = rng(1301), td = today(), base = 182, WF = t(2.2046, 1), DF = t(0.6214, 1);   // EN: lb and miles
  const ACT = [[t('Running', 'Course à pied'), 11], [t('Cycling', 'Vélo'), 8], [t('Swimming', 'Natation'), 9], [t('Strength training', 'Musculation'), 6], [t('Yoga', 'Yoga'), 3.5], [t('Walking', 'Marche'), 4.5], [t('Rowing', 'Aviron'), 9]];
  const acts = ACT.map(([n, c]) => ({ [F.aname]: n, [F.kcal]: c }));
  const workouts = [], weights = [], vitals = [];
  for (let d = -base; d <= 0; d++) {
    const dt = new Date(td + d * DAY), wd = dt.getUTCDay();   // 0 = Sunday
    if ([1, 3, 6].includes(wd) || (wd === 0 && r.chance(0.35)) || r.chance(0.06)) {
      const a = r.rnd(ACT.length), min = [20, 30, 40, 45, 60, 75, 90][r.rnd(7)], km = [0, 1, 5].includes(a) || a === 2 || a === 6 ? Math.round(min * [0.16, 0.42, 0.045, 0, 0, 0.09, 0.13][a] * DF * 10) / 10 : null;
      workouts.push({ [F.aid]: a + 1, [F.wdate]: dayOffset(d), [F.min]: min, [F.dist]: km || null, [F.cal]: Math.round(min * ACT[a][1] * (0.9 + r.rnd(20) / 100)), [F.effort]: r.between(2, 5), [F.notes]: r.chance(0.1) ? t('Felt great.', 'En pleine forme.') : null });
    }
    if (d % 2 === 0 || wd === 1) weights.push({ [F.wtdate]: dayOffset(d), [F.kg]: Math.round((82 - (d + base) * 0.018 + (r.rnd(11) - 5) / 10) * WF * 10) / 10, [F.fat]: Math.round((22 - (d + base) * 0.01 + (r.rnd(7) - 3) / 10) * 10) / 10 });
    if (d % 3 === 0) vitals.push({ [F.mdate]: dayOffset(d), [F.hr]: r.between(54, 66) - Math.floor((d + base) / 60), [F.sys]: r.between(112, 128), [F.dia]: r.between(70, 82), [F.sleep]: Math.round((6 + r.rnd(31) / 10) * 10) / 10 });
  }
  const goals = [{ [F.metric]: t('Minutes per week', 'Minutes par semaine'), [F.target]: 180, [F.unit]: 'min' }, { [F.metric]: t('Sessions per week', 'Séances par semaine'), [F.target]: 3, [F.unit]: '' }, { [F.metric]: t('Target weight', 'Poids cible'), [F.target]: t(168, 76), [F.unit]: t('lb', 'kg') }];

  A.table(G.data, T.act, t('Kinds of exercise with their average burn.', 'Types d\'exercice avec leur dépense moyenne.'), [auto(F.aid), text(F.aname, 40, { required: true, indexed: 'yesNoDuplicates' }), dbl(F.kcal, { validationRule: '>0', validationText: t('Enter a positive number.', 'Saisissez un nombre positif.') })], acts);
  A.table(G.data, T.wk, t('Every workout.', 'Chaque séance.'), [auto(F.wid), fk(F.aid), date(F.wdate, { required: true, indexed: 'yesDuplicates' }), int(F.min, { required: true, validationRule: 'Between 1 And 600', validationText: t('Between 1 and 600 minutes.', 'Entre 1 et 600 minutes.') }), dbl(F.dist), int(F.cal), int(F.effort, { validationRule: 'Between 1 And 5', validationText: t('Effort goes from 1 to 5.', 'L\'effort va de 1 à 5.') }), memo(F.notes)], workouts);
  A.table(G.data, T.wt, t('Weigh-ins.', 'Pesées.'), [auto(F.wtid), date(F.wtdate, { required: true, indexed: 'yesNoDuplicates' }), dbl(F.kg, { required: true }), dbl(F.fat)], weights);
  A.table(G.data, T.ms, t('Resting heart rate, blood pressure and sleep.', 'Fréquence au repos, tension et sommeil.'), [auto(F.mid), date(F.mdate, { required: true, indexed: 'yesNoDuplicates' }), int(F.hr), int(F.sys), int(F.dia), dbl(F.sleep)], vitals);
  A.table(G.data, T.goals, t('Weekly targets and the target weight.', 'Objectifs hebdomadaires et poids cible.'), [auto(F.gid), text(F.metric, 40, { required: true }), dbl(F.target, { required: true }), text(F.unit, 10)], goals);
  A.rel(T.act, F.aid, T.wk, F.aid, 'ActivitiesWorkouts', {});

  /** A goal read from the Goals table (1 minutes per week, 2 sessions per week, 3 target weight). */
  const goal = (id) => `DLookUp("${F.target}","${T.goals}","[${F.gid}]=${id}")`;

  // --- Queries ---
  A.query(G.q, Q.wk, t('Workouts with the activity name.', 'Séances avec le nom de l\'activité.'), `SELECT [${T.wk}].[${F.wid}], [${T.act}].[${F.aid}], [${T.act}].[${F.aname}], [${T.wk}].[${F.wdate}], [${T.wk}].[${F.min}], [${T.wk}].[${F.dist}], [${T.wk}].[${F.cal}], [${T.wk}].[${F.effort}] FROM [${T.wk}] INNER JOIN [${T.act}] ON [${T.wk}].[${F.aid}] = [${T.act}].[${F.aid}]`);
  A.query(G.q, Q.recent, t('The three latest workouts.', 'Les trois dernières séances.'), `SELECT TOP 3 [${F.aname}] & " · " & Format([${F.wdate}], "${t('mm/dd', 'dd/mm')}") AS [${F.label}], [${F.min}] FROM [${Q.wk}] ORDER BY [${F.wdate}] DESC, [${F.wid}] DESC`);
  A.query(G.q, Q.weekly, t('Sessions, minutes, calories and distance per week.', 'Séances, minutes, calories et distance par semaine.'), `SELECT [${F.wdate}] - Weekday([${F.wdate}], 2) + 1 AS [${F.week}], Count(*) AS [${F.sess}], Sum([${F.min}]) AS [${F.tmin}], Sum([${F.cal}]) AS [${F.tcal}], Sum([${F.dist}]) AS [${F.tdist}] FROM [${T.wk}] GROUP BY [${F.wdate}] - Weekday([${F.wdate}], 2) + 1`);
  A.query(G.q, Q.byAct, t('Totals per activity.', 'Totaux par activité.'), `SELECT [${F.aname}], Count(*) AS [${F.sess}], Sum([${F.min}]) AS [${F.tmin}], Sum([${F.cal}]) AS [${F.tcal}] FROM [${Q.wk}] GROUP BY [${F.aname}] ORDER BY Sum([${F.min}]) DESC`);
  A.query(G.q, Q.weekKg, t('Average weight per week, for the trend chart.', 'Poids moyen par semaine, pour le graphique de tendance.'), `SELECT [${F.wtdate}] - Weekday([${F.wtdate}], 2) + 1 AS [${F.week}], Avg([${F.kg}]) AS [${F.avg}] FROM [${T.wt}] GROUP BY [${F.wtdate}] - Weekday([${F.wtdate}], 2) + 1`);
  A.query(G.q, Q.last, t('The latest weigh-in.', 'La dernière pesée.'), `SELECT TOP 1 [${F.kg}] FROM [${T.wt}] ORDER BY [${F.wtdate}] DESC, [${F.wtid}] DESC`);
  A.query(G.q, Q.vital, t('Daily measurements, newest first.', 'Mesures du jour, les plus récentes d\'abord.'), `SELECT [${F.mdate}], [${F.hr}], [${F.sys}], [${F.dia}], [${F.sleep}] FROM [${T.ms}] ORDER BY [${F.mdate}] DESC`);

  // --- Forms ---
  A.subForm(A.hidden, FORM.sub, t('Workouts of an activity (subform).', 'Séances d\'une activité (sous-formulaire).'), table(T.wk), [[t('Date', 'Date'), F.wdate, 3, { Format: 'shortDate' }], [t('Minutes', 'Minutes'), F.min, 2.4, A.right], [t('Mi', 'Km'), F.dist, 2, A.right], [t('Calories', 'Calories'), F.cal, 2.6, A.right], [t('Effort', 'Effort'), F.effort, 2, A.right]]);
  A.card(G.entry, FORM.act, t('One activity with its workouts', 'Une activité avec ses séances'), table(T.act), t('Activity', 'Activité'), t('A kind of exercise and every session of it', 'Un type d\'exercice et toutes ses séances'),
    [fld(F.aname, t('Activity', 'Activité'), 8), fld(F.kcal, t('Calories per minute', 'Calories par minute'), 4.6)], A.withSub(t('WORKOUTS', 'SÉANCES'), FORM.sub, F.aid, 5));
  A.card(G.entry, FORM.wk, t('One workout', 'Une séance'), table(T.wk), t('Workout', 'Séance'), t('Log what you just did', 'Notez ce que vous venez de faire'),
    [combo(F.aid, t('Activity', 'Activité'), 8, `SELECT [${F.aid}], [${F.aname}] FROM [${T.act}] ORDER BY [${F.aname}]`, '0;4800'), fld(F.wdate, t('Date', 'Date'), 4.2, { props: A.date }), fld(F.min, t('Minutes', 'Minutes'), 3.4), fld(F.dist, t('Distance (mi)', 'Distance (km)'), 3.8), fld(F.cal, t('Calories', 'Calories'), 3.4), fld(F.effort, t('Effort (1-5)', 'Effort (1 à 5)'), 3.4), fld(F.notes, t('Notes', 'Remarques'), 14)]);
  A.card(G.entry, FORM.wt, t('One weigh-in', 'Une pesée'), table(T.wt), t('Weight', 'Poids'), t('Weigh yourself, note the number', 'Pesez-vous, notez le chiffre'),
    [fld(F.wtdate, t('Date', 'Date'), 4.2, { props: A.date }), fld(F.kg, t('Weight (lb)', 'Poids (kg)'), 4), fld(F.fat, t('Body fat (%)', 'Masse grasse (%)'), 4)]);
  A.card(G.entry, FORM.ms, t('One day of measurements', 'Les mesures d\'un jour'), table(T.ms), t('Measurements', 'Mesures'), t('Heart rate, blood pressure, sleep', 'Fréquence cardiaque, tension, sommeil'),
    [fld(F.mdate, t('Date', 'Date'), 4.2, { props: A.date }), fld(F.hr, t('Resting heart rate', 'Fréquence au repos'), 4.4), fld(F.sys, t('Systolic', 'Systolique'), 3.4), fld(F.dia, t('Diastolic', 'Diastolique'), 3.4), fld(F.sleep, t('Sleep (hours)', 'Sommeil (heures)'), 4)]);
  A.list(G.lists, FORM.wl, t('Workouts, newest first', 'Séances, les plus récentes d\'abord'), query(Q.wk), t('Workouts', 'Séances'), t('Hard sessions (effort 5) in bold red', 'Séances dures (effort 5) en rouge gras'),
    [[t('Date', 'Date'), F.wdate, 3, { Format: 'shortDate', FontWeight: 'bold' }], [t('Activity', 'Activité'), F.aname, 5], [t('Minutes', 'Minutes'), F.min, 2.6, A.right], [t('Mi', 'Km'), F.dist, 2.2, A.right], [t('Calories', 'Calories'), F.cal, 3, A.right], [t('Effort', 'Effort'), F.effort, 2.4, { ...A.right, FormatConditions: A.fc({ op: 'expression', a: `[${F.effort}] >= 5`, fore: A.red, bold: true }) }]],
    { props: { OrderBy: `${F.wdate} DESC` }, totals: [[t('Total minutes', 'Total minutes'), `=Sum([${F.min}])`, 1.2, 4, A.right]] });
  A.list(G.lists, FORM.wtl, t('Weigh-ins', 'Pesées'), table(T.wt), t('Weight history', 'Historique du poids'), t('Above your target weight in amber', 'Au-dessus de votre poids cible en orange'),
    [[t('Date', 'Date'), F.wtdate, 3.4, { Format: 'shortDate', FontWeight: 'bold' }], [t('Weight (lb)', 'Poids (kg)'), F.kg, 3.4, { ...A.right, FormatConditions: A.fc({ op: 'expression', a: `[${F.kg}] > ${goal(3)}`, fore: A.amber, bold: true }) }], [t('Body fat (%)', 'Masse grasse (%)'), F.fat, 3.8, A.right]], { props: { OrderBy: `${F.wtdate} DESC` } });
  A.list(G.lists, FORM.ml, t('Measurements', 'Mesures'), query(Q.vital), t('Measurements', 'Mesures'), t('Blood pressure above 125 in red', 'Tension au-dessus de 125 en rouge'),
    [[t('Date', 'Date'), F.mdate, 3.4, { Format: 'shortDate', FontWeight: 'bold' }], [t('Heart rate', 'Fréquence'), F.hr, 3, A.right], [t('Systolic', 'Systolique'), F.sys, 3, { ...A.right, FormatConditions: A.fc({ op: 'expression', a: `[${F.sys}] > 125`, fore: A.red, bold: true }) }], [t('Diastolic', 'Diastolique'), F.dia, 3, A.right], [t('Sleep (h)', 'Sommeil (h)'), F.sleep, 3, A.right]], { props: { OrderBy: `${F.mdate} DESC` } });

  A.list(G.lists, FORM.goals, t('Your targets (edit them here)', 'Vos objectifs (modifiables ici)'), table(T.goals), t('Goals', 'Objectifs'), t('The dashboard, the weekly summary and the weight list read these targets', 'Le tableau de bord, la synthèse hebdomadaire et la liste des pesées lisent ces objectifs'),
    [[t('Goal', 'Objectif'), F.metric, 8, { FontWeight: 'bold' }], [t('Target', 'Cible'), F.target, 3.4, A.right], [t('Unit', 'Unité'), F.unit, 3]]);

  // --- Reports and charts ---
  A.reportAdd(G.reports, RPT.week, t('Weekly totals', 'Totaux par semaine'), query(Q.weekly), t('Weekly summary', 'Synthèse hebdomadaire'),
    [[t('Week of', 'Semaine du'), F.week, 3.6, { Format: 'shortDate' }], [t('Sessions', 'Séances'), F.sess, 3, A.right], [t('Minutes', 'Minutes'), F.tmin, 3.6, { ...A.right, FormatConditions: A.fc({ op: 'expression', a: `[${F.tmin}] < ${goal(1)}`, fore: A.red, bold: true }) }], [t('Calories', 'Calories'), F.tcal, 3.6, A.right], [t('Mi', 'Km'), F.tdist, 3, { ...A.right, Format: 'fixed' }]],
    { sum: [1, 2, 3, 4], orderBy: `${F.week} DESC`, grand: t('All weeks', 'Toutes les semaines'), subtitle: t('Weeks under your minutes goal are in red', 'Les semaines sous votre objectif de minutes sont en rouge') });
  A.reportAdd(G.reports, RPT.act, t('Workouts grouped by activity with totals', 'Séances regroupées par activité avec totaux'), query(Q.wk), t('Workouts by activity', 'Séances par activité'),
    [[t('Date', 'Date'), F.wdate, 3.4, { Format: 'shortDate' }], [t('Minutes', 'Minutes'), F.min, 3.4, A.right], [t('Mi', 'Km'), F.dist, 3, A.right], [t('Calories', 'Calories'), F.cal, 3.6, A.right], [t('Effort', 'Effort'), F.effort, 2.6, A.right]],
    { group: F.aname, sum: [1, 3], orderBy: `${F.aname}, ${F.wdate}`, noBold: true, subtitle: t('Every session, with subtotals per activity', 'Chaque séance, avec les sous-totaux par activité') });
  A.chartPage(G.reports, FORM.charts, t('Weight trend, weekly minutes and time per activity', 'Tendance du poids, minutes par semaine et temps par activité'), t('Trends', 'Tendances'), t('Where you are heading', 'Vers où vous allez'), [
    ['chtWeight', { type: 'line', source: query(Q.weekKg), axis: F.week, group: 'day', values: [F.avg], agg: 'avg', title: t('Average weight per week (lb)', 'Poids moyen par semaine (kg)'), h: 8, series: [A.ser(F.avg, t('Lb', 'Kg'), A.colors[0])], extra: { AxisRange: 'manual', AxisMin: t(155, 70), AxisMax: t(200, 90) } }],
    ['chtMinutes', { type: 'columnClustered', source: query(Q.weekly), axis: F.week, group: 'day', values: [F.tmin], title: t('Minutes per week', 'Minutes par semaine'), h: 8, series: [A.ser(F.tmin, t('Minutes', 'Minutes'), A.colors[1])] }],
    ['chtAct', { type: 'barClustered', source: query(Q.byAct), axis: F.aname, group: 'none', values: [F.tmin], title: t('Minutes per activity', 'Minutes par activité'), h: 8, series: [A.ser(F.tmin, t('Minutes', 'Minutes'), A.colors[2])], extra: { ChartSort: 'valueDesc' } }]]);

  // --- Dashboard ---
  const open = (n) => A.openForm(n), rep = A.openReport;
  const wk0 = `[${F.wdate}] >= Date() - Weekday(Date(), 2) + 1`, last = `Format(DLookUp("${F.kg}","${Q.last}"),"0.0")`;
  A.dashboard(G.start, { name: FORM.home, description: t('Home of the fitness log', 'Accueil du suivi sport'), appTitle: meta.title[lang],
    sub: `=DCount("${F.wid}","${T.wk}") & " ${t('workouts logged · latest weigh-in ', 'séances notées · dernière pesée ')}" & ${last} & " ${t('lb', 'kg')}"`,
    nav: [[t('Overview', 'Accueil'), open(FORM.home)], [t('Log a workout', 'Noter une séance'), open(FORM.wk)], [t('Log weight', 'Noter le poids'), open(FORM.wt)], [t('Measurements', 'Mesures'), open(FORM.ms)], [t('Workouts', 'Séances'), open(FORM.wl)], [t('Weight', 'Poids'), open(FORM.wtl)],
      [t('Weekly summary', 'Synthèse hebdo'), rep(RPT.week)], [t('By activity', 'Par activité'), rep(RPT.act)], [t('Trends', 'Tendances'), open(FORM.charts)]],
    kpis: [[t('Sessions / goal', 'Séances / objectif'), `=DCount("${F.wid}","${T.wk}","${wk0}") & " / " & ${goal(2)}`], [t('Minutes / goal', 'Minutes / objectif'), `=Nz(DSum("${F.min}","${T.wk}","${wk0}"),0) & " / " & ${goal(1)}`],
      [t('Weight (lb)', 'Poids (kg)'), `=${last}`]],
    list: { source: Q.recent, name: F.label, qty: F.min, unit: t('min', 'min'), qtyWidth: 64 },
    buttons: [[t('+ Log a workout', '+ Noter une séance'), open(FORM.wk)], [t('Trends', 'Tendances'), open(FORM.charts)]], close: [t('Close', 'Fermer'), run(act('CloseDatabase'))] });
  return A.result();
}
