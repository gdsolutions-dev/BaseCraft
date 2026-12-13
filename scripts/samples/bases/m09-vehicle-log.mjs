// M09 Vehicle log (Bento): vehicles, fill-ups with consumption, services with the mileage they are due at, and the cost by month.
import { auto, text, money, long, int, dbl, date, yes, memo, table, query, today, DAY, run, act, CATEGORIES } from '../lib.mjs';
import { fk } from '../data/helpers.mjs';
import { start, cond, ctlName } from '../data/batch-m1.mjs';

export const meta = {
  id: 'm09', series: 'template', order: 9, style: 'bento', icon: 'Car',
  category: CATEGORIES.homeFamily,
  title: { en: 'Vehicle log', fr: 'Carnet de véhicules' },
  description: { en: 'Log every fill-up and service of your vehicles. The odometer gives the distance and the consumption of each fill-up, services are flagged when they come due by mileage, and costs are charted month by month.',
    fr: 'Notez chaque plein et chaque entretien de vos véhicules. Le kilométrage donne la distance et la consommation de chaque plein, les entretiens sont signalés quand ils approchent de leur échéance, et les coûts sont tracés mois par mois.' },
  tags: { en: ['vehicle', 'fuel', 'mileage', 'maintenance', 'costs'], fr: ['véhicule', 'carburant', 'kilométrage', 'entretien', 'coûts'] },
};

export function build(lang) {
  const c = start(lang, meta, 2109), { t, h, r } = c, { fld, combo, chk, raw, shortDate } = h;
  const money0 = c.money0;
  const leftText = (x) => (lang === 'fr' ? `IIf(${x} < 0, "en retard de " & Format(Abs(${x}), "#,##0") & " ${DU}", Format(${x}, "#,##0") & " ${DU} restants")` : `IIf(${x} < 0, Format(Abs(${x}), "#,##0") & " ${DU} overdue", Format(${x}, "#,##0") & " ${DU} left")`);
  const mi = c.cur === '$', DU = t('mi', 'km'), VU = t('gal', 'L');
  const T = { veh: t('Vehicles', 'Véhicules'), fuel: t('Fuel', 'Pleins'), svc: t('Services', 'Entretiens') };
  const FT = { g: t('Gasoline', 'Essence'), d: t('Diesel', 'Diesel'), h: t('Hybrid', 'Hybride') };
  const ST = { oil: t('Oil change', 'Vidange'), tire: t('Tires', 'Pneus'), brake: t('Brakes', 'Freins'), insp: t('Inspection', 'Contrôle') };
  const F = { vehId: t('VehicleID', 'VéhiculeID'), veh: t('Vehicle', 'Véhicule'), make: t('Make', 'Marque'), model: t('Model', 'Modèle'), year: t('Year', 'Année'), plate: t('Plate', 'Plaque'), fuelType: t('FuelType', 'Carburant'), bought: t('PurchaseDate', 'DateAchat'),
    odoNow: t('CurrentOdometer', 'KilométrageActuel'), active: t('Active', 'Actif'), fuelId: t('FuelID', 'PleinID'), fillDate: t('FillDate', 'DatePlein'), odo: t('Odometer', 'Kilométrage'), vol: t('Volume', 'Volume'), cost: t('Cost', 'Coût'), dist: t('Distance', 'Distance'),
    eff: t('Efficiency', 'Consommation'), unitPrice: t('UnitPrice', 'PrixUnitaire'), svcId: t('ServiceID', 'EntretienID'), svcDate: t('ServiceDate', 'DateEntretien'), svcType: t('ServiceType', 'TypeEntretien'), garage: t('Garage', 'Garage'), nextOdo: t('NextDueOdometer', 'ÉchéanceKilométrage'),
    notes: t('Notes', 'Remarques'), left: t('DistanceLeft', 'DistanceRestante'), fills: t('FillUps', 'NbPleins'), totDist: t('TotalDistance', 'DistanceTotale'), totVol: t('TotalVolume', 'VolumeTotal'), totFuel: t('FuelCost', 'CoûtCarburant'),
    leftTxt: t('LeftText', 'RestantTexte'), costDate: t('CostDate', 'DateCoût'), kind: t('Kind', 'Nature'), item: t('Item', 'Libellé') };
  const KIND = { f: t('Fuel', 'Carburant'), s: t('Service', 'Entretien') };

  // ---- data ----
  const vehs = [[t('Family SUV', 'SUV familial'), t('Auria', 'Auria'), t('Norvane', 'Norvane'), 2019, t('HB-4821', 'AB-482-CD'), 'g', 61000, mi ? 11 : 17, 520, 30], [t('City hatchback', 'Citadine'), t('Veloce', 'Veloce'), t('Zentia', 'Zentia'), 2016, t('HB-1107', 'EF-110-GH'), 'g', 98000, mi ? 8 : 13, 400, 40],
    [t('Work van', 'Camionnette'), t('Stalwart', 'Stalwart'), t('Haulco', 'Haulco'), 2021, t('HB-7733', 'IJ-773-KL'), 'd', 34000, mi ? 14 : 22, 640, 22]];
  const interval = { oil: mi ? 6000 : 10000, tire: mi ? 20000 : 30000, brake: mi ? 25000 : 40000, insp: mi ? 12000 : 20000 };
  const cost0 = { oil: 95, tire: 640, brake: 380, insp: 120 };
  const nowMs = today(), iso = (ago) => new Date(nowMs - ago * DAY).toISOString().slice(0, 10);
  const fuel = [], svcs = [], vrows = [];
  vehs.forEach(([name, make, model, year, plate, ft, odo0, , dist, mpgish], vi) => {
    let odo = odo0, ago = 540; const lastBy = {}; const nextAt = { oil: odo0 + r.between(1, interval.oil), tire: odo0 + r.between(2000, interval.tire), brake: odo0 + r.between(3000, interval.brake), insp: odo0 + r.between(1000, interval.insp) };
    let prevOdo = null;
    while (ago > 2) {
      const d = Math.round(dist * (0.75 + r.rand() * 0.5)); odo += d;
      const eff = mi ? mpgish + (r.rand() - 0.5) * 3 : (vi === 2 ? 8.2 : vi === 0 ? 7.4 : 6.3) + (r.rand() - 0.5) * 0.9;
      const vol = Math.round((mi ? d / eff : d * eff / 100) * 100) / 100, price = mi ? 3.3 + r.rand() * 0.6 + (540 - ago) / 3000 : 1.62 + r.rand() * 0.3 + (540 - ago) / 4000;
      fuel.push({ [F.vehId]: vi + 1, [F.fillDate]: iso(ago), [F.odo]: odo, [F.vol]: vol, [F.cost]: Math.round(vol * price * 100) / 100, [F.dist]: prevOdo === null ? null : odo - prevOdo });
      prevOdo = odo;
      for (const k of Object.keys(nextAt)) if (odo >= nextAt[k]) {
        const rec = { [F.vehId]: vi + 1, [F.svcDate]: iso(Math.max(1, ago - 1)), [F.odo]: nextAt[k] + r.between(0, 300), [F.svcType]: ST[k], [F.cost]: Math.round(cost0[k] * (0.9 + r.rand() * 0.3) * (vi === 2 ? 1.2 : 1)), [F.garage]: [t('Harbor Auto', 'Garage du Port'), t('Quick Lube', 'Express Vidange'), t('Main Street Garage', 'Garage de la Place')][r.between(0, 2)], [F.nextOdo]: null };
        svcs.push(rec); lastBy[k] = rec; nextAt[k] = rec[F.odo] + interval[k];
      }
      ago -= Math.round(8 + r.rand() * 8);
    }
    for (const k of Object.keys(lastBy)) lastBy[k][F.nextOdo] = lastBy[k][F.odo] + interval[k];
    vrows.push({ [F.veh]: name, [F.make]: make, [F.model]: model, [F.year]: year, [F.plate]: plate, [F.fuelType]: FT[ft], [F.bought]: iso(1500 + vi * 300), [F.odoNow]: odo, [F.active]: true });
  });
  svcs.sort((a, b) => (a[F.svcDate] < b[F.svcDate] ? -1 : 1)); fuel.sort((a, b) => (a[F.fillDate] < b[F.fillDate] ? -1 : 1));
  c.table(T.veh, t('The vehicles you log.', 'Les véhicules que vous suivez.'), [auto(F.vehId), text(F.veh, 40, { required: true, indexed: 'yesNoDuplicates' }), text(F.make, 30), text(F.model, 30), int(F.year), text(F.plate, 20),
    text(F.fuelType, 20, { defaultValue: `"${FT.g}"`, validationRule: Object.values(FT).map((x) => `"${x}"`).join(' Or '), validationText: t('Pick Gasoline, Diesel or Hybrid.', 'Choisissez Essence, Diesel ou Hybride.') }), date(F.bought), long(F.odoNow, { required: true, defaultValue: '0' }), yes(F.active, { defaultValue: 'True' })], vrows);
  c.table(T.fuel, t('One row per fill-up with the odometer reading, the volume and the cost.', 'Une ligne par plein avec le kilométrage, le volume et le coût.'),
    [auto(F.fuelId), fk(F.vehId), date(F.fillDate, { required: true, indexed: 'yesDuplicates', defaultValue: 'Date()' }), long(F.odo, { required: true, validationRule: '>0', validationText: t('The odometer must be above 0.', 'Le kilométrage doit être supérieur à 0.') }),
      dbl(F.vol, { required: true, format: 'Fixed', validationRule: '>0', validationText: t('The volume must be above 0.', 'Le volume doit être supérieur à 0.') }), money(F.cost, { required: true, format: 'Currency' }), long(F.dist)], fuel);
  c.table(T.svc, t('Services and repairs, with the mileage the next one is due at.', 'Entretiens et réparations, avec le kilométrage de la prochaine échéance.'),
    [auto(F.svcId), fk(F.vehId), date(F.svcDate, { required: true, indexed: 'yesDuplicates' }), long(F.odo), text(F.svcType, 30, { required: true }), money(F.cost, { format: 'Currency' }), text(F.garage, 50), long(F.nextOdo), memo(F.notes)], svcs);
  c.rel(T.veh, F.vehId, T.fuel, F.vehId, 'VehiclesFuel', { cascadeDelete: true }); c.rel(T.veh, F.vehId, T.svc, F.vehId, 'VehiclesServices', { cascadeDelete: true });

  // ---- queries ----
  const Q = { fuel: t('qryFillUps', 'qryPleins'), stats: t('qryVehicleStats', 'qryBilanVéhicules'), due: t('qryServicesDue', 'qryEntretiensÀVenir'), next: t('qryNextServices', 'qryProchainsEntretiens'), hist: t('qryServiceHistory', 'qryHistoriqueEntretiens'),
    costs: t('qryCostsLast12', 'qryCoûts12Mois'), pivot: t('qryXtabServiceCostByType', 'qryAnalyseCoûtEntretienParType') };
  const v = (f) => `[${T.veh}].[${f}]`, fu = (f) => `[${T.fuel}].[${f}]`, sv = (f) => `[${T.svc}].[${f}]`;
  const effExpr = (distExpr, volExpr) => (mi ? `${distExpr} / ${volExpr}` : `${volExpr} / ${distExpr} * 100`);
  const threshold = mi ? 1200 : 2000;
  c.query(Q.fuel, t('Every fill-up with the distance since the previous one and the consumption, latest first.', 'Chaque plein avec la distance depuis le précédent et la consommation, le plus récent d\'abord.'),
    `SELECT ${fu(F.fuelId)}, ${v(F.veh)}, ${fu(F.fillDate)}, ${fu(F.odo)}, ${fu(F.dist)}, ${fu(F.vol)}, ${fu(F.cost)}, Round(${fu(F.cost)} / ${fu(F.vol)}, 3) AS [${F.unitPrice}], IIf(${fu(F.dist)} > 0, Round(${effExpr(fu(F.dist), fu(F.vol))}, 1), Null) AS [${F.eff}] FROM [${T.veh}] INNER JOIN [${T.fuel}] ON ${v(F.vehId)} = ${fu(F.vehId)} ORDER BY ${fu(F.fillDate)} DESC, ${fu(F.fuelId)} DESC`);
  c.query(Q.stats, t('Per vehicle: fill-ups, distance, volume, consumption and fuel cost.', 'Par véhicule : pleins, distance, volume, consommation et coût du carburant.'),
    `SELECT ${v(F.veh)}, Count(${fu(F.fuelId)}) AS [${F.fills}], Sum(${fu(F.dist)}) AS [${F.totDist}], Sum(${fu(F.vol)}) AS [${F.totVol}], Round(${effExpr(`Sum(${fu(F.dist)})`, `Sum(IIf(${fu(F.dist)} > 0, ${fu(F.vol)}, 0))`)}, 1) AS [${F.eff}], Sum(${fu(F.cost)}) AS [${F.totFuel}] FROM [${T.veh}] INNER JOIN [${T.fuel}] ON ${v(F.vehId)} = ${fu(F.vehId)} GROUP BY ${v(F.veh)} ORDER BY ${v(F.veh)}`);
  c.query(Q.due, t(`Services due within ${threshold} ${DU} or already overdue, the closest first.`, `Entretiens à faire dans les ${threshold} ${DU} ou déjà dépassés, le plus proche d'abord.`),
    `SELECT ${sv(F.svcId)}, ${v(F.veh)}, ${sv(F.svcType)}, ${sv(F.nextOdo)}, ${v(F.odoNow)}, ${sv(F.nextOdo)} - ${v(F.odoNow)} AS [${F.left}], ${leftText(`(${sv(F.nextOdo)} - ${v(F.odoNow)})`)} AS [${F.leftTxt}] FROM [${T.veh}] INNER JOIN [${T.svc}] ON ${v(F.vehId)} = ${sv(F.vehId)} WHERE ${sv(F.nextOdo)} - ${v(F.odoNow)} <= ${threshold} ORDER BY ${sv(F.nextOdo)} - ${v(F.odoNow)}`);
  c.query(Q.next, t('The three services that come due first, the distance as text (the dashboard list).', 'Les trois entretiens qui arrivent à échéance en premier, la distance en texte (la liste de l\'accueil).'),
    `SELECT TOP 3 ${v(F.veh)} & " - " & ${sv(F.svcType)} AS [${F.item}], ${leftText(`(${sv(F.nextOdo)} - ${v(F.odoNow)})`)} AS [${F.leftTxt}] FROM [${T.veh}] INNER JOIN [${T.svc}] ON ${v(F.vehId)} = ${sv(F.vehId)} WHERE ${sv(F.nextOdo)} IS NOT NULL ORDER BY ${sv(F.nextOdo)} - ${v(F.odoNow)}, ${v(F.veh)}`);
  c.query(Q.hist, t('Every service with its vehicle, latest first.', 'Chaque entretien avec son véhicule, le plus récent d\'abord.'),
    `SELECT ${sv(F.svcId)}, ${v(F.veh)}, ${sv(F.svcDate)}, ${sv(F.odo)}, ${sv(F.svcType)}, ${sv(F.cost)}, ${sv(F.garage)} FROM [${T.veh}] INNER JOIN [${T.svc}] ON ${v(F.vehId)} = ${sv(F.vehId)} ORDER BY ${sv(F.svcDate)} DESC, ${sv(F.svcId)} DESC`);
  c.query(Q.costs, t('Fuel and service costs of the last 12 months, one row each.', 'Coûts de carburant et d\'entretien des 12 derniers mois, une ligne chacun.'),
    `SELECT ${fu(F.fillDate)} AS [${F.costDate}], "${KIND.f}" AS [${F.kind}], ${fu(F.cost)} AS [${F.cost}] FROM [${T.fuel}] WHERE ${fu(F.fillDate)} >= Date() - 365 UNION ALL SELECT ${sv(F.svcDate)}, "${KIND.s}", ${sv(F.cost)} FROM [${T.svc}] WHERE ${sv(F.svcDate)} >= Date() - 365`);
  c.direct(Q.pivot, t('What each vehicle spent on each kind of service.', 'Ce que chaque véhicule a dépensé pour chaque type d\'entretien.'),
    `TRANSFORM Sum(${sv(F.cost)}) SELECT ${v(F.veh)} FROM [${T.veh}] INNER JOIN [${T.svc}] ON ${v(F.vehId)} = ${sv(F.vehId)} GROUP BY ${v(F.veh)} PIVOT ${sv(F.svcType)}`);

  // ---- forms ----
  const FM = { veh: t('frmVehicle', 'frmVéhicule'), fuel: t('frmFillUp', 'frmPlein'), svc: t('frmService', 'frmEntretien'), fills: t('frmFillUps', 'frmPleins'), due: t('frmServicesDue', 'frmEntretiensÀVenir'), hist: t('frmServiceHistory', 'frmHistoriqueEntretiens'),
    charts: t('frmCostCharts', 'frmGraphiquesCoûts'), sub: t('subVehicleFuel', 'sfrmPleinsVéhicule'), subSvc: t('subVehicleServices', 'sfrmEntretiensVéhicule'), stats: t('frmVehicleStats', 'frmBilanVéhicules') };
  const red = '#b42318', amber = '#8a5a00', num = { TextAlign: 'right', Format: 'currency' }, std = { TextAlign: 'right', Format: '#,##0' };
  const odoCtl = ctlName('txt', F.odo), distCtl = ctlName('txt', F.dist), vehCtl = ctlName('cbo', F.vehId);
  const afterOdo = run(
    act('SetValue', { Item: `[Forms]![${FM.fuel}]![${distCtl}]`, Expression: `[${odoCtl}] - DMax("${F.odo}","${T.fuel}","${F.vehId}=" & [${vehCtl}] & " AND ${F.odo}<" & [${odoCtl}])` }),
    act('SetWarnings', { WarningsOn: 'no' }),
    act('RunSQL', { SQLStatement: `UPDATE [${T.veh}] SET [${F.odoNow}] = [Forms]![${FM.fuel}]![${odoCtl}] WHERE [${F.vehId}] = [Forms]![${FM.fuel}]![${vehCtl}] AND [${F.odoNow}] < [Forms]![${FM.fuel}]![${odoCtl}]` }),
    act('SetWarnings', { WarningsOn: 'yes' }));
  c.sub(FM.sub, t('The fill-ups of a vehicle', 'Les pleins d\'un véhicule'), table(T.fuel), [[t('Date', 'Date'), F.fillDate, 2.8, { Format: 'shortDate' }], [t('Odometer', 'Kilométrage'), F.odo, 3, std], [t('Volume', 'Volume'), F.vol, 2.4, { TextAlign: 'right', Format: 'fixed' }], [t('Cost', 'Coût'), F.cost, 2.8, num]], { OrderBy: `${F.fillDate} DESC` });
  c.sub(FM.subSvc, t('The services of a vehicle', 'Les entretiens d\'un véhicule'), table(T.svc), [[t('Date', 'Date'), F.svcDate, 2.8, { Format: 'shortDate' }], [t('Service', 'Entretien'), F.svcType, 3.4, {}], [t('Odometer', 'Kilométrage'), F.odo, 3, std], [t('Cost', 'Coût'), F.cost, 2.6, num]], { OrderBy: `${F.svcDate} DESC` });
  c.entry(FM.veh, t('A vehicle with its fill-ups', 'Un véhicule avec ses pleins'), table(T.veh), t('Vehicle', 'Véhicule'), t('The current odometer is updated by every fill-up you enter', 'Le kilométrage actuel est mis à jour par chaque plein saisi'), [
    fld(F.vehId, t('No.', 'N°'), 2, { props: { Locked: true, TabStop: false } }), fld(F.veh, t('Name', 'Nom'), 6), fld(F.plate, t('Plate', 'Plaque'), 4), fld(F.make, t('Make', 'Marque'), 4), fld(F.model, t('Model', 'Modèle'), 4), fld(F.year, t('Year', 'Année'), 2.6, { props: { Format: 'generalNumber' } }),
    combo(F.fuelType, t('Fuel', 'Carburant'), 4, Object.values(FT).join(';'), '3600', { RowSourceType: 'valueList', ColumnCount: 1, BoundColumn: 1 }), fld(F.bought, t('Purchased', 'Acheté le'), 4, { props: shortDate }), fld(F.odoNow, t(`Odometer (${DU})`, `Kilométrage (${DU})`), 4, { props: std }), chk(F.active, t('Active', 'Actif'), 3)],
  (top) => ({ controls: [c.k.ctl('tabControl', 'tabVehicle', 1.2, top + 0.2, 13.6, 6.8, { Pages: [t('Fill-ups', 'Pleins'), t('Services', 'Entretiens')] }, [
    h.onPage(0, h.sub('subFuel', 1.6, top + 1.4, 12.4, 5.0, FM.sub, F.vehId)), h.onPage(1, h.sub('subServices', 1.6, top + 1.4, 12.4, 5.0, FM.subSvc, F.vehId))])], height: 7.6 }));
  c.entry(FM.fuel, t('Enter a fill-up', 'Saisir un plein'), table(T.fuel), t('Fill-up', 'Plein'), t('Enter the odometer: distance computed, vehicle updated (needs Enable Content)', 'Saisissez le kilométrage : distance calculée, véhicule mis à jour (demande Activer le contenu)'), [
    combo(F.vehId, t('Vehicle', 'Véhicule'), 7, `SELECT [${F.vehId}], [${F.veh}] FROM [${T.veh}] ORDER BY [${F.veh}]`, '0;5500'), fld(F.fillDate, t('Date', 'Date'), 4, { props: shortDate }),
    fld(F.odo, t(`Odometer (${DU})`, `Kilométrage (${DU})`), 4, { props: { ...std, AfterUpdate: afterOdo } }), fld(F.dist, t(`Distance (${DU})`, `Distance (${DU})`), 4, { props: { ...std, Locked: true, TabStop: false } }),
    fld(F.vol, t(`Volume (${VU})`, `Volume (${VU})`), 4, { props: { TextAlign: 'right', Format: 'fixed' } }), fld(F.cost, t('Cost', 'Coût'), 4, { props: num })]);
  c.entry(FM.svc, t('Enter a service', 'Saisir un entretien'), table(T.svc), t('Service', 'Entretien'), t('Fill in the mileage the next one is due at to get a reminder', 'Indiquez le kilométrage de la prochaine échéance pour être prévenu'), [
    combo(F.vehId, t('Vehicle', 'Véhicule'), 7, `SELECT [${F.vehId}], [${F.veh}] FROM [${T.veh}] ORDER BY [${F.veh}]`, '0;5500'), fld(F.svcDate, t('Date', 'Date'), 4, { props: shortDate }), fld(F.odo, t(`Odometer (${DU})`, `Kilométrage (${DU})`), 4, { props: std }),
    combo(F.svcType, t('Service', 'Entretien'), 5, Object.values(ST).join(';'), '4500', { RowSourceType: 'valueList', ColumnCount: 1, BoundColumn: 1, LimitToList: false }), fld(F.cost, t('Cost', 'Coût'), 4, { props: num }), fld(F.garage, t('Garage', 'Garage'), 6),
    fld(F.nextOdo, t(`Next due at (${DU})`, `Prochaine échéance (${DU})`), 5, { props: std }), fld(F.notes, t('Notes', 'Remarques'), 17.6, { height: 1.8 })]);
  c.list(FM.fills, t('Every fill-up', 'Tous les pleins'), query(Q.fuel), t('Fill-ups', 'Pleins'), t(`Latest first; consumption in ${mi ? 'miles per gallon' : 'liters per 100 km'}`, `Le plus récent d'abord ; consommation en litres aux 100 km`), [
    [t('Date', 'Date'), F.fillDate, 2.6, { Format: 'shortDate' }], [t('Vehicle', 'Véhicule'), F.veh, 3.8, { FontWeight: 'bold' }], [t('Odometer', 'Kilométrage'), F.odo, 2.8, std], [t('Distance', 'Distance'), F.dist, 2.4, std], [t('Volume', 'Volume'), F.vol, 2.2, { TextAlign: 'right', Format: 'fixed' }],
    [t(mi ? 'mpg' : 'L/100', mi ? 'mpg' : 'L/100'), F.eff, 2, { TextAlign: 'right', Format: 'fixed' }], [t('Cost', 'Coût'), F.cost, 2.4, num]],
  { totals: [[t('Fuel cost', 'Coût du carburant'), `=DSum("${F.cost}","${Q.fuel}")`, 11.5, 5.6, { Format: 'currency', TextAlign: 'right' }]] });
  c.list(FM.stats, t('Totals per vehicle', 'Bilan par véhicule'), query(Q.stats), t('Vehicle totals', 'Bilan des véhicules'), t('Fill-ups, distance, volume, consumption and fuel cost of each vehicle', 'Pleins, distance, volume, consommation et coût du carburant de chaque véhicule'), [
    [t('Vehicle', 'Véhicule'), F.veh, 4.6, { FontWeight: 'bold' }], [t('Fill-ups', 'Pleins'), F.fills, 2.2, std], [t(`Distance (${DU})`, `Distance (${DU})`), F.totDist, 3.2, std], [t(`Volume (${VU})`, `Volume (${VU})`), F.totVol, 3, { TextAlign: 'right', Format: 'fixed' }],
    [t(mi ? 'mpg' : 'L/100', 'L/100'), F.eff, 2.2, { TextAlign: 'right', Format: 'fixed' }], [t('Fuel cost', 'Carburant'), F.totFuel, 3, num]], {});
  c.list(FM.due, t('Services coming due', 'Entretiens à venir'), query(Q.due), t('Services due', 'Entretiens à venir'), t(`Due within ${threshold} ${DU}; overdue in red`, `À faire dans les ${threshold} ${DU} ; dépassés en rouge`), [
    [t('Vehicle', 'Véhicule'), F.veh, 4.4, { FontWeight: 'bold' }], [t('Service', 'Entretien'), F.svcType, 3.6], [t('Due at', 'Échéance'), F.nextOdo, 2.8, std], [t('Odometer', 'Kilométrage'), F.odoNow, 2.8, std],
    [t('Left', 'Reste'), F.leftTxt, 4.4, { TextAlign: 'right', FormatConditions: cond({ op: 'expression', a: `[${F.left}]<0`, ...c.S.alert }, { op: 'expression', a: `[${F.left}]<=${Math.round(threshold / 3)}`, ...c.S.warn }) }]], {});
  c.list(FM.hist, t('Every service', 'Tous les entretiens'), query(Q.hist), t('Service history', 'Historique des entretiens'), t('Latest first', 'Le plus récent d\'abord'), [
    [t('Date', 'Date'), F.svcDate, 2.6, { Format: 'shortDate' }], [t('Vehicle', 'Véhicule'), F.veh, 4, { FontWeight: 'bold' }], [t('Service', 'Entretien'), F.svcType, 3.2], [t('Odometer', 'Kilométrage'), F.odo, 2.8, std], [t('Garage', 'Garage'), F.garage, 4.4], [t('Cost', 'Coût'), F.cost, 2.6, num]],
  { totals: [[t('Service cost', 'Coût des entretiens'), `=DSum("${F.cost}","${Q.hist}")`, 11.5, 5.6, { Format: 'currency', TextAlign: 'right' }]] });
  c.page(FM.charts, t('Costs by month and consumption', 'Coûts par mois et consommation'), t('Charts', 'Graphiques'), t('What the vehicles cost over the last 12 months and how efficient each fill-up was', 'Ce que coûtent les véhicules sur 12 mois et la consommation de chaque plein'), [
    c.chart('chtCosts', 0.6, 0.3, 22.8, 7.4, { type: 'columnStacked', source: query(Q.costs), axis: F.costDate, group: 'month', values: [F.cost], names: [t('Cost', 'Coût')], title: t('Fuel and service costs by month', 'Coûts de carburant et d\'entretien par mois'),
      extra: { ChartLegend: F.kind, HasLegend: true, ChartSeries: undefined } }),
    c.chart('chtEff', 0.6, 8.0, 22.8, 7.4, { type: 'line', source: query(Q.fuel), axis: F.fillDate, values: [F.eff], agg: 'avg', names: [t(mi ? 'mpg' : 'L/100 km', mi ? 'mpg' : 'L/100 km')], title: t(mi ? 'Consumption of each fill-up (mpg)' : 'Consumption of each fill-up (L/100 km)', 'Consommation de chaque plein (L/100 km)'),
      extra: { ChartLegend: F.veh, HasLegend: true, ChartSeries: undefined } })], 15.6);

  // ---- reports ----
  c.report({ name: t('rptFuelLog', 'rptCarnetPleins'), description: t('The fill-ups of each vehicle with the fuel cost', 'Les pleins de chaque véhicule avec le coût du carburant'), source: Q.fuel, title: t('Fuel log', 'Carnet de pleins'), sub: t('By vehicle with totals', 'Par véhicule avec totaux'), group: { field: F.veh },
    cols: [[t('Date', 'Date'), F.fillDate, 2.8, { Format: 'shortDate' }], [t('Odometer', 'Kilométrage'), F.odo, 3, std], [t('Distance', 'Distance'), F.dist, 2.6, std], [t('Volume', 'Volume'), F.vol, 2.6, { TextAlign: 'right', Format: 'fixed', sum: true }], [t('Cost', 'Coût'), F.cost, 3, { ...num, sum: true }]], order: `${F.veh}, ${F.fillDate}`, grand: t('All vehicles', 'Tous les véhicules') });
  c.report({ name: t('rptServiceHistory', 'rptHistoriqueEntretiens'), description: t('The services of each vehicle with their cost', 'Les entretiens de chaque véhicule avec leur coût'), source: Q.hist, title: t('Service history', 'Historique des entretiens'), sub: t('By vehicle with totals', 'Par véhicule avec totaux'), group: { field: F.veh },
    cols: [[t('Date', 'Date'), F.svcDate, 2.8, { Format: 'shortDate' }], [t('Service', 'Entretien'), F.svcType, 4, { FontWeight: 'bold' }], [t('Odometer', 'Kilométrage'), F.odo, 3, std], [t('Garage', 'Garage'), F.garage, 4.6], [t('Cost', 'Coût'), F.cost, 3, { ...num, sum: true }]], order: `${F.veh}, ${F.svcDate}`, grand: t('All vehicles', 'Tous les véhicules') });

  // ---- dashboard ----
  c.dash({ name: t('frmHome', 'frmAccueil'), appTitle: t('Vehicle log', 'Véhicules'), sub: `=DCount("*","${T.veh}","${F.active}=True") & " ${t('vehicles · next due', 'véhicules · à venir')}"`,
    nav: [[t('Overview', 'Vue d\'ensemble'), run(act('Beep'))], [t('Fill-ups', 'Pleins'), c.open(FM.fills)], [t('Services due', 'À venir'), c.open(FM.due)], [t('History', 'Historique'), c.open(FM.hist)], [t('New fill-up', 'Nouveau plein'), c.open(FM.fuel)],
      [t('New service', 'Nouvel entretien'), c.open(FM.svc)], [t('Vehicles', 'Véhicules'), c.open(FM.veh)], [t('Charts', 'Graphiques'), c.open(FM.charts)], [t('Fuel log', 'Carnet de pleins'), c.openRpt(t('rptFuelLog', 'rptCarnetPleins'))], [t('Services', 'Entretiens'), c.openRpt(t('rptServiceHistory', 'rptHistoriqueEntretiens'))]],
    kpis: [[t('Spent, 12 months', 'Dépensé, 12 mois'), money0(`DSum("${F.cost}","${Q.costs}")`)], [t('Fill-ups', 'Pleins'), `=DCount("*","${T.fuel}")`], [t('Due or overdue', 'À faire ou en retard'), `=DCount("*","${Q.due}")`]],
    list: { source: Q.next, name: F.item, qty: F.leftTxt, unit: '', qtyWidth: 170 },
    buttons: [[t('Vehicle totals', 'Bilan'), c.open(FM.stats)], [t('New fill-up', 'Nouveau plein'), run(act('OpenForm', { FormName: FM.fuel, DataMode: 'add' }))]] });
  return c.finish({ allowEmpty: [Q.due], relationsLayout: { [T.veh]: { x: 30, y: 90 }, [T.fuel]: { x: 310, y: 40 }, [T.svc]: { x: 310, y: 220 } } });
}
