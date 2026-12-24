// M12 Family contacts and occasions (Dragée): contacts, occasions, gifts. English and French from one structure: t(en, fr).
import { CATEGORIES, rng, dayOffset, auto, text, int, money, date, memo, table, query, run, act, today, DAY, iso } from '../lib.mjs';
import { fk } from '../data/helpers.mjs';
import { app, people } from '../data/batch-m2.mjs';

export const meta = {
  id: 'm12', series: 'template', order: 12, style: 'dragee', icon: 'Contact',
  category: CATEGORIES.homeFamily,
  title: { en: 'Family contacts', fr: 'Carnet de famille' },
  description: { en: 'Keep the addresses of family and friends, never miss a birthday, remember who got which gift, and print mailing labels for your cards.',
    fr: 'Gardez les adresses de la famille et des amis, n\'oubliez plus un anniversaire, retrouvez qui a reçu quel cadeau et imprimez les étiquettes de vos cartes.' },
  tags: { en: ['contacts', 'birthdays', 'gifts', 'family', 'labels'], fr: ['contacts', 'anniversaires', 'cadeaux', 'famille', 'étiquettes'] },
};

export function build(lang) {
  const A = app(meta, lang), { t, k, h } = A, { fld, combo } = h;
  const T = { contacts: t('Contacts', 'Contacts'), occasions: t('Occasions', 'Occasions'), gifts: t('Gifts', 'Cadeaux') };
  const F = { cid: t('ContactID', 'ContactID'), first: t('FirstName', 'Prénom'), last: t('LastName', 'Nom'), relation: t('Relation', 'Lien'), birthday: t('Birthday', 'Naissance'), email: t('Email', 'Courriel'), phone: t('Phone', 'Téléphone'),
    street: t('Street', 'Rue'), state: t('State', 'Département'), postal: t('PostalCode', 'CodePostal'), city: t('City', 'Ville'), notes: t('Notes', 'Remarques'), name: t('FullName', 'NomComplet'),
    oid: t('OccasionID', 'OccasionID'), kind: t('Kind', 'Type'), odate: t('OccasionDate', 'DateOccasion'),
    gid: t('GiftID', 'CadeauID'), gdate: t('GiftDate', 'DateCadeau'), idea: t('Gift', 'Cadeau'), price: t('Price', 'Prix'), status: t('Status', 'Statut'), reaction: t('Reaction', 'Réaction'),
    day: t('Day', 'Jour'), turning: t('Turning', 'Âge'), left: t('DaysLeft', 'JoursRestants'), label: t('Label', 'Libellé'), spent: t('Spent', 'Dépensé') };
  const Q = { bday: t('qryBirthdaysThisMonth', 'qryAnniversairesDuMois'), next: t('qryNextOccasions', 'qryProchainesOccasions'), hist: t('qryGiftHistory', 'qryHistoriqueCadeaux'), spend: t('qryGiftSpendByContact', 'qryDépensesParContact'),
    toBuy: t('qryGiftsToBuy', 'qryCadeauxÀAcheter'), month: t('qryGiftsByMonth', 'qryCadeauxParMois'), occ: t('qryOccasions', 'qryOccasionsDétail') };
  const REL = [t('Family', 'Famille'), t('Friend', 'Ami'), t('Neighbor', 'Voisin'), t('Colleague', 'Collègue')];
  const KIND = [t('Birthday', 'Anniversaire'), t('Wedding anniversary', 'Anniversaire de mariage'), t('Christmas', 'Noël'), t('Housewarming', 'Pendaison de crémaillère'), t('Graduation', 'Remise de diplôme'), t('Baby shower', 'Fête prénatale')];
  const ST = { idea: t('Idea', 'Idée'), bought: t('Bought', 'Acheté'), given: t('Given', 'Offert') };
  const G = { start: t('Start', 'Accueil'), entry: t('Data entry', 'Saisie'), lists: t('Lists', 'Listes'), reports: t('Reports and labels', 'États et étiquettes'), q: t('Queries', 'Requêtes'), data: t('Data', 'Données'), tools: t('Tools', 'Outils') };
  A.order(G.start, G.entry, G.lists, G.reports, G.q, G.data, G.tools, A.hidden);
  const FORM = { contact: t('frmContact', 'frmContact'), gift: t('frmGift', 'frmCadeau'), occasion: t('frmOccasion', 'frmOccasion'), cl: t('lstContacts', 'lstContacts'), ol: t('lstOccasions', 'lstOccasions'), gl: t('lstGifts', 'lstCadeaux'),
    charts: t('frmGiftCharts', 'frmGraphiquesCadeaux'), subO: t('sfrmContactOccasions', 'sfrmOccasionsContact'), subG: t('sfrmContactGifts', 'sfrmCadeauxContact'), home: t('frmFamilyHome', 'frmAccueilFamille') };
  const RPT = { book: t('rptAddressBook', 'rptCarnetAdresses'), gifts: t('rptGiftsByContact', 'rptCadeauxParContact'), labels: t('rptCardLabels', 'rptEtiquettesCartes') };
  const MCR = t('mcrMarkGiven', 'mcrMarquerOffert');

  // --- Data ---
  const r = rng(1201), ppl = people(r, lang, 64), td = today(), now = new Date(td), ages = [];
  const contacts = ppl.map((p, i) => {
    const m = i % 12, age = r.chance(0.14) ? r.between(2, 15) : r.between(18, 84), y = now.getUTCFullYear() - age, d = r.between(1, 28);   // birthdays spread over all months; children have no email or phone
    ages[i] = age;
    return { [F.first]: p.first, [F.last]: p.last, [F.relation]: i < 22 ? REL[0] : r.pick(REL), [F.birthday]: `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`, [F.email]: age < 16 ? null : p.email, [F.phone]: age < 16 ? null : p.phone, [F.street]: p.street, [F.state]: t(p.state, p.postal.slice(0, 2)), [F.postal]: p.postal, [F.city]: p.city, [F.notes]: r.chance(0.12) ? t('Prefers books.', 'Aime les livres.') : null };
  });
  const occasions = [], gifts = [], mon = (m, y, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  contacts.forEach((c, i) => {
    const bm = Number(c[F.birthday].slice(5, 7)), bd = Number(c[F.birthday].slice(8, 10)), y = now.getUTCFullYear();
    for (const yy of [y - 1, y, y + 1]) { const dt = mon(bm, yy, bd), off = (Date.parse(dt) - td) / DAY; if (off > -365 && off < 330) occasions.push({ [F.cid]: i + 1, [F.kind]: KIND[0], [F.odate]: dt }); }
    const a = ages[i], kinds = [KIND[2], ...(a >= 25 ? [KIND[1]] : []), ...(a >= 22 ? [KIND[3]] : []), ...(a >= 18 && a <= 30 ? [KIND[4]] : []), ...(a >= 22 && a <= 42 ? [KIND[5]] : [])];
    if (r.chance(0.4)) occasions.push({ [F.cid]: i + 1, [F.kind]: r.pick(kinds), [F.odate]: dayOffset(r.between(-300, 200)) });
  });
  // a gift for most past occasions, an idea or a purchase for coming ones
  occasions.forEach((o, i) => {
    const off = (Date.parse(o[F.odate]) - td) / DAY, price = [12, 18, 25, 30, 45, 60, 85, 120][r.rnd(8)], gift = r.pick([t('Book', 'Livre'), t('Scarf', 'Écharpe'), t('Board game', 'Jeu de société'), t('Candle set', 'Bougies'), t('Garden tools', 'Outils de jardin'), t('Tea box', 'Coffret de thé'), t('Concert tickets', 'Places de concert'), t('Photo frame', 'Cadre photo'), t('Cookbook', 'Livre de cuisine')]);
    if (off < 0 && r.chance(0.85)) gifts.push({ [F.cid]: o[F.cid], [F.gdate]: o[F.odate], [F.idea]: gift, [F.price]: price, [F.status]: ST.given, [F.reaction]: r.chance(0.3) ? r.pick([t('Loved it', 'A adoré'), t('Very happy', 'Très content'), t('Already had one', 'En avait déjà un')]) : null });
    else if (off >= 0 && off < 120 && r.chance(0.6)) gifts.push({ [F.cid]: o[F.cid], [F.gdate]: o[F.odate], [F.idea]: gift, [F.price]: price, [F.status]: r.chance(0.5) ? ST.bought : ST.idea, [F.reaction]: null });
  });

  A.table(G.data, T.contacts, t('Family, friends and neighbors.', 'Famille, amis et voisins.'), [auto(F.cid), text(F.first, 40, { required: true }), text(F.last, 40, { required: true, indexed: 'yesDuplicates' }), text(F.relation, 20, { indexed: 'yesDuplicates' }), date(F.birthday), text(F.email, 80), text(F.phone, 20), text(F.street, 60), text(F.state, 20), text(F.postal, 10), text(F.city, 40), memo(F.notes)], contacts);
  A.table(G.data, T.occasions, t('Birthdays, anniversaries and other dates to remember.', 'Anniversaires et autres dates à retenir.'), [auto(F.oid), fk(F.cid), text(F.kind, 40, { required: true }), date(F.odate, { required: true, indexed: 'yesDuplicates' })], occasions);
  A.table(G.data, T.gifts, t('Gift ideas, purchases and gifts given.', 'Idées, achats et cadeaux offerts.'), [auto(F.gid), fk(F.cid), date(F.gdate, { required: true }), text(F.idea, 60, { required: true }), money(F.price, { format: 'Currency', validationRule: '>=0', validationText: t('The price cannot be negative.', 'Le prix ne peut pas être négatif.') }), text(F.status, 20, { indexed: 'yesDuplicates' }), text(F.reaction, 60)], gifts);
  A.rel(T.contacts, F.cid, T.occasions, F.cid, 'ContactsOccasions', { cascadeDelete: true }); A.rel(T.contacts, F.cid, T.gifts, F.cid, 'ContactsGifts', { cascadeDelete: true });

  // --- Queries ---
  const nm = `[${T.contacts}].[${F.first}] & " " & [${T.contacts}].[${F.last}]`;
  A.query(G.q, Q.bday, t('Birthdays this month, with the age reached.', 'Les anniversaires du mois, avec l\'âge atteint.'), `SELECT ${nm} AS [${F.name}], Day([${F.birthday}]) AS [${F.day}], Year(Date()) - Year([${F.birthday}]) AS [${F.turning}], [${F.relation}], [${F.phone}] FROM [${T.contacts}] WHERE Month([${F.birthday}]) = Month(Date()) ORDER BY Day([${F.birthday}])`);
  A.query(G.q, Q.occ, t('Occasions with the contact name.', 'Occasions avec le nom du contact.'), `SELECT [${T.occasions}].[${F.oid}], [${T.contacts}].[${F.cid}], ${nm} AS [${F.name}], [${T.occasions}].[${F.kind}], [${T.occasions}].[${F.odate}], DateDiff("d", Date(), [${T.occasions}].[${F.odate}]) AS [${F.left}] FROM [${T.occasions}] INNER JOIN [${T.contacts}] ON [${T.occasions}].[${F.cid}] = [${T.contacts}].[${F.cid}]`);
  A.query(G.q, Q.next, t('The three next occasions (soonest first).', 'Les trois prochaines occasions (la plus proche d\'abord).'), `SELECT TOP 3 [${F.name}] & " · " & [${F.kind}] AS [${F.label}], [${F.left}] FROM [${Q.occ}] WHERE [${F.left}] >= 0 ORDER BY [${F.odate}]`);
  A.query(G.q, Q.hist, t('Every gift with its contact.', 'Chaque cadeau avec son contact.'), `SELECT [${T.gifts}].[${F.gid}], [${T.contacts}].[${F.cid}], ${nm} AS [${F.name}], [${T.gifts}].[${F.gdate}], [${T.gifts}].[${F.idea}], [${T.gifts}].[${F.price}], [${T.gifts}].[${F.status}], [${T.gifts}].[${F.reaction}] FROM [${T.gifts}] INNER JOIN [${T.contacts}] ON [${T.gifts}].[${F.cid}] = [${T.contacts}].[${F.cid}]`);
  A.query(G.q, Q.spend, t('What you spent on each person.', 'Ce que vous avez dépensé pour chaque personne.'), `SELECT [${F.name}], Count(*) AS [${t('Gifts', 'Cadeaux')}], Sum([${F.price}]) AS [${F.spent}] FROM [${Q.hist}] WHERE [${F.status}] = '${ST.given}' GROUP BY [${F.name}] ORDER BY Sum([${F.price}]) DESC`);
  A.query(G.q, Q.toBuy, t('Gift ideas not bought yet.', 'Idées de cadeaux pas encore achetées.'), `SELECT [${F.name}], [${F.gdate}], [${F.idea}], [${F.price}] FROM [${Q.hist}] WHERE [${F.status}] = '${ST.idea}' ORDER BY [${F.gdate}]`);
  A.query(G.q, Q.month, t('Gifts given, for the chart.', 'Cadeaux offerts, pour le graphique.'), `SELECT [${F.gdate}], [${F.price}] FROM [${T.gifts}] WHERE [${F.status}] = '${ST.given}'`);

  A.macro(G.tools, MCR, t('Marks the gift on screen as given and saves it.', 'Marque le cadeau à l\'écran comme offert et l\'enregistre.'), [act('SetValue', { Item: `[Forms]![${FORM.gift}]![cboStatus]`, Expression: `"${ST.given}"` }), act('SaveRecord')]);

  // --- Forms ---
  A.subForm(A.hidden, FORM.subO, t('Occasions of a contact (subform).', 'Occasions d\'un contact (sous-formulaire).'), table(T.occasions), [[t('Occasion', 'Occasion'), F.kind, 3.2], [t('Date', 'Date'), F.odate, 2.4, { Format: 'shortDate' }]]);
  A.subForm(A.hidden, FORM.subG, t('Gifts of a contact (subform).', 'Cadeaux d\'un contact (sous-formulaire).'), table(T.gifts), [[t('Date', 'Date'), F.gdate, 2.4, { Format: 'shortDate' }], [t('Gift', 'Cadeau'), F.idea, 3.3], [t('Price', 'Prix'), F.price, 2, A.money], [t('Status', 'Statut'), F.status, 1.9]]);
  const stateList = { kind: 'comboBox', props: { RowSourceType: 'valueList', RowSource: Object.values(ST).join(';'), ColumnCount: 1 } };
  A.card(G.entry, FORM.contact, t('One contact with occasions and gifts', 'Un contact avec ses occasions et ses cadeaux'), table(T.contacts), t('Contact', 'Contact'), t('Address, dates and gifts of one person', 'Adresse, dates et cadeaux d\'une personne'),
    [fld(F.first, t('First name', 'Prénom'), 5.6), fld(F.last, t('Last name', 'Nom'), 5.6), fld(F.relation, t('Relation', 'Lien'), 5.6, { kind: 'comboBox', props: { RowSourceType: 'valueList', RowSource: REL.join(';'), ColumnCount: 1 } }), fld(F.birthday, t('Birthday', 'Date de naissance'), 4.2, { props: A.date }),
      fld(F.phone, t('Phone', 'Téléphone'), 5.6), fld(F.email, t('Email', 'Courriel'), 7.4), fld(F.street, t('Street', 'Rue'), 8.4), fld(F.city, t('City', 'Ville'), 5.6), fld(F.state, t('State', 'Département'), 3), fld(F.postal, t('ZIP code', 'Code postal'), 3)],
    (y) => ({ height: 5.2, controls: [h.kick('lblOcc', y + 0.2, t('OCCASIONS', 'OCCASIONS')), h.sub('subOcc', 1.2, y + 0.9, 6.4, 3.8, FORM.subO, F.cid), k.kicker('lblGif', 8, y + 0.2, 10, t('GIFTS', 'CADEAUX')), h.sub('subGif', 8, y + 0.9, 10.8, 3.8, FORM.subG, F.cid)] }));
  A.card(G.entry, FORM.gift, t('One gift', 'Un cadeau'), table(T.gifts), t('Gift', 'Cadeau'), t('Note an idea, a purchase or a gift given', 'Notez une idée, un achat ou un cadeau offert'),
    [combo(F.cid, t('For', 'Pour'), 10, `SELECT [${F.cid}], [${F.last}] & ", " & [${F.first}] FROM [${T.contacts}] ORDER BY [${F.last}]`, '0;6400'), fld(F.gdate, t('Date', 'Date'), 4.2, { props: A.date }), fld(F.idea, t('Gift', 'Cadeau'), 8.4), fld(F.price, t('Price', 'Prix'), 3.4, { props: A.money }),
      fld(F.status, t('Status', 'Statut'), 4.2, { ...stateList, name: 'cboStatus' }), fld(F.reaction, t('Reaction', 'Réaction'), 8.4), h.raw(5, 1.3, (x, y) => k.button('btnGiven', x, y + 0.6, 5, t('Mark as given', 'Marquer offert'), run(act('RunMacro', { MacroName: MCR })), { secondary: true }))]);
  A.card(G.entry, FORM.occasion, t('One occasion', 'Une occasion'), table(T.occasions), t('Occasion', 'Occasion'), t('A date to remember', 'Une date à retenir'),
    [combo(F.cid, t('Contact', 'Contact'), 10, `SELECT [${F.cid}], [${F.last}] & ", " & [${F.first}] FROM [${T.contacts}] ORDER BY [${F.last}]`, '0;6400'), fld(F.kind, t('Occasion', 'Occasion'), 6, { kind: 'comboBox', props: { RowSourceType: 'valueList', RowSource: KIND.join(';'), ColumnCount: 1 } }), fld(F.odate, t('Date', 'Date'), 4.2, { props: A.date })]);
  const cond = () => A.fc({ op: 'expression', a: `[${F.left}] <= 7`, fore: A.red, bold: true }, { op: 'expression', a: `[${F.left}] <= 30`, fore: A.amber, bold: true });
  A.list(G.lists, FORM.ol, t('Occasions, soonest first', 'Occasions, la plus proche d\'abord'), query(Q.occ), t('Occasions', 'Occasions'), t('Within a week in red, within a month in amber', 'Dans la semaine en rouge, dans le mois en orange'),
    [[t('Contact', 'Contact'), F.name, 6, { FontWeight: 'bold' }], [t('Occasion', 'Occasion'), F.kind, 5], [t('Date', 'Date'), F.odate, 3, { Format: 'shortDate' }], [t('In days', 'Dans (jours)'), F.left, 3, { ...A.right, FormatConditions: cond() }]], { props: { OrderBy: F.odate } });
  A.list(G.lists, FORM.cl, t('Contacts', 'Contacts'), table(T.contacts), t('Contacts', 'Contacts'), t('Everyone in the address book', 'Tout le carnet d\'adresses'),
    [[t('Last name', 'Nom'), F.last, 4, { FontWeight: 'bold' }], [t('First name', 'Prénom'), F.first, 3.6], [t('Relation', 'Lien'), F.relation, 3], [t('Birthday', 'Naissance'), F.birthday, 3, { Format: 'shortDate' }], [t('City', 'Ville'), F.city, 4.6], [t('Phone', 'Téléphone'), F.phone, 3.4]], { props: { OrderBy: F.last } });
  A.list(G.lists, FORM.gl, t('Gift history', 'Historique des cadeaux'), query(Q.hist), t('Gifts', 'Cadeaux'), t('Ideas are shown in amber', 'Les idées sont en orange'),
    [[t('For', 'Pour'), F.name, 5, { FontWeight: 'bold' }], [t('Date', 'Date'), F.gdate, 2.8, { Format: 'shortDate' }], [t('Gift', 'Cadeau'), F.idea, 5], [t('Price', 'Prix'), F.price, 2.6, A.money], [t('Status', 'Statut'), F.status, 2.6, { FormatConditions: A.fc({ op: 'expression', a: `[${F.status}] = '${ST.idea}'`, fore: A.amber, bold: true }) }]],
    { props: { OrderBy: `${F.gdate} DESC` }, totals: [[t('Total spent', 'Total dépensé'), `=Sum([${F.price}])`, 1.2, 4, A.money]] });

  // --- Reports and chart ---
  A.reportAdd(G.reports, RPT.book, t('Address book grouped by relation', "Carnet d'adresses regroupé par lien"), table(T.contacts), t('Address book', "Carnet d'adresses"),
    [[t('Name', 'Nom'), F.last, 3.4], [t('First name', 'Prénom'), F.first, 3], [t('Phone', 'Téléphone'), F.phone, 3.2], [t('Address', 'Adresse'), F.street, 4.6], [t('City', 'Ville'), F.city, 3.2]],
    { group: F.relation, orderBy: `${F.relation}, ${F.last}`, subtitle: t('Family, friends, neighbors and colleagues', 'Famille, amis, voisins et collègues'), noBold: false });
  A.reportAdd(G.reports, RPT.gifts, t('Gifts grouped by contact, with totals', 'Cadeaux regroupés par contact, avec totaux'), query(Q.hist), t('Gifts by person', 'Cadeaux par personne'),
    [[t('Date', 'Date'), F.gdate, 2.8, { Format: 'shortDate' }], [t('Gift', 'Cadeau'), F.idea, 6.4], [t('Status', 'Statut'), F.status, 3], [t('Price', 'Prix'), F.price, 3.2, A.money]],
    { group: F.name, sum: [3], orderBy: `${F.name}, ${F.gdate}`, noBold: true, subtitle: t('What each person received, and what it cost', 'Ce que chaque personne a reçu, et ce que cela a coûté') });
  A.labels(G.reports, RPT.labels, t('Address labels for cards, three across', "Étiquettes d'adresse pour les cartes, trois par ligne"), table(T.contacts),
    [[`=[${F.first}] & " " & [${F.last}]`, { FontWeight: 'bold', FontSize: 10 }], [F.street], [t(`=[${F.city}] & ", " & [${F.state}] & " " & [${F.postal}]`, `=[${F.postal}] & " " & [${F.city}]`)]], 3, F.last);
  A.chartPage(G.reports, FORM.charts, t('Gifts given by month and what you spent per person', 'Cadeaux offerts par mois et dépenses par personne'), t('Gift charts', 'Graphiques des cadeaux'), t('When you give, and to whom', 'Quand vous offrez, et à qui'), [
    ['chtMonth', { type: 'columnClustered', source: query(Q.month), axis: F.gdate, group: 'month', values: [F.price], title: t('Spent per month', 'Dépensé par mois'), h: 9, series: [A.ser(F.price, t('Spent', 'Dépensé'), A.colors[0])] }],
    ['chtPerson', { type: 'barClustered', source: query(Q.spend), axis: F.name, group: 'none', values: [F.spent], title: t('Top ten by spending', 'Les dix premiers par dépenses'), h: 9, series: [A.ser(F.spent, t('Spent', 'Dépensé'), A.colors[1])], extra: { ChartTop: 10, ChartSort: 'valueDesc' } }]]);

  // --- Dashboard ---
  const open = (n) => A.openForm(n);
  A.dashboard(G.start, { name: FORM.home, description: t('Home of the family contacts', 'Accueil des contacts de la famille'), appTitle: meta.title[lang],
    sub: `="${t('The three next occasions · ', 'Les trois prochaines occasions · ')}" & DCount("${F.cid}","${T.contacts}") & " ${t('contacts', 'contacts')}"`,
    nav: [[t('Overview', 'Accueil'), open(FORM.home)], [t('Contacts', 'Contacts'), open(FORM.cl)], [t('New contact', 'Nouveau contact'), open(FORM.contact)], [t('Occasions', 'Occasions'), open(FORM.ol)], [t('Gifts', 'Cadeaux'), open(FORM.gl)],
      [t('Birthdays', 'Anniversaires'), A.openQuery(Q.bday)], [t('Gifts to buy', 'Cadeaux à acheter'), A.openQuery(Q.toBuy)], [t('Labels', 'Étiquettes'), A.openReport(RPT.labels)], [t('Charts', 'Graphiques'), open(FORM.charts)]],
    kpis: [[t('Birthdays this month', 'Anniversaires du mois'), `=DCount("${F.name}","${Q.bday}")`], [t('Gifts to buy', 'Cadeaux à acheter'), `=DCount("${F.gid}","${T.gifts}","[${F.status}]='${ST.idea}'")`],
      [t('Spent this year', 'Dépensé cette année'), `=Format(DSum("${F.price}","${T.gifts}","[${F.status}]='${ST.given}' And Year([${F.gdate}])=" & Year(Date())),"${t('$#,##0', '#,##0')}")${t('', ' & " €"')}`]],
    list: { source: Q.next, name: F.label, qty: F.left, unit: t('days', 'j'), qtyWidth: 64 },
    buttons: [[t('+ New gift', '+ Nouveau cadeau'), open(FORM.gift)], [t('Birthdays', 'Anniversaires'), A.openQuery(Q.bday)]], close: [t('Close', 'Fermer'), run(act('CloseDatabase'))] });
  return A.result({ allowEmpty: [Q.bday, Q.toBuy, Q.next] });
}
