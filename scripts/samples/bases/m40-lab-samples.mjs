// M40 Lab samples and results (Console). English and French from one structure: t(en, fr) picks the text.
// Samples of four types with a panel of tests each, results checked against limits, due dates and overdue alerts; Python validates a sample when its panel is complete.
import { CATEGORIES } from "../lib.mjs";
import { toolbox, todayIso, J, run, act, table, query, auto, text, int, dbl, date, yes, fk, lk, addDays } from '../data/batch-m4.mjs';

export const meta = {
  id: 'm40', series: 'template', order: 40, style: 'console', icon: 'FlaskConical',
  category: CATEGORIES.field,
  title: { en: 'Lab samples and results', fr: 'Échantillons et résultats de laboratoire' },
  description: { en: 'A testing laboratory: samples received from clients, the panel of tests of each sample type, results checked against their limits, due dates with overdue alerts, and a Python button that validates a sample once its panel is complete.',
    fr: 'Un laboratoire d\'analyses : échantillons reçus de clients, panel d\'essais de chaque type, résultats contrôlés par rapport à leurs limites, échéances avec alertes de retard, et un bouton Python qui valide un échantillon quand son panel est complet.' },
  tags: { en: ['laboratory', 'samples', 'results', 'limits', 'quality', 'turnaround'], fr: ['laboratoire', 'échantillons', 'résultats', 'limites', 'qualité', 'délais'] },
};

export function build(lang) {
  const x = toolbox(lang, meta.style, 4001);
  const { t, r, k, N, tb, q, dq, rows, fc, bad, warn, good, open, rg, entry, lst, sublist, subctl, kick, page, chart, ser, colors, fld, combo, shortDate, rels } = x;
  const T = N({ cl: ['Clients', 'Clients'], an: ['Analysts', 'Analystes'], te: ['Tests', 'Essais'], sa: ['Samples', 'Échantillons'], re: ['Results', 'Résultats'] });
  const F = N({ clId: ['ClientID', 'ClientID'], clName: ['ClientName', 'NomClient'], email: ['Email', 'Courriel'], anId: ['AnalystID', 'AnalysteID'], anName: ['AnalystName', 'NomAnalyste'], teId: ['TestID', 'EssaiID'], teName: ['TestName', 'NomEssai'], type: ['SampleType', 'TypeÉchantillon'], unit: ['Unit', 'Unité'], lo: ['MinLimit', 'LimiteMini'], hi: ['MaxLimit', 'LimiteMaxi'], tat: ['TurnaroundDays', 'DélaiJours'],
    saId: ['SampleID', 'ÉchantillonID'], code: ['SampleCode', 'CodeÉchantillon'], rec: ['ReceivedOn', 'ReçuLe'], due: ['DueOn', 'ÉchéanceLe'], status: ['Status', 'Statut'], valOn: ['ValidatedOn', 'ValidéLe'], reId: ['ResultID', 'RésultatID'], on: ['AnalyzedOn', 'AnalyséLe'], value: ['Value', 'Valeur'], ok: ['Validated', 'Validé'],
    cmp: ['Compliance', 'Conformité'], flag: ['NonCompliant', 'NonConforme'], exp: ['ExpectedTests', 'EssaisPrévus'], ent: ['EnteredResults', 'RésultatsSaisis'], miss: ['MissingTests', 'EssaisManquants'], nBad: ['OutOfLimits', 'HorsLimites'], late: ['Late', 'EnRetard'], dueTxt: ['DueText', 'ÉchéanceTexte'], label: ['SampleLabel', 'LibelléÉchantillon'], days: ['TurnaroundActual', 'DélaiRéel'], n: ['Samples', 'NbÉchantillons'], month: ['Month', 'Mois'], limits: ['Limits', 'Limites'] });
  const TY = [t('Water', 'Eau'), t('Soil', 'Sol'), t('Food', 'Aliment'), t('Air filter', 'Filtre à air')];
  const ST = { rec: t('Received', 'Reçu'), run: t('In analysis', 'En analyse'), val: t('Validated', 'Validé'), rep: t('Reported', 'Rendu') };
  const CP = { ok: t('Compliant', 'Conforme'), bad: t('Non-compliant', 'Non conforme') };
  const q2 = (s) => s.replace(/'/g, "''");
  const c = (a, b) => `[${a}].[${b}]`;

  // --- Data ---
  const base0 = todayIso();
  // [en, fr, type, unit, min, max, mean, decimals]
  const tests = [[t('pH', 'pH'), 0, 'pH', 6.5, 9.5, 7.6, 1], [t('Nitrate', 'Nitrates'), 0, 'mg/L', 0, 50, 14, 1], [t('Lead', 'Plomb'), 0, 'µg/L', 0, 10, 2.5, 1], [t('Turbidity', 'Turbidité'), 0, 'NTU', 0, 4, 1.1, 1], [t('E. coli', 'E. coli'), 0, t('CFU/100 mL', 'UFC/100 mL'), 0, 0, 0, 0],
    [t('pH', 'pH'), 1, 'pH', 5.5, 8.5, 6.8, 1], [t('Organic matter', 'Matière organique'), 1, '%', 2, 15, 5, 1], [t('Cadmium', 'Cadmium'), 1, 'mg/kg', 0, 1.5, 0.4, 2], [t('Lead', 'Plomb'), 1, 'mg/kg', 0, 100, 30, 1],
    [t('Moisture', 'Humidité'), 2, '%', 0, 14, 10, 1], [t('Salt', 'Sel'), 2, 'g/100 g', 0, 2.5, 1.2, 2], [t('Aflatoxin B1 (direct consumption)', 'Aflatoxine B1 (consommation directe)'), 2, 'µg/kg', 0, 2, 0.6, 1], [t('Total plate count', 'Flore totale'), 2, t('CFU/g', 'UFC/g'), 0, 100000, 20000, 0],
    [t('PM2.5', 'PM2,5'), 3, 'µg/m³', 0, 25, 11, 1], [t('PM10', 'PM10'), 3, 'µg/m³', 0, 50, 22, 1], [t('Lead in air', 'Plomb dans l\'air'), 3, 'ng/m³', 0, 500, 80, 0]];
  const tat = [5, 10, 7, 4];
  const clients = Array.from({ length: 14 }, (_, i) => { const nm = x.company(i + 3); return { [F.clName]: nm, [F.email]: x.email('lab', nm.split(' ')[0].toLowerCase().replace(/[^a-z]/g, ''), 'client.example') }; });
  const analysts = Array.from({ length: 5 }, (_, i) => { const p = x.person(i + 61); return { [F.anName]: `${p.first} ${p.last}` }; });
  const samples = [], results = [];
  const n = 300;
  for (let i = 0; i < n; i++) {
    const ty = r.rnd(4), rec = -270 + Math.round(i * 267 / n) + r.rnd(2), due = rec + tat[ty];
    const age = -rec;
    let status = age > due * 0 + 22 ? (r.chance(0.55) ? ST.rep : ST.val) : age > 8 ? (r.chance(0.6) ? ST.val : ST.run) : r.chance(0.5) ? ST.run : ST.rec;
    if (age >= 12 && age <= 40 && i % 29 === 0) status = ST.run;   // late ones
    const code = `LAB-${String(i + 1).padStart(4, '0')}`, panel = tests.map((tt, ti) => [tt, ti + 1]).filter(([tt]) => tt[1] === ty);
    const closed = status === ST.val || status === ST.rep;
    const valDays = closed ? Math.max(1, tat[ty] + r.rnd(5) - 2) : 0;
    samples.push({ code, cl: 1 + r.rnd(14), ty, rec: addDays(base0, rec), due: addDays(base0, due), status, val: closed ? addDays(base0, Math.min(-1, rec + valDays)) : null });
    const take = status === ST.rec ? 0 : closed ? panel.length : Math.max(1, Math.round(panel.length * 0.6));
    panel.slice(0, take).forEach(([tt, ti]) => {
      const [, , , lo, hi, mean, dec] = tt; const spread = (hi - lo) / 6 || 0.5;
      let v = tt[1] === 0 && tt[2] !== undefined && tt[0] === t('E. coli', 'E. coli') ? (r.chance(0.07) ? 1 + r.rnd(12) : 0) : mean + (r.rand() - 0.5) * 2 * spread * 0.7;
      if (hi > 0 && tt[0] !== t('E. coli', 'E. coli') && r.chance(0.045)) v = hi * (1.06 + r.rand() * 0.3);
      v = Math.max(0, Math.round(v * 10 ** dec) / 10 ** dec);
      results.push({ sa: i + 1, te: ti, an: 1 + r.rnd(5), on: addDays(base0, Math.min(-1, rec + 1 + r.rnd(Math.max(2, tat[ty])))), value: v, ok: closed });
    });
  }
  tb(T.cl, t('The laboratory\'s clients.', 'Les clients du laboratoire.'), [auto(F.clId), text(F.clName, 80, { required: true }), text(F.email, 80)]);
  tb(T.an, t('The people who run the tests.', 'Les personnes qui réalisent les essais.'), [auto(F.anId), text(F.anName, 60, { required: true })]);
  tb(T.te, t('The tests of each sample type, with their limits. A sample type\'s tests are its panel.', 'Les essais de chaque type d\'échantillon, avec leurs limites. Les essais d\'un type forment son panel.'), [auto(F.teId), text(F.teName, 40, { required: true }), text(F.type, 20, { required: true, lookup: { kind: 'values', values: TY, limitToList: true } }), text(F.unit, 16, { required: true }), dbl(F.lo, { required: true, defaultValue: '0' }), dbl(F.hi, { required: true })]);
  tb(T.sa, t('A sample received from a client.', 'Un échantillon reçu d\'un client.'), [auto(F.saId), text(F.code, 12, { required: true, indexed: 'yesNoDuplicates' }), fk(F.clId, { lookup: lk(`SELECT ${F.clId}, ${F.clName} FROM ${T.cl} ORDER BY ${F.clName}`, [0, 4200]) }), text(F.type, 20, { required: true, lookup: { kind: 'values', values: TY, limitToList: true } }),
    date(F.rec, { required: true, defaultValue: 'Date()', indexed: 'yesDuplicates', validationRule: '<=Date()', validationText: t('A sample cannot be received in the future.', 'Un échantillon ne peut pas être reçu dans le futur.') }), date(F.due, { required: true }),
    text(F.status, 20, { required: true, defaultValue: `"${ST.rec}"`, lookup: { kind: 'values', values: Object.values(ST), limitToList: true } }), date(F.valOn)]);
  tb(T.re, t('One result of one test on one sample.', 'Un résultat d\'un essai sur un échantillon.'), [auto(F.reId), fk(F.saId), fk(F.teId, { lookup: lk(`SELECT ${F.teId}, ${F.teName} & ' (' & ${F.type} & ')' FROM ${T.te} ORDER BY ${F.type}, ${F.teName}`, [0, 4600]) }), fk(F.anId, { lookup: lk(`SELECT ${F.anId}, ${F.anName} FROM ${T.an} ORDER BY ${F.anName}`, [0, 3400]) }),
    date(F.on, { required: true, defaultValue: 'Date()', validationRule: '<=Date()', validationText: t('A result cannot be dated in the future.', 'Un résultat ne peut pas être daté dans le futur.') }), dbl(F.value, { required: true, validationRule: '>=0', validationText: t('A measured value cannot be negative.', 'Une valeur mesurée ne peut pas être négative.') }), yes(F.ok)]);
  rows[T.cl] = clients; rows[T.an] = analysts;
  rows[T.te] = tests.map(([n2, ty, u, lo, hi]) => ({ [F.teName]: n2, [F.type]: TY[ty], [F.unit]: u, [F.lo]: lo, [F.hi]: hi }));
  rows[T.sa] = samples.map((s) => ({ [F.code]: s.code, [F.clId]: s.cl, [F.type]: TY[s.ty], [F.rec]: s.rec, [F.due]: s.due, [F.status]: s.status, [F.valOn]: s.val }));
  rows[T.re] = results.map((v) => ({ [F.saId]: v.sa, [F.teId]: v.te, [F.anId]: v.an, [F.on]: v.on, [F.value]: v.value, [F.ok]: v.ok }));
  rels(T.cl, F.clId, T.sa, F.clId); rels(T.sa, F.saId, T.re, F.saId); rels(T.te, F.teId, T.re, F.teId); rels(T.an, F.anId, T.re, F.anId);

  // --- Queries ---
  const Q = { det: t('qryResultDetail', 'qryDétailRésultats'), exp: t('qryExpectedTests', 'qryEssaisPrévus'), ent: t('qryEnteredResults', 'qryRésultatsSaisis'), sam: t('qrySampleStatus', 'qryÉtatÉchantillons'), open: t('qryOpenSamples', 'qryÉchantillonsOuverts'), bad: t('qryNonCompliant', 'qryNonConformes'),
    tat: t('qryTurnaround', 'qryDélais'), month: t('qrySamplesByMonth', 'qryÉchantillonsParMois'), badTest: t('qryLimitsByTest', 'qryLimitesParEssai'), matrix: t('qrySamplesByTypeStatus', 'qryÉchantillonsTypeStatut') };
  const dueSql = `IIf([${F.due}] >= Date(), IIf([${F.due}] = Date(), '${q2(t('due today', 'à rendre aujourd\'hui'))}', '${q2(t('in ', 'dans '))}' & ([${F.due}] - Date()) & IIf([${F.due}] - Date() = 1, '${q2(t(' day', ' jour'))}', '${q2(t(' days', ' jours'))}')), IIf(Date() - [${F.due}] = 1, '${q2(t('1 day overdue', 'en retard de 1 jour'))}', ${t(`(Date() - [${F.due}]) & ' days overdue'`, `'en retard de ' & (Date() - [${F.due}]) & ' jours'`)}))`;
  q(Q.det, t('Every result with its sample, client, test, limits and compliance.', 'Chaque résultat avec son échantillon, son client, son essai, ses limites et sa conformité.'),
    `SELECT ${c(T.re, F.reId)}, ${c(T.re, F.saId)}, ${c(T.sa, F.code)}, ${c(T.cl, F.clName)}, ${c(T.sa, F.type)}, ${c(T.te, F.teName)}, ${c(T.te, F.unit)}, ${c(T.te, F.lo)}, ${c(T.te, F.hi)}, ${c(T.re, F.value)}, ${c(T.re, F.on)}, ${c(T.an, F.anName)}, ${c(T.re, F.ok)}, IIf(${c(T.re, F.value)} < ${c(T.te, F.lo)} Or ${c(T.re, F.value)} > ${c(T.te, F.hi)}, 1, 0) AS [${F.flag}], IIf(${c(T.re, F.value)} < ${c(T.te, F.lo)} Or ${c(T.re, F.value)} > ${c(T.te, F.hi)}, '${q2(CP.bad)}', '${q2(CP.ok)}') AS [${F.cmp}], ${c(T.te, F.lo)} & ' - ' & ${c(T.te, F.hi)} AS [${F.limits}] FROM (((([${T.re}] INNER JOIN [${T.sa}] ON ${c(T.re, F.saId)} = ${c(T.sa, F.saId)}) INNER JOIN [${T.cl}] ON ${c(T.sa, F.clId)} = ${c(T.cl, F.clId)}) INNER JOIN [${T.te}] ON ${c(T.re, F.teId)} = ${c(T.te, F.teId)}) INNER JOIN [${T.an}] ON ${c(T.re, F.anId)} = ${c(T.an, F.anId)})`);
  q(Q.exp, t('Tests expected for each sample: the panel of its type (totals query).', 'Essais attendus pour chaque échantillon : le panel de son type (requête d\'analyse).'), `SELECT ${c(T.sa, F.saId)}, Count(*) AS [${F.exp}] FROM [${T.sa}] INNER JOIN [${T.te}] ON ${c(T.sa, F.type)} = ${c(T.te, F.type)} GROUP BY ${c(T.sa, F.saId)}`);
  q(Q.ent, t('Results entered and out of limits for each sample (totals query).', 'Résultats saisis et hors limites pour chaque échantillon (requête d\'analyse).'), `SELECT [${F.saId}], Count(*) AS [${F.ent}], Sum([${F.flag}]) AS [${F.nBad}] FROM [${Q.det}] GROUP BY [${F.saId}]`);
  q(Q.sam, t('Samples with the tests expected, entered and missing, and the due date.', 'Échantillons avec les essais prévus, saisis et manquants, et l\'échéance.'),
    `SELECT ${c(T.sa, F.saId)}, ${c(T.sa, F.clId)}, ${c(T.sa, F.code)}, ${c(T.cl, F.clName)}, ${c(T.sa, F.type)}, ${c(T.sa, F.rec)}, ${c(T.sa, F.due)}, ${c(T.sa, F.status)}, ${c(T.sa, F.valOn)}, Nz([${F.exp}], 0) AS [${F.exp}], Nz([${F.ent}], 0) AS [${F.ent}], Nz([${F.exp}], 0) - Nz([${F.ent}], 0) AS [${F.miss}], Nz([${F.nBad}], 0) AS [${F.nBad}] FROM ((([${T.sa}] INNER JOIN [${T.cl}] ON ${c(T.sa, F.clId)} = ${c(T.cl, F.clId)}) LEFT JOIN [${Q.exp}] ON ${c(T.sa, F.saId)} = [${Q.exp}].[${F.saId}]) LEFT JOIN [${Q.ent}] ON ${c(T.sa, F.saId)} = [${Q.ent}].[${F.saId}])`);
  q(Q.open, t('Samples not validated yet, with the due text and the late flag.', 'Échantillons pas encore validés, avec le texte d\'échéance et l\'indicateur de retard.'),
    `SELECT [${F.saId}], [${F.code}], [${F.code}] & ' - ' & [${F.type}] AS [${F.label}], [${F.clName}], [${F.type}], [${F.rec}], [${F.due}], [${F.status}], [${F.miss}], IIf([${F.due}] < Date(), 1, 0) AS [${F.late}], ${dueSql} AS [${F.dueTxt}] FROM [${Q.sam}] WHERE [${F.status}] = '${q2(ST.rec)}' Or [${F.status}] = '${q2(ST.run)}'`);
  q(Q.bad, t('Results outside their limits in the last 90 days.', 'Résultats hors de leurs limites ces 90 derniers jours.'), `SELECT [${F.reId}], [${F.saId}], [${F.code}], [${F.clName}], [${F.teName}], [${F.unit}], [${F.value}], [${F.lo}], [${F.hi}], [${F.on}] FROM [${Q.det}] WHERE [${F.flag}] = 1 AND [${F.on}] >= Date() - 90`);
  q(Q.tat, t('Average days from reception to validation, by sample type.', 'Délai moyen de la réception à la validation, par type d\'échantillon.'), `SELECT [${F.type}], Count(*) AS [${F.n}], Round(Avg([${F.valOn}] - [${F.rec}]), 1) AS [${F.days}] FROM [${Q.sam}] WHERE [${F.valOn}] Is Not Null GROUP BY [${F.type}]`);
  q(Q.month, t('Samples received per month (source of the chart).', 'Échantillons reçus par mois (source du graphique).'), `SELECT Format([${F.rec}], "yyyy-mm") AS [${F.month}], Count(*) AS [${F.n}] FROM [${Q.sam}] GROUP BY Format([${F.rec}], "yyyy-mm")`);
  q(Q.badTest, t('Results out of limits by test (source of the chart).', 'Résultats hors limites par essai (source du graphique).'), `SELECT [${F.teName}], Count(*) AS [${F.nBad}] FROM [${Q.det}] WHERE [${F.flag}] = 1 GROUP BY [${F.teName}]`);
  dq(Q.matrix, t('Samples by type (rows) and status (columns): a crosstab.', 'Échantillons par type (lignes) et statut (colonnes) : une analyse croisée.'), `TRANSFORM Count(*) AS [${F.n}] SELECT [${F.type}] FROM [${Q.sam}] GROUP BY [${F.type}] PIVOT [${F.status}]`);

  // --- Python: validate a sample ---
  const MOD = t('SampleValidation', 'ValidationÉchantillon');
  const pre = [{ op: 'module.create', name: MOD, description: t('Validates the sample shown once every test of its panel has a result.', 'Valide l\'échantillon affiché quand chaque essai de son panel a un résultat.'),
    code: `${J(t('The Validate button of the sample form.', 'Le bouton Valider du formulaire échantillon.'))}
import basecraft


def validate_sample():
    ${J(t('Lists the tests of the sample type that have no result. If none is missing, marks the results and the sample as validated, today.', 'Liste les essais du type d\'échantillon qui n\'ont pas de résultat. S\'il n\'en manque aucun, marque les résultats et l\'échantillon comme validés, aujourd\'hui.'))}
    sid = me["txtSampleID"].value
    info = list(db.open_recordset(${J(`SELECT [${F.type}], [${F.status}] FROM [${Q.sam}] WHERE [${F.saId}] = `)} + str(sid)))
    if not info:
        return
    if info[0][${J(F.status)}] in (${J(ST.val)}, ${J(ST.rep)}):
        msgbox(${J(t('This sample is already validated.', 'Cet échantillon est déjà validé.'))}, title=${J(meta.title[lang])})
        return
    done = {row[${J(F.teId)}] for row in db.open_recordset(${J(`SELECT [${F.teId}] FROM [${T.re}] WHERE [${F.saId}] = `)} + str(sid))}
    panel = list(db.open_recordset(${J(`SELECT [${F.teId}], [${F.teName}] FROM [${T.te}] WHERE [${F.type}] = '`)} + info[0][${J(F.type)}].replace("'", "''") + "'"))
    missing = [row[${J(F.teName)}] for row in panel if row[${J(F.teId)}] not in done]
    if missing:
        msgbox(${J(t('Results are missing for: ', 'Il manque des résultats pour : '))} + ", ".join(missing), icon="warning", title=${J(meta.title[lang])})
        return
    try:
        with transaction():
            db.execute(${J(`UPDATE [${T.re}] SET [${F.ok}] = True WHERE [${F.saId}] = `)} + str(sid))
            db.execute(${J(`UPDATE [${T.sa}] SET [${F.status}] = '${q2(ST.val)}', [${F.valOn}] = Date() WHERE [${F.saId}] = `)} + str(sid))
    except basecraft.BaseCraftError as e:
        msgbox(${J(t('The sample could not be validated: ', 'L\'échantillon n\'a pas pu être validé : '))} + e.description, icon="critical", title=${J(meta.title[lang])})
        return
    me.requery()
    bad = list(db.open_recordset(${J(`SELECT [${F.reId}] FROM [${Q.det}] WHERE [${F.flag}] = 1 AND [${F.saId}] = `)} + str(sid)))
    msgbox(${J(t('Sample validated. Results out of limits: ', 'Échantillon validé. Résultats hors limites : '))} + str(len(bad)), title=${J(meta.title[lang])})
` }];

  // --- Names ---
  const FRM = { dash: t('frmDashboard', 'frmTableauDeBord'), sa: t('frmSample', 'frmÉchantillon'), re: t('frmResult', 'frmRésultat'), cl: t('frmClient', 'frmClient'), openList: t('frmOpenSamples', 'frmÉchantillonsOuverts'), badList: t('frmNonCompliant', 'frmNonConformes'), tatList: t('frmTurnaround', 'frmDélais'), chart: t('frmLabCharts', 'frmGraphiquesLabo'),
    subRe: t('sfrSampleResults', 'sfrRésultatsÉchantillon'), subCl: t('sfrClientSamples', 'sfrÉchantillonsClient') };
  const RPT = { rep: t('rptTestReport', 'rptRapportEssais'), cl: t('rptClientActivity', 'rptActivitéClients') };
  const num = { TextAlign: 'right' }, dec = { Format: 'Standard', TextAlign: 'right' };
  const stFmt = (src) => ({ FormatConditions: fc(good(`[${src}]='${q2(ST.val)}' Or [${src}]='${q2(ST.rep)}'`, { bold: false }), warn(`[${src}]='${q2(ST.run)}'`, { bold: false })) });
  const cmpFmt = (src) => ({ FormatConditions: fc(bad(`[${src}]='${q2(CP.bad)}'`)) });

  // --- Forms ---
  sublist(FRM.subRe, t('Results of a sample (subform)', 'Résultats d\'un échantillon (sous-formulaire)'), query(Q.det), [[t('Test', 'Essai'), F.teName, 3.6], [t('Value', 'Valeur'), F.value, 2.2, { ...dec, FormatConditions: fc(bad(`[${F.flag}]=1`)) }], [t('Unit', 'Unité'), F.unit, 2.2], [t('Limits', 'Limites'), F.limits, 2.8], [t('Check', 'Contrôle'), F.cmp, 2.6, cmpFmt(F.cmp)]]);
  sublist(FRM.subCl, t('Samples of a client (subform)', 'Échantillons d\'un client (sous-formulaire)'), query(Q.sam), [[t('Code', 'Code'), F.code, 2.6], [t('Type', 'Type'), F.type, 2.6], [t('Received', 'Reçu'), F.rec, 2.6, { Format: 'shortDate' }], [t('Status', 'Statut'), F.status, 2.8, stFmt(F.status)], [t('Out of limits', 'Hors limites'), F.nBad, 2.4, { ...num, FormatConditions: fc(bad(`[${F.nBad}]>0`, { bold: false })) }]]);
  entry(FRM.sa, t('Sample with its results', 'Échantillon avec ses résultats'), table(T.sa), t('Sample', 'Échantillon'), t('Enter each test of the panel in the list; Validate checks that none is missing', 'Saisissez chaque essai du panel dans la liste ; Valider vérifie qu\'aucun ne manque'),
    [fld(F.saId, t('No.', 'N°'), 1.8, { name: 'txtSampleID', props: { Locked: true, TabStop: false } }), fld(F.code, t('Code', 'Code'), 2.8), combo(F.clId, t('Client', 'Client'), 5.4, `SELECT ${F.clId}, ${F.clName} FROM ${T.cl} ORDER BY ${F.clName}`),
      fld(F.type, t('Type', 'Type'), 3.8, { kind: 'comboBox', props: { RowSourceType: 'valueList', RowSource: TY.join(';'), ColumnCount: 1, BoundColumn: 1, LimitToList: true } }), fld(F.rec, t('Received', 'Reçu le'), 3.2, { props: shortDate }), fld(F.due, t('Due', 'Échéance'), 3.2, { props: shortDate }),
      fld(F.status, t('Status', 'Statut'), 3, { kind: 'comboBox', props: { RowSourceType: 'valueList', RowSource: Object.values(ST).join(';'), ColumnCount: 1, BoundColumn: 1, LimitToList: true } })],
    (y) => ({ height: 5.8, controls: [kick('lblResults', y + 0.1, t('RESULTS', 'RÉSULTATS')), subctl('subResults', 1.2, y + 0.8, 14.8, 4.4, FRM.subRe, F.saId), k.button('btnValidate', 16.6, y + 0.85, 4.2, t('Validate the sample', 'Valider l\'échantillon'), '=validate_sample()')] }));
  entry(FRM.re, t('Enter a result', 'Saisir un résultat'), table(T.re), t('Result', 'Résultat'), t('One test on one sample; red in the lists when outside the limits', 'Un essai sur un échantillon ; en rouge dans les listes hors des limites'),
    [combo(F.saId, t('Sample', 'Échantillon'), 6, `SELECT ${F.saId}, ${F.code} & ' - ' & ${F.clName} FROM ${Q.sam} WHERE ${F.status} <> '${q2(ST.val)}' AND ${F.status} <> '${q2(ST.rep)}' ORDER BY ${F.rec} DESC`), combo(F.teId, t('Test', 'Essai'), 6, `SELECT ${F.teId}, ${F.teName} & ' (' & ${F.type} & ')' FROM ${T.te} ORDER BY ${F.type}, ${F.teName}`), combo(F.anId, t('Analyst', 'Analyste'), 5, `SELECT ${F.anId}, ${F.anName} FROM ${T.an} ORDER BY ${F.anName}`),
      fld(F.on, t('Date', 'Date'), 3.4, { props: shortDate }), fld(F.value, t('Value', 'Valeur'), 3, { props: dec })]);
  entry(FRM.cl, t('Client file with its samples', 'Fiche client avec ses échantillons'), table(T.cl), t('Client', 'Client'), t('Contact and every sample sent', 'Contact et tous les échantillons envoyés'),
    [fld(F.clId, t('No.', 'N°'), 2, { name: 'txtClientID', props: { Locked: true, TabStop: false } }), fld(F.clName, t('Name', 'Nom'), 8), fld(F.email, t('Email', 'Courriel'), 7)],
    (y) => ({ height: 5.8, controls: [kick('lblSamples', y + 0.1, t('SAMPLES', 'ÉCHANTILLONS')), subctl('subSamples', 1.2, y + 0.8, 14.4, 4.4, FRM.subCl, F.clId)] }));
  lst(FRM.openList, t('Samples waiting for validation; the oldest due dates first, late ones in red', 'Échantillons à valider ; échéances les plus anciennes d\'abord, retards en rouge'), query(Q.open), t('Open samples', 'Échantillons ouverts'), t('Late when the due date has passed', 'En retard quand l\'échéance est passée'),
    [[t('Code', 'Code'), F.code, 2.4], [t('Client', 'Client'), F.clName, 4.4], [t('Type', 'Type'), F.type, 2.4], [t('Received', 'Reçu'), F.rec, 2.4, { Format: 'shortDate' }], [t('Status', 'Statut'), F.status, 2.6, stFmt(F.status)], [t('Missing', 'Manquants'), F.miss, 2, num], [t('Due', 'Échéance'), F.dueTxt, 4, { FormatConditions: fc(bad(`[${F.late}]=1`)) }]],
    { totals: [[t('Open', 'Ouverts'), `=DCount("*","${Q.open}")`, 0.8, 3, {}]], props: { OrderBy: `${F.due}` } });
  lst(FRM.badList, t('Results outside their limits, last 90 days', 'Résultats hors de leurs limites, 90 derniers jours'), query(Q.bad), t('Non-compliant', 'Non conformes'), t('Value against the limits of the test', 'Valeur face aux limites de l\'essai'),
    [[t('Date', 'Date'), F.on, 2.4, { Format: 'shortDate' }], [t('Sample', 'Échantillon'), F.code, 2.4], [t('Client', 'Client'), F.clName, 4.2], [t('Test', 'Essai'), F.teName, 3.4], [t('Value', 'Valeur'), F.value, 2.2, { ...dec, FormatConditions: fc(bad(`[${F.reId}]>0`)) }], [t('Unit', 'Unité'), F.unit, 2], [t('Min', 'Mini'), F.lo, 1.8, dec], [t('Max', 'Maxi'), F.hi, 1.8, dec]],
    { totals: [[t('Results', 'Résultats'), `=DCount("*","${Q.bad}")`, 0.8, 3, {}]], props: { OrderBy: `${F.on} DESC` } });
  lst(FRM.tatList, t('Average turnaround of validated samples, by type', 'Délai moyen des échantillons validés, par type'), query(Q.tat), t('Turnaround', 'Délais'), t('Days from reception to validation', 'Jours entre la réception et la validation'),
    [[t('Type', 'Type'), F.type, 4], [t('Samples', 'Échantillons'), F.n, 3, num], [t('Average days', 'Jours moyens'), F.days, 3.4, { Format: 'Fixed', TextAlign: 'right' }]], { props: { OrderBy: F.type } });
  const cw = (W2) => (W2 - 2 * x.g - 0.4) / 2;
  page(FRM.chart, t('Samples per month and results out of limits per test', 'Échantillons par mois et résultats hors limites par essai'), t('Lab charts', 'Graphiques du labo'), t('The workload, and where the limits are crossed', 'La charge de travail, et où les limites sont franchies'), [
    chart('chtMonth', x.g, 0.3, cw(x.W), 8.6, { type: 'barClustered', source: query(Q.month), axis: F.month, values: [F.n], title: t('Samples received per month', 'Échantillons reçus par mois'), sort: 'nameAsc', series: [ser(F.n, t('Samples', 'Échantillons'), colors[0])] }),
    chart('chtBad', x.g + cw(x.W) + 0.4, 0.3, cw(x.W), 8.6, { type: 'barClustered', source: query(Q.badTest), axis: F.teName, values: [F.nBad], title: t('Results out of limits per test', 'Résultats hors limites par essai'), sort: 'valueDesc', series: [ser(F.nBad, t('Out of limits', 'Hors limites'), colors[1])] })], 9.4);

  // --- Reports ---
  const reports = [
    rg({ name: RPT.rep, desc: t('Test report: results by sample', 'Rapport d\'essais : résultats par échantillon'), source: query(Q.det), title: t('Test report', 'Rapport d\'essais'), sub: t('Each result with its limits and compliance', 'Chaque résultat avec ses limites et sa conformité'),
      group: { field: F.code, newPage: true, label: t(`="Sample " & [${F.code}] & " · " & [${F.clName}] & " · " & [${F.type}]`, `="Échantillon " & [${F.code}] & " · " & [${F.clName}] & " · " & [${F.type}]`) }, orderBy: `${F.code}, ${F.teName}`, grandLabel: t('All samples', 'Tous les échantillons'), cols: [{ cap: t('Test', 'Essai'), src: F.teName, w: 4.6 }, { cap: t('Value', 'Valeur'), src: F.value, w: 2.4, align: 'right', fmt: 'Standard' }, { cap: t('Unit', 'Unité'), src: F.unit, w: 2.6 }, { cap: t('Limits', 'Limites'), src: F.limits, w: 3, align: 'right' }, { cap: t('Check', 'Contrôle'), src: F.cmp, w: 3 }, { cap: t('Out', 'Hors'), src: F.flag, w: 2, align: 'right', fmt: '0', sum: true }] }),
    rg({ name: RPT.cl, desc: t('Samples received, grouped by client', 'Échantillons reçus, groupés par client'), source: query(Q.sam), title: t('Client activity', 'Activité des clients'), sub: t('Samples, status and results out of limits', 'Échantillons, statut et résultats hors limites'),
      group: { field: F.clName }, orderBy: `${F.clName}, ${F.rec}`, grandLabel: t('All clients', 'Tous les clients'), cols: [{ cap: t('Code', 'Code'), src: F.code, w: 2.8 }, { cap: t('Type', 'Type'), src: F.type, w: 3 }, { cap: t('Received', 'Reçu'), src: F.rec, w: 2.8, fmt: 'Short Date' }, { cap: t('Status', 'Statut'), src: F.status, w: 3 }, { cap: t('Out of limits', 'Hors limites'), src: F.nBad, w: 2.8, align: 'right', fmt: 'Standard', sum: true }] }),
  ];

  // --- Dashboard ---
  const dashOps = x.dash({ name: FRM.dash, description: t('The laboratory dashboard', 'Le tableau de bord du laboratoire'), appTitle: t('Laboratory', 'Laboratoire'),
    sub: t(`=Format(DCount("*","Samples"),"#,##0") & " samples · " & DCount("*","Clients") & " clients"`, `=Format(DCount("*","Échantillons"),"#,##0") & " échantillons · " & DCount("*","Clients") & " clients"`),
    nav: [[t('Overview', 'Vue d\'ensemble'), open(FRM.dash)], [t('Open', 'Ouverts'), open(FRM.openList)], [t('New sample', 'Nouvel échantillon'), open(FRM.sa, { DataMode: 'add' })], [t('Enter a result', 'Saisir un résultat'), open(FRM.re, { DataMode: 'add' })], [t('Non-compliant', 'Non conformes'), open(FRM.badList)], [t('Charts', 'Graphiques'), open(FRM.chart)], [t('Test report', 'Rapport d\'essais'), x.openR(RPT.rep)]],
    kpis: [[t('Open', 'Ouverts'), `=DCount("*","${Q.open}")`], [t('Late', 'En retard'), `=DCount("*","${Q.open}","[${F.late}]=1")`], [t('Out of limits', 'Hors limites'), `=DCount("*","${Q.bad}","[${F.on}]>=Date()-30")`]],
    list: { source: Q.open, name: F.label, qty: F.dueTxt, unit: ' ', qtyWidth: 240, orderBy: `${F.due}`, caption: t('Next to deliver', 'Prochains à rendre') },
    buttons: [[t('+ New sample', '+ Nouvel échantillon'), open(FRM.sa, { DataMode: 'add' })], [t('Client activity', 'Activité des clients'), x.openR(RPT.cl)]], close: [t('Close', 'Fermer'), run(act('CloseDatabase'))] });

  const out = x.finish({ title: meta.title[lang], startupForm: FRM.dash, pre, post: reports,
    nav: [[t('Start', 'Pour commencer'), [`form:${FRM.dash}`]], [t('Data entry', 'Saisie'), [`form:${FRM.sa}`, `form:${FRM.re}`, `form:${FRM.cl}`]], [t('Lists and charts', 'Listes et graphiques'), [`form:${FRM.openList}`, `form:${FRM.badList}`, `form:${FRM.tatList}`, `form:${FRM.chart}`]],
      [t('Reports', 'États'), [`report:${RPT.rep}`, `report:${RPT.cl}`]], [t('Queries', 'Requêtes'), [Q.det, Q.exp, Q.ent, Q.sam, Q.open, Q.bad, Q.tat, Q.month, Q.badTest, Q.matrix].map((n) => `query:${n}`)],
      [t('Data', 'Données'), [T.sa, T.re, T.te, T.cl, T.an].map((n) => `table:${n}`)], [t('Behind the scenes', 'Dans les coulisses'), [`form:${FRM.dash}List`, `form:${FRM.subRe}`, `form:${FRM.subCl}`, `module:${MOD}`]]] });
  out.ops.push(...dashOps);
  return out;
}
