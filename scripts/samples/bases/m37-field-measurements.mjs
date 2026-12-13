// M37 Field measurements (Console). English (US units) and French (metric) from one structure: t(en, fr) picks the text.
// Survey sites and water parameters with an acceptable range; a LoggerImport staging table is filled by pasting a logger file and a Python function imports it.
import { CATEGORIES } from '../lib.mjs';
import { toolbox, todayIso, J, run, act, table, query, auto, text, int, dbl, date, fk, lk, addDays, memo } from '../data/batch-m4.mjs';

export const meta = {
  id: 'm37', series: 'template', order: 37, style: 'console', icon: 'MapPin',
  category: CATEGORIES.field,
  title: { en: 'Field measurements', fr: 'Mesures de terrain' },
  description: { en: 'Survey sites and water parameters with their acceptable range: a year of readings, alerts for what falls outside, and a Python import: two logger exports are stored as text, read into a staging list (bad rows are skipped and counted), then turned into measurements. A site is a station and a reading is a sample; the unit is kept on each parameter.',
    fr: 'Des sites de relevé et des paramètres de l\'eau avec leur plage acceptable : un an de mesures, des alertes pour ce qui sort des limites, et un import Python : deux exports de capteur sont conservés en texte, lus dans une liste d\'attente (les lignes illisibles sont ignorées et comptées), puis transformés en mesures. Un site est une station et une mesure est un échantillon ; l\'unité est portée par chaque paramètre.' },
  tags: { en: ['field', 'measurements', 'water quality', 'sites', 'logger', 'import'], fr: ['terrain', 'mesures', 'qualité de l\'eau', 'sites', 'capteur', 'import'] },
};

export function build(lang) {
  const x = toolbox(lang, meta.style, 3701);
  const { t, r, k, N, tb, q, dq, rows, fc, bad, warn, good, open, rg, entry, lst, sublist, subctl, kick, page, chart, ser, colors, fld, combo, shortDate, rels } = x;
  const fr = lang === 'fr';
  const T = N({ site: ['Sites', 'Sites'], par: ['MeasuredParameters', 'Paramètres'], sv: ['Surveyors', 'Opérateurs'], mea: ['Measurements', 'Mesures'], imp: ['LoggerImport', 'ImportCapteur'], camp: ['Campaigns', 'Campagnes'], file: ['LoggerFiles', 'FichiersCapteur'] });
  const F = N({ sId: ['SiteID', 'SiteID'], code: ['SiteCode', 'CodeSite'], sName: ['SiteName', 'NomSite'], area: ['Area', 'Secteur'], elev: ['Elevation', 'Altitude'], pId: ['ParamID', 'ParamètreID'], pName: ['ParamName', 'NomParamètre'], unit: ['Unit', 'Unité'], minOk: ['MinOk', 'MiniOk'], maxOk: ['MaxOk', 'MaxiOk'],
    vId: ['SurveyorID', 'OpérateurID'], vName: ['SurveyorName', 'NomOpérateur'], mId: ['MeasID', 'MesureID'], on: ['MeasuredOn', 'MesuréLe'], value: ['Value', 'Valeur'], remark: ['Remark', 'Remarque'], flag: ['OutOfRange', 'HorsLimites'], status: ['Status', 'Statut'], shown: ['ShownValue', 'ValeurAffichée'], label: ['AlertLabel', 'LibelléAlerte'],
    iId: ['ImportID', 'ImportID'], iDate: ['ReadDate', 'DateLecture'], iVal: ['ReadValue', 'ValeurLue'], reason: ['Reason', 'Motif'], n: ['Readings', 'NbMesures'], last: ['LastReading', 'DernièreMesure'], alerts: ['Alerts', 'Alertes'], avg: ['Average', 'Moyenne'], lo: ['Lowest', 'Minimum'], hi: ['Highest', 'Maximum'], month: ['Month', 'Mois'] });
  // new field names
  Object.assign(F, N({ lat: ['Latitude', 'Latitude'], lon: ['Longitude', 'Longitude'], cId: ['CampaignID', 'CampagneID'], cName: ['CampaignName', 'NomCampagne'], cStart: ['StartDate', 'DébutCampagne'], cEnd: ['EndDate', 'FinCampagne'], fId: ['FileID', 'FichierID'], fName: ['FileName', 'NomFichier'], fText: ['FileText', 'TexteFichier'], readOn: ['ReadOn', 'LuLe'] }));
  const IS = { pend: t('Pending', 'En attente'), done: t('Imported', 'Importé'), rej: t('Rejected', 'Rejeté') };
  const SV = { ok: t('OK', 'Normal'), out: t('Out of range', 'Hors limites') };
  const q2 = (s) => s.replace(/'/g, "''");
  const c = (a, b) => `[${a}].[${b}]`;
  const rd1 = (v) => Math.round(v * 10) / 10;

  // --- Data ---
  const base0 = todayIso();
  const sites = [[t('Mill Brook', 'Ruisseau du Moulin'), t('Upper valley', 'Haute vallée'), 410], [t('North Fork', 'Bras Nord'), t('Upper valley', 'Haute vallée'), 360], [t('Alder Pond', 'Étang des Aulnes'), t('Upper valley', 'Haute vallée'), 330], [t('Stone Bridge', 'Pont de Pierre'), t('Middle valley', 'Moyenne vallée'), 240],
    [t('Heron Marsh', 'Marais des Hérons'), t('Middle valley', 'Moyenne vallée'), 190], [t('Birch Spring', 'Source des Bouleaux'), t('Middle valley', 'Moyenne vallée'), 260], [t('Cedar Weir', 'Déversoir des Cèdres'), t('Lower valley', 'Basse vallée'), 120], [t('Long Meadow', 'Longue Prairie'), t('Lower valley', 'Basse vallée'), 85]];
  const toF = (cdeg) => cdeg * 9 / 5 + 32, toIn = (cm) => cm / 2.54;
  // [name, unit, min, max, convert]
  const params = [[t('Water temperature', 'Température de l\'eau'), t('°F', '°C'), t(32, 0), t(68, 20), (v) => (fr ? v : toF(v))], [t('Water depth', 'Hauteur d\'eau'), t('in', 'cm'), t(10, 25), t(60, 150), (v) => (fr ? v : toIn(v))], [t('pH', 'pH'), 'pH', 6.5, 8.5, (v) => v],
    [t('Dissolved oxygen', 'Oxygène dissous'), 'mg/L', 5, 20, (v) => v], [t('Turbidity', 'Turbidité'), 'NTU', 0, 25, (v) => v], [t('Conductivity', 'Conductivité'), 'µS/cm', 0, 800, (v) => v]];
  const surveyors = Array.from({ length: 4 }, (_, i) => { const p = x.person(i + 31); return { [F.vName]: `${p.first} ${p.last}` }; });
  // a visit to every site every two weeks; a storm on one date muddies the water at the sites visited then, so a few alerts are natural
  const camps = [0, 1, 2, 3].map((i) => ({ start: addDays(base0, -365 + i * 91), end: addDays(base0, i === 3 ? 0 : -365 + (i + 1) * 91 - 1) }));
  const campOf = (day) => 1 + camps.findLastIndex((c2) => c2.start <= day), stormOff = -26;
  const meas = [];
  for (let si = 0; si < sites.length; si++) {
    for (let off = -350 + si * 2; off <= -2; off += 14) {
      const doy = ((new Date(addDays(base0, off)).getTime() - Date.UTC(2026, 0, 1)) / 864e5 + 365) % 365, season = Math.sin(2 * Math.PI * (doy - 110) / 365);
      const tempC = 11 + 7 * season - si * 0.35 + (r.rand() - 0.5) * 1.6, storm = Math.abs(off - stormOff) <= 3;
      const vals = [tempC, 55 - 18 * season + si * 2 + (r.rand() - 0.5) * 10, 7.4 + (r.rand() - 0.5) * 0.8 - (si === 4 ? 0.3 : 0), Math.max(5.3, 11.2 - 0.25 * tempC + (r.rand() - 0.5) * 1.2), 4 + r.rand() * 9 + (storm ? 22 : 0), 330 + si * 38 + (r.rand() - 0.5) * 60];
      for (let pi = 0; pi < params.length; pi++) meas.push({ site: si + 1, par: pi + 1, sv: 1 + ((si + pi) % 4), day: addDays(base0, off), camp: campOf(addDays(base0, off)), value: rd1(params[pi][4](vals[pi])), remark: storm && pi === 4 ? t('Storm the day before', 'Orage la veille') : null });
    }
  }
  // the text of two logger exports (a link to a file cannot survive the copy of a template): read into the staging list, then imported
  const SEP = fr ? ';' : ',', dec1 = (v) => (fr ? String(v).replace('.', ',') : String(v));
  const lval = (pi, ci, d) => [rd1(params[0][4](6.5 + ci * 0.4)), rd1(params[1][4](50 + ci * 3)), 7.3, 10.1, rd1(6.2 + d), 360 + ci * 20][pi];
  const fileText = (codes, from, extra) => [[t('site', 'site'), t('parameter', 'paramètre'), 'date', t('value', 'valeur')].join(SEP), ...codes.flatMap((code, ci) => [1, 2, 3, 4].map((d) => { const pi = (from + ci + d) % 6; return [code, params[pi][0], addDays(base0, -d), dec1(lval(pi, from + ci, d))].join(SEP); })), ...extra.map((e) => e.join(SEP))].join('\n');
  const files = [{ name: t('logger-upper-valley.csv', 'capteur-haute-vallee.csv'), text: fileText(['S01', 'S02', 'S04'], 0, []) },
    { name: t('logger-lower-valley.csv', 'capteur-basse-vallee.csv'), text: fileText(['S07', 'S08'], 3, [['S99', params[2][0], addDays(base0, -2), dec1(7.4)], ['S03', params[3][0], addDays(base0, -3), 'n/a'], ['S05', t('Salinity', 'Salinité'), addDays(base0, -1), dec1(0.4)]]) }];

  tb(T.camp, t('Survey campaigns: one per quarter.', 'Campagnes de relevé : une par trimestre.'), [auto(F.cId), text(F.cName, 40, { required: true }), date(F.cStart, { required: true }), date(F.cEnd, { required: true })]);
  tb(T.file, t('The text of the logger exports. The Read button turns the unread ones into staging rows.', 'Le texte des exports du capteur. Le bouton Lire transforme ceux qui ne sont pas lus en lignes d\'attente.'), [auto(F.fId), text(F.fName, 60, { required: true }), memo(F.fText, { required: true }), date(F.readOn, { required: false })]);
  tb(T.site, t('The places where measurements are taken.', 'Les lieux où l\'on relève les mesures.'), [auto(F.sId), text(F.code, 10, { required: true, indexed: 'yesNoDuplicates' }), text(F.sName, 60, { required: true }), text(F.area, 40, { lookup: { kind: 'values', values: [...new Set(sites.map((s) => s[1]))], limitToList: true } }), dbl(F.lat, { required: false, validationRule: 'Between -90 And 90', validationText: t('A latitude is between -90 and 90 degrees.', 'Une latitude est comprise entre -90 et 90 degrés.') }), dbl(F.lon, { required: false, validationRule: 'Between -180 And 180', validationText: t('A longitude is between -180 and 180 degrees.', 'Une longitude est comprise entre -180 et 180 degrés.') }),
    int(F.elev, { validationRule: '>=0', validationText: t('An elevation is zero or more (feet).', 'Une altitude est supérieure ou égale à zéro (mètres).') })]);
  tb(T.par, t('What is measured, its unit and the range that is acceptable.', 'Ce que l\'on mesure, son unité et la plage acceptable.'), [auto(F.pId), text(F.pName, 40, { required: true, indexed: 'yesNoDuplicates' }), text(F.unit, 12, { required: true }), dbl(F.minOk, { required: true }), dbl(F.maxOk, { required: true })]);
  tb(T.sv, t('The people who take the measurements.', 'Les personnes qui relèvent les mesures.'), [auto(F.vId), text(F.vName, 60, { required: true })]);
  tb(T.mea, t('One reading of one parameter at one site.', 'Une mesure d\'un paramètre en un site.'), [auto(F.mId),
    fk(F.sId, { lookup: lk(`SELECT ${F.sId}, ${F.sName} FROM ${T.site} ORDER BY ${F.sName}`, [0, 3600]) }), fk(F.pId, { lookup: lk(`SELECT ${F.pId}, ${F.pName} FROM ${T.par} ORDER BY ${F.pName}`, [0, 3600]) }), fk(F.vId, { required: false, lookup: lk(`SELECT ${F.vId}, ${F.vName} FROM ${T.sv} ORDER BY ${F.vName}`, [0, 3400]) }),
    fk(F.cId, { required: false, lookup: lk(`SELECT ${F.cId}, ${F.cName} FROM ${T.camp} ORDER BY ${F.cStart}`, [0, 3000]) }), date(F.on, { required: true, defaultValue: 'Date()', indexed: 'yesDuplicates', validationRule: '<=Date()', validationText: t('A measurement cannot be in the future.', 'Une mesure ne peut pas être dans le futur.') }), dbl(F.value, { required: true }), text(F.remark, 120)]);
  tb(T.imp, t('Staging table: paste what a logger exported (text), then run the import.', 'Table d\'attente : collez ce qu\'un capteur a exporté (texte), puis lancez l\'import.'), [auto(F.iId), text(F.code, 10, { required: true }), text(F.pName, 40, { required: true }), text(F.iDate, 12, { required: true }), text(F.iVal, 20, { required: true }),
    text(F.status, 12, { required: true, defaultValue: `"${IS.pend}"`, lookup: { kind: 'values', values: Object.values(IS), limitToList: true } }), text(F.reason, 100)]);
  rows[T.site] = sites.map(([n, a, e], i) => ({ [F.code]: `S${String(i + 1).padStart(2, '0')}`, [F.sName]: n, [F.area]: a, [F.elev]: fr ? e : Math.round(e * 3.28), [F.lat]: Math.round((46.20 + i * 0.013) * 1e4) / 1e4, [F.lon]: Math.round((-1.30 + i * 0.021) * 1e4) / 1e4 }));
  rows[T.camp] = camps.map((c2, i) => ({ [F.cName]: t(`Quarter ${i + 1}`, `Trimestre ${i + 1}`), [F.cStart]: c2.start, [F.cEnd]: c2.end }));
  rows[T.file] = files.map((f) => ({ [F.fName]: f.name, [F.fText]: f.text }));
  rows[T.par] = params.map(([n, u, lo, hi]) => ({ [F.pName]: n, [F.unit]: u, [F.minOk]: lo, [F.maxOk]: hi })); rows[T.sv] = surveyors;
  rows[T.mea] = meas.map((m) => ({ [F.sId]: m.site, [F.pId]: m.par, [F.vId]: m.sv, [F.cId]: m.camp, [F.on]: m.day, [F.value]: m.value, [F.remark]: m.remark }));
  rels(T.site, F.sId, T.mea, F.sId); rels(T.par, F.pId, T.mea, F.pId); rels(T.sv, F.vId, T.mea, F.vId); rels(T.camp, F.cId, T.mea, F.cId);

  // --- Queries ---
  const Q = { det: t('qryMeasurementDetail', 'qryDétailMesures'), recent: t('qryRecentMeasurements', 'qryMesuresRécentes'), alerts: t('qryAlerts', 'qryAlertes'), site: t('qrySiteSummary', 'qryBilanSites'), par: t('qryParameterStats', 'qryStatistiquesParamètres'),
    temp: t('qryMonthlyTemperature', 'qryTempératureParMois'), pend: t('qryPendingImport', 'qryImportEnAttente'), matrix: t('qryAlertsBySite', 'qryAlertesParSite') };
  q(Q.det, t('Every reading with its site, parameter, unit and range check.', 'Chaque mesure avec son site, son paramètre, son unité et le contrôle de plage.'),
    `SELECT ${c(T.mea, F.mId)}, ${c(T.mea, F.sId)}, ${c(T.site, F.sName)}, ${c(T.site, F.area)}, ${c(T.mea, F.pId)}, ${c(T.par, F.pName)}, ${c(T.par, F.unit)}, ${c(T.sv, F.vName)}, ${c(T.camp, F.cName)}, ${c(T.mea, F.on)}, ${c(T.mea, F.value)}, ${c(T.par, F.minOk)}, ${c(T.par, F.maxOk)}, IIf(${c(T.mea, F.value)} < ${c(T.par, F.minOk)} Or ${c(T.mea, F.value)} > ${c(T.par, F.maxOk)}, 1, 0) AS [${F.flag}], IIf(${c(T.mea, F.value)} < ${c(T.par, F.minOk)} Or ${c(T.mea, F.value)} > ${c(T.par, F.maxOk)}, '${q2(SV.out)}', '${q2(SV.ok)}') AS [${F.status}], Format(${c(T.mea, F.value)}, '0.0') & ' ' & ${c(T.par, F.unit)} AS [${F.shown}], ${c(T.mea, F.remark)} FROM (((([${T.mea}] INNER JOIN [${T.site}] ON ${c(T.mea, F.sId)} = ${c(T.site, F.sId)}) INNER JOIN [${T.par}] ON ${c(T.mea, F.pId)} = ${c(T.par, F.pId)}) LEFT JOIN [${T.sv}] ON ${c(T.mea, F.vId)} = ${c(T.sv, F.vId)}) LEFT JOIN [${T.camp}] ON ${c(T.mea, F.cId)} = ${c(T.camp, F.cId)})`);
  q(Q.recent, t('Readings of the last 90 days (source of the reports).', 'Mesures des 90 derniers jours (source des états).'), `SELECT * FROM [${Q.det}] WHERE [${F.on}] >= Date() - 90`);
  q(Q.alerts, t('Readings outside the acceptable range in the last 60 days.', 'Mesures hors de la plage acceptable des 60 derniers jours.'), `SELECT [${F.mId}], [${F.pName}] & ' - ' & [${F.sName}] AS [${F.label}], [${F.sName}], [${F.pName}], [${F.on}], [${F.value}], [${F.unit}], [${F.shown}], [${F.minOk}], [${F.maxOk}] FROM [${Q.det}] WHERE [${F.flag}] = 1 AND [${F.on}] >= Date() - 60`);
  q(Q.site, t('Readings, last reading and alerts of each site (totals query).', 'Mesures, dernière mesure et alertes de chaque site (requête d\'analyse).'), `SELECT [${F.sName}], [${F.area}], Count(*) AS [${F.n}], Max([${F.on}]) AS [${F.last}], Sum([${F.flag}]) AS [${F.alerts}] FROM [${Q.det}] GROUP BY [${F.sName}], [${F.area}]`);
  q(Q.par, t('Average, lowest and highest value of each parameter, with its alerts.', 'Moyenne, minimum et maximum de chaque paramètre, avec ses alertes.'), `SELECT [${F.pName}], [${F.unit}], Count(*) AS [${F.n}], Avg([${F.value}]) AS [${F.avg}], Min([${F.value}]) AS [${F.lo}], Max([${F.value}]) AS [${F.hi}], Sum([${F.flag}]) AS [${F.alerts}] FROM [${Q.det}] GROUP BY [${F.pName}], [${F.unit}]`);
  q(Q.temp, t('Average water temperature per month (source of the chart).', 'Température moyenne de l\'eau par mois (source du graphique).'), `SELECT Format([${F.on}], "yyyy-mm") AS [${F.month}], Round(Avg([${F.value}]), 1) AS [${F.avg}] FROM [${Q.det}] WHERE [${F.pId}] = 1 GROUP BY Format([${F.on}], "yyyy-mm")`);
  q(Q.pend, t('Staging rows waiting for the import.', 'Lignes d\'attente de l\'import.'), `SELECT [${F.iId}], [${F.code}], [${F.pName}], [${F.iDate}], [${F.iVal}], [${F.status}], [${F.reason}] FROM [${T.imp}] WHERE [${F.status}] = '${q2(IS.pend)}'`);
  dq(Q.matrix, t('Alerts by site (rows) and parameter (columns): a crosstab.', 'Alertes par site (lignes) et paramètre (colonnes) : une analyse croisée.'), `TRANSFORM Count(*) AS [${F.alerts}] SELECT [${F.sName}] FROM [${Q.det}] WHERE [${F.flag}] = 1 GROUP BY [${F.sName}] PIVOT [${F.pName}]`);

  // --- Python: import the logger staging table ---
  const MOD = t('LoggerImporter', 'ImporteurCapteur');
  const pre = [{ op: 'module.create', name: MOD, description: t('Turns the pending rows of the staging table into measurements; rows that cannot be read are rejected with a reason.', 'Transforme les lignes en attente de la table d\'attente en mesures ; les lignes illisibles sont rejetées avec un motif.'),
    code: `${J(t('The Import button of the logger staging list.', 'Le bouton Importer de la liste d\'attente du capteur.'))}
import datetime
import basecraft


def camp(day):
    ${J(t('The campaign a date belongs to: the latest one started on or before it.', 'La campagne d\'une date : la dernière commencée à cette date ou avant.'))}
    rs = list(db.open_recordset(${J(`SELECT Max([${F.cId}]) AS [c] FROM [${T.camp}] WHERE [${F.cStart}] <= DateSerial(`)} + str(day.year) + ", " + str(day.month) + ", " + str(day.day) + ")"))
    return "Null" if not rs or rs[0]["c"] is None else str(rs[0]["c"])


def read_logger_files():
    ${J(t('Reads every logger file not read yet: each good row becomes a pending staging row, bad rows are skipped and counted.', 'Lit chaque fichier de capteur pas encore lu : chaque bonne ligne devient une ligne d\'attente, les mauvaises sont ignorées et comptées.'))}
    files = list(db.open_recordset(${J(`SELECT [${F.fId}], [${F.fName}], [${F.fText}] FROM [${T.file}] WHERE [${F.readOn}] Is Null`)}))
    if not files:
        msgbox(${J(t('Every file has already been read.', 'Tous les fichiers ont déjà été lus.'))}, title=${J(meta.title[lang])})
        return
    sep = ${J(fr ? ';' : ',')}
    added = 0
    skipped = 0
    with transaction():
        for f in files:
            for n, line in enumerate(str(f[${J(F.fText)}]).splitlines()):
                if n == 0 or not line.strip():
                    continue
                part = [p.strip() for p in line.split(sep)]
                if len(part) != 4:
                    skipped += 1
                    continue
                db.execute(${J(`INSERT INTO [${T.imp}] ([${F.code}], [${F.pName}], [${F.iDate}], [${F.iVal}]) VALUES ('`)} + "', '".join(p.replace("'", "''") for p in part) + "')")
                added += 1
            db.execute(${J(`UPDATE [${T.file}] SET [${F.readOn}] = Date() WHERE [${F.fId}] = `)} + str(f[${J(F.fId)}]))
    me.requery()
    msgbox(str(added) + ${J(t(' rows read, ', ' lignes lues, '))} + str(skipped) + ${J(t(' skipped (not four fields).', ' ignorées (pas quatre champs).'))}, title=${J(meta.title[lang])})


def import_logger():
    ${J(t('Imports every pending staging row: a known site code, a known parameter, a date and a number. The others are rejected with a reason.', 'Importe chaque ligne en attente : un code site connu, un paramètre connu, une date et un nombre. Les autres sont rejetées avec un motif.'))}
    sites = {row[${J(F.code)}]: row[${J(F.sId)}] for row in db.open_recordset(${J(`SELECT [${F.code}], [${F.sId}] FROM [${T.site}]`)})}
    params = {row[${J(F.pName)}]: row[${J(F.pId)}] for row in db.open_recordset(${J(`SELECT [${F.pName}], [${F.pId}] FROM [${T.par}]`)})}
    pending = list(db.open_recordset(${J(`SELECT [${F.iId}], [${F.code}], [${F.pName}], [${F.iDate}], [${F.iVal}] FROM [${T.imp}] WHERE [${F.status}] = '${q2(IS.pend)}'`)}))
    if not pending:
        msgbox(${J(t('Nothing to import.', 'Rien à importer.'))}, title=${J(meta.title[lang])})
        return
    done = 0
    rejected = 0
    try:
        with transaction():
            for row in pending:
                reason = ""
                value = None
                day = None
                if row[${J(F.code)}] not in sites:
                    reason = ${J(t('Unknown site code.', 'Code de site inconnu.'))}
                elif row[${J(F.pName)}] not in params:
                    reason = ${J(t('Unknown parameter.', 'Paramètre inconnu.'))}
                else:
                    try:
                        value = float(str(row[${J(F.iVal)}]).replace(",", "."))
                    except ValueError:
                        reason = ${J(t('The value is not a number.', 'La valeur n\'est pas un nombre.'))}
                    try:
                        day = datetime.date.fromisoformat(str(row[${J(F.iDate)}])[:10])
                    except ValueError:
                        reason = ${J(t('The date is not valid.', 'La date n\'est pas valide.'))}
                if reason:
                    db.execute(${J(`UPDATE [${T.imp}] SET [${F.status}] = '${q2(IS.rej)}', [${F.reason}] = '`)} + reason.replace("'", "''") + "' WHERE [${F.iId}] = " + str(row[${J(F.iId)}]))
                    rejected += 1
                    continue
                db.execute(${J(`INSERT INTO [${T.mea}] ([${F.sId}], [${F.pId}], [${F.cId}], [${F.on}], [${F.value}], [${F.remark}]) VALUES (`)} + str(sites[row[${J(F.code)}]]) + ", " + str(params[row[${J(F.pName)}]]) + ", " + camp(day) + ", DateSerial(" + str(day.year) + ", " + str(day.month) + ", " + str(day.day) + "), " + repr(value) + ", '" + ${J(t('Logger', 'Capteur'))} + "')")
                db.execute(${J(`UPDATE [${T.imp}] SET [${F.status}] = '${q2(IS.done)}' WHERE [${F.iId}] = `)} + str(row[${J(F.iId)}]))
                done += 1
    except basecraft.BaseCraftError as e:
        msgbox(${J(t('The import failed: ', 'L\'import a échoué : '))} + e.description, icon="critical", title=${J(meta.title[lang])})
        return
    me.requery()
    msgbox(str(done) + ${J(t(' readings imported, ', ' mesures importées, '))} + str(rejected) + ${J(t(' rejected.', ' rejetées.'))}, title=${J(meta.title[lang])})
` }];

  // --- Names ---
  const FRM = { dash: t('frmDashboard', 'frmTableauDeBord'), mea: t('frmMeasurement', 'frmMesure'), site: t('frmSite', 'frmSite'), meaList: t('frmMeasurementList', 'frmListeMesures'), alertList: t('frmAlertList', 'frmListeAlertes'), imp: t('frmLoggerImport', 'frmImportCapteur'), files: t('frmLoggerFiles', 'frmFichiersCapteur'), chart: t('frmFieldCharts', 'frmGraphiquesTerrain'),
    sub: t('sfrSiteReadings', 'sfrMesuresSite'), parList: t('frmParameterStats', 'frmStatistiquesParamètres') };
  const RPT = { log: t('rptSiteLog', 'rptJournalSites'), alert: t('rptAlerts', 'rptAlertes') };
  const num = { TextAlign: 'right' }, dec = { Format: 'Standard', TextAlign: 'right' };
  const outFmt = (src) => ({ FormatConditions: fc(bad(`[${src}]='${q2(SV.out)}'`)) });

  // --- Forms ---
  sublist(FRM.sub, t('Readings of a site (subform)', 'Mesures d\'un site (sous-formulaire)'), query(Q.recent), [[t('Date', 'Date'), F.on, 2.6, { Format: 'shortDate' }], [t('Parameter', 'Paramètre'), F.pName, 4.2], [t('Value', 'Valeur'), F.value, 2.2, { ...dec, FormatConditions: fc(bad(`[${F.flag}]=1`)) }], [t('Unit', 'Unité'), F.unit, 1.8], [t('Check', 'Contrôle'), F.status, 2.6, outFmt(F.status)]]);
  entry(FRM.site, t('Site file with its recent readings', 'Fiche site avec ses mesures récentes'), table(T.site), t('Site', 'Site'), t('Where it is, and the last 90 days of readings', 'Où il se trouve, et les 90 derniers jours de mesures'),
    [fld(F.sId, t('No.', 'N°'), 2, { name: 'txtSiteID', props: { Locked: true, TabStop: false } }), fld(F.code, t('Code', 'Code'), 2.6), fld(F.sName, t('Name', 'Nom'), 6), fld(F.area, t('Area', 'Secteur'), 4, { kind: 'comboBox', props: { RowSourceType: 'valueList', RowSource: [...new Set(sites.map((s) => s[1]))].join(';'), ColumnCount: 1, BoundColumn: 1, LimitToList: true } }), fld(F.elev, t('Elevation (ft)', 'Altitude (m)'), 3, { props: num })],
    (y) => ({ height: 5.8, controls: [kick('lblReadings', y + 0.1, t('READINGS', 'MESURES')), subctl('subReadings', 1.2, y + 0.8, 15, 4.4, FRM.sub, F.sId)] }));
  entry(FRM.mea, t('Enter a measurement', 'Saisir une mesure'), table(T.mea), t('Measurement', 'Mesure'), t('One reading of one parameter; it turns red in the lists when it is out of range', 'Une mesure d\'un paramètre ; elle passe en rouge dans les listes si elle sort de la plage'),
    [combo(F.sId, t('Site', 'Site'), 6, `SELECT ${F.sId}, ${F.sName} FROM ${T.site} ORDER BY ${F.sName}`), combo(F.pId, t('Parameter', 'Paramètre'), 5.6, `SELECT ${F.pId}, ${F.pName} FROM ${T.par} ORDER BY ${F.pName}`), combo(F.vId, t('Surveyor', 'Opérateur'), 5, `SELECT ${F.vId}, ${F.vName} FROM ${T.sv} ORDER BY ${F.vName}`),
      fld(F.on, t('Date', 'Date'), 3.4, { props: shortDate }), fld(F.value, t('Value', 'Valeur'), 3, { props: dec }), fld(F.remark, t('Remark', 'Remarque'), 8)]);
  lst(FRM.meaList, t('Last 90 days of readings; red when out of range', 'Mesures des 90 derniers jours ; en rouge hors plage'), query(Q.recent), t('Measurements', 'Mesures'), t('Latest first', 'Les plus récentes d\'abord'),
    [[t('Date', 'Date'), F.on, 2.4, { Format: 'shortDate' }], [t('Site', 'Site'), F.sName, 4.4], [t('Parameter', 'Paramètre'), F.pName, 4], [t('Value', 'Valeur'), F.value, 2, { ...dec, FormatConditions: fc(bad(`[${F.flag}]=1`)) }], [t('Unit', 'Unité'), F.unit, 1.8], [t('Check', 'Contrôle'), F.status, 2.6, outFmt(F.status)]],
    { totals: [[t('Readings', 'Mesures'), `=DCount("*","${Q.recent}")`, 0.8, 3, {}]], props: { OrderBy: `${F.on} DESC` } });
  lst(FRM.alertList, t('Readings out of the acceptable range, last 60 days', 'Mesures hors de la plage acceptable, 60 derniers jours'), query(Q.alerts), t('Alerts', 'Alertes'), t('Each line shows the value and the limits it crossed', 'Chaque ligne montre la valeur et les limites franchies'),
    [[t('Date', 'Date'), F.on, 2.4, { Format: 'shortDate' }], [t('Site', 'Site'), F.sName, 4.4], [t('Parameter', 'Paramètre'), F.pName, 4], [t('Value', 'Valeur'), F.value, 2, { ...dec, FormatConditions: fc(bad(`[${F.mId}]>0`)) }], [t('Unit', 'Unité'), F.unit, 1.8], [t('Min', 'Mini'), F.minOk, 1.8, dec], [t('Max', 'Maxi'), F.maxOk, 1.8, dec]],
    { totals: [[t('Alerts', 'Alertes'), `=DCount("*","${Q.alerts}")`, 0.8, 3, {}]], props: { OrderBy: `${F.on} DESC` } });
  lst(FRM.files, t('Logger files: the Read button turns the unread ones into staging rows', 'Fichiers du capteur : le bouton Lire transforme ceux pas encore lus en lignes d\'attente'), table(T.file), t('Logger files', 'Fichiers du capteur'), t('Two exports are shipped; a file is read once, rows that are not four fields are skipped and counted', 'Deux exports sont fournis ; un fichier n\'est lu qu\'une fois, les lignes qui n\'ont pas quatre champs sont ignorées et comptées'),
    [[t('File', 'Fichier'), F.fName, 6.4], [t('Read on', 'Lu le'), F.readOn, 2.8, { Format: 'shortDate' }], [t('Text', 'Texte'), F.fText, 6]],
    { totals: [[t('Unread', 'Non lus'), `=DCount("*","${T.file}","[${F.readOn}] Is Null")`, 0.8, 3, {}]], footExtra: [k.button('btnRead', 5, 1.1, 6, t('Read the files', 'Lire les fichiers'), '=read_logger_files()'), k.button('btnStage', 11.4, 1.1, 6, t('Staging rows', 'Lignes d\'attente'), open(FRM.imp), { secondary: true })], props: { OrderBy: F.fId } });
  lst(FRM.imp, t('Logger staging rows; Import turns the pending ones into measurements', 'Lignes d\'attente du capteur ; Importer transforme celles en attente en mesures'), table(T.imp), t('Logger import', 'Import du capteur'), t('Paste the logger rows as text, then press Import. Rejected rows keep their reason', 'Collez les lignes du capteur en texte, puis appuyez sur Importer. Les lignes rejetées gardent leur motif'),
    [[t('Site', 'Site'), F.code, 1.8], [t('Parameter', 'Paramètre'), F.pName, 4.2], [t('Date', 'Date'), F.iDate, 2.6], [t('Value', 'Valeur'), F.iVal, 2, num], [t('Status', 'Statut'), F.status, 2.4, { FormatConditions: fc(warn(`[${F.status}]='${q2(IS.pend)}'`, { bold: false }), good(`[${F.status}]='${q2(IS.done)}'`, { bold: false }), bad(`[${F.status}]='${q2(IS.rej)}'`, { bold: false })) }], [t('Reason', 'Motif'), F.reason, 4.6]],
    { totals: [[t('Pending', 'En attente'), `=DCount("*","${Q.pend}")`, 0.8, 3, {}]], footExtra: [k.button('btnImport', 5, 1.1, 8, t('Import the pending rows', 'Importer les lignes en attente'), '=import_logger()')], props: { OrderBy: `${F.iId} DESC` } });
  lst(FRM.parList, t('Statistics of each parameter', 'Statistiques de chaque paramètre'), query(Q.par), t('Parameters', 'Paramètres'), t('Average, lowest, highest and alerts over the whole year', 'Moyenne, minimum, maximum et alertes sur toute l\'année'),
    [[t('Parameter', 'Paramètre'), F.pName, 4.6], [t('Unit', 'Unité'), F.unit, 1.8], [t('Readings', 'Mesures'), F.n, 2.2, num], [t('Average', 'Moyenne'), F.avg, 2.2, dec], [t('Lowest', 'Minimum'), F.lo, 2.2, dec], [t('Highest', 'Maximum'), F.hi, 2.2, dec], [t('Alerts', 'Alertes'), F.alerts, 2, { ...num, FormatConditions: fc(bad(`[${F.alerts}]>0`, { bold: false })) }]],
    { props: { OrderBy: F.pName } });
  const cw = (W2) => (W2 - 2 * x.g - 0.4) / 2;
  page(FRM.chart, t('Water temperature per month and alerts per site', 'Température de l\'eau par mois et alertes par site'), t('Field charts', 'Graphiques de terrain'), t('The seasons, and where the limits were crossed', 'Les saisons, et où les limites ont été franchies'), [
    chart('chtTemp', x.g, 0.3, cw(x.W), 8.6, { type: 'line', source: query(Q.temp), axis: F.month, values: [F.avg], title: t('Average water temperature (°F)', 'Température moyenne de l\'eau (°C)'), series: [ser(F.avg, t('Average', 'Moyenne'), colors[0])] }),
    chart('chtAlerts', x.g + cw(x.W) + 0.4, 0.3, cw(x.W), 8.6, { type: 'barClustered', source: query(Q.site), axis: F.sName, values: [F.alerts], title: t('Alerts per site', 'Alertes par site'), sort: 'valueDesc', series: [ser(F.alerts, t('Alerts', 'Alertes'), colors[1])] })], 9.4);

  // --- Reports ---
  const reports = [
    rg({ name: RPT.log, desc: t('Site log: the last 90 days, one block per site', 'Journal des sites : 90 derniers jours, un bloc par site'), source: query(Q.recent), title: t('Site log', 'Journal des sites'), sub: t('Readings of the last 90 days with the range check', 'Mesures des 90 derniers jours avec le contrôle de plage'),
      group: { field: F.sName }, orderBy: `${F.sName}, ${F.on}, ${F.pName}`, grandLabel: t('All sites', 'Tous les sites'), cols: [{ cap: t('Date', 'Date'), src: F.on, w: 3, fmt: 'Short Date' }, { cap: t('Parameter', 'Paramètre'), src: F.pName, w: 5 }, { cap: t('Value', 'Valeur'), src: F.value, w: 2.4, align: 'right', fmt: 'Standard' }, { cap: t('Unit', 'Unité'), src: F.unit, w: 2 }, { cap: t('Check', 'Contrôle'), src: F.status, w: 3 }] }),
    rg({ name: RPT.alert, desc: t('Alerts: readings out of range, one block per parameter', 'Alertes : mesures hors plage, un bloc par paramètre'), source: query(Q.alerts), title: t('Alerts', 'Alertes'), sub: t('Readings outside the acceptable range, last 60 days', 'Mesures hors de la plage acceptable, 60 derniers jours'),
      group: { field: F.pName }, orderBy: `${F.pName}, ${F.on}`, grandLabel: t('All parameters', 'Tous les paramètres'), cols: [{ cap: t('Date', 'Date'), src: F.on, w: 3, fmt: 'Short Date' }, { cap: t('Site', 'Site'), src: F.sName, w: 5 }, { cap: t('Value', 'Valeur'), src: F.value, w: 2.4, align: 'right', fmt: 'Standard' }, { cap: t('Min', 'Mini'), src: F.minOk, w: 2.2, align: 'right', fmt: 'Standard' }, { cap: t('Max', 'Maxi'), src: F.maxOk, w: 2.2, align: 'right', fmt: 'Standard' }] }),
  ];

  // --- Dashboard ---
  const dashOps = x.dash({ name: FRM.dash, description: t('The field dashboard', 'Le tableau de bord du terrain'), appTitle: t('Field', 'Terrain'),
    sub: t(`=DCount("*","Sites") & " sites · " & DCount("*","MeasuredParameters") & " parameters"`, `=DCount("*","Sites") & " sites · " & DCount("*","Paramètres") & " paramètres"`),
    nav: [[t('Overview', 'Vue d\'ensemble'), open(FRM.dash)], [t('Measurements', 'Mesures'), open(FRM.meaList)], [t('Enter a reading', 'Saisir une mesure'), open(FRM.mea, { DataMode: 'add' })], [t('Alerts', 'Alertes'), open(FRM.alertList)], [t('Logger files', 'Fichiers capteur'), open(FRM.files)], [t('Charts', 'Graphiques'), open(FRM.chart)], [t('Site log', 'Journal'), x.openR(RPT.log)]],
    kpis: [[t('Readings, 30 days', 'Mesures, 30 jours'), `=DCount("*","${Q.det}","[${F.on}]>=Date()-30")`], [t('Alerts, 60 days', 'Alertes, 60 jours'), `=DCount("*","${Q.alerts}")`], [t('Files to read', 'Fichiers à lire'), `=DCount("*","${T.file}","[${F.readOn}] Is Null")`]],
    list: { source: Q.alerts, name: F.label, qty: F.shown, unit: ' ', qtyWidth: 120, orderBy: `${F.on} DESC`, caption: t('Latest readings out of range', 'Dernières mesures hors limites') },
    buttons: [[t('+ Enter a reading', '+ Saisir une mesure'), open(FRM.mea, { DataMode: 'add' })], [t('Alerts report', 'État des alertes'), x.openR(RPT.alert)]], close: [t('Close', 'Fermer'), run(act('CloseDatabase'))] });

  const out = x.finish({ title: meta.title[lang], startupForm: FRM.dash, pre, post: reports,
    nav: [[t('Start', 'Pour commencer'), [`form:${FRM.dash}`]], [t('Data entry', 'Saisie'), [`form:${FRM.mea}`, `form:${FRM.site}`, `form:${FRM.files}`, `form:${FRM.imp}`]], [t('Lists and charts', 'Listes et graphiques'), [`form:${FRM.meaList}`, `form:${FRM.alertList}`, `form:${FRM.parList}`, `form:${FRM.chart}`]],
      [t('Reports', 'États'), [`report:${RPT.log}`, `report:${RPT.alert}`]], [t('Queries', 'Requêtes'), [Q.det, Q.recent, Q.alerts, Q.site, Q.par, Q.temp, Q.pend, Q.matrix].map((n) => `query:${n}`)],
      [t('Data', 'Données'), [T.mea, T.file, T.imp, T.camp, T.site, T.par, T.sv].map((n) => `table:${n}`)], [t('Behind the scenes', 'Dans les coulisses'), [`form:${FRM.dash}List`, `form:${FRM.sub}`, `module:${MOD}`]]] });
  out.allowEmpty = [Q.alerts, Q.matrix, Q.pend]; out.ops.push(...dashOps);
  return out;
}
