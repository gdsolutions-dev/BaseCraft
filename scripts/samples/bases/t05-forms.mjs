// T05 "Forms" (theme: a small clinic's appointments). English and French from one structure: t(en, fr) picks the text.
// Each example form lacks the feature its exercise asks for; the solution form has it.
import { rng, dayOffset, kit, STYLES, auto, text, int, money, date, yes, memo, table, query } from '../lib.mjs';
import { tutorial } from '../tutorial.mjs';
import { commonTexts, lessonNames } from '../data/tutorial-texts.mjs';
import { listForm } from '../data/subforms.mjs';
import { formHelpers } from '../data/forms.mjs';
import { solName, ex, lk, fk, rel } from '../data/helpers.mjs';

export const meta = {
  id: 't05', series: 'tutorial', order: 5, style: 'studio', icon: 'LayoutPanelTop',
  category: { en: 'Tutorials', fr: 'Tutoriels' },
  title: { en: 'Forms', fr: 'Formulaires' },
  description: { en: 'Eight short lessons on single, continuous and datasheet forms, subforms, combo and list boxes, option groups, tab controls and form footer totals, with a small clinic as the example.',
    fr: 'Huit courtes leçons sur les formulaires simples, continus et feuille de données, les sous-formulaires, les zones de liste déroulante et de liste, les groupes d\'options, les onglets et les totaux de pied de formulaire, avec un petit cabinet médical en exemple.' },
  tags: { en: ['tutorial', 'forms', 'subforms', 'combo box', 'option group', 'tab control', 'layout'], fr: ['tutoriel', 'formulaires', 'sous-formulaires', 'zone de liste déroulante', 'groupe d\'options', 'onglets', 'disposition'] },
};

export function build(lang) {
  const t = (en, fr) => (lang === 'fr' ? fr : en);
  const k = kit(STYLES[meta.style]);
  const r = rng(1005);
  const sol = solName(t);
  const h = formHelpers(k, t);
  const { S, fld, chk, combo, flow, sub, kick, onPage, shortDate } = h;

  // --- Names ---
  const T = { patients: 'Patients', pract: t('Practitioners', 'Praticiens'), rooms: t('Rooms', 'Salles'), appts: t('Appointments', 'RendezVous') };
  const F = { patientId: 'PatientID', first: t('FirstName', 'Prénom'), last: t('LastName', 'Nom'), birth: t('BirthDate', 'DateNaissance'), phone: t('Phone', 'Téléphone'), email: t('Email', 'Courriel'), city: t('City', 'Ville'),
    contact: t('ContactPreference', 'ModeContact'), insured: t('Insured', 'Assuré'), notes: 'Notes', practId: t('PractitionerID', 'PraticienID'), specialty: t('Specialty', 'Spécialité'), bio: t('Biography', 'Biographie'),
    roomId: t('RoomID', 'SalleID'), roomName: t('RoomName', 'NomSalle'), floor: t('Floor', 'Étage'), apptId: t('AppointmentID', 'RendezVousID'), apptDate: t('AppointmentDate', 'DateRDV'), minutes: t('Minutes', 'Durée'),
    reason: t('Reason', 'Motif'), fee: t('Fee', 'Honoraires'), status: t('Status', 'Statut'), patient: t('Patient', 'Patient'), pract: t('Practitioner', 'Praticien') };
  const Q = { list: t('qryAppointmentList', 'qryListeRendezVous'), patientAppts: t('qryPatientAppointments', 'qryRendezVousPatient'), practAppts: t('qryPractitionerAppointments', 'qryRendezVousPraticien') };
  const FORM = { rooms: t('frmRooms', 'frmSalles'), patientList: t('frmPatientList', 'frmListePatients'), sheet: t('frmAppointmentsSheet', 'frmFeuilleRendezVous'), patientAppts: t('frmPatientAppointments', 'frmRendezVousPatient'),
    edit: t('frmAppointmentEdit', 'frmSaisieRendezVous'), patients: 'frmPatients', split: t('frmRoomsSplit', 'frmSallesDouble'), pract: t('frmPractitioners', 'frmPraticiens'), apptList: t('frmAppointmentList', 'frmListeRendezVous') };
  const SUB = { patient: t('sfrPatientAppts', 'sfrRendezVousPatient'), pract: t('sfrPractitionerAppts', 'sfrRendezVousPraticien') };
  const STATUS = [t('Scheduled', 'Prévu'), t('Done', 'Terminé'), t('Canceled', 'Annulé')];
  const CONTACT = [t('Phone', 'Téléphone'), t('Email', 'Courriel'), t('Post', 'Courrier')];

  // --- Data ---
  const specs = [['General practice', 'Médecine générale', 45], ['Pediatrics', 'Pédiatrie', 50], ['Dentistry', 'Dentisterie', 60], ['Physiotherapy', 'Kinésithérapie', 40], ['Dermatology', 'Dermatologie', 70], ['Nursing', 'Soins infirmiers', 25]];
  const practs = [['Elena', 'Rousseau', 0], ['Karim', 'Benali', 1], ['Anna', 'Lindgren', 2], ['Tomás', 'Herrera', 3], ['Nadia', 'Fischer', 4], ['Oliver', 'Grant', 5]];
  const bios = [t('Family doctor for twenty years.', 'Médecin de famille depuis vingt ans.'), t('Looks after children from birth to sixteen.', 'Suit les enfants de la naissance à seize ans.'), t('Fillings, cleanings and braces.', 'Soins, détartrages et appareils dentaires.'),
    t('Sports injuries and back pain.', 'Blessures sportives et douleurs de dos.'), t('Skin checks and allergies.', 'Contrôles de la peau et allergies.'), t('Vaccinations, dressings and blood tests.', 'Vaccins, pansements et prises de sang.')];
  const firsts = ['Alma', 'Bruno', 'Camille', 'David', 'Esther', 'Fabien', 'Giulia', 'Hannes', 'Isabel', 'Jorge', 'Klara', 'Louis', 'Maud', 'Nico', 'Odette', 'Pierre', 'Rania', 'Stefan', 'Tamar', 'Victor'];
  const lasts = ['Aubert', 'Bianchi', 'Carvalho', 'Delmas', 'Engel', 'Ferreira', 'Gauthier', 'Hoffmann', 'Ivanov', 'Jouve', 'Kessler', 'Lopez', 'Martel', 'Nowak', 'Olsen', 'Perrin', 'Quint', 'Renaud', 'Sorel'];
  const cities = ['Rennes', 'Nantes', 'Angers', 'Brest', 'Lorient'];
  const reasons = [[t('Check-up', 'Bilan de santé'), 1], [t('Follow-up', 'Suivi'), 0.8], [t('Vaccination', 'Vaccination'), 0.6], [t('Consultation', 'Consultation'), 1], [t('Treatment session', 'Séance de soins'), 1.2]];
  const rooms = [[t('Consulting room 1', 'Cabinet 1'), 0], [t('Consulting room 2', 'Cabinet 2'), 0], [t('Dental suite', 'Salle de soins dentaires'), 1], [t('Physio studio', 'Salle de kinésithérapie'), 1], [t('Treatment room', 'Salle de soins'), 0]];
  const roomOf = [0, 1, 2, 3, 1, 4];   // usual room of each practitioner
  const patients = Array.from({ length: 60 }, (_, i) => ({ first: firsts[i % firsts.length], last: lasts[(i * 3 + (i >> 2)) % lasts.length], city: cities[i % cities.length] }));

  // --- Tables ---
  const ops = [
    { op: 'table.create', name: T.patients, description: t('The patients.', 'Les patients.'), fields: [auto(F.patientId), text(F.first, 40, { required: true }), text(F.last, 40, { required: true }), { name: F.birth, type: 'dateTime', format: 'shortDate' },
      text(F.phone, 20), text(F.email, 80), text(F.city, 40), int(F.contact, { defaultValue: '1', description: t('1 = phone, 2 = email, 3 = post', '1 = téléphone, 2 = courriel, 3 = courrier') }), yes(F.insured, { defaultValue: 'True' }), memo(F.notes)] },
    { op: 'table.create', name: T.pract, description: t('The practitioners.', 'Les praticiens.'), fields: [auto(F.practId), text(F.first, 40, { required: true }), text(F.last, 40, { required: true }),
      text(F.specialty, 40, { lookup: { kind: 'values', values: specs.map((s) => t(s[0], s[1])), limitToList: false } }), text(F.email, 80), memo(F.bio)] },
    { op: 'table.create', name: T.rooms, description: t('The rooms.', 'Les salles.'), fields: [auto(F.roomId), text(F.roomName, 40, { required: true }), int(F.floor)] },
    { op: 'table.create', name: T.appts, description: t('Appointments of patients with practitioners.', 'Rendez-vous des patients chez les praticiens.'), fields: [auto(F.apptId),
      fk(F.patientId, { lookup: lk(`SELECT ${F.patientId}, ${F.first} & " " & ${F.last} FROM ${T.patients} ORDER BY ${F.last}`, [0, 3400]) }), fk(F.practId, { lookup: lk(`SELECT ${F.practId}, ${F.first} & " " & ${F.last} FROM ${T.pract} ORDER BY ${F.last}`, [0, 3400]) }),
      fk(F.roomId), date(F.apptDate, { required: true }), int(F.minutes, { defaultValue: '20' }), text(F.reason, 40), money(F.fee, { format: 'Currency' }), text(F.status, 20, { defaultValue: `"${STATUS[0]}"` })] },
  ];
  ops.push(
    { op: 'rows.insert', table: T.patients, rows: patients.map((p, i) => ({ [F.first]: p.first, [F.last]: p.last, [F.birth]: `${1950 + (i * 7) % 55}-${String(1 + (i * 5) % 12).padStart(2, '0')}-${String(1 + (i * 9) % 28).padStart(2, '0')}`,
      [F.phone]: t(`(555) 010-${String(200 + i).padStart(4, '0')}`, `02 99 00 ${String(10 + i).padStart(2, '0')} ${String(30 + i).padStart(2, '0')}`), [F.email]: i % 4 === 0 ? null : `${p.first.toLowerCase()}.${p.last.toLowerCase()}@example.org`,
      [F.city]: p.city, [F.contact]: 1 + (i % 3), [F.insured]: i % 9 !== 0, [F.notes]: i % 7 === 0 ? t('Prefers morning appointments.', 'Préfère les rendez-vous le matin.') : null })) },
    { op: 'rows.insert', table: T.pract, rows: practs.map(([a, b, s], i) => ({ [F.first]: a, [F.last]: b, [F.specialty]: t(specs[s][0], specs[s][1]), [F.email]: `${a.toLowerCase()}.${b.toLowerCase()}@clinic.example`, [F.bio]: bios[i] })) },
    { op: 'rows.insert', table: T.rooms, rows: rooms.map(([n, f]) => ({ [F.roomName]: n, [F.floor]: f })) });
  const appts = [];
  for (let d = -60; d <= 30; d++) {
    const dow = new Date(Date.parse(dayOffset(d))).getUTCDay();
    if (dow === 0 || dow === 6) continue;
    for (let j = 0; j < 3; j++) {
      const pr = r.rnd(practs.length), [reason, mult] = r.pick(reasons);
      const status = d > 0 ? STATUS[0] : r.chance(0.1) ? STATUS[2] : STATUS[1];
      appts.push({ [F.patientId]: 1 + r.rnd(patients.length), [F.practId]: pr + 1, [F.roomId]: roomOf[pr] + 1, [F.apptDate]: dayOffset(d), [F.minutes]: r.pick([15, 20, 30, 45]),
        [F.reason]: reason, [F.fee]: Math.round(specs[practs[pr][2]][2] * mult), [F.status]: status });
    }
  }
  ops.push({ op: 'rows.insert', table: T.appts, rows: appts },
    rel(T.patients, F.patientId, T.appts, F.patientId, 'PatientsAppointments'), rel(T.pract, F.practId, T.appts, F.practId, 'PractitionersAppointments'), rel(T.rooms, F.roomId, T.appts, F.roomId, 'RoomsAppointments'));

  // --- Queries (sources of lists and subforms) ---
  const name2 = (tb) => `${tb}.${F.first} & " " & ${tb}.${F.last}`;
  const join = `(${T.appts} INNER JOIN ${T.patients} ON ${T.appts}.${F.patientId} = ${T.patients}.${F.patientId}) INNER JOIN ${T.pract} ON ${T.appts}.${F.practId} = ${T.pract}.${F.practId}`;
  ops.push(
    { op: 'query.create', name: Q.list, description: t('Appointments with patient and practitioner names.', 'Rendez-vous avec le nom du patient et du praticien.'),
      sql: `SELECT ${T.appts}.${F.apptId}, ${T.appts}.${F.apptDate}, ${name2(T.patients)} AS ${F.patient}, ${T.pract}.${F.last} AS ${F.pract}, ${T.appts}.${F.reason}, ${T.appts}.${F.fee}, ${T.appts}.${F.status} FROM ${join}` },
    { op: 'query.create', name: Q.patientAppts, description: t('Appointments of a patient (subform source).', 'Rendez-vous d\'un patient (source de sous-formulaire).'),
      sql: `SELECT ${T.appts}.${F.apptId}, ${T.appts}.${F.patientId}, ${T.appts}.${F.apptDate}, ${T.pract}.${F.last} AS ${F.pract}, ${T.appts}.${F.reason}, ${T.appts}.${F.fee}, ${T.appts}.${F.status} FROM ${T.appts} INNER JOIN ${T.pract} ON ${T.appts}.${F.practId} = ${T.pract}.${F.practId}` },
    { op: 'query.create', name: Q.practAppts, description: t('Appointments of a practitioner (subform source).', 'Rendez-vous d\'un praticien (source de sous-formulaire).'),
      sql: `SELECT ${T.appts}.${F.apptId}, ${T.appts}.${F.practId}, ${T.appts}.${F.apptDate}, ${name2(T.patients)} AS ${F.patient}, ${T.appts}.${F.reason}, ${T.appts}.${F.fee}, ${T.appts}.${F.status} FROM ${T.appts} INNER JOIN ${T.patients} ON ${T.appts}.${F.patientId} = ${T.patients}.${F.patientId}` });

  // --- Form helpers (shared ones come from formHelpers) ---
  const card = (name, description, tb, title, subtitle, items, extra, props) => h.card(name, description, table(tb), title, subtitle, items, extra, props);
  const list = h.list;
  const optGroup = (src, cap, choices, w = 12) => ({ w, h: 1.7, make: (x, y) => k.ctl('optionGroup', `grp${src.replace(/[^A-Za-z0-9]/g, '')}`, x, y + 0.6, w, 0.9,
    { ControlSource: src, BorderStyle: 'solid', BorderColor: S.panelBorder, BackStyle: 'transparent' },
    choices.map((c, i) => k.ctl('optionButton', `opt${src.replace(/[^A-Za-z0-9]/g, '')}${i + 1}`, x + 0.4 + i * (w / choices.length), y + 0.9, 0.45, 0.45, { OptionValue: i + 1 },
      [k.label(`lblopt${src.replace(/[^A-Za-z0-9]/g, '')}${i + 1}`, x + 1 + i * (w / choices.length), y + 0.85, w / choices.length - 1.1, c, { ForeColor: S.ink, FontSize: S.bodySize })]))) });
  const firstLast = (extra = []) => [fld(F.first, t('First name', 'Prénom'), 5.6), fld(F.last, t('Last name', 'Nom'), 5.6), ...extra];
  const sheet = (name, description, source, title, cols) => { let x = 0.2; const cells = [];
    cols.forEach(([cap, src, cw, p = {}]) => { cells.push(k.field(src, x, 0.1, cw, { props: p }, cap)); x += cw + 0.3; });
    return { op: 'form.create', name, layout: 'doc', description, doc: k.formDoc(source, x, [k.detail(1.8, cells, S.panel)], { DefaultView: 'datasheet', Caption: title }) }; };

  const apptCols = [[t('Date', 'Date'), F.apptDate, 3, { Format: 'shortDate' }], [t('Patient', 'Patient'), F.patient, 5], [t('Practitioner', 'Praticien'), F.pract, 3.6], [t('Reason', 'Motif'), F.reason, 4], [t('Fee', 'Honoraires'), F.fee, 2.6, { Format: 'currency', TextAlign: 'right' }], [t('Status', 'Statut'), F.status, 3]];
  const forms = [
    listForm(k, SUB.patient, t('Appointments of a patient (subform)', 'Rendez-vous d\'un patient (sous-formulaire)'), query(Q.patientAppts),
      [[t('Date', 'Date'), F.apptDate, 3, { Format: 'shortDate' }], [t('Practitioner', 'Praticien'), F.pract, 3.6], [t('Reason', 'Motif'), F.reason, 4], [t('Fee', 'Honoraires'), F.fee, 2.4, { Format: 'currency', TextAlign: 'right' }], [t('Status', 'Statut'), F.status, 3]], { OrderBy: `${F.apptDate} DESC` }),
    listForm(k, SUB.pract, t('Appointments of a practitioner (subform)', 'Rendez-vous d\'un praticien (sous-formulaire)'), query(Q.practAppts),
      [[t('Date', 'Date'), F.apptDate, 2.6, { Format: 'shortDate' }], [t('Patient', 'Patient'), F.patient, 4.2], [t('Reason', 'Motif'), F.reason, 3.6], [t('Fee', 'Honoraires'), F.fee, 2.4, { Format: 'currency', TextAlign: 'right' }], [t('Status', 'Statut'), F.status, 2.6]], { OrderBy: `${F.apptDate} DESC` }),
  ];
  const patientCols = [[t('Last name', 'Nom'), F.last, 4.5], [t('First name', 'Prénom'), F.first, 4.5], [t('City', 'Ville'), F.city, 4], [t('Phone', 'Téléphone'), F.phone, 4], [t('Insured', 'Assuré'), F.insured, 2.4]];
  const practCols = [[t('Last name', 'Nom'), F.last, 4.5], [t('First name', 'Prénom'), F.first, 4.5], [t('Specialty', 'Spécialité'), F.specialty, 5.5], [t('Email', 'Courriel'), F.email, 7]];
  const patientItems = (contact) => [...firstLast([fld(F.birth, t('Birth date', 'Date de naissance'), 5.2, { props: shortDate })]), fld(F.phone, t('Phone', 'Téléphone'), 5.6), fld(F.email, t('Email', 'Courriel'), 5.6), fld(F.city, t('City', 'Ville'), 5.2), contact,
    chk(F.insured, t('Insured', 'Assuré'), 4), fld(F.notes, 'Notes', 17.6, { height: 2.2 })];
  const contactPlain = fld(F.contact, t('Contact preference (1 phone, 2 email, 3 post)', 'Mode de contact (1 téléphone, 2 courriel, 3 courrier)'), 9, { props: { TextAlign: 'right' } });
  const contactGroup = optGroup(F.contact, t('Contact preference', 'Mode de contact'), CONTACT, 9.6);

  forms.push(
    // L1: a stacked (single-record) form
    card(FORM.rooms, t('Room card: a stacked form', 'Fiche salle : un formulaire en colonne'), T.rooms, t('Rooms', 'Salles'), t('One record at a time, fields stacked', 'Un enregistrement à la fois, champs empilés'),
      h.stack([fld(F.roomName, t('Room', 'Salle'), 9), fld(F.floor, t('Floor', 'Étage'), 3.4, { props: { TextAlign: 'right' } })])),
    card(sol(1), t('Solution of lesson 1: the practitioner card', 'Solution de la leçon 1 : la fiche du praticien'), T.pract, t('Practitioners', 'Praticiens'), t('A stacked form made with the wizard, then adjusted in Layout View', 'Un formulaire en colonne fait avec l\'assistant, puis ajusté en mode Page'),
      h.stack([...firstLast(), fld(F.specialty, t('Specialty', 'Spécialité'), 5.6), fld(F.email, t('Email', 'Courriel'), 8.4), fld(F.bio, t('Biography', 'Biographie'), 17.6, { height: 2.2 })])),
    // L2: a continuous (tabular) list
    list(FORM.patientList, t('Patient list: a continuous form', 'Liste des patients : un formulaire continu'), table(T.patients), t('Patients', 'Patients'), t('A continuous form: one row per record, headings above', 'Un formulaire continu : une ligne par enregistrement, les titres au-dessus'), patientCols, { alternate: false, props: { OrderBy: F.last } }),
    list(sol(2), t('Solution of lesson 2: the practitioner list', 'Solution de la leçon 2 : la liste des praticiens'), table(T.pract), t('Practitioners', 'Praticiens'), t('Tabular layout with alternate row colors', 'Disposition tabulaire avec lignes alternées'), practCols),
    // L3: a datasheet
    sheet(FORM.sheet, t('Appointments as a datasheet', 'Rendez-vous en feuille de données'), query(Q.list), t('Appointments', 'Rendez-vous'), apptCols),
    sheet(sol(3), t('Solution of lesson 3: the rooms as a datasheet', 'Solution de la leçon 3 : les salles en feuille de données'), table(T.rooms), t('Rooms', 'Salles'), [[t('Room', 'Salle'), F.roomName, 6], [t('Floor', 'Étage'), F.floor, 3]]),
    // L3 bis: a split form (the form and its datasheet on one window)
    card(FORM.split, t('Rooms as a split form: the card above, the datasheet below', 'Salles en formulaire divisé : la fiche au-dessus, la feuille de données en dessous'), T.rooms, t('Rooms', 'Salles'), t('Default View: Split Form', 'Affichage par défaut : Formulaire divisé'),
      [fld(F.roomName, t('Room', 'Salle'), 9), fld(F.floor, t('Floor', 'Étage'), 3.4, { props: { TextAlign: 'right' } })], undefined, { DefaultView: 'split' }),
    // L4: a subform
    card(FORM.patientAppts, t('A patient and their appointments', 'Un patient et ses rendez-vous'), T.patients, t('Patients and appointments', 'Patients et rendez-vous'), t('The subform shows the appointments of the patient on screen', 'Le sous-formulaire montre les rendez-vous du patient affiché'),
      firstLast([fld(F.phone, t('Phone', 'Téléphone'), 5.6)]), (y) => ({ height: 5.6, controls: [kick('lblSubAppts', y + 0.2, t('APPOINTMENTS', 'RENDEZ-VOUS')), sub('subAppts', 1.2, y + 0.9, 17.4, 4.4, SUB.patient, F.patientId)] })),
    card(sol(4), t('Solution of lesson 4: a practitioner and their appointments', 'Solution de la leçon 4 : un praticien et ses rendez-vous'), T.pract, t('Practitioners and appointments', 'Praticiens et rendez-vous'), t('The same idea, linked on the practitioner number', 'La même idée, reliée sur le numéro du praticien'),
      firstLast([fld(F.specialty, t('Specialty', 'Spécialité'), 5.6)]), (y) => ({ height: 5.6, controls: [kick('lblSubAppts', y + 0.2, t('APPOINTMENTS', 'RENDEZ-VOUS')), sub('subAppts', 1.2, y + 0.9, 17.4, 4.4, SUB.pract, F.practId)] })),
    // L5: combo and list boxes
    card(FORM.edit, t('One appointment, with combo boxes for the patient and the practitioner', 'Un rendez-vous, avec des listes déroulantes pour le patient et le praticien'), T.appts, t('Appointment', 'Rendez-vous'), t('Combo boxes show names and store numbers', 'Les listes déroulantes montrent des noms et stockent des numéros'),
      [combo(F.patientId, t('Patient', 'Patient'), 8.4, `SELECT ${F.patientId}, ${F.first} & " " & ${F.last} FROM ${T.patients} ORDER BY ${F.last}`), combo(F.practId, t('Practitioner', 'Praticien'), 8.4, `SELECT ${F.practId}, ${F.first} & " " & ${F.last} FROM ${T.pract} ORDER BY ${F.last}`),
        fld(F.apptDate, t('Date', 'Date'), 4.2, { props: shortDate }), fld(F.minutes, t('Minutes', 'Durée (min)'), 3.4, { props: { TextAlign: 'right' } }), fld(F.reason, t('Reason', 'Motif'), 5.6), fld(F.fee, t('Fee', 'Honoraires'), 3.4, { props: { Format: 'currency', TextAlign: 'right' } }),
        fld(F.roomId, t('Room number', 'Numéro de salle'), 3.4, { props: { TextAlign: 'right' } }), fld(F.status, t('Status', 'Statut'), 4.2)]),
    card(sol(5), t('Solution of lesson 5: a combo box for the room and a list box for the status', 'Solution de la leçon 5 : une liste déroulante pour la salle et une liste pour le statut'), T.appts, t('Appointment', 'Rendez-vous'), t('A combo box for the room, a list box for the status', 'Une liste déroulante pour la salle, une zone de liste pour le statut'),
      [combo(F.patientId, t('Patient', 'Patient'), 8.4, `SELECT ${F.patientId}, ${F.first} & " " & ${F.last} FROM ${T.patients} ORDER BY ${F.last}`), combo(F.practId, t('Practitioner', 'Praticien'), 8.4, `SELECT ${F.practId}, ${F.first} & " " & ${F.last} FROM ${T.pract} ORDER BY ${F.last}`),
        fld(F.apptDate, t('Date', 'Date'), 4.2, { props: shortDate }), fld(F.minutes, t('Minutes', 'Durée (min)'), 3.4, { props: { TextAlign: 'right' } }), fld(F.reason, t('Reason', 'Motif'), 5.6), fld(F.fee, t('Fee', 'Honoraires'), 3.4, { props: { Format: 'currency', TextAlign: 'right' } }),
        combo(F.roomId, t('Room', 'Salle'), 5.6, `SELECT ${F.roomId}, ${F.roomName} FROM ${T.rooms} ORDER BY ${F.roomName}`, '0;3400'),
        fld(F.status, t('Status', 'Statut'), 4.2, { kind: 'listBox', height: 2.2, props: { RowSourceType: 'valueList', RowSource: STATUS.join(';'), ColumnCount: 1, BoundColumn: 1 } })]),
    // L6: option group
    card(FORM.patients, t('Patient card: the contact preference is typed as a number', 'Fiche patient : le mode de contact est saisi comme un nombre'), T.patients, t('Patients', 'Patients'), t('Text boxes, a check box and a long text', 'Zones de texte, une case à cocher et un texte long'), patientItems(contactPlain)),
    card(sol(6), t('Solution of lesson 6: the contact preference as an option group', 'Solution de la leçon 6 : le mode de contact en groupe d\'options'), T.patients, t('Patients', 'Patients'), t('An option group stores 1, 2 or 3 and shows the choices', 'Un groupe d\'options stocke 1, 2 ou 3 et montre les choix'), patientItems(contactGroup)),
    // L7: tabs
    card(FORM.pract, t('Practitioner card with tabs', 'Fiche praticien avec onglets'), T.pract, t('Practitioners', 'Praticiens'), t('A tab control groups what does not fit on one page', 'Un contrôle onglet regroupe ce qui ne tient pas sur une page'),
      firstLast(), (y) => ({ height: 7, controls: [k.ctl('tabControl', 'tabPract', 1.2, y + 0.2, 17.4, 6.4, { Pages: [t('Details', 'Détails'), t('Biography', 'Biographie'), t('Appointments', 'Rendez-vous')] }, [
        onPage(0, k.field(F.specialty, 1.6, y + 1.4, 6, {}, t('Specialty', 'Spécialité'))),
        onPage(0, k.field(F.email, 8, y + 1.4, 8.6, {}, t('Email', 'Courriel'))),
        onPage(1, k.field(F.bio, 1.6, y + 1.4, 15, { height: 3.4 }, t('Biography', 'Biographie'))),
        onPage(2, sub('subTabAppts', 1.6, y + 1.4, 16.8, 4.4, SUB.pract, F.practId))]) ] })),
    card(sol(7), t('Solution of lesson 7: the patient card with tabs', 'Solution de la leçon 7 : la fiche patient avec onglets'), T.patients, t('Patients', 'Patients'), t('Three tabs: identity, contact and notes', 'Trois onglets : identité, contact et notes'),
      firstLast(), (y) => ({ height: 7, controls: [k.ctl('tabControl', 'tabPatient', 1.2, y + 0.2, 17.4, 6.4, { Pages: [t('Identity', 'Identité'), t('Contact', 'Contact'), 'Notes'] }, [
        onPage(0, k.field(F.birth, 1.6, y + 1.4, 5.2, { props: shortDate }, t('Birth date', 'Date de naissance'))),
        onPage(0, k.check(F.insured, 1.6, y + 3.4, t('Insured', 'Assuré'))),
        onPage(1, k.field(F.phone, 1.6, y + 1.4, 5.6, {}, t('Phone', 'Téléphone'))),
        onPage(1, k.field(F.email, 7.6, y + 1.4, 8.4, {}, t('Email', 'Courriel'))),
        onPage(2, k.field(F.notes, 1.6, y + 1.4, 15, { height: 3.4 }, 'Notes'))]) ] })),
    // L8: header and footer totals
    list(FORM.apptList, t('Appointment list with totals in the form footer', 'Liste des rendez-vous avec totaux dans le pied de formulaire'), query(Q.list), t('Appointments', 'Rendez-vous'), t('The footer counts the rows and adds up the fees', 'Le pied de formulaire compte les lignes et additionne les honoraires'), apptCols,
      { totals: [[t('Appointments', 'Rendez-vous'), '=Count(*)', 0.8, 4, {}], [t('Total fees', 'Total des honoraires'), `=Sum([${F.fee}])`, 6, 5, { Format: 'currency', TextAlign: 'right' }]], props: { OrderBy: `${F.apptDate} DESC` } }),
    list(sol(8), t('Solution of lesson 8: the patient list with a count in the footer', 'Solution de la leçon 8 : la liste des patients avec un compte dans le pied de formulaire'), table(T.patients), t('Patients', 'Patients'), t('The footer counts the patients and the insured ones', 'Le pied de formulaire compte les patients et les patients assurés'), patientCols,
      { totals: [[t('Patients', 'Patients'), '=Count(*)', 0.8, 4, {}], [t('Insured', 'Assurés'), `=Sum(IIf([${F.insured}],1,0))`, 6, 4, { TextAlign: 'right' }]], props: { OrderBy: F.last } }));

  // --- Lessons ---
  const exf = (name) => ex('form', name);
  const lessons = [
    { title: t('Single-record forms', 'Formulaires simples'), example: exf(FORM.rooms), solution: exf(sol(1)),
      explanation: t('A single-record form shows one record at a time, with a label and a control for each field. A stacked layout puts them one under the other. Open a form in Layout View to move, resize and align controls while real data is on screen.',
        'Un formulaire simple affiche un enregistrement à la fois, avec une étiquette et un contrôle par champ. La disposition en colonne les empile. Ouvrez un formulaire en mode Page pour déplacer, redimensionner et aligner les contrôles avec des données réelles à l\'écran.'),
      exercise: t('Create a form for Practitioners with the Form wizard (columnar layout). Open it in Layout View and widen the Email box. Compare with the solution.', 'Créez un formulaire pour Praticiens avec l\'assistant Formulaire (disposition en colonne). Ouvrez-le en mode Page et élargissez la zone Courriel. Comparez avec la solution.') },
    { title: t('Continuous forms', 'Formulaires continus'), example: exf(FORM.patientList), solution: exf(sol(2)),
      explanation: t('A continuous form repeats its Detail section for every record, so you see many records at once. A tabular layout puts the labels in the header as column headings and the controls in one row. Alternate row colors make long lists easier to read.',
        'Un formulaire continu répète sa section Détail pour chaque enregistrement : on voit beaucoup d\'enregistrements à la fois. La disposition tabulaire met les étiquettes dans l\'en-tête comme titres de colonnes et les contrôles sur une seule ligne. Des lignes de couleurs alternées facilitent la lecture des longues listes.'),
      exercise: t('Make a continuous form listing the Practitioners (tabular layout, last name, first name, specialty, email) and give it alternate row colors.', 'Faites un formulaire continu listant les Praticiens (disposition tabulaire, nom, prénom, spécialité, courriel) avec des couleurs de ligne alternées.') },
    { title: t('Datasheet forms', 'Formulaires feuille de données'), example: exf(FORM.sheet), solution: exf(sol(3)),
      explanation: t('A form whose Default View is Datasheet looks like a table: rows and columns, no layout to design. It is the quickest form for browsing and editing a list, and it can serve as a subform. Default View: Split Form shows the form and its datasheet together (see ' + FORM.split + ').',
        'Un formulaire dont l\'affichage par défaut est Feuille de données ressemble à une table : des lignes et des colonnes, sans mise en page à concevoir. C\'est le formulaire le plus rapide pour parcourir et modifier une liste, et il peut servir de sous-formulaire. L\'affichage par défaut Formulaire divisé montre le formulaire et sa feuille de données ensemble (voir ' + FORM.split + ').'),
      exercise: t('Create a datasheet form for the Rooms table (Default View: Datasheet) showing the room name and the floor.', 'Créez un formulaire feuille de données pour la table Salles (Affichage par défaut : Feuille de données) montrant le nom de la salle et l\'étage.') },
    { title: t('Subforms', 'Sous-formulaires'), example: exf(FORM.patientAppts), solution: exf(sol(4)),
      explanation: t('A subform control shows another form inside the main form, linked on a key: here the appointments of the patient on screen. The main form is the "one" side, the subform the "many" side. Link Master Fields and Link Child Fields name the key on each side.',
        'Un contrôle sous-formulaire affiche un autre formulaire dans le formulaire principal, relié sur une clé : ici les rendez-vous du patient à l\'écran. Le formulaire principal est le côté « un », le sous-formulaire le côté « plusieurs ». « Champs pères » et « Champs fils » nomment la clé de chaque côté.'),
      exercise: t('Build a form on Practitioners with a subform of their appointments (use the query of the practitioner\'s appointments).', 'Créez un formulaire sur Praticiens avec un sous-formulaire de leurs rendez-vous (utilisez la requête des rendez-vous du praticien).') },
    { title: t('Combo boxes and list boxes', 'Zones de liste déroulante'), example: exf(FORM.edit), solution: exf(sol(5)),
      explanation: t('A combo box is a drop-down list you can also type into; a list box always shows its rows. Both read their rows from a table, a query or a list of values, store the bound column (the number) and show another column (the name). Limit To List refuses anything else.',
        'Une zone de liste déroulante s\'ouvre sur une liste où l\'on peut aussi taper ; une zone de liste montre toujours ses lignes. Toutes deux lisent leurs lignes dans une table, une requête ou une liste de valeurs, stockent la colonne liée (le numéro) et affichent une autre colonne (le nom). « Limiter à liste » refuse le reste.'),
      exercise: t('In the appointment form, the room is a bare number. Make it a combo box of room names, and make the status a list box of the three statuses.', 'Dans le rendez-vous, la salle est un numéro. Remplacez-la par une zone de liste déroulante des noms de salles, et le statut par une zone de liste des trois statuts.') },
    { title: t('Option groups', 'Groupes d\'options'), example: exf(FORM.patients), solution: exf(sol(6)),
      explanation: t('A check box stores Yes or No. An option group offers a few exclusive choices and stores the value of the one selected (1, 2 or 3): clearer than typing a number. The group is bound to the field; each option button has its own Option Value.',
        'Une case à cocher stocke Oui ou Non. Un groupe d\'options propose quelques choix exclusifs et stocke la valeur de celui qui est sélectionné (1, 2 ou 3) : plus clair que de taper un nombre. Le groupe est lié au champ ; chaque bouton d\'option a sa propre valeur.'),
      exercise: t('On the patient card, replace the contact preference number by an option group with three choices: Phone (1), Email (2), Post (3).', 'Sur la fiche patient, remplacez le numéro du mode de contact par un groupe d\'options à trois choix : Téléphone (1), Courriel (2), Courrier (3).') },
    { title: t('Tab controls', 'Contrôles Onglet'), example: exf(FORM.pract), solution: exf(sol(7)),
      explanation: t('A tab control stacks pages on the same area of the form: Details, Biography, Appointments. It keeps a crowded form tidy. Controls are placed on a page, and a subform can sit on a page too.',
        'Un contrôle Onglet empile des pages sur la même zone du formulaire : Détails, Biographie, Rendez-vous. Il garde un formulaire chargé bien rangé. Les contrôles sont placés sur une page, et un sous-formulaire peut aussi y figurer.'),
      exercise: t('Give the patient card three tabs: Identity (birth date, insured), Contact (phone, email) and Notes.', 'Donnez à la fiche patient trois onglets : Identité (date de naissance, assuré), Contact (téléphone, courriel) et Notes.') },
    { title: t('Form footer totals', 'Totaux de formulaire'), example: exf(FORM.apptList), solution: exf(sol(8)),
      explanation: t('The form header and footer appear once, above and below the records. A text box there can compute over all the records: =Count(*) counts them, =Sum([Fee]) adds a field up. Totals only work in the header and footer, not in the Detail section.',
        'L\'en-tête et le pied de formulaire n\'apparaissent qu\'une fois, au-dessus et au-dessous des enregistrements. Une zone de texte peut y calculer sur tous les enregistrements : =Compte(*) les compte, =Somme([Honoraires]) additionne un champ. Les totaux ne fonctionnent que dans l\'en-tête et le pied, pas dans la section Détail.'),
      exercise: t('On the patient list, add a form footer that counts the patients and counts the insured ones (=Sum(IIf([Insured],1,0))).', 'Sur la liste des patients, ajoutez un pied de formulaire qui compte les patients et compte les assurés (=Somme(VraiFaux([Assuré];1;0))).') },
  ];

  const names = lessonNames(t);
  const texts = commonTexts(t, meta.title[lang], t('Clinic appointments: from a single card to lists, subforms and tabs', 'Rendez-vous d\'un cabinet : de la fiche simple aux listes, sous-formulaires et onglets'));
  const tut = tutorial(k, names, texts, lessons);
  ops.push(...tut.ops, ...forms, tut.home);
  const nav = [
    [t('Start here', 'Pour commencer'), [`form:${names.form}`, `table:${names.table}`]],
    [t('Examples', 'Exemples'), [...[FORM.rooms, FORM.patientList, FORM.sheet, FORM.split, FORM.patientAppts, FORM.edit, FORM.patients, FORM.pract, FORM.apptList].map((x) => `form:${x}`), ...[T.patients, T.pract, T.rooms, T.appts].map((x) => `table:${x}`)]],
    [t('Solutions', 'Solutions'), Array.from({ length: 8 }, (_, i) => `form:${sol(i + 1)}`)],
    [t('Behind the scenes', 'Dans les coulisses'), [...Object.values(SUB).map((x) => `form:${x}`), ...Object.values(Q).map((x) => `query:${x}`), `query:${names.query}`, `macro:${names.macroExample}`, `macro:${names.macroSolution}`, `module:${names.module}`]],
  ];
  return { title: meta.title[lang], ops, startup: { appTitle: meta.title[lang], startupForm: names.form }, nav,
    relationsLayout: { [T.patients]: { x: 24, y: 24 }, [T.appts]: { x: 290, y: 24 }, [T.pract]: { x: 556, y: 24 }, [T.rooms]: { x: 290, y: 300 } } };
}
