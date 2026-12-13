// T07 "Macros and events" (theme: event registrations). English and French from one structure: t(en, fr) picks the text.
// Each example object lacks the feature its exercise asks for; the solution object has it.
import { rng, dayOffset, kit, STYLES, auto, text, int, money, date, yes, memo, table, query, run, act, iff } from '../lib.mjs';
import { tutorial } from '../tutorial.mjs';
import { commonTexts, lessonNames } from '../data/tutorial-texts.mjs';
import { solName, ex, fk, rel } from '../data/helpers.mjs';
import { formHelpers, cellName } from '../data/forms.mjs';

export const meta = {
  id: 't07', series: 'tutorial', order: 7, style: 'studio', icon: 'MousePointerClick',
  category: { en: 'Tutorials', fr: 'Tutoriels' },
  title: { en: 'Macros and events', fr: 'Macros et événements' },
  description: { en: 'Eight short lessons on command buttons, opening a form with a filter, form and control events, checking data before saving, a startup menu, message boxes and embedded or named macros, with event registrations as the example.',
    fr: 'Huit courtes leçons sur les boutons de commande, l\'ouverture d\'un formulaire filtré, les événements de formulaire et de contrôle, la vérification des données avant enregistrement, un menu de démarrage, les boîtes de message et les macros incorporées ou nommées, avec des inscriptions à des événements en exemple.' },
  tags: { en: ['tutorial', 'macros', 'events', 'buttons', 'validation', 'startup', 'message box'], fr: ['tutoriel', 'macros', 'événements', 'boutons', 'validation', 'démarrage', 'boîte de message'] },
};

export function build(lang) {
  const t = (en, fr) => (lang === 'fr' ? fr : en);
  const k = kit(STYLES[meta.style]);
  const h = formHelpers(k, t);
  const { fld, chk, combo, raw, card, list, shortDate } = h;
  const r = rng(1007);
  const sol = solName(t);

  // --- Names ---
  const T = { events: t('Events', 'Événements'), attendees: t('Attendees', 'Participants'), regs: t('Registrations', 'Inscriptions') };
  const F = { eventId: t('EventID', 'ÉvénementID'), name: t('EventName', 'NomÉvénement'), eventDate: t('EventDate', 'DateÉvénement'), venue: t('Venue', 'Lieu'), capacity: t('Capacity', 'Capacité'), fee: t('Fee', 'Tarif'),
    attId: t('AttendeeID', 'ParticipantID'), first: t('FirstName', 'Prénom'), last: t('LastName', 'Nom'), email: t('Email', 'Courriel'), company: t('Company', 'Société'),
    regId: t('RegistrationID', 'InscriptionID'), regDate: t('RegistrationDate', 'DateInscription'), tickets: t('Tickets', 'Billets'), paid: t('Paid', 'Payé'), paidDate: t('PaidDate', 'DatePaiement'), notes: t('Notes', 'Remarques'),
    event: t('Event', 'Événement'), attendee: t('Attendee', 'Participant') };
  const Q = { regs: t('qryRegistrations', 'qryInscriptions') };
  const FORM = { card: t('frmEventCard', 'frmFicheÉvénement'), list: t('frmEventList', 'frmListeÉvénements'), regs: t('frmRegistrationList', 'frmListeInscriptions'), reg: t('frmRegistration', 'frmInscription'),
    menu: t('frmEventsMenu', 'frmMenuÉvénements'), buttons: t('frmEventButtons', 'frmBoutonsÉvénements') };
  const MCR = t('mcrEventTools', 'mcrOutilsÉvénements'), SUBM = { regs: t('OpenRegistrations', 'OuvrirInscriptions'), list: t('OpenEventList', 'OuvrirListeÉvénements') };

  // --- Data ---
  const events = [[t('Spring Product Showcase', 'Salon des nouveautés de printemps'), -50, t('Harbor Hall', 'Halle du Port'), 180, 25], [t('Data Skills Workshop', 'Atelier compétences données'), -21, t('Lantern Room', 'Salle de la Lanterne'), 24, 90],
    [t('Community Garden Open Day', 'Journée portes ouvertes du jardin partagé'), -6, t('Orchard Lane Garden', 'Jardin du chemin des Vergers'), 120, 0], [t('Leadership Breakfast', 'Petit-déjeuner des dirigeants'), 12, t('Mill Street Cafe', 'Café de la rue du Moulin'), 40, 35],
    [t('Photography Walk', 'Balade photo'), 24, t('Canal Quay', 'Quai du Canal'), 15, 20], [t('Night Market Volunteers', 'Bénévoles du marché nocturne'), 41, t('Market Square', 'Place du Marché'), 60, 0],
    [t('Autumn Charity Run', 'Course solidaire d\'automne'), 66, t('Chapel Hill Park', 'Parc de la Chapelle'), 250, 15], [t('Year-End Gala', 'Soirée de fin d\'année'), 100, t('Harbor Hall', 'Halle du Port'), 200, 60]];
  const firsts = ['Alma', 'Bruno', 'Camille', 'David', 'Esther', 'Fabien', 'Giulia', 'Hannes', 'Isabel', 'Jorge', 'Klara', 'Louis', 'Maud', 'Nico', 'Odette', 'Pierre', 'Rania', 'Stefan', 'Tamar', 'Victor'];
  const lasts = ['Aubert', 'Bianchi', 'Carvalho', 'Delmas', 'Engel', 'Ferreira', 'Gauthier', 'Hoffmann', 'Ivanov', 'Jouve', 'Kessler', 'Lopez', 'Martel', 'Nowak', 'Olsen', 'Perrin', 'Quint', 'Renaud', 'Sorel'];
  const companies = ['Harbor Light Supplies', 'Blue Heron Office', 'Copper Kettle Cafe', 'Tidewater Print', 'Lantern Row Books', 'Cobalt Design', 'Kestrel Logistics', 'Pinecone Nursery', 'Brightwater School', 'Redwood Accounting', null];
  const attendees = Array.from({ length: 40 }, (_, i) => ({ [F.first]: firsts[i % firsts.length], [F.last]: lasts[(i * 3 + (i >> 2)) % lasts.length], [F.company]: companies[i % companies.length] }))
    .map((a) => ({ ...a, [F.email]: `${a[F.first].toLowerCase()}.${a[F.last].toLowerCase()}@example.org` }));
  const regs = [], seen = new Set();
  while (regs.length < 80) {
    const e = r.rnd(events.length), a = r.rnd(attendees.length);
    if (seen.has(`${e}-${a}`)) continue; seen.add(`${e}-${a}`);
    const paid = events[e][4] === 0 || r.chance(0.72), day = dayOffset(Math.min(events[e][1] - 3, -1) - r.between(0, 30));
    regs.push({ [F.eventId]: e + 1, [F.attId]: a + 1, [F.regDate]: day, [F.tickets]: r.chance(0.7) ? 1 : r.between(2, 5), [F.paid]: paid, [F.paidDate]: paid && events[e][4] > 0 ? day : null, [F.notes]: r.chance(0.12) ? t('Vegetarian meal.', 'Repas végétarien.') : null });
  }
  const ops = [
    { op: 'table.create', name: T.events, description: t('The events people can register for.', 'Les événements auxquels on peut s\'inscrire.'), fields: [auto(F.eventId), text(F.name, 80, { required: true }), date(F.eventDate, { required: true }), text(F.venue, 60), int(F.capacity), money(F.fee, { format: 'Currency' })] },
    { op: 'table.create', name: T.attendees, description: t('The people who register.', 'Les personnes qui s\'inscrivent.'), fields: [auto(F.attId), text(F.first, 40, { required: true }), text(F.last, 40, { required: true }), text(F.email, 80), text(F.company, 60)] },
    { op: 'table.create', name: T.regs, description: t('One row per registration of an attendee to an event.', 'Une ligne par inscription d\'un participant à un événement.'), fields: [auto(F.regId), fk(F.eventId), fk(F.attId),
      date(F.regDate, { required: true }), int(F.tickets, { defaultValue: '1' }), yes(F.paid, { defaultValue: 'False' }), date(F.paidDate), memo(F.notes)] },
    { op: 'rows.insert', table: T.events, rows: events.map(([n, d, v, c, f]) => ({ [F.name]: n, [F.eventDate]: dayOffset(d), [F.venue]: v, [F.capacity]: c, [F.fee]: f })) },
    { op: 'rows.insert', table: T.attendees, rows: attendees },
    { op: 'rows.insert', table: T.regs, rows: regs },
    rel(T.events, F.eventId, T.regs, F.eventId, 'EventsRegistrations'), rel(T.attendees, F.attId, T.regs, F.attId, 'AttendeesRegistrations'),
    { op: 'query.create', name: Q.regs, description: t('Registrations with the event and attendee names.', 'Les inscriptions avec le nom de l\'événement et du participant.'),
      sql: `SELECT [${T.regs}].[${F.regId}], [${T.regs}].[${F.eventId}], [${T.events}].[${F.name}] AS [${F.event}], [${T.attendees}].[${F.last}] & ", " & [${T.attendees}].[${F.first}] AS [${F.attendee}], [${T.regs}].[${F.regDate}], [${T.regs}].[${F.tickets}], [${T.regs}].[${F.paid}] FROM ([${T.regs}] INNER JOIN [${T.events}] ON [${T.regs}].[${F.eventId}] = [${T.events}].[${F.eventId}]) INNER JOIN [${T.attendees}] ON [${T.regs}].[${F.attId}] = [${T.attendees}].[${F.attId}]` },
  ];

  // --- Macro pieces ---
  const openForm = (FormName, more = {}) => act('OpenForm', { FormName, ...more });
  const msg = (Message, Type = 'information') => act('MessageBox', { Message, Type, Title: t('Event registrations', 'Inscriptions aux événements') });
  const sub = (name, items) => ({ k: 'submacro', name, items });
  ops.push({ op: 'macro.create', name: MCR, description: t('Buttons of the event forms: one submacro per button.', 'Boutons des formulaires d\'événements : une sous-macro par bouton.'),
    items: [sub(SUBM.regs, [openForm(FORM.regs)]), sub(SUBM.list, [openForm(FORM.list)])] });

  // --- Forms ---
  const eventItems = [fld(F.name, t('Event', 'Événement'), 17.6), fld(F.eventDate, t('Date', 'Date'), 4.2, { props: shortDate }), fld(F.venue, t('Venue', 'Lieu'), 7.2), fld(F.capacity, t('Capacity', 'Capacité'), 3, { props: { TextAlign: 'right' } }),
    fld(F.fee, t('Fee', 'Tarif'), 3, { props: { Format: 'currency', TextAlign: 'right' } })];
  const navButtons = (y) => ({ height: 1.6, controls: [k.button('btnPrevious', 1.2, y + 0.2, 4, t('Previous', 'Précédent'), run(act('GoToRecord', { Record: 'previous' })), { secondary: true }),
    k.button('btnNext', 5.6, y + 0.2, 4, t('Next', 'Suivant'), run(act('GoToRecord', { Record: 'next' })), { secondary: true })] });
  const forms = [];
  // L1: command buttons
  forms.push(card(FORM.card, t('An event, one record at a time, with no buttons', 'Un événement, un enregistrement à la fois, sans boutons'), table(T.events), t('Event', 'Événement'), t('The only button is Close', 'Le seul bouton est Fermer'), eventItems),
    card(sol(1), t('Solution of lesson 1: Previous and Next buttons', 'Solution de la leçon 1 : boutons Précédent et Suivant'), table(T.events), t('Event', 'Événement'), t('Previous and Next are command buttons with a macro', 'Précédent et Suivant sont des boutons de commande avec une macro'), eventItems, navButtons));

  // L2: open a form with a filter
  const evCols = [[t('No.', 'N°'), F.eventId, 1.4, { TextAlign: 'right' }], [t('Event', 'Événement'), F.name, 8.2], [t('Date', 'Date'), F.eventDate, 2.8, { Format: 'shortDate' }], [t('Venue', 'Lieu'), F.venue, 4], [t('Capacity', 'Capacité'), F.capacity, 2.4, { TextAlign: 'right' }]];
  const idCtl = cellName(0, F.eventId);
  const rowButton = (form) => [k.button('btnRegs', 21.1, 0.06, 2.7, t('Registrations', 'Inscriptions'), run(act('OpenForm', { FormName: FORM.regs, WhereCondition: `[${F.eventId}] = [Forms]![${form}]![${idCtl}]` })), { secondary: true, height: 0.66 })];
  forms.push(list(FORM.regs, t('Registrations, one row each', 'Les inscriptions, une ligne chacune'), query(Q.regs), t('Registrations', 'Inscriptions'), t('Event, attendee, tickets and payment', 'Événement, participant, billets et paiement'),
      [[t('Event', 'Événement'), F.event, 7], [t('Attendee', 'Participant'), F.attendee, 5.5], [t('Date', 'Date'), F.regDate, 2.8, { Format: 'shortDate' }], [t('Tickets', 'Billets'), F.tickets, 2, { TextAlign: 'right' }], [t('Paid', 'Payé'), F.paid, 2]], { props: { OrderBy: F.regDate } }),
    list(FORM.list, t('The events, with no way to see their registrations', 'Les événements, sans moyen de voir leurs inscriptions'), table(T.events), t('Events', 'Événements'), t('A continuous list of events', 'Une liste continue d\'événements'), evCols, { props: { OrderBy: F.eventDate } }),
    list(sol(2), t('Solution of lesson 2: a button that opens the registrations of the event on its row', 'Solution de la leçon 2 : un bouton qui ouvre les inscriptions de l\'événement de sa ligne'), table(T.events), t('Events', 'Événements'),
      t('Each row has a button that opens that event\'s registrations', 'Chaque ligne a un bouton qui ouvre les inscriptions de cet événement'), evCols, { props: { OrderBy: F.eventDate }, rowExtra: rowButton(sol(2)) }));

  // L3-L5, L7: the registration form (plain), and its variants
  const evSql = `SELECT [${F.eventId}], [${F.name}] FROM [${T.events}] ORDER BY [${F.name}]`, attSql = `SELECT [${F.attId}], [${F.last}] & ", " & [${F.first}] FROM [${T.attendees}] ORDER BY [${F.last}]`;
  const warn = '#b42318';
  const regForm = (name, description, subtitle, { onCurrent, afterPaid, beforeUpdate, confirm, unpaid } = {}) => {
    const paidProps = afterPaid ? { AfterUpdate: afterPaid } : {};
    return card(name, description, table(T.regs), t('Registration', 'Inscription'), subtitle, [
      combo(F.eventId, t('Event', 'Événement'), 8.4, evSql, '0;5600'), combo(F.attId, t('Attendee', 'Participant'), 8.4, attSql, '0;5600'),
      fld(F.regDate, t('Date', 'Date'), 4.2, { props: shortDate }), fld(F.tickets, t('Tickets', 'Billets'), 3.4, { name: 'txtTickets', props: { TextAlign: 'right' } }),
      chk(F.paid, t('Paid', 'Payé'), 3.4, paidProps), fld(F.paidDate, t('Payment date', 'Date de paiement'), 4.2, { name: 'txtPaidDate', props: shortDate }), fld(F.notes, t('Notes', 'Remarques'), 17.6, { height: 1.6 }),
      ...(unpaid ? [raw(8, 0.8, (x, y) => k.label('lblUnpaid', x, y, 8, t('Payment pending', 'Paiement en attente'), { ForeColor: warn, FontWeight: 'bold', FontSize: 11, Visible: false }))] : []),
      ...(confirm ? [raw(4, 1.2, (x, y) => k.button('btnConfirm', x, y, 4, t('Confirm', 'Confirmer'), confirm))] : [])],
    undefined, { ...(onCurrent ? { OnCurrent: onCurrent } : {}), ...(beforeUpdate ? { BeforeUpdate: beforeUpdate } : {}) });
  };
  const show = (v) => act('SetProperty', { ControlName: 'lblUnpaid', Property: 'visible', Value: v });
  const frmPaid = (name) => `[Forms]![${name}]![txtPaidDate]`;
  const plainDesc = t('Registration form without events', 'Formulaire d\'inscription sans événement');
  const plain = (name, d) => regForm(name, d, t('A plain form: no macro runs', 'Un formulaire simple : aucune macro ne s\'exécute'), { unpaid: true });
  forms.push(plain(FORM.reg, plainDesc),
    regForm(sol(3), t('Solution of lesson 3: On Current shows a warning for an unpaid registration', 'Solution de la leçon 3 : Sur activation affiche un avertissement pour une inscription non payée'), t('On Current shows or hides "Payment pending"', 'Sur activation affiche ou masque « Paiement en attente »'),
      { unpaid: true, onCurrent: run(iff([{ cond: `[${F.paid}] = False`, items: [show('True')] }], [show('False')])) }),
    regForm(sol(4), t('Solution of lesson 4: After Update of Paid fills the payment date', 'Solution de la leçon 4 : Après MAJ de Payé remplit la date de paiement'), t('Ticking Paid writes today\'s date, unticking clears it', 'Cocher Payé écrit la date du jour, décocher l\'efface'),
      { afterPaid: run(iff([{ cond: `[${F.paid}] = True`, items: [act('SetValue', { Item: frmPaid(sol(4)), Expression: 'Date()' })] }], [act('SetValue', { Item: frmPaid(sol(4)), Expression: 'Null' })])) }),
    regForm(sol(5), t('Solution of lesson 5: Before Update refuses 0 or more than 10 tickets', 'Solution de la leçon 5 : Avant MAJ refuse 0 ou plus de 10 billets'), t('A record with a wrong number of tickets is not saved', 'Un enregistrement au nombre de billets incorrect n\'est pas enregistré'),
      { beforeUpdate: run(iff([{ cond: `[${F.tickets}] < 1 Or [${F.tickets}] > 10`, items: [msg(t('A registration needs between 1 and 10 tickets.', 'Une inscription demande de 1 à 10 billets.'), 'warning'), act('CancelEvent')] }])) }),
    regForm(sol(7), t('Solution of lesson 7: a Confirm button with message boxes', 'Solution de la leçon 7 : un bouton Confirmer avec des boîtes de message'), t('Confirm tells whether the payment is still pending', 'Confirmer indique si le paiement est encore en attente'),
      { confirm: run(iff([{ cond: `[${F.paid}] = False`, items: [msg(t('Payment is still pending: ask the attendee to pay before the event.', 'Le paiement est en attente : demandez au participant de payer avant l\'événement.'), 'warning')] }],
        [msg(t('Registration confirmed. Thank you!', 'Inscription confirmée. Merci !'))])) }));

  // L6: a startup menu
  const to = (f) => run(openForm(f));
  forms.push(k.menuHome({ name: FORM.menu, description: t('Pick what you want to do.', 'Choisissez ce que vous voulez faire.'), appTitle: t('Event registrations', 'Inscriptions aux événements'), sub: t('A menu people see when the base opens', 'Un menu que l\'on voit à l\'ouverture de la base'),
    groups: [[t('Events', 'Événements'), [[t('Event list', 'Liste des événements'), to(FORM.list)], [t('Event card', 'Fiche événement'), to(FORM.card)]]], [t('Registrations', 'Inscriptions'), [[t('All registrations', 'Toutes les inscriptions'), to(FORM.regs)], [t('New registration', 'Nouvelle inscription'), to(FORM.reg)]]]],
    close: t('Quit', 'Quitter'), note: t('The Quit button closes the database.', 'Le bouton Quitter ferme la base de données.') }));
  ops.push({ op: 'macro.create', name: sol(6), description: t('Solution of lesson 6: rename it AutoExec to run it every time the base opens', 'Solution de la leçon 6 : renommez-la AutoExec pour qu\'elle s\'exécute à chaque ouverture de la base'),
    items: [openForm(FORM.menu), msg(t('Welcome! Pick an option in the menu.', 'Bienvenue ! Choisissez une option dans le menu.'))] });

  // L8: embedded or named macros
  const twoButtons = (a, b) => [raw(5, 1.3, (x, y) => k.button('btnRegs', x, y + 0.2, 5, t('Registrations', 'Inscriptions'), a)), raw(5, 1.3, (x, y) => k.button('btnEvents', x, y + 0.2, 5, t('Event list', 'Liste des événements'), b, { secondary: true }))];
  forms.push(card(FORM.buttons, t('Two buttons, each with its own embedded macro', 'Deux boutons, chacun avec sa propre macro incorporée'), table(T.events), t('Event', 'Événement'), t('Each button carries a macro stored inside the form', 'Chaque bouton porte une macro enregistrée dans le formulaire'),
      [...eventItems.slice(0, 2), ...twoButtons(to(FORM.regs), to(FORM.list))]),
    card(sol(8), t('Solution of lesson 8: the buttons call submacros of a named macro', 'Solution de la leçon 8 : les boutons appellent les sous-macros d\'une macro nommée'), table(T.events), t('Event', 'Événement'), t('Both buttons run a submacro of ' + MCR, 'Les deux boutons exécutent une sous-macro de ' + MCR),
      [...eventItems.slice(0, 2), ...twoButtons(`${MCR}.${SUBM.regs}`, `${MCR}.${SUBM.list}`)]));

  // --- Lessons ---
  const lessons = [
    { title: t('Command buttons', 'Boutons de commande'), example: ex('form', FORM.card), solution: ex('form', sol(1)),
      explanation: t('A command button runs a macro when it is clicked. The macro is a list of actions: here GoToRecord moves to the next or the previous record. In the property sheet, the On Click event holds the macro; Build... opens the Macro Builder. If a button does nothing, click Enable Content in the security bar.',
        'Un bouton de commande exécute une macro quand on clique dessus. La macro est une liste d\'actions : ici AtteindreEnregistrement passe à l\'enregistrement suivant ou précédent. Dans la feuille de propriétés, l\'événement Au clic contient la macro ; Créer... ouvre le Générateur de macro. Si un bouton ne fait rien, cliquez sur Activer le contenu dans la barre de sécurité.'),
      exercise: t('Add two command buttons to the event form: Previous (GoToRecord previous) and Next (GoToRecord next). Click them to browse the events.', 'Ajoutez deux boutons de commande au formulaire : Précédent (AtteindreEnregistrement précédent) et Suivant (AtteindreEnregistrement suivant). Cliquez dessus pour parcourir les événements.') },
    { title: t('Open a form with a filter', 'Ouvrir un formulaire filtré'), example: ex('form', FORM.list), solution: ex('form', sol(2)),
      explanation: t('The OpenForm action opens a form, and its Where Condition limits the records it shows. The condition can read a control of the form that runs the macro: [EventID]=[Forms]![${sol(2)}]![${idCtl}] shows only the registrations of the event on the row.',
        'L\'action OuvrirFormulaire ouvre un formulaire, et sa condition WHERE limite les enregistrements affichés. La condition peut lire un contrôle du formulaire qui lance la macro : [ÉvénementID]=[Forms]![${sol(2)}]![${idCtl}] n\'affiche que les inscriptions de l\'événement de la ligne.'),
      exercise: t('On the event list, add a button to each row that opens the registration list for that row\'s event (Where Condition on EventID).', 'Dans la liste des événements, ajoutez à chaque ligne un bouton qui ouvre la liste des inscriptions de l\'événement de la ligne (condition WHERE sur ÉvénementID).') },
    { title: t('On Current event', 'Événement Sur activation'), example: ex('form', FORM.reg), solution: ex('form', sol(3)),
      explanation: t('A form event fires when something happens to the form. On Current fires each time another record becomes the current one, including a new one. A macro there can show or hide a control with SetProperty, depending on the record.',
        'Un événement de formulaire se produit quand il arrive quelque chose au formulaire. Sur activation se produit chaque fois qu\'un autre enregistrement devient l\'enregistrement actif, y compris un nouveau. Une macro peut y afficher ou masquer un contrôle avec DéfinirPropriété, selon l\'enregistrement.'),
      exercise: t('The label "Payment pending" is hidden. In the form\'s On Current, show it when Paid is False and hide it otherwise (If, SetProperty visible).', 'L\'étiquette « Paiement en attente » est masquée. Dans Sur activation du formulaire, affichez-la quand Payé vaut Faux et masquez-la sinon (Si, DéfinirPropriété visible).') },
    { title: t('After Update event', 'Événement Après MAJ'), example: ex('form', FORM.reg), solution: ex('form', sol(4)),
      explanation: t('A control\'s After Update fires once its value has changed and been accepted. It is the place to fill other fields: SetValue puts an expression, such as Date(), into a control. Setting a control to Null empties it.',
        'L\'événement Après MAJ d\'un contrôle se produit une fois sa valeur modifiée et acceptée. C\'est l\'endroit pour remplir d\'autres champs : DéfinirValeur place une expression, comme Date(), dans un contrôle. Mettre un contrôle à Null le vide.'),
      exercise: t('On the Paid check box, add an After Update macro: when ticked, set the Payment date to Date(); when unticked, set it to Null.', 'Sur la case à cocher Payé, ajoutez une macro Après MAJ : cochée, elle met la Date de paiement à Date() ; décochée, à Null.') },
    { title: t('Check data before saving', 'Vérifier avant d\'enregistrer'), example: ex('form', FORM.reg), solution: ex('form', sol(5)),
      explanation: t('The form\'s Before Update fires just before a changed record is saved. If the macro runs CancelEvent, the record is not saved and stays on screen. Show a message first, so the user knows why. A condition with If decides when to refuse.',
        'L\'événement Avant MAJ du formulaire se produit juste avant l\'enregistrement d\'un enregistrement modifié. Si la macro exécute AnnulerÉvénement, l\'enregistrement n\'est pas enregistré et reste à l\'écran. Affichez d\'abord un message, pour que l\'utilisateur sache pourquoi. Une condition Si décide quand refuser.'),
      exercise: t('In the form\'s Before Update: if Tickets is below 1 or above 10, show a message box and run CancelEvent. Try to save a registration with 12 tickets.', 'Dans Avant MAJ du formulaire : si Billets est inférieur à 1 ou supérieur à 10, affichez une boîte de message puis exécutez AnnulerÉvénement. Essayez d\'enregistrer une inscription de 12 billets.') },
    { title: t('A startup menu', 'Un menu de démarrage'), example: ex('form', FORM.menu), solution: ex('macro', sol(6)),
      explanation: t('A macro named AutoExec runs each time the database opens. File > Options > Current Database > Display Form picks the form shown first. Together they give users a menu as soon as the database opens.',
        'Une macro nommée AutoExec s\'exécute à chaque ouverture de la base. Fichier > Options > Base de données active > Afficher le formulaire choisit le formulaire montré en premier. Ensemble, ils donnent aux utilisateurs un menu dès l\'ouverture de la base.'),
      exercise: t('Create a macro that opens the menu form and shows a welcome message, and save it as AutoExec. Close and reopen a copy of the base to see it run.', 'Créez une macro qui ouvre le formulaire de menu et affiche un message de bienvenue, et enregistrez-la sous le nom AutoExec. Fermez puis rouvrez une copie de la base pour la voir s\'exécuter.') },
    { title: t('Message boxes', 'Boîtes de message'), example: ex('form', FORM.reg), solution: ex('form', sol(7)),
      explanation: t('The MessageBox action shows a message with a title and a type: information, warning, critical or question. Combine it with If to give a different answer depending on the data, as a Confirm button does.',
        'L\'action ZoneMessage affiche un message avec un titre et un type : information, avertissement, critique ou question. Combinez-la avec Si pour répondre différemment selon les données, comme le fait un bouton Confirmer.'),
      exercise: t('Add a Confirm button: if Paid is False it shows a warning that the payment is pending; otherwise an information box says the registration is confirmed.', 'Ajoutez un bouton Confirmer : si Payé vaut Faux, il affiche un avertissement de paiement en attente ; sinon une boîte d\'information annonce que l\'inscription est confirmée.') },
    { title: t('Embedded or named macros', 'Macro incorporée ou nommée'), example: ex('form', FORM.buttons), solution: ex('form', sol(8)),
      explanation: t('An embedded macro lives inside one event of one form and goes with it. A named macro is an object of its own, with one submacro per task, and any button can call it as MacroName.Submacro. Use a named macro when several buttons share an action.',
        'Une macro incorporée vit dans un événement d\'un seul formulaire et le suit. Une macro nommée est un objet à part, avec une sous-macro par tâche, et n\'importe quel bouton peut l\'appeler par NomMacro.SousMacro. Utilisez une macro nommée quand plusieurs boutons partagent une action.'),
      exercise: t('Create a macro ' + MCR + ' with submacros ' + SUBM.regs + ' and ' + SUBM.list + ', then set each button\'s On Click to its submacro instead of the embedded macro.', 'Créez une macro ' + MCR + ' avec les sous-macros ' + SUBM.regs + ' et ' + SUBM.list + ', puis réglez Au clic de chaque bouton sur sa sous-macro à la place de la macro incorporée.') },
  ];

  const names = lessonNames(t);
  const texts = commonTexts(t, meta.title[lang], t('Event registrations: buttons, events, checks and menus without writing code', 'Inscriptions à des événements : boutons, événements, contrôles et menus sans écrire de code'));
  const tut = tutorial(k, names, texts, lessons);
  ops.push(...forms, ...tut.ops, tut.home);
  const nav = [
    [t('Start here', 'Pour commencer'), [`form:${names.form}`, `table:${names.table}`]],
    [t('Examples', 'Exemples'), [FORM.card, FORM.list, FORM.reg, FORM.menu, FORM.buttons].map((x) => `form:${x}`)],
    [t('Solutions', 'Solutions'), [...[1, 2, 3, 4, 5, 7, 8].map((i) => `form:${sol(i)}`), `macro:${sol(6)}`]],
    [t('Data', 'Données'), [T.events, T.attendees, T.regs].map((x) => `table:${x}`)],
    [t('Behind the scenes', 'Dans les coulisses'), [`form:${FORM.regs}`, `query:${Q.regs}`, `macro:${MCR}`, `query:${names.query}`, `macro:${names.macroExample}`, `macro:${names.macroSolution}`, `module:${names.module}`]],
  ];
  return { title: meta.title[lang], ops, startup: { appTitle: meta.title[lang], startupForm: names.form }, nav,
    relationsLayout: { [T.events]: { x: 24, y: 24 }, [T.regs]: { x: 290, y: 24 }, [T.attendees]: { x: 556, y: 24 } } };
}
