// M25 Fleet management (Nocturne): vehicles, drivers, trips, fuel cards, fuel purchases and incidents, with the cost per distance and the expiry of documents.
import { appBuilder, gridLayout, personName, phoneOf, addDays, dayOffset, auto, text, int, long, dbl, money, date, yes, fk, lk, table, query, round } from '../data/batch-m3.mjs';
import { rng, CATEGORIES } from '../lib.mjs';

export const meta = {
  id: 'm25', series: 'template', order: 25, style: 'nocturne', icon: 'Truck',
  category: CATEGORIES.business,
  title: { en: 'Fleet management', fr: 'Gestion de flotte' },
  description: { en: 'Log trips, fuel and incidents for a small vehicle fleet, see the cost per mile of each vehicle and never miss the expiry of an insurance, an inspection, a licence or a fuel card.',
    fr: 'Saisissez les trajets, le carburant et les incidents d\'une petite flotte, voyez le coût au kilomètre de chaque véhicule et ne manquez plus l\'échéance d\'une assurance, d\'un contrôle, d\'un permis ou d\'une carte carburant.' },
  tags: { en: ['fleet', 'vehicles', 'fuel', 'trips', 'drivers', 'insurance'], fr: ['flotte', 'véhicules', 'carburant', 'trajets', 'conducteurs', 'assurance'] },
};

export function build(lang) {
  const A = appBuilder(meta, lang);
  const { t, k, h, S, fc, alert } = A;
  const { fld, chk, combo, shortDate } = h;
  const r = rng(2501);
  const fr = lang === 'fr';
  const cur = t('$', '€'), unit = t('mi', 'km'), per = t('/mi', '€/km');

  const T = { veh: t('Vehicles', 'Véhicules'), drv: t('Drivers', 'Conducteurs'), card: t('FuelCards', 'CartesCarburant'), trip: t('Trips', 'Trajets'), fuel: t('FuelPurchases', 'AchatsCarburant'), inc: t('Incidents', 'Incidents') };
  const F = {
    vId: t('VehicleID', 'VéhiculeID'), plate: t('Plate', 'Immatriculation'), model: t('Model', 'Modèle'), kind: t('Kind', 'Genre'), year: t('Year', 'Année'), ins: t('InsuranceExpiry', 'FinAssurance'), insp: t('InspectionExpiry', 'FinContrôle'), status: t('Status', 'Statut'),
    dId: t('DriverID', 'ConducteurID'), drv: t('FullName', 'NomComplet'), lic: t('LicenseNumber', 'NuméroPermis'), licExp: t('LicenseExpiry', 'FinPermis'), phone: t('Phone', 'Téléphone'),
    cId: t('CardID', 'CarteID'), cNo: t('CardNumber', 'NuméroCarte'), cExp: t('CardExpiry', 'FinCarte'), limit: t('MonthlyLimit', 'PlafondMensuel'),
    tId: t('TripID', 'TrajetID'), day: t('TripDate', 'DateTrajet'), s: t('StartOdometer', 'KmDépart'), e: t('EndOdometer', 'KmArrivée'), purpose: t('Purpose', 'Motif'),
    fId: t('FuelID', 'CarburantID'), fDay: t('PurchaseDate', 'DateAchat'), qty: t('Quantity', 'Quantité'), amt: t('Amount', 'Montant'),
    iId: t('IncidentID', 'IncidentID'), iDay: t('IncidentDate', 'DateIncident'), iKind: t('IncidentType', 'TypeIncident'), iCost: t('Cost', 'Coût'), notes: t('Notes', 'Remarques'),
    dist: t('Distance', 'Distance'), month: t('Month', 'Mois'), label: t('Label', 'Libellé'), totalDist: t('TotalDistance', 'DistanceTotale'), fuelCost: t('FuelCost', 'CoûtCarburant'), incCost: t('IncidentCost', 'CoûtIncidents'), total: t('TotalCost', 'CoûtTotal'),
    cpk: t('CostPerDistance', 'CoûtParDistance'), doc: t('Document', 'Document'), subject: t('Subject', 'Concerné'), expires: t('ExpiresOn', 'ÉchéanceLe'), left: t('DaysLeft', 'JoursRestants'), count: t('Incidents', 'Incidents'), driver: t('Driver', 'Conducteur'), shown: t('Shown', 'Affiché'), vehicle: t('Vehicle', 'Véhicule'),
  };
  const VS = { on: t('Active', 'En service'), shop: t('In the workshop', 'À l\'atelier'), sold: t('Sold', 'Vendu') };
  const VK = { van: t('Van', 'Utilitaire'), car: t('Car', 'Voiture'), truck: t('Truck', 'Camion') };
  const IK = { scr: t('Scratch', 'Rayure'), col: t('Collision', 'Collision'), brk: t('Breakdown', 'Panne'), fine: t('Fine', 'Amende') };
  const DOC = { ins: t('Insurance', 'Assurance'), insp: t('Inspection', 'Contrôle technique'), lic: t('Driving license', 'Permis de conduire'), card: t('Fuel card', 'Carte carburant') };
  const Q = {
    trip: t('qryTripDetail', 'qryDétailTrajets'), km: t('qryDistanceByVehicle', 'qryDistanceParVéhicule'), fuel: t('qryFuelByVehicle', 'qryCarburantParVéhicule'), inc: t('qryIncidentCostByVehicle', 'qryCoûtIncidentsParVéhicule'), cpk: t('qryCostPerDistance', 'qryCoûtAuKilomètre'),
    exp: t('qryExpiries', 'qryÉchéances'), soon: t('qryExpiringSoon', 'qryÉchéancesProches'), fMonth: t('qryFuelByMonth', 'qryCarburantParMois'), kMonth: t('qryDistanceByMonth', 'qryDistanceParMois'), iKind: t('qryIncidentsByType', 'qryIncidentsParType'),
    vTrips: t('qryVehicleTrips', 'qryTrajetsVéhicule'), incDetail: t('qryIncidentDetail', 'qryDétailIncidents'), cross: t('qryDistanceDriverMonth', 'qryDistanceConducteurMois'),
  };
  const N = {
    dash: t('frmDashboard', 'frmTableauDeBord'), veh: t('frmVehicles', 'frmVéhicules'), trip: t('frmTrip', 'frmTrajet'), inc: t('frmIncident', 'frmIncident'), drv: t('frmDrivers', 'frmConducteurs'), cpk: t('frmCostPerDistance', 'frmCoûtAuKilomètre'),
    exp: t('frmExpiries', 'frmÉchéances'), charts: t('frmFleetCharts', 'frmGraphiquesFlotte'), subTrips: t('sfrVehicleTrips', 'sfrTrajetsVéhicule'), rCpk: t('rptCostPerDistance', 'rptCoûtAuKilomètre'), rExp: t('rptExpiries', 'rptÉchéances'), rInc: t('rptIncidents', 'rptIncidents'),
  };

  // --- Data ---
  const letters = 'ABCDEFGHJKLMNPRSTVWXZ';
  const L = () => letters[r.between(0, letters.length - 1)];
  const plate = () => (fr ? `${L()}${L()}-${r.between(100, 999)}-${L()}${L()}` : `${r.between(1, 9)}${L()}${L()}${L()}${r.between(100, 999)}`);
  const models = [[t('Cargo Van 250', 'Fourgon 3,5 t'), VK.van, 18, 9.5], [t('City Hatch', 'Citadine'), VK.car, 34, 5.6], [t('Crew Van', 'Utilitaire double cabine'), VK.van, 17, 10], [t('Box Truck 16', 'Camion 16 m³'), VK.truck, 9, 24], [t('Compact SUV', 'SUV compact'), VK.car, 28, 6.8], [t('Pickup 150', 'Pick-up'), VK.truck, 19, 9.8]];
  const vehicles = Array.from({ length: 24 }, (_, i) => {
    const [base, kind, mpg, l100] = models[i % models.length], model = base + t(['', ' LX', ' EX', ' Sport'], ['', ' Confort', ' Business', ' Pack Pro'])[Math.floor(i / models.length) % 4];
    return { plate: plate(), model, kind, year: 2026 - r.between(0, 8), ins: r.between(40, 420), insp: r.between(40, 460), status: i === 5 ? VS.shop : i >= 22 ? VS.sold : VS.on, cons: fr ? l100 / 100 : 1 / mpg };
  });
  vehicles.forEach((v, i) => { if (i % 8 === 1) v.ins = r.between(-6, 55); if (i % 9 === 3) v.insp = r.between(-3, 50); });
  const used = new Set(), drivers = [];
  while (drivers.length < 18) { const p = personName(lang, r), n = `${p.first} ${p.last}`; if (used.has(n)) continue; used.add(n); drivers.push({ name: n, lic: `${fr ? 'P' : 'D'}${r.between(1000000, 9999999)}`, exp: r.chance(0.1) ? r.between(5, 70) : r.between(80, 1500), phone: phoneOf(lang, r) }); }
  const cards = vehicles.filter((v) => v.status !== VS.sold).map((v, i) => ({ no: `${fr ? '7002' : '5001'} ${r.between(1000, 9999)} ${r.between(1000, 9999)}`, veh: i + 1, exp: r.chance(0.1) ? r.between(3, 60) : r.between(70, 900), limit: r.pick([600, 800, 1000, 1500]) }));
  const trips = [], fuel = [], incidents = [];
  const purposes = [t('Customer visit', 'Visite client'), t('Delivery', 'Livraison'), t('Site inspection', 'Visite de chantier'), t('Supplier pickup', 'Enlèvement fournisseur'), t('Service call', 'Intervention'), t('Training trip', 'Déplacement formation'), t('Airport run', 'Aéroport')];
  vehicles.forEach((v, vi) => {
    let odo = r.between(15000, 80000), sinceFill = 0, price = fr ? 1.78 : 3.55;
    const n = v.status === VS.sold ? r.between(5, 15) : r.between(50, 80);
    const days = Array.from({ length: n }, () => -r.between(1, v.status === VS.sold ? 330 : 360)).sort((a, b) => a - b);
    days.forEach((d) => {
      const dist = v.kind === VK.truck ? r.between(fr ? 40 : 25, fr ? 520 : 320) : r.between(fr ? 12 : 8, fr ? 380 : 240);
      trips.push({ veh: vi + 1, drv: r.between(1, drivers.length), day: d, s: odo, e: odo + dist, purpose: r.pick(purposes) });
      odo += dist; sinceFill += dist;
      if (sinceFill >= (fr ? 520 : 330) && v.status !== VS.sold) {
        const q = round(sinceFill * v.cons * (0.92 + (r.rnd(1000) / 1000) * 0.16), 1); price = round(price * (0.985 + (r.rnd(1000) / 1000) * 0.03), 2);
        fuel.push({ veh: vi + 1, card: vi + 1, day: d, qty: q, amt: round(q * price, 2) }); sinceFill = 0;
      }
    });
    const ni = v.status === VS.sold ? 0 : r.between(0, 3);
    for (let j = 0; j < ni; j++) {
      const kind = r.pick([IK.scr, IK.scr, IK.col, IK.brk, IK.brk, IK.fine, IK.fine]);
      const cost = kind === IK.fine ? r.between(40, 180) : kind === IK.scr ? r.between(150, 900) : kind === IK.brk ? r.between(200, 2500) : r.between(800, 6000);
      incidents.push({ veh: vi + 1, drv: r.between(1, drivers.length), day: -r.between(2, 350), kind, cost, notes: kind === IK.fine ? t('Speeding ticket', 'Excès de vitesse') : kind === IK.brk ? t('Towed to the garage', 'Remorqué au garage') : kind === IK.scr ? t('Parking lot', 'Parking') : t('Insurance claim opened', 'Déclaration d\'assurance ouverte') });
    }
  });
  trips.sort((a, b) => a.day - b.day);
  const kmSum = {}, costSum = {};
  trips.forEach((x) => { kmSum[x.veh] = (kmSum[x.veh] ?? 0) + x.e - x.s; });
  fuel.forEach((x) => { costSum[x.veh] = (costSum[x.veh] ?? 0) + x.amt; });
  incidents.forEach((x) => { costSum[x.veh] = (costSum[x.veh] ?? 0) + x.cost; });
  const rates = Object.keys(kmSum).map((v) => (costSum[v] ?? 0) / kmSum[v]).sort((a, b) => a - b);
  const threshold = round(rates[Math.floor(rates.length * 0.75)], 2);

  // --- Tables ---
  const vl = (vals) => ({ kind: 'values', values: vals, limitToList: true });
  const vehLk = lk(`SELECT [${F.vId}], [${F.plate}] FROM [${T.veh}] ORDER BY [${F.plate}]`, [0, 2800]);
  const drvLk = lk(`SELECT [${F.dId}], [${F.drv}] FROM [${T.drv}] ORDER BY [${F.drv}]`, [0, 3600]);
  A.table({ op: 'table.create', name: T.veh, description: t('The vehicles, with the expiry of their insurance and inspection.', 'Les véhicules, avec l\'échéance de leur assurance et de leur contrôle.'),
    fields: [auto(F.vId), text(F.plate, 20, { required: true, indexed: 'yesNoDuplicates' }), text(F.model, 50, { required: true }), text(F.kind, 20, { lookup: vl([VK.van, VK.car, VK.truck]) }), int(F.year, { validationRule: 'Between 1990 And 2040' }), date(F.ins), date(F.insp),
      text(F.status, 24, { defaultValue: `"${VS.on}"`, indexed: 'yesDuplicates', lookup: vl([VS.on, VS.shop, VS.sold]) })] });
  A.table({ op: 'table.create', name: T.drv, description: t('Drivers and the expiry of their licence.', 'Conducteurs et échéance de leur permis.'), fields: [auto(F.dId), text(F.drv, 60, { required: true, indexed: 'yesDuplicates' }), text(F.lic, 20), date(F.licExp), text(F.phone, 24)] });
  A.table({ op: 'table.create', name: T.card, description: t('Fuel cards: one per vehicle, with an expiry date and a monthly limit.', 'Cartes carburant : une par véhicule, avec une date d\'expiration et un plafond mensuel.'),
    fields: [auto(F.cId), text(F.cNo, 24, { required: true, indexed: 'yesNoDuplicates' }), fk(F.vId, { lookup: vehLk }), date(F.cExp, { required: true }), money(F.limit, { format: 'Currency', validationRule: '>0' })] });
  A.table({ op: 'table.create', name: T.trip, description: t('One row per trip, with the odometer at the start and at the end.', 'Une ligne par trajet, avec le compteur au départ et à l\'arrivée.'),
    fields: [auto(F.tId), fk(F.vId, { lookup: vehLk }), fk(F.dId, { lookup: drvLk }), date(F.day, { required: true, defaultValue: 'Date()', indexed: 'yesDuplicates' }), long(F.s, { required: true, validationRule: '>=0' }), long(F.e, { required: true, validationRule: '>=0' }), text(F.purpose, 60)],
    validationRule: `[${F.e}]>=[${F.s}]`, validationText: t('The ending odometer cannot be lower than the starting one.', 'Le compteur d\'arrivée ne peut pas être inférieur à celui de départ.') });
  A.table({ op: 'table.create', name: T.fuel, description: t('Fuel purchases paid with a card.', 'Achats de carburant réglés avec une carte.'),
    fields: [auto(F.fId), fk(F.vId, { lookup: vehLk }), fk(F.cId, { lookup: lk(`SELECT [${F.cId}], [${F.cNo}] FROM [${T.card}]`, [0, 3600]) }), date(F.fDay, { required: true, defaultValue: 'Date()', indexed: 'yesDuplicates' }),
      dbl(F.qty, { decimalPlaces: 1, validationRule: '>0', validationText: t('The quantity must be positive.', 'La quantité doit être positive.') }), money(F.amt, { format: 'Currency', validationRule: '>0' })] });
  A.table({ op: 'table.create', name: T.inc, description: t('Scratches, collisions, breakdowns and fines.', 'Rayures, collisions, pannes et amendes.'),
    fields: [auto(F.iId), fk(F.vId, { lookup: vehLk }), fk(F.dId, { lookup: drvLk }), date(F.iDay, { required: true, defaultValue: 'Date()' }), text(F.iKind, 20, { lookup: vl([IK.scr, IK.col, IK.brk, IK.fine]) }), money(F.iCost, { format: 'Currency', validationRule: '>=0' }), text(F.notes, 120)] });
  A.rows(T.veh, vehicles.map((v) => ({ [F.plate]: v.plate, [F.model]: v.model, [F.kind]: v.kind, [F.year]: v.year, [F.ins]: dayOffset(v.ins), [F.insp]: dayOffset(v.insp), [F.status]: v.status })));
  A.rows(T.drv, drivers.map((d) => ({ [F.drv]: d.name, [F.lic]: d.lic, [F.licExp]: dayOffset(d.exp), [F.phone]: d.phone })));
  A.rows(T.card, cards.map((c) => ({ [F.cNo]: c.no, [F.vId]: c.veh, [F.cExp]: dayOffset(c.exp), [F.limit]: c.limit })));
  A.rows(T.trip, trips.map((x) => ({ [F.vId]: x.veh, [F.dId]: x.drv, [F.day]: dayOffset(x.day), [F.s]: x.s, [F.e]: x.e, [F.purpose]: x.purpose })));
  A.rows(T.fuel, fuel.map((x) => ({ [F.vId]: x.veh, [F.cId]: x.card, [F.fDay]: dayOffset(x.day), [F.qty]: x.qty, [F.amt]: x.amt })));
  A.rows(T.inc, incidents.map((x) => ({ [F.vId]: x.veh, [F.dId]: x.drv, [F.iDay]: dayOffset(x.day), [F.iKind]: x.kind, [F.iCost]: x.cost, [F.notes]: x.notes })));
  A.rel(T.veh, F.vId, T.card, F.vId, 'VehiclesCards'); A.rel(T.veh, F.vId, T.trip, F.vId, 'VehiclesTrips'); A.rel(T.drv, F.dId, T.trip, F.dId, 'DriversTrips'); A.rel(T.veh, F.vId, T.fuel, F.vId, 'VehiclesFuel');
  A.rel(T.card, F.cId, T.fuel, F.cId, 'CardsFuel'); A.rel(T.veh, F.vId, T.inc, F.vId, 'VehiclesIncidents'); A.rel(T.drv, F.dId, T.inc, F.dId, 'DriversIncidents');

  // --- Queries ---
  const tr = (f) => `[${T.trip}].[${f}]`;
  A.query(Q.trip, t('Every trip with the vehicle, the driver and the distance.', 'Chaque trajet avec le véhicule, le conducteur et la distance.'),
    `SELECT ${tr(F.tId)}, [${T.veh}].[${F.vId}], [${T.veh}].[${F.plate}], [${T.veh}].[${F.model}], [${T.drv}].[${F.drv}], ${tr(F.day)}, ${tr(F.s)}, ${tr(F.e)}, ${tr(F.e)} - ${tr(F.s)} AS [${F.dist}], ${tr(F.purpose)}, Format(${tr(F.day)}, "yyyy-mm") AS [${F.month}] FROM ([${T.trip}] INNER JOIN [${T.veh}] ON ${tr(F.vId)} = [${T.veh}].[${F.vId}]) INNER JOIN [${T.drv}] ON ${tr(F.dId)} = [${T.drv}].[${F.dId}]`);
  A.query(Q.km, t('Distance driven per vehicle.', 'Distance parcourue par véhicule.'), `SELECT [${F.vId}], Sum([${F.dist}]) AS [${F.totalDist}] FROM [${Q.trip}] GROUP BY [${F.vId}]`);
  A.query(Q.fuel, t('Fuel quantity and cost per vehicle.', 'Quantité et coût de carburant par véhicule.'), `SELECT [${F.vId}], Sum([${F.qty}]) AS [${F.qty}], Sum([${F.amt}]) AS [${F.fuelCost}] FROM [${T.fuel}] GROUP BY [${F.vId}]`);
  A.query(Q.inc, t('Incident costs per vehicle.', 'Coût des incidents par véhicule.'), `SELECT [${F.vId}], Count(*) AS [${F.count}], Sum([${F.iCost}]) AS [${F.incCost}] FROM [${T.inc}] GROUP BY [${F.vId}]`);
  A.query(Q.cpk, t('Cost per distance of every vehicle: fuel and incidents divided by the distance driven.', 'Coût au kilomètre de chaque véhicule : carburant et incidents divisés par la distance parcourue.'),
    `SELECT [${T.veh}].[${F.vId}], [${T.veh}].[${F.plate}], [${T.veh}].[${F.model}], [${T.veh}].[${F.kind}], [${T.veh}].[${F.plate}] & " · " & [${T.veh}].[${F.model}] AS [${F.label}], [${Q.km}].[${F.totalDist}], Nz([${Q.fuel}].[${F.fuelCost}], 0) AS [${F.fuelCost}], Nz([${Q.inc}].[${F.incCost}], 0) AS [${F.incCost}], Nz([${Q.fuel}].[${F.fuelCost}], 0) + Nz([${Q.inc}].[${F.incCost}], 0) AS [${F.total}], Round((Nz([${Q.fuel}].[${F.fuelCost}], 0) + Nz([${Q.inc}].[${F.incCost}], 0)) / [${Q.km}].[${F.totalDist}], 2) AS [${F.cpk}], Format((Nz([${Q.fuel}].[${F.fuelCost}], 0) + Nz([${Q.inc}].[${F.incCost}], 0)) / [${Q.km}].[${F.totalDist}], ${t('"$0.00"', '"0.00"')}) AS [${F.shown}] FROM (([${T.veh}] INNER JOIN [${Q.km}] ON [${T.veh}].[${F.vId}] = [${Q.km}].[${F.vId}]) LEFT JOIN [${Q.fuel}] ON [${T.veh}].[${F.vId}] = [${Q.fuel}].[${F.vId}]) LEFT JOIN [${Q.inc}] ON [${T.veh}].[${F.vId}] = [${Q.inc}].[${F.vId}]`, 'lists');
  A.query(Q.exp, t('Every document with an expiry date: insurance, inspection, licence and fuel card.', 'Chaque document avec une date d\'échéance : assurance, contrôle, permis et carte carburant.'),
    `SELECT "${DOC.ins}" AS [${F.doc}], [${F.plate}] AS [${F.subject}], [${F.ins}] AS [${F.expires}], DateDiff("d", Date(), [${F.ins}]) AS [${F.left}] FROM [${T.veh}] WHERE [${F.status}] <> "${VS.sold}" UNION ALL SELECT "${DOC.insp}", [${F.plate}], [${F.insp}], DateDiff("d", Date(), [${F.insp}]) FROM [${T.veh}] WHERE [${F.status}] <> "${VS.sold}" UNION ALL SELECT "${DOC.lic}", [${F.drv}], [${F.licExp}], DateDiff("d", Date(), [${F.licExp}]) FROM [${T.drv}] UNION ALL SELECT "${DOC.card}", [${F.cNo}], [${F.cExp}], DateDiff("d", Date(), [${F.cExp}]) FROM [${T.card}]`);
  A.query(Q.soon, t('Documents expired or expiring within 60 days, the most urgent first.', 'Documents expirés ou qui expirent sous 60 jours, les plus urgents d\'abord.'), `SELECT [${F.doc}], [${F.subject}], [${F.expires}], [${F.left}], [${F.subject}] & " · " & [${F.doc}] AS [${F.label}] FROM [${Q.exp}] WHERE [${F.left}] <= 60`, 'lists');
  A.query(Q.fMonth, t('Fuel cost per month (source of a chart).', 'Coût du carburant par mois (source d\'un graphique).'), `SELECT Format([${F.fDay}], "yyyy-mm") AS [${F.month}], Sum([${F.amt}]) AS [${F.amt}] FROM [${T.fuel}] GROUP BY Format([${F.fDay}], "yyyy-mm")`);
  A.query(Q.kMonth, t('Distance per month (source of a chart).', 'Distance par mois (source d\'un graphique).'), `SELECT [${F.month}], Sum([${F.dist}]) AS [${F.dist}] FROM [${Q.trip}] GROUP BY [${F.month}]`);
  A.query(Q.iKind, t('Incidents and their cost per type.', 'Incidents et leur coût par type.'), `SELECT [${F.iKind}], Count(*) AS [${F.count}], Sum([${F.iCost}]) AS [${F.iCost}] FROM [${T.inc}] GROUP BY [${F.iKind}]`);
  A.query(Q.incDetail, t('Every incident with the vehicle and the driver.', 'Chaque incident avec le véhicule et le conducteur.'),
    `SELECT [${T.inc}].[${F.iId}], [${T.inc}].[${F.iDay}], [${T.veh}].[${F.plate}], [${T.drv}].[${F.drv}], [${T.inc}].[${F.iKind}], [${T.inc}].[${F.iCost}], [${T.inc}].[${F.notes}], Format([${T.inc}].[${F.iDay}], "yyyy-mm") AS [${F.month}] FROM ([${T.inc}] INNER JOIN [${T.veh}] ON [${T.inc}].[${F.vId}] = [${T.veh}].[${F.vId}]) INNER JOIN [${T.drv}] ON [${T.inc}].[${F.dId}] = [${T.drv}].[${F.dId}]`, 'lists');
  A.query(Q.vTrips, t('Trips of a vehicle (subform source).', 'Trajets d\'un véhicule (source de sous-formulaire).'), `SELECT [${F.vId}], [${F.day}], [${F.drv}], [${F.dist}], [${F.purpose}] FROM [${Q.trip}]`);
  A.direct(Q.cross, `TRANSFORM Sum([${F.dist}]) AS [${F.dist}] SELECT [${F.drv}] FROM [${Q.trip}] GROUP BY [${F.drv}] PIVOT [${F.month}]`, t('Distance of each driver by month: a crosstab.', 'Distance de chaque conducteur par mois : une analyse croisée.'), 'lists');

  // --- Forms ---
  const dayFmt = { Format: t('0" days left";0" days overdue"', '0" j restants";"en retard de "0" j"') };
  const num = { TextAlign: 'right' }, money0 = { Format: 'currency', TextAlign: 'right' }, dmy = { Format: 'shortDate' };
  const box = (vals) => ({ kind: 'comboBox', props: { RowSourceType: 'valueList', RowSource: vals.join(';'), LimitToList: true } });
  const dueRule = { FormatConditions: fc({ op: 'lessEqual', a: '30', ...alert }) };
  A.sub({ name: N.subTrips, desc: t('Trips of a vehicle (subform)', 'Trajets d\'un véhicule (sous-formulaire)'), source: query(Q.vTrips), order: `${F.day} DESC`,
    cols: [[t('Date', 'Date'), F.day, 2.6, dmy], [t('Driver', 'Conducteur'), F.drv, 4.4], [t('Miles', 'Km'), F.dist, 1.8, num], [t('Purpose', 'Motif'), F.purpose, 5]] });
  A.card({ name: N.veh, desc: t('Vehicles, their documents and their latest trips', 'Les véhicules, leurs documents et leurs derniers trajets'), tbl: T.veh, title: t('Vehicles', 'Véhicules'), sub: t('Documents expire on the dates shown; the latest trips are below', 'Les documents expirent aux dates indiquées ; les derniers trajets sont en dessous'),
    items: [fld(F.plate, t('Plate', 'Immatriculation'), 5.6), fld(F.model, t('Model', 'Modèle'), 8.6), fld(F.year, t('Year', 'Année'), 3.2, { props: num }), fld(F.kind, t('Kind', 'Genre'), 5.6, box([VK.van, VK.car, VK.truck])), fld(F.status, t('Status', 'Statut'), 5.8, box([VS.on, VS.shop, VS.sold])),
      fld(F.ins, t('Insurance until', 'Assurance jusqu\'au'), 5.6, { props: shortDate }), fld(F.insp, t('Inspection until', 'Contrôle jusqu\'au'), 5.8, { props: shortDate })],
    subform: { name: N.subTrips, caption: t('Latest trips', 'Derniers trajets'), height: 4.2, link: F.vId } });
  A.card({ name: N.trip, desc: t('Log a trip', 'Saisir un trajet'), tbl: T.trip, title: t('Trip', 'Trajet'), sub: t('Odometer at the start and at the end of the trip', 'Compteur au départ et à l\'arrivée du trajet'),
    items: [combo(F.vId, t('Vehicle', 'Véhicule'), 5.6, `SELECT [${F.vId}], [${F.plate}] FROM [${T.veh}] WHERE [${F.status}] <> "${VS.sold}" ORDER BY [${F.plate}]`, '0;3200'), combo(F.dId, t('Driver', 'Conducteur'), 8.6, `SELECT [${F.dId}], [${F.drv}] FROM [${T.drv}] ORDER BY [${F.drv}]`, '0;5000'),
      fld(F.day, t('Date', 'Date'), 3.2, { props: shortDate }), fld(F.s, t('Start odometer', 'Compteur départ'), 5.6, { props: num }), fld(F.e, t('End odometer', 'Compteur arrivée'), 5.6, { props: num }), fld(F.purpose, t('Purpose', 'Motif'), 17.6)] });
  A.card({ name: N.inc, desc: t('Record an incident', 'Enregistrer un incident'), tbl: T.inc, title: t('Incident', 'Incident'), sub: t('Scratch, collision, breakdown or fine', 'Rayure, collision, panne ou amende'),
    items: [combo(F.vId, t('Vehicle', 'Véhicule'), 5.6, `SELECT [${F.vId}], [${F.plate}] FROM [${T.veh}] ORDER BY [${F.plate}]`, '0;3200'), combo(F.dId, t('Driver', 'Conducteur'), 8.6, `SELECT [${F.dId}], [${F.drv}] FROM [${T.drv}] ORDER BY [${F.drv}]`, '0;5000'),
      fld(F.iDay, t('Date', 'Date'), 3.2, { props: shortDate }), fld(F.iKind, t('Type', 'Type'), 5.6, box([IK.scr, IK.col, IK.brk, IK.fine])), fld(F.iCost, t('Cost', 'Coût'), 4.2, { props: money0 }), fld(F.notes, t('Notes', 'Remarques'), 17.6)] });
  A.card({ name: N.drv, desc: t('Drivers and their licence', 'Conducteurs et leur permis'), tbl: T.drv, title: t('Drivers', 'Conducteurs'), sub: t('Licence number and expiry', 'Numéro et échéance du permis'),
    items: [fld(F.drv, t('Name', 'Nom'), 8.6), fld(F.phone, t('Phone', 'Téléphone'), 8.8), fld(F.lic, t('Licence number', 'N° de permis'), 8.6), fld(F.licExp, t('Licence expires', 'Permis jusqu\'au'), 4.2, { props: shortDate })] });
  A.list({ name: N.cpk, desc: t('Cost per distance of every vehicle', 'Coût au kilomètre de chaque véhicule'), source: query(Q.cpk), title: t(`Cost per mile`, 'Coût au kilomètre'), sub: t('Fuel and incidents over the last 12 months; the costliest quarter is highlighted', 'Carburant et incidents sur 12 mois ; le quart le plus coûteux est mis en évidence'), order: `${F.cpk} DESC`,
    cols: [[t('Vehicle', 'Véhicule'), F.label, 6.4], [t('Kind', 'Genre'), F.kind, 2.6], [t('Distance', 'Distance'), F.totalDist, 2.4, num], [t('Fuel', 'Carburant'), F.fuelCost, 2.6, money0], [t('Incidents', 'Incidents'), F.incCost, 2.6, money0], [t(`Per ${unit}`, `Par ${unit}`), F.cpk, 2.2, { ...num, FormatConditions: fc({ op: 'greaterEqual', a: String(threshold), ...alert }) }]] });
  A.list({ name: N.exp, desc: t('Documents expired or expiring within 60 days', 'Documents expirés ou qui expirent sous 60 jours'), source: query(Q.soon), title: t('Expiries', 'Échéances'), sub: t('Insurance, inspection, licences and fuel cards; 30 days or less is highlighted', 'Assurances, contrôles, permis et cartes carburant ; 30 jours ou moins est mis en évidence'), order: F.left,
    cols: [[t('Document', 'Document'), F.doc, 4.4], [t('Vehicle, driver or card', 'Véhicule, conducteur ou carte'), F.subject, 6], [t('Expires', 'Échéance'), F.expires, 2.8, dmy], [t('Due in', 'Délai'), F.left, 3, { ...num, ...dayFmt, ...dueRule }]] });
  A.chartForm({ name: N.charts, desc: t('Distance, fuel, cost per distance and incidents', 'Distance, carburant, coût au kilomètre et incidents'), title: t('Fleet charts', 'Graphiques de la flotte'), sub: t('Twelve months of trips, fuel and incidents', 'Douze mois de trajets, de carburant et d\'incidents'), chartHeight: 8.4,
    charts: [{ name: 'chtDist', o: { type: 'columnClustered', source: query(Q.kMonth), axis: F.month, values: [F.dist], title: t(`Distance per month (${unit})`, `Distance par mois (${unit})`) } },
      { name: 'chtFuel', o: { type: 'line', source: query(Q.fMonth), axis: F.month, values: [F.amt], title: t(`Fuel cost per month (${cur})`, `Coût du carburant par mois (${cur})`), seriesExtra: [{ marker: true }] } },
      { name: 'chtCpk', o: { type: 'barClustered', source: query(Q.cpk), axis: F.plate, values: [F.cpk], title: t(`Cost per ${unit} by vehicle (${cur})`, `Coût par ${unit} et par véhicule (${cur})`) } },
      { name: 'chtInc', o: { type: 'doughnut', source: query(Q.iKind), axis: F.iKind, values: [F.iCost], title: t('Incident cost by type', 'Coût des incidents par type') } }] });

  // --- Reports ---
  A.report({ name: N.rCpk, desc: t('Cost per distance by kind of vehicle (print-ready)', 'Coût au kilomètre par genre de véhicule (prêt à imprimer)'), source: query(Q.cpk), title: t('Cost per mile', 'Coût au kilomètre'), sub: t('Fuel and incidents over the distance driven, grouped by kind of vehicle', 'Carburant et incidents rapportés à la distance parcourue, regroupés par genre de véhicule'),
    group: { field: F.kind }, order: `${F.kind}, ${F.cpk} DESC`, countWord: t('vehicles', 'véhicules'),
    cols: [[t('Vehicle', 'Véhicule'), F.label, 5.6], [t('Distance', 'Distance'), F.totalDist, 2.4, { ...num, sum: true }], [t('Fuel', 'Carburant'), F.fuelCost, 2.4, { ...money0, sum: true }], [t('Incidents', 'Incidents'), F.incCost, 2.4, { ...money0, sum: true }], [t(`Per ${unit}`, `Par ${unit}`), F.cpk, 2, num]] });
  A.report({ name: N.rExp, desc: t('Documents to renew, by kind of document (print-ready)', 'Documents à renouveler, par type de document (prêt à imprimer)'), source: query(Q.soon), title: t('Expiries', 'Échéances'), sub: t('Expired or expiring within 60 days, grouped by document', 'Expirés ou qui expirent sous 60 jours, regroupés par document'),
    group: { field: F.doc }, order: `${F.doc}, ${F.left}`, countWord: t('documents', 'documents'),
    cols: [[t('Vehicle, driver or card', 'Véhicule, conducteur ou carte'), F.subject, 7], [t('Expires', 'Échéance'), F.expires, 3, dmy], [t('Due in', 'Délai'), F.left, 3, { ...num, ...dayFmt }]] });
  A.report({ name: N.rInc, desc: t('Incidents by month with their cost (print-ready)', 'Incidents par mois avec leur coût (prêt à imprimer)'), source: query(Q.incDetail), title: t('Incidents', 'Incidents'), sub: t('Scratches, collisions, breakdowns and fines, grouped by month', 'Rayures, collisions, pannes et amendes, regroupées par mois'),
    group: { field: F.month }, order: `${F.month}, ${F.iDay}`, countWord: t('incidents', 'incidents'),
    cols: [[t('Date', 'Date'), F.iDay, 2.4, dmy], [t('Vehicle', 'Véhicule'), F.plate, 2.8], [t('Driver', 'Conducteur'), F.drv, 4], [t('Type', 'Type'), F.iKind, 2.4], [t('Cost', 'Coût'), F.iCost, 2.4, { ...money0, sum: true }]] });

  // --- Dashboard ---
  A.home({ name: N.dash, desc: t('Home: active vehicles, documents expiring and the fleet cost per distance', 'Accueil : véhicules en service, documents qui expirent et coût au kilomètre de la flotte'), appTitle: t('Fleet', 'Flotte'),
    sub: `=DCount("*","${T.veh}","[${F.status}]<>'${VS.sold}'") & " ${t('vehicles', 'véhicules')} · " & DCount("*","${T.drv}") & " ${t('drivers', 'conducteurs')} · " & DCount("*","${T.trip}") & " ${t('trips', 'trajets')}"`,
    nav: [[t('Overview', 'Vue d\'ensemble'), 'form', N.dash], [t('Vehicles', 'Véhicules'), 'form', N.veh], [t('Trip', 'Trajet'), 'form', N.trip], [t(`Cost per ${unit}`, `Coût au ${unit}`), 'form', N.cpk], [t('Expiries', 'Échéances'), 'form', N.exp], [t('Charts', 'Graphiques'), 'form', N.charts]],
    kpis: [[t('Active vehicles', 'En service'), `=DCount("*","${T.veh}","[${F.status}]='${VS.on}'")`], [t('Expiring in 60 d', 'Échéances sous 60 j'), `=DCount("*","${Q.soon}")`],
      [t(`Fleet ${per}`, `Flotte ${per}`), `=Format((DSum("${F.amt}","${T.fuel}")+DSum("${F.iCost}","${T.inc}"))/DSum("${F.dist}","${Q.trip}"),"0.00")`]],
    list: { source: Q.cpk, name: F.label, qty: F.cpk, qtyFormat: t('$0.00', '0.00'), unit: t('per mi', '€/km'), qtyWidth: 134, rows: 4, orderBy: `${F.cpk} DESC`, caption: t('Costliest vehicles per mile', 'Véhicules les plus coûteux au kilomètre') },
    buttons: [[t('+ New trip', '+ Nouveau trajet'), 'form', N.trip, { DataMode: 'add' }], [t('Expiries', 'Échéances'), 'form', N.exp]] });

  return A.finish({ startupForm: N.dash, appTitle: meta.title[lang], relationsLayout: gridLayout([T.veh, T.trip, T.drv, T.card, T.fuel, T.inc], 3) });
}
