// M29 Event management (Brut): events, sessions, attendees and registrations, with a capacity check, name badges and the attendance rate.
import { appBuilder, gridLayout, personName, companyName, emailOf, dayOffset, run, act, iff, cm, auto, text, int, money, date, yes, fk, lk, query } from '../data/batch-m3.mjs';
import { rng, CATEGORIES } from '../lib.mjs';

export const meta = {
  id: 'm29', series: 'template', order: 29, style: 'brut', icon: 'CalendarDays',
  category: CATEGORIES.business,
  title: { en: 'Event management', fr: 'Gestion d\'événements' },
  description: { en: 'Plan events and their sessions, register attendees without overbooking, print name badges and compare the attendance of past events with their registrations.',
    fr: 'Planifiez des événements et leurs sessions, inscrivez les participants sans surréservation, imprimez les badges et comparez la présence des événements passés avec les inscriptions.' },
  tags: { en: ['events', 'registrations', 'attendees', 'badges', 'capacity', 'sessions'], fr: ['événements', 'inscriptions', 'participants', 'badges', 'capacité', 'sessions'] },
};

export function build(lang) {
  const A = appBuilder(meta, lang);
  const { t, k, h, S, fc, alert, yn } = A;
  const { fld, chk, combo, shortDate } = h;
  const r = rng(2901);
  const cur = t('$', '€');

  const T = { ev: t('Events', 'Événements'), se: t('Sessions', 'Sessions'), at: t('Attendees', 'Participants'), rg: t('Registrations', 'Inscriptions') };
  const F = {
    eId: t('EventID', 'ÉvénementID'), ev: t('EventName', 'NomÉvénement'), venue: t('Venue', 'Lieu'), day: t('EventDate', 'DateÉvénement'), cap: t('Capacity', 'Capacité'), price: t('Price', 'Prix'),
    sId: t('SessionID', 'SessionID'), title: t('Title', 'Titre'), speaker: t('Speaker', 'Intervenant'), room: t('Room', 'Salle'), time: t('StartTime', 'Heure'),
    aId: t('AttendeeID', 'ParticipantID'), at: t('AttendeeName', 'NomParticipant'), email: t('Email', 'Courriel'), co: t('Company', 'Société'),
    gId: t('RegistrationID', 'InscriptionID'), on: t('RegisteredOn', 'InscritLe'), ticket: t('TicketType', 'TypeBillet'), paid: t('Paid', 'Payé'), came: t('Attended', 'Présent'), cancel: t('Cancelled', 'Annulée'),
    reg: t('Registered', 'Inscrits'), came2: t('Present', 'Présents'), paidN: t('PaidCount', 'NbPayés'), left: t('Remaining', 'PlacesRestantes'), fill: t('FillPct', 'RemplissagePct'), rate: t('AttendancePct', 'PrésencePct'), income: t('Income', 'Recettes'), shown: t('Shown', 'Affiché'), month: t('Month', 'Mois'), evName: t('Event', 'Événement'),
  };
  const TK = [t('Standard', 'Standard'), t('Student', 'Étudiant'), t('VIP', 'VIP')];
  const Q = { cnt: t('qryRegistrationCounts', 'qryDécompteInscriptions'), fill: t('qryEventFill', 'qryRemplissageÉvénements'), next: t('qryNextEvents', 'qryProchainsÉvénements'), up: t('qryUpcomingEvents', 'qryÉvénementsÀVenir'), past: t('qryAttendance', 'qryPrésences'), rDet: t('qryRegistrationDetail', 'qryDétailInscriptions'),
    badges: t('qryBadges', 'qryBadges'), eSes: t('qryEventSessions', 'qrySessionsÉvénement'), eReg: t('qryEventRegistrations', 'qryInscriptionsÉvénement'), month: t('qryRegistrationsByMonth', 'qryInscriptionsParMois'), cross: t('qryTicketsByEvent', 'qryBilletsParÉvénement'), tick: t('qryTicketTypes', 'qryTypesBillets'), prog: t('qryProgramme', 'qryProgramme') };
  const N = { dash: t('frmDashboard', 'frmTableauDeBord'), ev: t('frmEvent', 'frmÉvénement'), rg: t('frmRegistration', 'frmInscription'), up: t('frmUpcoming', 'frmÀVenir'), att: t('frmAttendance', 'frmPrésences'), prog: t('frmProgramme', 'frmProgramme'), charts: t('frmEventCharts', 'frmGraphiquesÉvénements'),
    subSes: t('sfrEventSessions', 'sfrSessionsÉvénement'), subReg: t('sfrEventRegistrations', 'sfrInscriptionsÉvénement'), rBadge: t('rptBadges', 'rptBadges'), rReg: t('rptRegistrationsByEvent', 'rptInscriptionsParÉvénement'), rAtt: t('rptAttendance', 'rptPrésences') };

  // --- Data ---
  const venues = lang === 'fr' ? ['Palais des congrès', 'Halle des Tilleuls', 'Espace Les Quatre Vents', 'Centre Horizon', 'Salle des Marronniers', 'Maison du Port'] : ['Grand Convention Hall', 'Riverside Center', 'Lakeview Pavilion', 'Cedar Lane Loft', 'Harbor Expo Hall', 'Maple Street Theater'];
  // fourteen distinct events, the oldest first (the date offsets below follow the same order)
  const kinds = [t('Annual Meetup', 'Rencontre annuelle'), t('Product Summit', 'Sommet produit'), t('Workshop Day', 'Journée atelier'), t('Customer Forum', 'Forum clients'), t('Tech Talks', 'Conférences techniques'), t('Careers Fair', 'Salon de l\'emploi'), t('Training Camp', 'Stage de formation'), t('Open House', 'Portes ouvertes'),
    t('Design Day', 'Journée design'), t('Partner Forum', 'Forum partenaires'), t('Data Summit', 'Sommet des données'), t('Leadership Retreat', 'Séminaire des dirigeants'), t('Winter Meetup', 'Rencontre d\'hiver'), t('Community Day', 'Journée communauté')];
  const evs = [];
  const offs = [-300, -250, -210, -170, -130, -95, -60, -30, 12, 30, 52, 80, 120, 160];
  offs.forEach((d, i) => evs.push({ name: kinds[i], venue: venues[i % venues.length], day: d, cap: r.pick([60, 80, 120, 150, 200, 250]), price: r.pick([0, 25, 40, 60, 90]) }));
  evs[8].cap = 40; evs[9].cap = 60;
  const topics = [t('Opening keynote', 'Conférence d\'ouverture'), t('Hands-on lab', 'Atelier pratique'), t('Panel discussion', 'Table ronde'), t('Case study', 'Étude de cas'), t('Roadmap preview', 'Aperçu de la feuille de route'), t('Q&A session', 'Séance de questions')];
  const rooms = [t('Main hall', 'Grande salle'), t('Room A', 'Salle A'), t('Room B', 'Salle B')], times = ['09:00', '10:30', '13:30', '15:00', '16:30'];
  const sess = [], ats = [], regs = [], used = new Set(), speakers = [];
  while (speakers.length < 10) { const p = personName(lang, r); speakers.push(`${p.first} ${p.last}`); }
  evs.forEach((e, ei) => { for (let s = 0; s < 4; s++) sess.push({ ev: ei + 1, title: r.pick(topics), speaker: r.pick(speakers), room: r.pick(rooms), time: times[s + (s > 1 ? 0 : 0)] }); });
  for (let i = 0; i < 520; i++) { const p = personName(lang, r); ats.push({ name: `${p.first} ${p.last}`, email: emailOf(p.first, p.last, 'mail.example'), co: companyName(lang, r, used) }); }
  evs.forEach((e, ei) => {
    const target = ei === 8 ? e.cap : Math.round(e.cap * (e.day < 0 ? r.between(70, 100) : r.between(25, 90)) / 100), seen = new Set();
    while (seen.size < target) seen.add(r.between(1, ats.length));
    for (const a of seen) { const on = Math.min(0, e.day - 1, e.day - r.between(3, 70)); const past = e.day < 0, cancelled = ei !== 8 && r.chance(0.06);
      regs.push({ ev: ei + 1, at: a, on, ticket: r.pick([TK[0], TK[0], TK[0], TK[1], TK[2]]), paid: e.price === 0 || r.chance(past ? 0.97 : 0.8), came: past && !cancelled && r.chance(0.82), cancelled }); }
  });
  const vl = (vals) => ({ kind: 'values', values: vals, limitToList: true });
  const evLk = lk(`SELECT [${F.eId}], [${F.ev}] FROM [${T.ev}] ORDER BY [${F.day}] DESC`, [0, 4600]);

  // --- Tables ---
  A.table({ op: 'table.create', name: T.ev, description: t('One row per event with its date, venue, seats and ticket price.', 'Une ligne par événement avec sa date, son lieu, ses places et son prix.'), fields: [auto(F.eId), text(F.ev, 60, { required: true }), text(F.venue, 60), date(F.day, { required: true, indexed: 'yesDuplicates' }), int(F.cap, { required: true, validationRule: '>0', validationText: t('An event has at least one seat.', 'Un événement a au moins une place.') }), money(F.price, { format: 'Currency', validationRule: '>=0' })] });
  A.table({ op: 'table.create', name: T.se, description: t('The programme: sessions of each event.', 'Le programme : sessions de chaque événement.'), fields: [auto(F.sId), fk(F.eId, { lookup: evLk }), text(F.title, 60, { required: true }), text(F.speaker, 60), text(F.room, 30), text(F.time, 5)] });
  A.table({ op: 'table.create', name: T.at, description: t('People who can register.', 'Personnes qui peuvent s\'inscrire.'), fields: [auto(F.aId), text(F.at, 60, { required: true, indexed: 'yesDuplicates' }), text(F.email, 80), text(F.co, 60)] });
  A.table({ op: 'table.create', name: T.rg, description: t('One row per registration; cancelled ones do not use a seat.', 'Une ligne par inscription ; les inscriptions annulées n\'occupent pas de place.'),
    fields: [auto(F.gId), fk(F.eId, { lookup: evLk }), fk(F.aId, { lookup: lk(`SELECT [${F.aId}], [${F.at}] FROM [${T.at}] ORDER BY [${F.at}]`, [0, 4600]) }), date(F.on, { required: true, defaultValue: 'Date()' }), text(F.ticket, 20, { defaultValue: `"${TK[0]}"`, lookup: vl(TK) }), yes(F.paid, { defaultValue: 'False' }), yes(F.came, { defaultValue: 'False' }), yes(F.cancel, { defaultValue: 'False' })] });
  A.rows(T.ev, evs.map((e) => ({ [F.ev]: e.name, [F.venue]: e.venue, [F.day]: dayOffset(e.day), [F.cap]: e.cap, [F.price]: e.price })));
  A.rows(T.se, sess.map((s) => ({ [F.eId]: s.ev, [F.title]: s.title, [F.speaker]: s.speaker, [F.room]: s.room, [F.time]: s.time })));
  A.rows(T.at, ats.map((a) => ({ [F.at]: a.name, [F.email]: a.email, [F.co]: a.co })));
  A.rows(T.rg, regs.map((g) => ({ [F.eId]: g.ev, [F.aId]: g.at, [F.on]: dayOffset(g.on), [F.ticket]: g.ticket, [F.paid]: g.paid, [F.came]: g.came, [F.cancel]: g.cancel })));
  A.rel(T.ev, F.eId, T.se, F.eId, 'EventsSessions'); A.rel(T.ev, F.eId, T.rg, F.eId, 'EventsRegistrations'); A.rel(T.at, F.aId, T.rg, F.aId, 'AttendeesRegistrations');

  // --- Queries ---
  A.query(Q.cnt, t('Seats taken, people present and paid tickets per event (cancelled ones left out).', 'Places prises, personnes présentes et billets payés par événement (annulations exclues).'),
    `SELECT [${F.eId}], Count(*) AS [${F.reg}], Sum(IIf([${F.came}] = True, 1, 0)) AS [${F.came2}], Sum(IIf([${F.paid}] = True, 1, 0)) AS [${F.paidN}] FROM [${T.rg}] WHERE [${F.cancel}] = False GROUP BY [${F.eId}]`);
  A.query(Q.fill, t('Per event: seats, registrations, seats left, fill and attendance rates, ticket income.', 'Par événement : places, inscrits, places restantes, taux de remplissage et de présence, recettes.'),
    `SELECT [${T.ev}].[${F.eId}], [${T.ev}].[${F.ev}], [${T.ev}].[${F.venue}], [${T.ev}].[${F.day}], [${T.ev}].[${F.cap}], [${T.ev}].[${F.price}], Nz([${Q.cnt}].[${F.reg}], 0) AS [${F.reg}], Nz([${Q.cnt}].[${F.came2}], 0) AS [${F.came2}], [${T.ev}].[${F.cap}] - Nz([${Q.cnt}].[${F.reg}], 0) AS [${F.left}], Round(100 * Nz([${Q.cnt}].[${F.reg}], 0) / [${T.ev}].[${F.cap}], 0) AS [${F.fill}], IIf(Nz([${Q.cnt}].[${F.reg}], 0) = 0, 0, Round(100 * Nz([${Q.cnt}].[${F.came2}], 0) / [${Q.cnt}].[${F.reg}], 0)) AS [${F.rate}], Nz([${Q.cnt}].[${F.paidN}], 0) * [${T.ev}].[${F.price}] AS [${F.income}], Format([${T.ev}].[${F.day}], "yyyy-mm-dd") AS [${F.shown}] FROM [${T.ev}] LEFT JOIN [${Q.cnt}] ON [${T.ev}].[${F.eId}] = [${Q.cnt}].[${F.eId}]`, 'lists');
  A.query(Q.up, t('Events still to come.', 'Événements à venir.'), `SELECT * FROM [${Q.fill}] WHERE [${F.day}] >= Date()`, 'lists');
  A.query(Q.next, t('The three next events (dashboard list).', 'Les trois prochains événements (liste du tableau de bord).'), `SELECT TOP 3 [${F.ev}], [${F.left}], [${F.day}] FROM [${Q.up}] ORDER BY [${F.day}]`);
  A.query(Q.past, t('Past events: registrations against people present.', 'Événements passés : inscrits comparés aux personnes présentes.'), `SELECT * FROM [${Q.fill}] WHERE [${F.day}] < Date()`, 'lists');
  A.query(Q.rDet, t('Every registration with the attendee and the event.', 'Chaque inscription avec le participant et l\'événement.'),
    `SELECT [${T.rg}].[${F.gId}], [${T.rg}].[${F.eId}], [${T.ev}].[${F.ev}] AS [${F.evName}], [${T.ev}].[${F.day}], [${T.at}].[${F.at}], [${T.at}].[${F.co}], [${T.rg}].[${F.on}], [${T.rg}].[${F.ticket}], [${T.rg}].[${F.paid}], [${T.rg}].[${F.came}], [${T.rg}].[${F.cancel}], Format([${T.rg}].[${F.on}], "yyyy-mm") AS [${F.month}] FROM ([${T.rg}] INNER JOIN [${T.ev}] ON [${T.rg}].[${F.eId}] = [${T.ev}].[${F.eId}]) INNER JOIN [${T.at}] ON [${T.rg}].[${F.aId}] = [${T.at}].[${F.aId}]`, 'lists');
  A.query(Q.badges, t('Badges to print: confirmed registrations of the events still to come.', 'Badges à imprimer : inscriptions confirmées des événements à venir.'), `SELECT * FROM [${Q.rDet}] WHERE [${F.day}] >= Date() AND [${F.cancel}] = False`, 'lists');
  A.query(Q.month, t('Registrations per month (source of a chart).', 'Inscriptions par mois (source d\'un graphique).'), `SELECT [${F.month}], Count(*) AS [${F.reg}] FROM [${Q.rDet}] WHERE [${F.cancel}] = False GROUP BY [${F.month}]`);
  A.query(Q.tick, t('Registrations per ticket type (source of a chart).', 'Inscriptions par type de billet (source d\'un graphique).'), `SELECT [${F.ticket}], Count(*) AS [${F.reg}] FROM [${Q.rDet}] WHERE [${F.cancel}] = False GROUP BY [${F.ticket}]`);
  A.direct(Q.cross, `TRANSFORM Count(*) AS [${F.reg}] SELECT [${F.evName}] FROM [${Q.rDet}] WHERE [${F.cancel}] = False GROUP BY [${F.evName}] PIVOT [${F.ticket}]`, t('Registrations of each event by ticket type: a crosstab.', 'Inscriptions de chaque événement par type de billet : une analyse croisée.'), 'lists');
  A.query(Q.prog, t('The programme: every session with its event.', 'Le programme : chaque session avec son événement.'), `SELECT [${T.se}].[${F.sId}], [${T.ev}].[${F.ev}], [${T.ev}].[${F.day}], [${T.se}].[${F.time}], [${T.se}].[${F.title}], [${T.se}].[${F.speaker}], [${T.se}].[${F.room}] FROM [${T.se}] INNER JOIN [${T.ev}] ON [${T.se}].[${F.eId}] = [${T.ev}].[${F.eId}]`, 'lists');
  A.query(Q.eSes, t('Sessions of an event (subform source).', 'Sessions d\'un événement (source de sous-formulaire).'), `SELECT [${F.eId}], [${F.time}], [${F.title}], [${F.speaker}], [${F.room}] FROM [${T.se}]`);
  A.query(Q.eReg, t('Registrations of an event (subform source).', 'Inscriptions d\'un événement (source de sous-formulaire).'), `SELECT [${F.eId}], [${F.at}], [${F.co}], [${F.ticket}], [${F.paid}], [${F.came}], [${F.cancel}], [${F.on}] FROM [${Q.rDet}]`);

  // --- Forms ---
  const num = { TextAlign: 'right' }, money0 = { Format: 'currency', TextAlign: 'right' }, dmy = { Format: 'shortDate' };
  const lowRule = { FormatConditions: fc({ op: 'lessEqual', a: '5', ...alert }) };
  const full = `Nz([${F.eId}],0) > 0 And [${F.cancel}] = False And DCount("*","${T.rg}","[${F.eId}]=" & Nz([${F.eId}],0) & " And [${F.cancel}]=False And [${F.gId}]<>" & Nz([${F.gId}],0)) >= Nz(DLookup("[${F.cap}]","${T.ev}","[${F.eId}]=" & Nz([${F.eId}],0)),0)`;   // a full event refuses a new registration and an edit that would keep a seat on it
  A.sub({ name: N.subSes, desc: t('Sessions of an event (subform)', 'Sessions d\'un événement (sous-formulaire)'), source: query(Q.eSes), order: F.time, cols: [[t('Time', 'Heure'), F.time, 1.8], [t('Session', 'Session'), F.title, 6], [t('Speaker', 'Intervenant'), F.speaker, 5], [t('Room', 'Salle'), F.room, 3]] });
  A.sub({ name: N.subReg, desc: t('Registrations of an event (subform)', 'Inscriptions d\'un événement (sous-formulaire)'), source: query(Q.eReg), order: F.at, cols: [[t('Attendee', 'Participant'), F.at, 5], [t('Company', 'Société'), F.co, 4.8], [t('Ticket', 'Billet'), F.ticket, 2.4], [t('Paid', 'Payé'), F.paid, 1.4, yn], [t('Here', 'Présent'), F.came, 1.6, yn]] });
  A.card({ name: N.ev, desc: t('Plan an event and its sessions', 'Planifier un événement et ses sessions'), tbl: T.ev, title: t('Event', 'Événement'), sub: t('Date, seats, price and the sessions below', 'Date, places, prix et sessions en dessous'),
    items: [fld(F.ev, t('Event', 'Événement'), 11), fld(F.venue, t('Venue', 'Lieu'), 6.4), fld(F.day, t('Date', 'Date'), 3.8, { props: shortDate }), fld(F.cap, t('Seats', 'Places'), 3, { props: num }), fld(F.price, t('Price', 'Prix'), 3.4, { props: money0 })],
    subform: { name: N.subSes, caption: t('Sessions', 'Sessions'), height: 4.4, link: F.eId } });
  A.card({ name: N.rg, desc: t('Register an attendee; a full event refuses the registration (macro)', 'Inscrire un participant ; un événement complet refuse l\'inscription (macro)'), tbl: T.rg, title: t('Registration', 'Inscription'), sub: t('A full event is refused when you save (Before Update macro)', 'Un événement complet est refusé à l\'enregistrement (macro Avant MAJ)'),
    items: [combo(F.eId, t('Event', 'Événement'), 8.6, `SELECT [${F.eId}], [${F.ev}] FROM [${T.ev}] ORDER BY [${F.day}] DESC`, '0;5000'), combo(F.aId, t('Attendee', 'Participant'), 8.8, `SELECT [${F.aId}], [${F.at}] FROM [${T.at}] ORDER BY [${F.at}]`, '0;5000'),
      fld(F.on, t('Registered', 'Inscrit le'), 3.8, { props: shortDate }), fld(F.ticket, t('Ticket', 'Billet'), 4.2, { kind: 'comboBox', props: { RowSourceType: 'valueList', RowSource: TK.join(';'), LimitToList: true } }), chk(F.paid, t('Paid', 'Payé'), 2.6), chk(F.came, t('Present', 'Présent'), 2.8), chk(F.cancel, t('Cancelled', 'Annulée'), 3)],
    props: { BeforeUpdate: run(iff([{ cond: full, items: [act('MessageBox', { Message: t('This event is full: no seat is left. The registration was not saved.', 'Cet événement est complet : il ne reste aucune place. L\'inscription n\'a pas été enregistrée.'), Type: 'warning', Title: t('Event management', 'Gestion d\'événements') }), act('CancelEvent')] }])) } });
  A.list({ name: N.up, desc: t('Events still to come with their seats left', 'Événements à venir avec leurs places restantes'), source: query(Q.up), title: t('Upcoming events', 'Événements à venir'), sub: t('Soonest first; five seats or fewer left is highlighted', 'Les plus proches d\'abord ; cinq places ou moins sont en évidence'), order: F.day,
    cols: [[t('Event', 'Événement'), F.ev, 5.4], [t('Date', 'Date'), F.day, 2.4, dmy], [t('Seats', 'Places'), F.cap, 1.6, num], [t('Registered', 'Inscrits'), F.reg, 2, num], [t('Left', 'Restantes'), F.left, 1.8, { ...num, ...lowRule }], [t('Full', 'Remplissage'), F.fill, 1.8, { ...num, Format: t('0"%"', '0" %"') }]] });
  A.list({ name: N.att, desc: t('Past events: registrations and attendance', 'Événements passés : inscriptions et présence'), source: query(Q.past), title: t('Attendance', 'Présences'), sub: t('Past events, most recent first', 'Événements passés, les plus récents d\'abord'), order: `${F.day} DESC`,
    cols: [[t('Event', 'Événement'), F.ev, 5.4], [t('Date', 'Date'), F.day, 2.4, dmy], [t('Registered', 'Inscrits'), F.reg, 2, num], [t('Present', 'Présents'), F.came2, 2, num], [t('Attendance', 'Présence'), F.rate, 2, { ...num, Format: t('0"%"', '0" %"') }], [t('Income', 'Recettes'), F.income, 2.4, money0]] });
  A.list({ name: N.prog, desc: t('Programme of every event', 'Programme de chaque événement'), source: query(Q.prog), title: t('Programme', 'Programme'), sub: t('Sessions by date and time', 'Sessions par date et heure'), order: `${F.day}, ${F.time}`,
    cols: [[t('Date', 'Date'), F.day, 2.4, dmy], [t('Time', 'Heure'), F.time, 1.6], [t('Session', 'Session'), F.title, 4.4], [t('Speaker', 'Intervenant'), F.speaker, 3.4], [t('Room', 'Salle'), F.room, 2.6], [t('Event', 'Événement'), F.ev, 4]] });
  A.chartForm({ name: N.charts, desc: t('Seats and registrations, attendance, ticket types and registrations over time', 'Places et inscrits, présence, types de billets et inscriptions dans le temps'), title: t('Event charts', 'Graphiques des événements'), sub: t(`Income in ${cur}`, `Recettes en ${cur}`), chartHeight: 8.4,
    charts: [{ name: 'chtFill', o: { type: 'columnClustered', source: query(Q.fill), axis: F.shown, values: [F.cap, F.reg], names: [t('Seats', 'Places'), t('Registered', 'Inscrits')], title: t('Seats and registrations by event date', 'Places et inscrits par date d\'événement') } },
      { name: 'chtRate', o: { type: 'columnClustered', source: query(Q.past), axis: F.shown, values: [F.rate], title: t('Attendance rate (%) of past events', 'Taux de présence (%) des événements passés') } },
      { name: 'chtTicket', o: { type: 'doughnut', source: query(Q.tick), axis: F.ticket, values: [F.reg], title: t('Registrations by ticket type', 'Inscriptions par type de billet') } },
      { name: 'chtMonth', o: { type: 'line', source: query(Q.month), axis: F.month, values: [F.reg], title: t('Registrations per month', 'Inscriptions par mois'), seriesExtra: [{ marker: true }] } }] });

  // --- Reports ---
  const rf = A.rk.rf, bx = (name, src, left, top, width, extra = {}) => A.rk.rbox(name, src, left, top, width, extra);
  A.rawReport({ op: 'report.create', name: N.rBadge, layout: 'doc', description: t('Name badges, two across, for the events still to come', 'Badges nominatifs, deux par ligne, pour les événements à venir'),
    doc: { formatVersion: '1.0', recordSource: query(Q.badges), props: { Width: cm(18.95), grouping: [], OrderBy: `${F.evName}, ${F.at}`, columns: { count: 2, spacing: cm(0.4), across: true }, pageSetup: { orientation: 'portrait', paper: 'a4', margins: { top: 567, right: 567, bottom: 567, left: 567 } } },
      sections: [A.rk.band('detail', 5.6, [k.ctl('rectangle', 'boxBadge', 0.05, 0.1, 9.1, 5.3, { BackColor: '#ffffff', BackStyle: 'normal', BorderStyle: 'solid', BorderColor: S.ink, BorderWidth: 3 }),
        k.ctl('rectangle', 'boxBand', 0.05, 0.1, 9.1, 1.3, { BackColor: S.accent, BackStyle: 'normal', BorderStyle: 'solid', BorderColor: S.ink, BorderWidth: 3 }),
        bx('txtEvent', `=[${F.evName}]`, 0.35, 0.5, 8.5, { FontSize: 11, FontWeight: 'bold', ForeColor: S.onAccent }),
        bx('txtName', `=[${F.at}]`, 0.35, 2.0, 8.5, { FontSize: 13, FontWeight: 'bold', ForeColor: S.ink }), bx('txtCompany', `=[${F.co}]`, 0.35, 3.1, 8.5, { FontSize: 11, ForeColor: S.muted }),
        bx('txtTicket', `=UCase([${F.ticket}])`, 0.35, 4.3, 4, { FontSize: 11, FontWeight: 'bold', ForeColor: S.ink }), bx('txtDate', `=[${F.day}]`, 4.6, 4.3, 4.2, { FontSize: 10, Format: 'longDate', TextAlign: 'right', ForeColor: S.muted })], { KeepTogether: true })] } });
  A.report({ name: N.rReg, desc: t('Registrations by event (print-ready)', 'Inscriptions par événement (prêt à imprimer)'), source: query(Q.rDet), title: t('Registrations by event', 'Inscriptions par événement'), sub: t('Every registration, grouped by event', 'Toutes les inscriptions, regroupées par événement'), group: { field: F.evName }, order: `${F.evName}, ${F.at}`, countWord: t('registrations', 'inscriptions'),
    cols: [[t('Attendee', 'Participant'), F.at, 5], [t('Company', 'Société'), F.co, 5], [t('Registered', 'Inscrit le'), F.on, 2.4, dmy], [t('Ticket', 'Billet'), F.ticket, 2.2], [t('Paid', 'Payé'), F.paid, 1.4]] });
  A.report({ name: N.rAtt, desc: t('Attendance of past events, with a chart', 'Présence des événements passés, avec un graphique'), source: query(Q.past), title: t('Attendance', 'Présences'), sub: t('Registrations against people present', 'Inscrits comparés aux personnes présentes'), order: F.day,
    chart: { type: 'columnClustered', source: query(Q.past), axis: F.shown, values: [F.reg, F.came2], names: [t('Registered', 'Inscrits'), t('Present', 'Présents')], title: t('Registered and present', 'Inscrits et présents'), height: 6.2 },
    cols: [[t('Event', 'Événement'), F.ev, 5.4], [t('Date', 'Date'), F.day, 2.4, dmy], [t('Registered', 'Inscrits'), F.reg, 2, { ...num, sum: true }], [t('Present', 'Présents'), F.came2, 2, { ...num, sum: true }], [t('Attendance', 'Présence'), F.rate, 2, { ...num, Format: t('0"%"', '0" %"') }], [t('Income', 'Recettes'), F.income, 2.6, { ...money0, sum: true }]] });

  // --- Dashboard ---
  A.home({ name: N.dash, desc: t('Home: upcoming events, seats taken and the average attendance of past events', 'Accueil : événements à venir, places prises et présence moyenne des événements passés'), appTitle: t('Event management', 'Gestion d\'événements'),
    sub: `=DCount("*","${T.ev}") & " ${t('events', 'événements')} · " & DCount("*","${T.at}") & " ${t('people', 'personnes')}"`,
    nav: [[t('Overview', 'Vue d\'ensemble'), 'form', N.dash], [t('Event', 'Événement'), 'form', N.ev], [t('Registration', 'Inscription'), 'form', N.rg], [t('Upcoming', 'À venir'), 'form', N.up], [t('Attendance', 'Présences'), 'form', N.att], [t('Charts', 'Graphiques'), 'form', N.charts]],
    kpis: [[t('Events to come', 'Événements à venir'), `=DCount("*","${Q.up}")`], [t('Seats taken', 'Places prises'), `=DSum("[${F.reg}]","${Q.up}")`], [t('Past attendance', 'Présence passée'), `=Format(100*DSum("[${F.came2}]","${Q.past}")/DSum("[${F.reg}]","${Q.past}"),"0") & "${t('%', ' %')}"`]],
    list: { source: Q.next, name: F.ev, qty: F.left, qtyFormat: t('0\\ \\l\\e\\f\\t;;\\f\\u\\l\\l', '0\\ \\l\\i\\b\\r\\e\\s;;\\c\\o\\m\\p\\l\\e\\t'), qtyWidth: 90, rows: 3, orderBy: F.day, caption: t('Next events: seats left', 'Prochains événements : places restantes') },
    buttons: [[t('+ New registration', '+ Nouvelle inscription'), 'form', N.rg, { DataMode: 'add' }], [t('Upcoming', 'À venir'), 'form', N.up]] });

  return A.finish({ startupForm: N.dash, appTitle: meta.title[lang], relationsLayout: gridLayout([T.ev, T.se, T.rg, T.at], 2) });
}
