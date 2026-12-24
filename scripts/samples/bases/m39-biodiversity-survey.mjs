// M39 Biodiversity survey (Encre). English and French from one structure: t(en, fr) picks the text.
// Monthly surveys of a few plots (woodland, meadow, wetland, hedgerow), species sightings, and a Python function that computes richness and the Shannon index.
import { CATEGORIES } from '../lib.mjs';
import { toolbox, todayIso, J, run, act, table, query, auto, text, int, dbl, date, fk, lk, addDays } from '../data/batch-m4.mjs';

export const meta = {
  id: 'm39', series: 'template', order: 39, style: 'encre', icon: 'Bird',
  category: CATEGORIES.field,
  title: { en: 'Biodiversity survey', fr: 'Inventaire de biodiversité' },
  description: { en: 'Monthly wildlife surveys of seven plots: species and conservation status, sightings per survey, species lists, and a Python button that computes the richness and Shannon diversity index of each plot.',
    fr: 'Des relevés mensuels de faune sur sept parcelles : espèces et statut de conservation, observations par relevé, listes d\'espèces, et un bouton Python qui calcule la richesse et l\'indice de Shannon de chaque parcelle.' },
  tags: { en: ['biodiversity', 'species', 'survey', 'wildlife', 'habitat', 'diversity index'], fr: ['biodiversité', 'espèces', 'inventaire', 'faune', 'habitat', 'indice de diversité'] },
};

export function build(lang) {
  const x = toolbox(lang, meta.style, 3901);
  const { t, r, k, N, tb, q, dq, rows, fc, bad, warn, good, open, rg, entry, lst, sublist, subctl, kick, page, chart, ser, colors, fld, combo, shortDate, rels } = x;
  const T = N({ sp: ['Species', 'Espèces'], plot: ['Plots', 'Parcelles'], ob: ['Observers', 'Observateurs'], sv: ['Surveys', 'Relevés'], si: ['Sightings', 'Observations'], dv: ['DiversityIndex', 'IndiceDiversité'] });
  const F = N({ spId: ['SpeciesID', 'EspèceID'], common: ['CommonName', 'NomCommun'], sci: ['ScientificName', 'NomScientifique'], grp: ['TaxonGroup', 'Groupe'], stat: ['ConservationStatus', 'StatutConservation'], plId: ['PlotID', 'ParcelleID'], plName: ['PlotName', 'NomParcelle'], hab: ['Habitat', 'Habitat'], ha: ['Hectares', 'Hectares'],
    obId: ['ObserverID', 'ObservateurID'], obName: ['ObserverName', 'NomObservateur'], svId: ['SurveyID', 'RelevéID'], day: ['SurveyDate', 'DateRelevé'], mins: ['Minutes', 'Minutes'], wx: ['Weather', 'Météo'], siId: ['SightingID', 'ObservationID'], ind: ['Individuals', 'Effectif'], beh: ['Behavior', 'Comportement'],
    year: ['SurveyYear', 'Année'], rich: ['Richness', 'Richesse'], total: ['TotalIndividuals', 'EffectifTotal'], sh: ['Shannon', 'Shannon'], nSv: ['Surveys', 'NbRelevés'], nSi: ['Sightings', 'NbObservations'], last: ['LastSeen', 'DernièreObservation'], first: ['FirstSeen', 'PremièreObservation'], month: ['Month', 'Mois'], label: ['SightingLabel', 'LibelléObservation'], nPlots: ['PlotsSeen', 'ParcellesVues'] });
  const GR = [t('Birds', 'Oiseaux'), t('Mammals', 'Mammifères'), t('Insects', 'Insectes'), t('Amphibians', 'Amphibiens')];
  const HAB = [t('Woodland', 'Bois'), t('Meadow', 'Prairie'), t('Wetland', 'Zone humide'), t('Hedgerow', 'Haie')];
  const WX = [t('Sunny', 'Ensoleillé'), t('Cloudy', 'Nuageux'), t('Light rain', 'Pluie fine'), t('Windy', 'Venteux')];
  const BEH = [t('Feeding', 'Alimentation'), t('Singing', 'Chant'), t('Flying', 'Vol'), t('Resting', 'Repos'), t('Nesting', 'Nidification')];
  const ST = { lc: t('Least concern', 'Préoccupation mineure'), nt: t('Near threatened', 'Quasi menacée') };
  const q2 = (s) => s.replace(/'/g, "''");
  const c = (a, b) => `[${a}].[${b}]`;

  // --- Data ---
  const base0 = todayIso();
  const nowYear = +base0.slice(0, 4);
  // [en, fr, scientific, group, status, habitat weights (Woodland, Meadow, Wetland, Hedgerow), active months [from, to], base count]
  const sp = [['Eurasian Robin', 'Rougegorge familier', 'Erithacus rubecula', 0, 0, [1, 0.3, 0.2, 0.9], [1, 12], 2], ['Great Tit', 'Mésange charbonnière', 'Parus major', 0, 0, [1, 0.2, 0.2, 0.8], [1, 12], 3], ['Blue Tit', 'Mésange bleue', 'Cyanistes caeruleus', 0, 0, [1, 0.2, 0.3, 0.8], [1, 12], 3],
    ['Common Blackbird', 'Merle noir', 'Turdus merula', 0, 0, [0.9, 0.5, 0.3, 1], [1, 12], 2], ['Song Thrush', 'Grive musicienne', 'Turdus philomelos', 0, 0, [0.8, 0.3, 0.2, 0.8], [1, 12], 1], ['Eurasian Wren', 'Troglodyte mignon', 'Troglodytes troglodytes', 0, 0, [0.8, 0.1, 0.5, 1], [1, 12], 1],
    ['Common Chaffinch', 'Pinson des arbres', 'Fringilla coelebs', 0, 0, [1, 0.3, 0.1, 0.7], [1, 12], 4], ['Eurasian Jay', 'Geai des chênes', 'Garrulus glandarius', 0, 0, [0.9, 0.1, 0.1, 0.3], [1, 12], 1], ['Great Spotted Woodpecker', 'Pic épeiche', 'Dendrocopos major', 0, 0, [0.9, 0.05, 0.1, 0.2], [1, 12], 1],
    ['Common Buzzard', 'Buse variable', 'Buteo buteo', 0, 0, [0.4, 0.7, 0.2, 0.2], [1, 12], 1], ['Barn Swallow', 'Hirondelle rustique', 'Hirundo rustica', 0, 0, [0.05, 0.9, 0.8, 0.2], [4, 9], 6], ['Eurasian Skylark', 'Alouette des champs', 'Alauda arvensis', 0, 1, [0, 1, 0.1, 0.1], [1, 12], 3],
    ['Grey Heron', 'Héron cendré', 'Ardea cinerea', 0, 0, [0, 0.1, 1, 0], [1, 12], 1], ['Mallard', 'Canard colvert', 'Anas platyrhynchos', 0, 0, [0, 0.05, 1, 0], [1, 12], 5], ['Common Kingfisher', 'Martin-pêcheur d\'Europe', 'Alcedo atthis', 0, 0, [0, 0, 0.8, 0], [1, 12], 1],
    ['Red Fox', 'Renard roux', 'Vulpes vulpes', 1, 0, [0.5, 0.6, 0.2, 0.5], [1, 12], 1], ['European Hedgehog', 'Hérisson d\'Europe', 'Erinaceus europaeus', 1, 1, [0.4, 0.3, 0.1, 0.8], [4, 10], 1], ['Roe Deer', 'Chevreuil', 'Capreolus capreolus', 1, 0, [0.8, 0.5, 0.1, 0.4], [1, 12], 2],
    ['Red Squirrel', 'Écureuil roux', 'Sciurus vulgaris', 1, 0, [0.8, 0, 0, 0.1], [1, 12], 1], ['European Hare', 'Lièvre d\'Europe', 'Lepus europaeus', 1, 0, [0, 0.9, 0, 0.2], [1, 12], 1],
    ['Red Admiral', 'Vulcain', 'Vanessa atalanta', 2, 0, [0.3, 0.9, 0.4, 0.8], [4, 10], 2], ['Brimstone', 'Citron', 'Gonepteryx rhamni', 2, 0, [0.5, 0.6, 0.3, 0.9], [3, 9], 1], ['Marbled White', 'Demi-deuil', 'Melanargia galathea', 2, 0, [0, 1, 0, 0.3], [6, 8], 4], ['Common Blue', 'Azuré commun', 'Polyommatus icarus', 2, 0, [0, 1, 0.1, 0.3], [5, 9], 3],
    ['Western Honey Bee', 'Abeille mellifère', 'Apis mellifera', 2, 0, [0.3, 1, 0.3, 0.9], [3, 10], 6], ['Seven-spot Ladybird', 'Coccinelle à sept points', 'Coccinella septempunctata', 2, 0, [0.3, 0.8, 0.2, 1], [3, 10], 3],
    ['Common Frog', 'Grenouille rousse', 'Rana temporaria', 3, 0, [0.3, 0.2, 1, 0.1], [2, 10], 3], ['Common Toad', 'Crapaud commun', 'Bufo bufo', 3, 0, [0.5, 0.1, 0.9, 0.2], [3, 10], 2], ['Great Crested Newt', 'Triton crêté', 'Triturus cristatus', 3, 0, [0.1, 0, 1, 0], [3, 8], 1]];
  const plots = [[t('Oak Wood', 'Bois des Chênes'), 0, 14.5], [t('Beech Copse', 'Hêtraie du Coteau'), 0, 6.2], [t('Mill Meadow', 'Prairie du Moulin'), 1, 9.8], [t('Wild Flower Strip', 'Bande fleurie'), 1, 1.4], [t('Reed Pond', 'Étang aux Roseaux'), 2, 3.1], [t('Willow Fen', 'Marais des Saules'), 2, 5.6], [t('Old Hedgerow', 'Vieille haie'), 3, 0.8]];
  const observers = Array.from({ length: 4 }, (_, i) => { const p = x.person(i + 51); return { [F.obName]: `${p.first} ${p.last}` }; });
  const surveys = [], sights = [];
  for (let pi = 0; pi < plots.length; pi++) {
    for (let m = 0; m < 18; m++) {
      const off = -540 + m * 30 + pi * 3 + r.rnd(3);
      if (off > -3) continue;
      const day = addDays(base0, off), month = +day.slice(5, 7), svId = surveys.length + 1;
      surveys.push({ plot: pi + 1, ob: 1 + ((pi + m) % 4), day, mins: [45, 60, 90, 120][r.rnd(4)], wx: WX[r.rnd(4)] });
      sp.forEach((s, si) => {
        const [, , , , , w, [a, b], base] = s;
        if (month < a || month > b) return;
        if (!r.chance(w[plots[pi][1]] * (month >= 11 || month <= 2 ? 0.55 : 0.8))) return;
        sights.push({ sv: svId, sp: si + 1, ind: 1 + r.rnd(Math.max(1, base * 2 - 1)), beh: BEH[r.rnd(5)] });
      });
    }
  }
  // Shannon index of last year, computed the way the Python function does it
  const idx = (year) => plots.map((_, pi) => {
    const counts = {}; sights.forEach((s) => { const sv = surveys[s.sv - 1]; if (sv.plot === pi + 1 && +sv.day.slice(0, 4) === year) counts[s.sp] = (counts[s.sp] || 0) + s.ind; });
    const n = Object.values(counts).reduce((a, b) => a + b, 0);
    return { plot: pi + 1, year, rich: Object.keys(counts).length, total: n, sh: n ? Math.round(-Object.values(counts).reduce((a, v) => a + (v / n) * Math.log(v / n), 0) * 100) / 100 : 0 };
  }).filter((d) => d.total > 0);
  const years = [...new Set(surveys.map((sv) => +sv.day.slice(0, 4)))].sort(), prev = years.flatMap((y) => idx(y));

  tb(T.sp, t('The species that can be seen, with their group and conservation status.', 'Les espèces que l\'on peut voir, avec leur groupe et leur statut de conservation.'), [auto(F.spId), text(F.common, 60, { required: true, indexed: 'yesNoDuplicates' }), text(F.sci, 60), text(F.grp, 20, { required: true, lookup: { kind: 'values', values: GR, limitToList: true } }),
    text(F.stat, 30, { required: true, defaultValue: `"${ST.lc}"`, lookup: { kind: 'values', values: Object.values(ST), limitToList: true } })]);
  tb(T.plot, t('The surveyed plots and their habitat.', 'Les parcelles inventoriées et leur habitat.'), [auto(F.plId), text(F.plName, 60, { required: true }), text(F.hab, 20, { required: true, lookup: { kind: 'values', values: HAB, limitToList: true } }), dbl(F.ha, { validationRule: '>0', validationText: t('The area must be above zero.', 'La surface doit être supérieure à zéro.') })]);
  tb(T.ob, t('The people who survey.', 'Les personnes qui font les relevés.'), [auto(F.obId), text(F.obName, 60, { required: true })]);
  tb(T.sv, t('One visit to a plot.', 'Une visite sur une parcelle.'), [auto(F.svId), fk(F.plId, { lookup: lk(`SELECT ${F.plId}, ${F.plName} FROM ${T.plot} ORDER BY ${F.plName}`, [0, 3800]) }), fk(F.obId, { lookup: lk(`SELECT ${F.obId}, ${F.obName} FROM ${T.ob} ORDER BY ${F.obName}`, [0, 3400]) }),
    date(F.day, { required: true, defaultValue: 'Date()', indexed: 'yesDuplicates', validationRule: '<=Date()', validationText: t('A survey cannot be in the future.', 'Un relevé ne peut pas être dans le futur.') }), int(F.mins, { defaultValue: '60', validationRule: 'Between 5 And 480', validationText: t('A survey lasts 5 to 480 minutes.', 'Un relevé dure de 5 à 480 minutes.') }),
    text(F.wx, 20, { lookup: { kind: 'values', values: WX, limitToList: true } })]);
  tb(T.si, t('A species seen during a survey, with the number of individuals.', 'Une espèce vue pendant un relevé, avec le nombre d\'individus.'), [auto(F.siId), fk(F.svId), fk(F.spId, { lookup: lk(`SELECT ${F.spId}, ${F.common} FROM ${T.sp} ORDER BY ${F.common}`, [0, 4200]) }),
    int(F.ind, { required: true, defaultValue: '1', validationRule: '>0', validationText: t('Count at least one individual.', 'Comptez au moins un individu.') }), text(F.beh, 20, { lookup: { kind: 'values', values: BEH, limitToList: true } })]);
  tb(T.dv, t('Richness and Shannon index of each plot and year, written by the Python function.', 'Richesse et indice de Shannon de chaque parcelle et année, écrits par la fonction Python.'), [auto('DiversityID'), fk(F.plId, { lookup: lk(`SELECT ${F.plId}, ${F.plName} FROM ${T.plot} ORDER BY ${F.plName}`, [0, 3800]) }), int(F.year, { required: true }), int(F.rich), int(F.total), dbl(F.sh)]);
  rows[T.sp] = sp.map(([e, f, sc, g, s]) => ({ [F.common]: t(e, f), [F.sci]: sc, [F.grp]: GR[g], [F.stat]: s ? ST.nt : ST.lc }));
  rows[T.plot] = plots.map(([n, h, a]) => ({ [F.plName]: n, [F.hab]: HAB[h], [F.ha]: a })); rows[T.ob] = observers;
  rows[T.sv] = surveys.map((s) => ({ [F.plId]: s.plot, [F.obId]: s.ob, [F.day]: s.day, [F.mins]: s.mins, [F.wx]: s.wx }));
  rows[T.si] = sights.map((s) => ({ [F.svId]: s.sv, [F.spId]: s.sp, [F.ind]: s.ind, [F.beh]: s.beh }));
  rows[T.dv] = prev.map((d) => ({ [F.plId]: d.plot, [F.year]: d.year, [F.rich]: d.rich, [F.total]: d.total, [F.sh]: d.sh }));
  rels(T.plot, F.plId, T.sv, F.plId); rels(T.ob, F.obId, T.sv, F.obId); rels(T.sv, F.svId, T.si, F.svId); rels(T.sp, F.spId, T.si, F.spId); rels(T.plot, F.plId, T.dv, F.plId);

  // --- Queries ---
  const Q = { det: t('qrySightingDetail', 'qryDétailObservations'), tot: t('qrySpeciesTotals', 'qryTotauxEspèces'), recent: t('qryRecentSightings', 'qryObservationsRécentes'), svs: t('qrySurveyDetail', 'qryDétailRelevés'), plot: t('qryPlotSummary', 'qryBilanParcelles'), div: t('qryDiversity', 'qryDiversité'),
    month: t('qrySightingsByMonth', 'qryObservationsParMois'), grp: t('qryIndividualsByGroup', 'qryEffectifsParGroupe'), matrix: t('qryGroupByHabitat', 'qryGroupeParHabitat') };
  q(Q.det, t('Every sighting with the survey date, plot, habitat and species.', 'Chaque observation avec la date du relevé, la parcelle, l\'habitat et l\'espèce.'),
    `SELECT ${c(T.si, F.siId)}, ${c(T.si, F.svId)}, ${c(T.sv, F.plId)}, ${c(T.plot, F.plName)}, ${c(T.plot, F.hab)}, ${c(T.sv, F.day)}, ${c(T.si, F.spId)}, ${c(T.sp, F.common)}, ${c(T.sp, F.sci)}, ${c(T.sp, F.grp)}, ${c(T.sp, F.stat)}, ${c(T.si, F.ind)}, ${c(T.si, F.beh)}, ${c(T.sp, F.common)} & ' - ' & ${c(T.plot, F.plName)} AS [${F.label}] FROM ((([${T.si}] INNER JOIN [${T.sv}] ON ${c(T.si, F.svId)} = ${c(T.sv, F.svId)}) INNER JOIN [${T.plot}] ON ${c(T.sv, F.plId)} = ${c(T.plot, F.plId)}) INNER JOIN [${T.sp}] ON ${c(T.si, F.spId)} = ${c(T.sp, F.spId)})`);
  q(Q.tot, t('Individuals, surveys and last sighting of each species (totals query).', 'Individus, relevés et dernière observation de chaque espèce (requête d\'analyse).'), `SELECT [${F.spId}], [${F.common}], [${F.sci}], [${F.grp}], [${F.stat}], Sum([${F.ind}]) AS [${F.total}], Count(*) AS [${F.nSi}], Min([${F.day}]) AS [${F.first}], Max([${F.day}]) AS [${F.last}] FROM [${Q.det}] GROUP BY [${F.spId}], [${F.common}], [${F.sci}], [${F.grp}], [${F.stat}]`);
  q(Q.recent, t('Sightings of the last 90 days.', 'Observations des 90 derniers jours.'), `SELECT * FROM [${Q.det}] WHERE [${F.day}] >= Date() - 90`);
  q(Q.svs, t('Surveys with the plot, observer and number of species seen.', 'Relevés avec la parcelle, l\'observateur et le nombre d\'espèces vues.'), `SELECT ${c(T.sv, F.svId)}, ${c(T.plot, F.plName)}, ${c(T.ob, F.obName)}, ${c(T.sv, F.day)}, ${c(T.sv, F.mins)}, ${c(T.sv, F.wx)}, Count(${c(T.si, F.siId)}) AS [${F.rich}] FROM (([${T.sv}] INNER JOIN [${T.plot}] ON ${c(T.sv, F.plId)} = ${c(T.plot, F.plId)}) INNER JOIN [${T.ob}] ON ${c(T.sv, F.obId)} = ${c(T.ob, F.obId)}) LEFT JOIN [${T.si}] ON ${c(T.sv, F.svId)} = ${c(T.si, F.svId)} GROUP BY ${c(T.sv, F.svId)}, ${c(T.plot, F.plName)}, ${c(T.ob, F.obName)}, ${c(T.sv, F.day)}, ${c(T.sv, F.mins)}, ${c(T.sv, F.wx)}`);
  q(Q.plot, t('Surveys, sightings and individuals of each plot.', 'Relevés, observations et individus de chaque parcelle.'), `SELECT [${F.plName}], [${F.hab}], Count(*) AS [${F.nSi}], Sum([${F.ind}]) AS [${F.total}], Max([${F.day}]) AS [${F.last}] FROM [${Q.det}] GROUP BY [${F.plName}], [${F.hab}]`);
  q(Q.div, t('Richness and Shannon index of each plot and year.', 'Richesse et indice de Shannon de chaque parcelle et année.'), `SELECT ${c(T.dv, F.year)}, ${c(T.plot, F.plName)}, ${c(T.plot, F.hab)}, ${c(T.dv, F.rich)}, ${c(T.dv, F.total)}, ${c(T.dv, F.sh)} FROM [${T.dv}] INNER JOIN [${T.plot}] ON ${c(T.dv, F.plId)} = ${c(T.plot, F.plId)}`);
  q(Q.month, t('Individuals seen per month (source of the chart).', 'Individus vus par mois (source du graphique).'), `SELECT Format([${F.day}], "yyyy-mm") AS [${F.month}], Sum([${F.ind}]) AS [${F.total}] FROM [${Q.det}] GROUP BY Format([${F.day}], "yyyy-mm")`);
  q(Q.grp, t('Individuals seen per group (source of the chart).', 'Individus vus par groupe (source du graphique).'), `SELECT [${F.grp}], Sum([${F.ind}]) AS [${F.total}] FROM [${Q.det}] GROUP BY [${F.grp}]`);
  dq(Q.matrix, t('Individuals by group (rows) and habitat (columns): a crosstab.', 'Individus par groupe (lignes) et habitat (colonnes) : une analyse croisée.'), `TRANSFORM Sum([${F.ind}]) AS [${F.total}] SELECT [${F.grp}] FROM [${Q.det}] GROUP BY [${F.grp}] PIVOT [${F.hab}]`);

  // --- Python: richness and Shannon index ---
  const MOD = t('DiversityCalc', 'CalculDiversité');
  const pre = [{ op: 'module.create', name: MOD, description: t('Computes, for every year with surveys, the richness and the Shannon index of each plot from its sightings.', 'Calcule, pour chaque année avec des relevés, la richesse et l\'indice de Shannon de chaque parcelle à partir de ses observations.'),
    code: `${J(t('The Compute indices button of the diversity list.', 'Le bouton Calculer les indices de la liste de diversité.'))}
import datetime
import math
import basecraft


def compute_indices():
    ${J(t('Rewrites the rows of every year with surveys: richness (species seen), individuals and Shannon index H = -sum(p ln p) of each plot.', 'Réécrit les lignes de chaque année avec des relevés : richesse (espèces vues), individus et indice de Shannon H = -somme(p ln p) de chaque parcelle.'))}
    years = sorted(int(row["Y"]) for row in db.open_recordset(${J(`SELECT DISTINCT Format([${F.day}], "yyyy") AS [Y] FROM [${Q.det}]`)}))
    written = 0
    try:
        with transaction():
            db.execute(${J(`DELETE FROM [${T.dv}]`)})
            for year in years:
                for plot in list(db.open_recordset(${J(`SELECT [${F.plId}] FROM [${T.plot}]`)})):
                    pid = plot[${J(F.plId)}]
                    sql = ${J(`SELECT [${F.spId}], Sum([${F.ind}]) AS [N] FROM [${Q.det}] WHERE [${F.day}] >= DateSerial(`)} + str(year) + ${J(`, 1, 1) AND [${F.day}] < DateSerial(`)} + str(year + 1) + ${J(`, 1, 1) AND [${F.plId}] = `)} + str(pid) + ${J(` GROUP BY [${F.spId}]`)}
                    counts = [row["N"] for row in db.open_recordset(sql)]
                    total = sum(counts)
                    if total == 0:
                        continue
                    shannon = -sum((n / total) * math.log(n / total) for n in counts)
                    db.execute(${J(`INSERT INTO [${T.dv}] ([${F.plId}], [${F.year}], [${F.rich}], [${F.total}], [${F.sh}]) VALUES (`)} + str(pid) + ", " + str(year) + ", " + str(len(counts)) + ", " + str(total) + ", " + str(round(shannon, 2)) + ")")
                    written += 1
    except basecraft.BaseCraftError as e:
        msgbox(${J(t('The indices could not be computed: ', 'Les indices n\'ont pas pu être calculés : '))} + e.description, icon="critical", title=${J(meta.title[lang])})
        return
    me.requery()
    msgbox(str(written) + ${J(t(' plot-years computed (', ' parcelles-années calculées ('))} + str(len(years)) + ${J(t(' years).', ' années).'))}, title=${J(meta.title[lang])})
` }];

  // --- Names ---
  const FRM = { dash: t('frmDashboard', 'frmTableauDeBord'), sv: t('frmSurvey', 'frmRelevé'), si: t('frmSighting', 'frmObservation'), sp: t('frmSpecies', 'frmEspèce'), spList: t('frmSpeciesList', 'frmListeEspèces'), divList: t('frmDiversityList', 'frmListeDiversité'), recList: t('frmRecentSightings', 'frmObservationsRécentes'), chart: t('frmSurveyCharts', 'frmGraphiquesInventaire'),
    subSv: t('sfrSurveySightings', 'sfrObservationsRelevé'), subSp: t('sfrSpeciesSightings', 'sfrObservationsEspèce') };
  const RPT = { list: t('rptSpeciesChecklist', 'rptListeEspèces'), plot: t('rptPlotLog', 'rptJournalParcelles') };
  const num = { TextAlign: 'right' }, dec = { Format: 'Standard', TextAlign: 'right' };
  const stFmt = (src) => ({ FormatConditions: fc(warn(`[${src}]='${q2(ST.nt)}'`, { bold: false })) });

  // --- Forms ---
  sublist(FRM.subSv, t('Sightings of a survey (subform)', 'Observations d\'un relevé (sous-formulaire)'), table(T.si), [[t('Species', 'Espèce'), F.spId, 5.4, {}], [t('Individuals', 'Effectif'), F.ind, 2.4, num], [t('Behavior', 'Comportement'), F.beh, 3.4]]);
  sublist(FRM.subSp, t('Sightings of a species (subform)', 'Observations d\'une espèce (sous-formulaire)'), query(Q.det), [[t('Date', 'Date'), F.day, 2.6, { Format: 'shortDate' }], [t('Plot', 'Parcelle'), F.plName, 4.2], [t('Habitat', 'Habitat'), F.hab, 2.8], [t('Individuals', 'Effectif'), F.ind, 2.2, num], [t('Behavior', 'Comportement'), F.beh, 3]]);
  entry(FRM.sv, t('Survey with its sightings', 'Relevé avec ses observations'), table(T.sv), t('Survey', 'Relevé'), t('One visit to a plot; add each species seen in the list below', 'Une visite sur une parcelle ; ajoutez chaque espèce vue dans la liste ci-dessous'),
    [fld(F.svId, t('No.', 'N°'), 2, { name: 'txtSurveyID', props: { Locked: true, TabStop: false } }), combo(F.plId, t('Plot', 'Parcelle'), 6, `SELECT ${F.plId}, ${F.plName} FROM ${T.plot} ORDER BY ${F.plName}`), combo(F.obId, t('Observer', 'Observateur'), 5.4, `SELECT ${F.obId}, ${F.obName} FROM ${T.ob} ORDER BY ${F.obName}`), fld(F.day, t('Date', 'Date'), 3.4, { props: shortDate }), fld(F.mins, t('Minutes', 'Minutes'), 2.2, { props: num }),
      fld(F.wx, t('Weather', 'Météo'), 3.6, { kind: 'comboBox', props: { RowSourceType: 'valueList', RowSource: WX.join(';'), ColumnCount: 1, BoundColumn: 1, LimitToList: true } })],
    (y) => ({ height: 5.8, controls: [kick('lblSightings', y + 0.1, t('SIGHTINGS', 'OBSERVATIONS')), subctl('subSightings', 1.2, y + 0.8, 12.6, 4.4, FRM.subSv, F.svId)] }));
  entry(FRM.si, t('Add a sighting', 'Ajouter une observation'), table(T.si), t('Sighting', 'Observation'), t('A species seen during a survey', 'Une espèce vue pendant un relevé'),
    [combo(F.svId, t('Survey', 'Relevé'), 8, `SELECT ${F.svId}, ${F.plName} & ' - ' & Format(${F.day}, 'Short Date') FROM ${Q.svs} ORDER BY ${F.day} DESC`), combo(F.spId, t('Species', 'Espèce'), 6, `SELECT ${F.spId}, ${F.common} FROM ${T.sp} ORDER BY ${F.common}`), fld(F.ind, t('Individuals', 'Effectif'), 2.6, { props: num }),
      fld(F.beh, t('Behavior', 'Comportement'), 3.4, { kind: 'comboBox', props: { RowSourceType: 'valueList', RowSource: BEH.join(';'), ColumnCount: 1, BoundColumn: 1, LimitToList: true } })]);
  entry(FRM.sp, t('Species file with its sightings', 'Fiche espèce avec ses observations'), table(T.sp), t('Species', 'Espèce'), t('Names, group, status and every sighting', 'Noms, groupe, statut et toutes les observations'),
    [fld(F.spId, t('No.', 'N°'), 2, { name: 'txtSpeciesID', props: { Locked: true, TabStop: false } }), fld(F.common, t('Common name', 'Nom commun'), 6), fld(F.sci, t('Scientific name', 'Nom scientifique'), 6), fld(F.grp, t('Group', 'Groupe'), 3.4, { kind: 'comboBox', props: { RowSourceType: 'valueList', RowSource: GR.join(';'), ColumnCount: 1, BoundColumn: 1, LimitToList: true } }),
      fld(F.stat, t('Status', 'Statut'), 4.6, { kind: 'comboBox', props: { RowSourceType: 'valueList', RowSource: Object.values(ST).join(';'), ColumnCount: 1, BoundColumn: 1, LimitToList: true } })],
    (y) => ({ height: 5.8, controls: [kick('lblSeen', y + 0.1, t('SIGHTINGS', 'OBSERVATIONS')), subctl('subSeen', 1.2, y + 0.8, 16.2, 4.4, FRM.subSp, F.spId)] }));
  lst(FRM.spList, t('Species seen, with their totals; near threatened in amber', 'Espèces vues, avec leurs totaux ; quasi menacées en ambre'), query(Q.tot), t('Species', 'Espèces'), t('Most numerous first', 'Les plus nombreuses d\'abord'),
    [[t('Species', 'Espèce'), F.common, 4, ], [t('Scientific name', 'Nom scientifique'), F.sci, 3.8], [t('Group', 'Groupe'), F.grp, 2.6], [t('Status', 'Statut'), F.stat, 3.4, stFmt(F.stat)], [t('Individuals', 'Effectif'), F.total, 2.2, { ...dec }], [t('First seen', 'Première vue'), F.first, 2.4, { Format: 'shortDate' }], [t('Last seen', 'Dernière vue'), F.last, 2.4, { Format: 'shortDate' }]],
    { totals: [[t('Species', 'Espèces'), `=DCount("*","${Q.tot}")`, 0.8, 3, {}]], props: { OrderBy: `${F.total} DESC` } });
  lst(FRM.recList, t('Sightings of the last 90 days', 'Observations des 90 derniers jours'), query(Q.recent), t('Recent sightings', 'Observations récentes'), t('Latest first', 'Les plus récentes d\'abord'),
    [[t('Date', 'Date'), F.day, 2.4, { Format: 'shortDate' }], [t('Species', 'Espèce'), F.common, 4.2], [t('Plot', 'Parcelle'), F.plName, 4], [t('Individuals', 'Effectif'), F.ind, 2.2, num], [t('Status', 'Statut'), F.stat, 3.4, stFmt(F.stat)]],
    { totals: [[t('Sightings', 'Observations'), `=DCount("*","${Q.recent}")`, 0.8, 3, {}]], props: { OrderBy: `${F.day} DESC` } });
  lst(FRM.divList, t('Richness and Shannon index per plot and year', 'Richesse et indice de Shannon par parcelle et par année'), query(Q.div), t('Diversity', 'Diversité'), t('Press Compute to write this year\'s indices from the sightings', 'Appuyez sur Calculer pour écrire les indices de cette année à partir des observations'),
    [[t('Year', 'Année'), F.year, 1.8, { Format: '0', TextAlign: 'right' }], [t('Plot', 'Parcelle'), F.plName, 4.6], [t('Habitat', 'Habitat'), F.hab, 2.8], [t('Species', 'Espèces'), F.rich, 2.2, num], [t('Individuals', 'Individus'), F.total, 2.4, num], [t('Shannon', 'Shannon'), F.sh, 2.2, { Format: 'Fixed', TextAlign: 'right', FormatConditions: fc(good(`[${F.sh}]>=2.5`, { bold: false }), warn(`[${F.sh}]<1.8`, { bold: false })) }]],
    { totals: [[t('Rows', 'Lignes'), `=DCount("*","${Q.div}")`, 0.8, 3, {}]], footExtra: [k.button('btnCompute', 5, 1.1, 6.4, t('Compute the indices', 'Calculer les indices'), '=compute_indices()')], props: { OrderBy: `${F.year} DESC, ${F.sh} DESC` } });
  const cw = (W2) => (W2 - 2 * x.g - 0.4) / 2;
  page(FRM.chart, t('Individuals per month and per group', 'Individus par mois et par groupe'), t('Survey charts', 'Graphiques de l\'inventaire'), t('When and what is seen', 'Quand et quoi on observe'), [
    chart('chtMonth', x.g, 0.3, cw(x.W), 8.6, { type: 'line', source: query(Q.month), axis: F.month, values: [F.total], title: t('Individuals seen per month', 'Individus vus par mois'), series: [ser(F.total, t('Individuals', 'Individus'), colors[0])] }),
    chart('chtGroup', x.g + cw(x.W) + 0.4, 0.3, cw(x.W), 8.6, { type: 'barClustered', source: query(Q.grp), axis: F.grp, values: [F.total], title: t('Individuals per group', 'Individus par groupe'), sort: 'valueDesc', series: [ser(F.total, t('Individuals', 'Individus'), colors[1])] })], 9.4);

  // --- Reports ---
  const reports = [
    rg({ name: RPT.list, desc: t('Species checklist, one block per group', 'Liste des espèces, un bloc par groupe'), source: query(Q.tot), title: t('Species checklist', 'Liste des espèces'), sub: t('Every species seen, with its status and totals', 'Chaque espèce vue, avec son statut et ses totaux'),
      group: { field: F.grp }, orderBy: `${F.grp}, ${F.common}`, grandLabel: t('All groups', 'Tous les groupes'), cols: [{ cap: t('Species', 'Espèce'), src: F.common, w: 4.6 }, { cap: t('Scientific name', 'Nom scientifique'), src: F.sci, w: 4.4 }, { cap: t('Status', 'Statut'), src: F.stat, w: 3.8 }, { cap: t('Sightings', 'Observ.'), src: F.nSi, w: 2, align: 'right', fmt: 'Standard', sum: true }, { cap: t('Individuals', 'Effectif'), src: F.total, w: 2.4, align: 'right', fmt: 'Standard', sum: true }] }),
    rg({ name: RPT.plot, desc: t('Sightings of the last 90 days, one block per plot', 'Observations des 90 derniers jours, un bloc par parcelle'), source: query(Q.recent), title: t('Plot log', 'Journal des parcelles'), sub: t('What was seen on each plot in the last 90 days', 'Ce qui a été vu sur chaque parcelle ces 90 derniers jours'),
      group: { field: F.plName }, orderBy: `${F.plName}, ${F.day}, ${F.common}`, grandLabel: t('All plots', 'Toutes les parcelles'), cols: [{ cap: t('Date', 'Date'), src: F.day, w: 3, fmt: 'Short Date' }, { cap: t('Species', 'Espèce'), src: F.common, w: 5.6 }, { cap: t('Behavior', 'Comportement'), src: F.beh, w: 3.6 }, { cap: t('Individuals', 'Effectif'), src: F.ind, w: 2.4, align: 'right', fmt: 'Standard', sum: true }] }),
  ];

  // --- Dashboard ---
  const dashOps = x.dash({ name: FRM.dash, description: t('The survey dashboard', 'Le tableau de bord de l\'inventaire'), appTitle: t('Biodiversity', 'Biodiversité'),
    sub: t(`=DCount("*","Plots") & " plots · " & DCount("*","Species") & " species listed"`, `=DCount("*","Parcelles") & " parcelles · " & DCount("*","Espèces") & " espèces listées"`),
    nav: [[t('Overview', 'Vue d\'ensemble'), open(FRM.dash)], [t('Species', 'Espèces'), open(FRM.spList)], [t('Recent', 'Récentes'), open(FRM.recList)], [t('New survey', 'Nouveau relevé'), open(FRM.sv, { DataMode: 'add' })], [t('Diversity', 'Diversité'), open(FRM.divList)], [t('Charts', 'Graphiques'), open(FRM.chart)], [t('Checklist', 'Liste d\'espèces'), x.openR(RPT.list)]],
    kpis: [[t('Surveys, 90 days', 'Relevés, 90 jours'), `=DCount("*","${T.sv}","[${F.day}]>=Date()-90")`], [t('Species seen', 'Espèces vues'), `=DCount("*","${Q.tot}")`], [t('Near threatened', 'Quasi menacées'), `=DCount("*","${Q.tot}","[${F.stat}]='${q2(ST.nt)}'")`]],
    list: { source: Q.recent, name: F.label, qty: F.ind, unit: t('seen', 'vus'), qtyWidth: 90, orderBy: `${F.day} DESC`, caption: t('Latest sightings', 'Dernières observations') },
    buttons: [[t('+ New survey', '+ Nouveau relevé'), open(FRM.sv, { DataMode: 'add' })], [t('Plot log', 'Journal des parcelles'), x.openR(RPT.plot)]], close: [t('Close', 'Fermer'), run(act('CloseDatabase'))] });

  const out = x.finish({ title: meta.title[lang], startupForm: FRM.dash, pre, post: reports,
    nav: [[t('Start', 'Pour commencer'), [`form:${FRM.dash}`]], [t('Data entry', 'Saisie'), [`form:${FRM.sv}`, `form:${FRM.si}`, `form:${FRM.sp}`]], [t('Lists and charts', 'Listes et graphiques'), [`form:${FRM.spList}`, `form:${FRM.recList}`, `form:${FRM.divList}`, `form:${FRM.chart}`]],
      [t('Reports', 'États'), [`report:${RPT.list}`, `report:${RPT.plot}`]], [t('Queries', 'Requêtes'), [Q.det, Q.tot, Q.recent, Q.svs, Q.plot, Q.div, Q.month, Q.grp, Q.matrix].map((n) => `query:${n}`)],
      [t('Data', 'Données'), [T.si, T.sv, T.sp, T.plot, T.ob, T.dv].map((n) => `table:${n}`)], [t('Behind the scenes', 'Dans les coulisses'), [`form:${FRM.dash}List`, `form:${FRM.subSv}`, `form:${FRM.subSp}`, `module:${MOD}`]]] });
  out.ops.push(...dashOps);
  return out;
}
