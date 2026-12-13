// M38 Weather station log (Console). English (US units) and French (metric) from one structure: t(en, fr) picks the text.
// Hourly readings of a few stations over a year, daily and monthly summaries, alert days; Python fills the hours a station missed.
import { CATEGORIES } from '../lib.mjs';
import { toolbox, todayIso, J, run, act, table, query, auto, text, int, dbl, date, yes, fk, lk, addDays } from '../data/batch-m4.mjs';

export const meta = {
  id: 'm38', series: 'template', order: 38, style: 'console', icon: 'CloudSun',
  category: CATEGORIES.field,
  title: { en: 'Weather station log', fr: 'Relevés de stations météo' },
  description: { en: 'A year of hourly readings from two weather stations: daily and monthly summaries, frost, heavy rain and wind alerts, missing hours, and a Python button that fills the gaps by interpolation.',
    fr: 'Un an de mesures horaires de deux stations météo : bilans journaliers et mensuels, alertes de gel, de forte pluie et de vent, heures manquantes, et un bouton Python qui comble les trous par interpolation.' },
  tags: { en: ['weather', 'stations', 'hourly', 'temperature', 'rain', 'wind'], fr: ['météo', 'stations', 'horaire', 'température', 'pluie', 'vent'] },
};

export function build(lang) {
  const x = toolbox(lang, meta.style, 3801);
  const { t, r, k, N, tb, q, dq, rows, fc, bad, warn, good, open, rg, entry, lst, sublist, subctl, kick, page, chart, ser, colors, fld, combo, shortDate, rels } = x;
  const fr = lang === 'fr';
  const T = N({ st: ['Stations', 'Stations'], rd: ['Readings', 'Relevés'] });
  const F = N({ sId: ['StationID', 'StationID'], code: ['StationCode', 'CodeStation'], sName: ['StationName', 'NomStation'], elev: ['Elevation', 'Altitude'], since: ['InstalledOn', 'MiseEnService'],
    rId: ['ReadingID', 'RelevéID'], day: ['ReadDate', 'DateRelevé'], hr: ['Hour', 'Heure'], temp: ['Temperature', 'Température'], hum: ['Humidity', 'Humidité'], pres: ['Pressure', 'Pression'], wind: ['WindSpeed', 'Vent'], rain: ['Rainfall', 'Pluie'], est: ['Estimated', 'Estimé'],
    tMin: ['MinTemp', 'TempMini'], tMax: ['MaxTemp', 'TempMaxi'], tAvg: ['AvgTemp', 'TempMoyenne'], wMax: ['MaxWind', 'VentMaxi'], hours: ['HoursLogged', 'HeuresRelevées'], month: ['Month', 'Mois'], kind: ['AlertKind', 'TypeAlerte'], shown: ['ShownValue', 'ValeurAffichée'], label: ['AlertLabel', 'LibelléAlerte'], when: ['WhenLabel', 'Quand'] });
  const U = { temp: t('°F', '°C'), pres: t('inHg', 'hPa'), wind: t('mph', 'km/h'), rain: t('in', 'mm') };
  const THR = { frost: t(32, 0), rain: t(0.4, 10), wind: t(25, 40) };
  const AK = { frost: t('Frost', 'Gel'), rain: t('Heavy rain', 'Forte pluie'), wind: t('Strong wind', 'Vent fort') };
  const q2 = (s) => s.replace(/'/g, "''");
  const c = (a, b) => `[${a}].[${b}]`;

  // --- Data: hourly readings of the last 364 days (yesterday included), a few gaps ---
  const base0 = todayIso();
  const stations = [[t('Hilltop', 'Colline'), 'ST1', 320, -1.2], [t('Harbor', 'Port'), 'ST2', 12, 1.4]];
  const readings = [];
  const gaps = { '1-5': [9, 10, 11], '2-12': [3, 4, 5, 6, 7, 8, 9], '3-20': [14, 15] };   // station-daysAgo: missing hours
  const oldGap = (si, d, h) => si === 2 && d >= 100 && d <= 101 || si === 0 && d === 250 && h < 12;
  const toF = (v) => v * 9 / 5 + 32, toMph = (v) => v * 0.621371, toIn = (v) => v * 0.0393701, toInHg = (v) => v * 0.02953;
  for (let si = 0; si < stations.length; si++) {
    let anomaly = 0, press = 1014;
    for (let d = 364; d >= 1; d--) {
      const day = addDays(base0, -d), doy = ((Date.parse(day) - Date.UTC(2026, 0, 1)) / 864e5 + 365) % 365;
      anomaly = anomaly * 0.8 + (r.rand() - 0.5) * 4.2; press = 1013 + (press - 1013) * 0.85 + (r.rand() - 0.5) * 9;
      const meanT = 11 + 9 * Math.sin(2 * Math.PI * (doy - 110) / 365) + anomaly + stations[si][3], wet = r.chance(0.3 + (press < 1008 ? 0.3 : 0)), windy = 6 + 5 * Math.cos(2 * Math.PI * (doy - 20) / 365) + r.rand() * 5, storm = si === 0 && d === 33;
      const rainHours = wet ? new Set(Array.from({ length: 2 + r.rnd(7) }, () => r.rnd(24))) : new Set();
      const heavy = (si === 1 && d === 20) || (si === 2 && d === 8) || (si === 0 && d === 150);
      for (let h = 0; h < 24; h++) {
        if ((gaps[`${si + 1}-${d}`] || []).includes(h) || oldGap(si, d, h)) continue;
        const tc = meanT + 4 * Math.sin(2 * Math.PI * (h - 9) / 24) + (r.rand() - 0.5) * 0.8;
        const hum = Math.max(30, Math.min(100, Math.round(72 - 1.6 * (tc - meanT) * 3 + (wet ? 12 : 0) + (r.rand() - 0.5) * 8)));
        const wk = Math.max(0, windy + (r.rand() - 0.5) * 8 + (storm && h >= 10 && h <= 16 ? 38 : 0));
        const rk = rainHours.has(h) ? Math.round((0.2 + r.rand() * 2.4) * 10) / 10 : 0, rkk = heavy && h >= 8 && h <= 12 ? 3.6 : rk;
        const pv = press + (r.rand() - 0.5) * 1.4;
        readings.push({ st: si + 1, day, hr: h, temp: Math.round((fr ? tc : toF(tc)) * 10) / 10, hum, pres: fr ? Math.round(pv * 10) / 10 : Math.round(toInHg(pv) * 100) / 100, wind: Math.round((fr ? wk : toMph(wk)) * 10) / 10, rain: Math.round((fr ? rkk : toIn(rkk)) * 100) / 100, est: false });
      }
    }
  }
  tb(T.st, t('The weather stations.', 'Les stations météo.'), [auto(F.sId), text(F.code, 10, { required: true, indexed: 'yesNoDuplicates' }), text(F.sName, 60, { required: true }), int(F.elev, { validationRule: '>=0', validationText: t('An elevation is zero or more (feet).', 'Une altitude est supérieure ou égale à zéro (mètres).') }), date(F.since)]);
  tb(T.rd, t('One reading per station and hour.', 'Un relevé par station et par heure.'), [auto(F.rId), fk(F.sId, { lookup: lk(`SELECT ${F.sId}, ${F.sName} FROM ${T.st} ORDER BY ${F.sName}`, [0, 3600]) }), date(F.day, { required: true, indexed: 'yesDuplicates', validationRule: '<=Date()', validationText: t('A reading cannot be in the future.', 'Un relevé ne peut pas être dans le futur.') }),
    int(F.hr, { required: true, validationRule: 'Between 0 And 23', validationText: t('The hour is between 0 and 23.', 'L\'heure est comprise entre 0 et 23.') }), dbl(F.temp, { required: true }), int(F.hum, { validationRule: 'Between 0 And 100', validationText: t('Humidity is a percentage.', 'L\'humidité est un pourcentage.') }), dbl(F.pres), dbl(F.wind, { validationRule: '>=0', validationText: t('The wind cannot be negative.', 'Le vent ne peut pas être négatif.') }),
    dbl(F.rain, { validationRule: '>=0', validationText: t('Rainfall cannot be negative.', 'La pluie ne peut pas être négative.') }), yes(F.est)]);
  rows[T.st] = stations.map(([n, cd, e], i) => ({ [F.code]: cd, [F.sName]: n, [F.elev]: fr ? e : Math.round(e * 3.28), [F.since]: addDays(base0, -1200 + i * 150) }));
  rows[T.rd] = readings.map((m) => ({ [F.sId]: m.st, [F.day]: m.day, [F.hr]: m.hr, [F.temp]: m.temp, [F.hum]: m.hum, [F.pres]: m.pres, [F.wind]: m.wind, [F.rain]: m.rain, [F.est]: false }));
  rels(T.st, F.sId, T.rd, F.sId);

  // --- Queries ---
  const Q = { day: t('qryDailySummary', 'qryBilanJournalier'), last30: t('qryLast30Days', 'qry30DerniersJours'), hrs: t('qryLast72Hours', 'qry72DernièresHeures'), month: t('qryMonthlySummary', 'qryBilanMensuel'), alert: t('qryAlertDays', 'qryJoursAlerte'), matrix: t('qryRainByMonth', 'qryPluieParMois'), cnt: t('qryHoursPerStation', 'qryHeuresParStation'), recMax: t('qryRecordValues', 'qryValeursRecords'), rec: t('qryRecords', 'qryRecords') };
  q(Q.day, t('One line per station and day: lowest, highest and average temperature, rainfall and strongest wind (totals query).', 'Une ligne par station et par jour : températures mini, maxi, moyenne, pluie et vent maximal (requête d\'analyse).'),
    `SELECT ${c(T.rd, F.sId)}, ${c(T.st, F.sName)}, ${c(T.rd, F.day)}, Min(${c(T.rd, F.temp)}) AS [${F.tMin}], Max(${c(T.rd, F.temp)}) AS [${F.tMax}], Avg(${c(T.rd, F.temp)}) AS [${F.tAvg}], Sum(${c(T.rd, F.rain)}) AS [${F.rain}], Max(${c(T.rd, F.wind)}) AS [${F.wMax}], Count(*) AS [${F.hours}] FROM [${T.rd}] INNER JOIN [${T.st}] ON ${c(T.rd, F.sId)} = ${c(T.st, F.sId)} GROUP BY ${c(T.rd, F.sId)}, ${c(T.st, F.sName)}, ${c(T.rd, F.day)}`);
  q(Q.last30, t('Daily summary of the last 30 days (source of the reports).', 'Bilan journalier des 30 derniers jours (source des états).'), `SELECT * FROM [${Q.day}] WHERE [${F.day}] >= Date() - 30`);
  q(Q.hrs, t('Hourly readings of the last three days.', 'Relevés horaires des trois derniers jours.'), `SELECT ${c(T.rd, F.rId)}, ${c(T.st, F.sName)}, ${c(T.rd, F.day)}, ${c(T.rd, F.hr)}, ${c(T.rd, F.temp)}, ${c(T.rd, F.hum)}, ${c(T.rd, F.pres)}, ${c(T.rd, F.wind)}, ${c(T.rd, F.rain)}, ${c(T.rd, F.est)} FROM [${T.rd}] INNER JOIN [${T.st}] ON ${c(T.rd, F.sId)} = ${c(T.st, F.sId)} WHERE ${c(T.rd, F.day)} >= Date() - 3`);
  q(Q.month, t('Per station and month: average temperature, rainfall and strongest wind (source of the charts).', 'Par station et par mois : température moyenne, pluie et vent maximal (source des graphiques).'), `SELECT [${F.sName}], Format([${F.day}], "yyyy-mm") AS [${F.month}], Round(Avg([${F.tAvg}]), 1) AS [${F.tAvg}], Sum([${F.rain}]) AS [${F.rain}], Max([${F.wMax}]) AS [${F.wMax}] FROM [${Q.day}] GROUP BY [${F.sName}], Format([${F.day}], "yyyy-mm")`);
  q(Q.alert, t('Days with frost, heavy rain or strong wind in the last 60 days.', 'Jours de gel, de forte pluie ou de vent fort des 60 derniers jours.'),
    `SELECT [${F.sId}], [${F.sName}], [${F.day}], IIf([${F.rain}] >= ${THR.rain}, '${q2(AK.rain)}', IIf([${F.wMax}] >= ${THR.wind}, '${q2(AK.wind)}', '${q2(AK.frost)}')) AS [${F.kind}], Format([${F.day}], 'Short Date') & ' - ' & [${F.sName}] AS [${F.label}], IIf([${F.rain}] >= ${THR.rain}, Format([${F.rain}], '0.0') & ' ${U.rain}', IIf([${F.wMax}] >= ${THR.wind}, Format([${F.wMax}], '0') & ' ${U.wind}', Format([${F.tMin}], '0.0') & ' ${U.temp}')) AS [${F.shown}] FROM [${Q.day}] WHERE [${F.day}] >= Date() - 60 AND ([${F.rain}] >= ${THR.rain} Or [${F.wMax}] >= ${THR.wind} Or [${F.tMin}] <= ${THR.frost})`);
  q(Q.cnt, t('Hours logged by each station over the last 30 full days.', 'Heures relevées par chaque station sur les 30 derniers jours complets.'), `SELECT [${F.sName}], Sum([${F.hours}]) AS [${F.hours}] FROM [${Q.day}] WHERE [${F.day}] >= Date() - 30 AND [${F.day}] < Date() GROUP BY [${F.sName}]`);
  // records: the extreme of each station over the year, then the day it happened (a second pass joined on the value)
  Object.assign(F, N({ rHot: ['Hottest', 'PlusChaud'], rCold: ['Coldest', 'PlusFroid'], rWet: ['WettestDay', 'JourPluvieux'], rWind: ['Windiest', 'PlusVenteux'] }));
  q(Q.recMax, t('The extreme value of each station over the year.', 'La valeur extreme de chaque station sur l annee.'), `SELECT [${F.sId}], [${F.sName}], Max([${F.tMax}]) AS [h], Min([${F.tMin}]) AS [c], Max([${F.rain}]) AS [w], Max([${F.wMax}]) AS [v] FROM [${Q.day}] WHERE [${F.hours}] >= 20 GROUP BY [${F.sId}], [${F.sName}]`);
  q(Q.rec, t('Records of each station: hottest, coldest, wettest day, strongest wind, with the date.', 'Records de chaque station : jour le plus chaud, le plus froid, le plus pluvieux, vent le plus fort, avec la date.'),
    `SELECT [${Q.recMax}].[${F.sName}], Format([h], '0.0') & ' ${U.temp} - ' & Format(Min([dh].[${F.day}]), 'Short Date') AS [${F.rHot}], Format([c], '0.0') & ' ${U.temp} - ' & Format(Min([dc].[${F.day}]), 'Short Date') AS [${F.rCold}], Format([w], '0.0') & ' ${U.rain} - ' & Format(Min([dw].[${F.day}]), 'Short Date') AS [${F.rWet}], Format([v], '0') & ' ${U.wind} - ' & Format(Min([dv].[${F.day}]), 'Short Date') AS [${F.rWind}] FROM (((([${Q.recMax}] INNER JOIN [${Q.day}] AS [dh] ON [${Q.recMax}].[${F.sId}] = [dh].[${F.sId}] AND [dh].[${F.tMax}] = [${Q.recMax}].[h]) INNER JOIN [${Q.day}] AS [dc] ON [${Q.recMax}].[${F.sId}] = [dc].[${F.sId}] AND [dc].[${F.tMin}] = [${Q.recMax}].[c]) INNER JOIN [${Q.day}] AS [dw] ON [${Q.recMax}].[${F.sId}] = [dw].[${F.sId}] AND [dw].[${F.rain}] = [${Q.recMax}].[w]) INNER JOIN [${Q.day}] AS [dv] ON [${Q.recMax}].[${F.sId}] = [dv].[${F.sId}] AND [dv].[${F.wMax}] = [${Q.recMax}].[v]) GROUP BY [${Q.recMax}].[${F.sName}], [h], [c], [w], [v]`);
  dq(Q.matrix, t('Rainfall by month (rows) and station (columns): a crosstab.', 'Pluie par mois (lignes) et station (colonnes) : une analyse croisée.'), `TRANSFORM Sum([${F.rain}]) AS [${F.rain}] SELECT [${F.month}] FROM [${Q.month}] GROUP BY [${F.month}] PIVOT [${F.sName}]`);

  // --- Python: fill the missing hours ---
  const MOD = t('GapFilling', 'Comblement');
  const pre = [{ op: 'module.create', name: MOD, description: t('Adds the missing hours of the last 30 days: a linear interpolation between the readings around the gap, marked as estimated.', 'Ajoute les heures manquantes des 30 derniers jours : une interpolation linéaire entre les relevés qui encadrent le trou, marquée comme estimée.'),
    code: `${J(t('The Fill gaps button of the hourly list.', 'Le bouton Combler les trous de la liste horaire.'))}
import datetime
import basecraft

FIELDS = [${J(F.temp)}, ${J(F.hum)}, ${J(F.pres)}, ${J(F.wind)}]


def fill_gaps():
    ${J(t('For each station, finds the hours missing between two readings of the last 30 days and inserts interpolated readings (no rain), marked as estimated.', 'Pour chaque station, trouve les heures manquantes entre deux relevés des 30 derniers jours et insère des relevés interpolés (sans pluie), marqués comme estimés.'))}
    added = 0
    try:
        with transaction():
            for st in list(db.open_recordset(${J(`SELECT [${F.sId}] FROM [${T.st}]`)})):
                sid = st[${J(F.sId)}]
                known = {}
                sql = ${J(`SELECT [${F.day}], [${F.hr}], [${F.temp}], [${F.hum}], [${F.pres}], [${F.rWind}] FROM [${T.rd}] WHERE [${F.day}] >= Date() - 30 AND [${F.day}] < Date() AND [${F.sId}] = `)} + str(sid)
                for row in db.open_recordset(sql):
                    known[row[${J(F.day)}].toordinal() * 24 + row[${J(F.hr)}]] = row
                keys = sorted(known)
                for a, b in zip(keys, keys[1:]):
                    for key in range(a + 1, b):
                        share = (key - a) / (b - a)
                        vals = {f: known[a][f] + (known[b][f] - known[a][f]) * share for f in FIELDS}
                        day = datetime.date.fromordinal(key // 24)
                        db.execute(${J(`INSERT INTO [${T.rd}] ([${F.sId}], [${F.day}], [${F.hr}], [${F.temp}], [${F.hum}], [${F.pres}], [${F.rWind}], [${F.rain}], [${F.est}]) VALUES (`)} + str(sid) + ", DateSerial(" + str(day.year) + ", " + str(day.month) + ", " + str(day.day) + "), " + str(key % 24) + ", " + str(round(vals[${J(F.temp)}], 1)) + ", " + str(round(vals[${J(F.hum)}])) + ", " + str(round(vals[${J(F.pres)}], 2)) + ", " + str(round(vals[${J(F.wind)}], 1)) + ", 0, True)")
                        added += 1
    except basecraft.BaseCraftError as e:
        msgbox(${J(t('The gaps could not be filled: ', 'Les trous n\'ont pas pu être comblés : '))} + e.description, icon="critical", title=${J(meta.title[lang])})
        return
    me.requery()
    msgbox(str(added) + ${J(t(' missing hours added.', ' heures manquantes ajoutées.'))}, title=${J(meta.title[lang])})
` }];

  // --- Names ---
  const FRM = { dash: t('frmDashboard', 'frmTableauDeBord'), rd: t('frmReading', 'frmRelevé'), st: t('frmStation', 'frmStation'), dayList: t('frmDailyList', 'frmListeJournalière'), hrs: t('frmLast72Hours', 'frmDernièresHeures'), rec: t('frmRecords', 'frmRecords'), alertList: t('frmAlertList', 'frmListeAlertes'), chart: t('frmWeatherCharts', 'frmGraphiquesMétéo'),
    sub: t('sfrStationDays', 'sfrJoursStation') };
  const RPT = { day: t('rptDailySummary', 'rptBilanJournalier'), month: t('rptMonthlySummary', 'rptBilanMensuel') };
  const num = { TextAlign: 'right' }, dec = { Format: 'Standard', TextAlign: 'right' }, d1 = { Format: 'Fixed', TextAlign: 'right' };

  // --- Forms ---
  sublist(FRM.sub, t('Days of a station (subform)', 'Jours d\'une station (sous-formulaire)'), query(Q.last30), [[t('Date', 'Date'), F.day, 2.6, { Format: 'shortDate' }], [t(`Low (${U.temp})`, `Mini (${U.temp})`), F.tMin, 2.4, { ...d1, FormatConditions: fc(bad(`[${F.tMin}]<=${THR.frost}`)) }], [t(`High (${U.temp})`, `Maxi (${U.temp})`), F.tMax, 2.4, d1], [t(`Rain (${U.rain})`, `Pluie (${U.rain})`, ), F.rain, 2.4, { ...dec, FormatConditions: fc(warn(`[${F.rain}]>=${THR.rain}`)) }], [t(`Wind (${U.wind})`, `Vent (${U.wind})`), F.wMax, 2.4, d1], [t('Hours', 'Heures'), F.hours, 1.6, { ...num, FormatConditions: fc(bad(`[${F.hours}]<24`, { bold: false })) }]]);
  entry(FRM.st, t('Station file with the last 30 days', 'Fiche station avec les 30 derniers jours'), table(T.st), t('Station', 'Station'), t('Where it stands, and its daily summary', 'Où elle se trouve, et son bilan journalier'),
    [fld(F.sId, t('No.', 'N°'), 2, { name: 'txtStationID', props: { Locked: true, TabStop: false } }), fld(F.code, t('Code', 'Code'), 2.6), fld(F.sName, t('Name', 'Nom'), 6), fld(F.elev, t('Elevation (ft)', 'Altitude (m)'), 3, { props: num }), fld(F.since, t('Installed', 'Mise en service'), 3.4, { props: shortDate })],
    (y) => ({ height: 5.8, controls: [kick('lblDays', y + 0.1, t('DAYS', 'JOURS')), subctl('subDays', 1.2, y + 0.8, 16.6, 4.4, FRM.sub, F.sId)] }));
  entry(FRM.rd, t('Enter an hourly reading', 'Saisir un relevé horaire'), table(T.rd), t('Reading', 'Relevé'), t('For a station that does not send its readings by itself', 'Pour une station qui n\'envoie pas ses relevés toute seule'),
    [combo(F.sId, t('Station', 'Station'), 5.6, `SELECT ${F.sId}, ${F.sName} FROM ${T.st} ORDER BY ${F.sName}`), fld(F.day, t('Date', 'Date'), 3.4, { props: shortDate }), fld(F.hr, t('Hour', 'Heure'), 2, { props: num }), fld(F.temp, t(`Temperature (${U.temp})`, `Température (${U.temp})`), 3.6, { props: dec }), fld(F.hum, t('Humidity (%)', 'Humidité (%)'), 3, { props: num }),
      fld(F.pres, t(`Pressure (${U.pres})`, `Pression (${U.pres})`), 3.4, { props: dec }), fld(F.wind, t(`Wind (${U.wind})`, `Vent (${U.wind})`), 3, { props: dec }), fld(F.rain, t(`Rain (${U.rain})`, `Pluie (${U.rain})`), 3, { props: dec })]);
  lst(FRM.dayList, t('Daily summary of the last 30 days; frost in red, heavy rain in amber', 'Bilan journalier des 30 derniers jours ; gel en rouge, forte pluie en ambre'), query(Q.last30), t('Daily summary', 'Bilan journalier'), t('Latest day first', 'Dernier jour d\'abord'),
    [[t('Date', 'Date'), F.day, 2.4, { Format: 'shortDate' }], [t('Station', 'Station'), F.sName, 3.8], [t(`Low (${U.temp})`, `Mini (${U.temp})`), F.tMin, 2.4, { ...d1, FormatConditions: fc(bad(`[${F.tMin}]<=${THR.frost}`)) }], [t(`High (${U.temp})`, `Maxi (${U.temp})`), F.tMax, 2.4, d1], [t(`Rain (${U.rain})`, `Pluie (${U.rain})`), F.rain, 2.4, { ...dec, FormatConditions: fc(warn(`[${F.rain}]>=${THR.rain}`)) }], [t(`Wind (${U.wind})`, `Vent (${U.wind})`), F.wMax, 2.4, { ...d1, FormatConditions: fc(warn(`[${F.wMax}]>=${THR.wind}`)) }], [t('Hours', 'Heures'), F.hours, 1.6, { ...num, FormatConditions: fc(bad(`[${F.hours}]<24`, { bold: false })) }]],
    { totals: [[t('Days', 'Jours'), `=DCount("*","${Q.last30}")`, 0.8, 3, {}]], props: { OrderBy: `${F.day} DESC` } });
  lst(FRM.rec, t('Records of the year: the day each station was hottest, coldest, wettest and windiest', 'Records de l annee : le jour ou chaque station a eu le plus chaud, le plus froid, le plus de pluie et le plus de vent'), query(Q.rec), t('Records', 'Records'), t('Days with fewer than 20 hours logged are left out', 'Les jours de moins de 20 heures relevees sont ignores'),
    [[t('Station', 'Station'), F.sName, 2.4], [t('Hottest', 'Plus chaud'), F.rHot, 4.8], [t('Coldest', 'Plus froid'), F.rCold, 4.8], [t('Wettest day', 'Jour le plus pluvieux'), F.rWet, 4.8], [t('Windiest', 'Plus de vent'), F.rWind, 4.8]], { props: { OrderBy: F.sName } });
  lst(FRM.hrs, t('Hourly readings of the last three days; estimated hours in amber', 'Relevés horaires des trois derniers jours ; heures estimées en ambre'), query(Q.hrs), t('Last 72 hours', '72 dernières heures'), t('Press Fill gaps to add the hours a station missed in the last 30 days', 'Appuyez sur Combler pour ajouter les heures manquées par une station ces 30 derniers jours'),
    [[t('Date', 'Date'), F.day, 2.4, { Format: 'shortDate' }], [t('Hour', 'Heure'), F.hr, 1.4, num], [t('Station', 'Station'), F.sName, 3.4], [t(`Temp. (${U.temp})`, `Temp. (${U.temp})`), F.temp, 2.2, { ...d1, FormatConditions: fc(warn(`[${F.est}]=True`, { bold: false })) }], [t('Hum. (%)', 'Hum. (%)'), F.hum, 1.8, num], [t(`Wind (${U.wind})`, `Vent (${U.wind})`), F.wind, 2.2, d1], [t(`Rain (${U.rain})`, `Pluie (${U.rain})`), F.rain, 2.2, dec]],
    { totals: [[t('Readings', 'Relevés'), `=DCount("*","${Q.hrs}")`, 0.8, 3, {}]], footExtra: [k.button('btnFill', 5, 1.1, 6, t('Fill the gaps', 'Combler les trous'), '=fill_gaps()')], props: { OrderBy: `${F.day} DESC, ${F.hr} DESC` } });
  lst(FRM.alertList, t('Frost, heavy rain and strong wind days, last 60 days', 'Jours de gel, de forte pluie et de vent fort, 60 derniers jours'), query(Q.alert), t('Alert days', 'Jours d\'alerte'), t(`Frost at ${THR.frost}${U.temp} or below, rain from ${THR.rain} ${U.rain}, wind from ${THR.wind} ${U.wind}`, `Gel à ${THR.frost}${U.temp} ou moins, pluie à partir de ${THR.rain} ${U.rain}, vent à partir de ${THR.wind} ${U.wind}`),
    [[t('Date', 'Date'), F.day, 2.4, { Format: 'shortDate' }], [t('Station', 'Station'), F.sName, 4.4], [t('Alert', 'Alerte'), F.kind, 3, { FormatConditions: fc(bad(`[${F.kind}]='${q2(AK.frost)}'`), warn(`[${F.kind}]<>'${q2(AK.frost)}'`)) }], [t('Value', 'Valeur'), F.shown, 3, num]],
    { totals: [[t('Alert days', 'Jours d\'alerte'), `=DCount("*","${Q.alert}")`, 0.8, 3, {}]], props: { OrderBy: `${F.day} DESC` } });
  const cw = (W2) => (W2 - 2 * x.g - 0.4) / 2;
  page(FRM.chart, t('Temperature and rainfall per month', 'Température et pluie par mois'), t('Weather charts', 'Graphiques météo'), t('The seasons at each station', 'Les saisons de chaque station'), [
    chart('chtTemp', x.g, 0.3, cw(x.W), 8.6, { type: 'line', source: query(Q.month), axis: F.month, values: [F.tAvg], title: t(`Average temperature (${U.temp})`, `Température moyenne (${U.temp})`), series: [ser(F.tAvg, t('Average', 'Moyenne'), colors[0])] }),
    chart('chtRain', x.g + cw(x.W) + 0.4, 0.3, cw(x.W), 8.6, { type: 'barClustered', source: query(Q.month), axis: F.month, values: [F.rain], title: t(`Rainfall (${U.rain})`, `Pluie (${U.rain})`), sort: 'nameAsc', series: [ser(F.rain, t('Rainfall', 'Pluie'), colors[1])] })], 9.4);

  // --- Reports ---
  const reports = [
    rg({ name: RPT.day, desc: t('Daily summary of the last 30 days, one block per station', 'Bilan journalier des 30 derniers jours, un bloc par station'), source: query(Q.last30), title: t('Daily summary', 'Bilan journalier'), sub: t('Lowest, highest and average temperature, rainfall and wind', 'Températures mini, maxi et moyenne, pluie et vent'),
      group: { field: F.sName }, orderBy: `${F.sName}, ${F.day}`, grandLabel: t('All stations', 'Toutes les stations'), cols: [{ cap: t('Date', 'Date'), src: F.day, w: 3, fmt: 'Short Date' }, { cap: t('Low', 'Mini'), src: F.tMin, w: 2.2, align: 'right', fmt: 'Fixed' }, { cap: t('High', 'Maxi'), src: F.tMax, w: 2.2, align: 'right', fmt: 'Fixed' }, { cap: t('Average', 'Moyenne'), src: F.tAvg, w: 2.4, align: 'right', fmt: 'Fixed', avg: true }, { cap: t(`Rain (${U.rain})`, `Pluie (${U.rain})`), src: F.rain, w: 2.6, align: 'right', fmt: 'Standard', sum: true }, { cap: t(`Wind (${U.wind})`, `Vent (${U.wind})`), src: F.wMax, w: 2.6, align: 'right', fmt: 'Fixed' }] }),
    rg({ name: RPT.month, desc: t('Monthly summary, one block per station', 'Bilan mensuel, un bloc par station'), source: query(Q.month), title: t('Monthly summary', 'Bilan mensuel'), sub: t('Average temperature, rainfall and strongest wind of each month', 'Température moyenne, pluie et vent maximal de chaque mois'),
      group: { field: F.sName }, orderBy: `${F.sName}, ${F.month}`, grandLabel: t('All stations', 'Toutes les stations'), cols: [{ cap: t('Month', 'Mois'), src: F.month, w: 3.6 }, { cap: t(`Avg. temp. (${U.temp})`, `Temp. moy. (${U.temp})`), src: F.tAvg, w: 4, align: 'right', fmt: 'Fixed', avg: true }, { cap: t(`Rain (${U.rain})`, `Pluie (${U.rain})`), src: F.rain, w: 3.4, align: 'right', fmt: 'Standard', sum: true }, { cap: t(`Wind (${U.wind})`, `Vent (${U.wind})`), src: F.wMax, w: 3.4, align: 'right', fmt: 'Fixed' }] }),
  ];

  // --- Dashboard ---
  const rainWeek = t(`=Format(DSum("${F.rain}","${T.rd}","[${F.day}]>=Date()-7"),"0.0") & " ${U.rain}"`, `=Format(DSum("${F.rain}","${T.rd}","[${F.day}]>=Date()-7"),"0.0") & " ${U.rain}"`);
  const dashOps = x.dash({ name: FRM.dash, description: t('The weather dashboard', 'Le tableau de bord météo'), appTitle: t('Weather', 'Météo'),
    sub: t(`=DCount("*","Stations") & " stations · " & Format(DCount("*","Readings"),"#,##0") & " hourly readings"`, `=DCount("*","Stations") & " stations · " & Format(DCount("*","Relevés"),"#,##0") & " relevés horaires"`),
    nav: [[t('Overview', 'Vue d\'ensemble'), open(FRM.dash)], [t('Daily summary', 'Bilan journalier'), open(FRM.dayList)], [t('Hourly', 'Horaire'), open(FRM.hrs)], [t('Alert days', 'Jours d\'alerte'), open(FRM.alertList)], [t('Stations', 'Stations'), open(FRM.st)], [t('Charts', 'Graphiques'), open(FRM.chart)], [t('Monthly summary', 'Bilan mensuel'), x.openR(RPT.month)]],
    kpis: [[t('Rain, 7 days', 'Pluie, 7 jours'), t(`=Format(DSum("${F.rain}","${T.rd}","[${F.day}]>=Date()-7"),"0.0") & " ${U.rain}"`, `=Format(DSum("${F.rain}","${T.rd}","[${F.day}]>=Date()-7"),"0.0") & " ${U.rain}"`)], [t('Alerts, 60 days', 'Alertes, 60 jours'), `=DCount("*","${Q.alert}")`], [t('Missing hours', 'Heures manquantes'), `=30*24*DCount("*","${T.st}")-DCount("*","${T.rd}","[${F.day}]>=Date()-30 And [${F.day}]<Date()")`]],
    list: { source: Q.alert, name: F.label, qty: F.shown, unit: ' ', qtyWidth: 120, orderBy: `${F.day} DESC`, caption: t('Latest alert days', 'Derniers jours d\'alerte') },
    buttons: [[t('+ Enter a reading', '+ Saisir un relevé'), open(FRM.rd, { DataMode: 'add' })], [t('Daily report', 'État journalier'), x.openR(RPT.day)]], close: [t('Close', 'Fermer'), run(act('CloseDatabase'))] });

  const out = x.finish({ title: meta.title[lang], startupForm: FRM.dash, pre, post: reports,
    nav: [[t('Start', 'Pour commencer'), [`form:${FRM.dash}`]], [t('Data entry', 'Saisie'), [`form:${FRM.rd}`, `form:${FRM.st}`, `form:${FRM.hrs}`]], [t('Lists and charts', 'Listes et graphiques'), [`form:${FRM.dayList}`, `form:${FRM.alertList}`, `form:${FRM.rec}`, `form:${FRM.chart}`]],
      [t('Reports', 'États'), [`report:${RPT.day}`, `report:${RPT.month}`]], [t('Queries', 'Requêtes'), [Q.day, Q.last30, Q.hrs, Q.month, Q.alert, Q.cnt, Q.recMax, Q.rec, Q.matrix].map((n) => `query:${n}`)],
      [t('Data', 'Données'), [T.rd, T.st].map((n) => `table:${n}`)], [t('Behind the scenes', 'Dans les coulisses'), [`form:${FRM.dash}List`, `form:${FRM.sub}`, `module:${MOD}`]]] });
  out.ops.push(...dashOps);
  return out;
}
