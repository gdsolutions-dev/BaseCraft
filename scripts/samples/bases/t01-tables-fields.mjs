// T01 "Tables and field types" (theme: a book club). English and French from one structure: t(en, fr) picks the text.
import { rng, dayOffset, kit, STYLES, auto, text, long, int, money, date, yes, memo, run, act, table } from '../lib.mjs';
import { tutorial } from '../tutorial.mjs';
import { commonTexts, lessonNames } from '../data/tutorial-texts.mjs';
import { solName, ex, lk, fk } from '../data/helpers.mjs';

export const meta = {
  id: 't01', series: 'tutorial', order: 1, style: 'studio', icon: 'Table2',
  category: { en: 'Tutorials', fr: 'Tutoriels' },
  title: { en: 'Tables and field types', fr: 'Tables et types de champs' },
  description: { en: 'Eight short lessons on every field type, defaults, required values, validation rules, input masks, indexes, keys and lookups, with a book club as the example.',
    fr: 'Huit courtes leçons sur chaque type de champ, les valeurs par défaut et obligatoires, les règles de validation, les masques de saisie, les index, les clés et les listes de choix, avec un club de lecture en exemple.' },
  tags: { en: ['tutorial', 'tables', 'field types', 'validation', 'lookup', 'beginner'], fr: ['tutoriel', 'tables', 'types de champs', 'validation', 'liste de choix', 'débutant'] },
};

export function build(lang) {
  const t = (en, fr) => (lang === 'fr' ? fr : en);
  const k = kit(STYLES[meta.style]);
  const r = rng(1001);

  // --- Names ---
  const T = { genres: 'Genres', books: t('Books', 'Livres'), members: t('Members', 'Membres'), meetings: t('Meetings', 'Réunions'), loans: t('Loans', 'Prêts'), ratings: t('Ratings', 'Avis'),
    venues: t('Venues', 'Lieux'), attendance: t('Attendance', 'Présences') };
  const sol = solName(t);
  const F = { genreId: 'GenreID', genre: 'Genre', bookId: t('BookID', 'LivreID'), title: t('Title', 'Titre'), author: t('Author', 'Auteur'), pages: 'Pages', price: t('Price', 'Prix'), isbn: 'ISBN',
    language: t('Language', 'Langue'), cover: t('Cover', 'Couverture'), published: t('Published', 'Parution'),
    memberId: t('MemberID', 'MembreID'), first: t('FirstName', 'Prénom'), last: t('LastName', 'Nom'), email: t('Email', 'Courriel'), phone: t('Phone', 'Téléphone'), joined: t('JoinDate', 'Adhésion'),
    active: t('Active', 'Actif'), favGenre: t('FavoriteGenre', 'GenreFavori'), website: t('Website', 'SiteWeb'), notes: 'Notes', photo: 'Photo',
    meetingId: t('MeetingID', 'RéunionID'), meetingDate: t('MeetingDate', 'DateRéunion'), hostId: t('HostID', 'HôteID'), held: t('Held', 'RéunionTenue'), summary: t('Summary', 'Résumé'), venueId: t('VenueID', 'LieuID'),
    loanId: t('LoanID', 'PrêtID'), loanDate: t('LoanDate', 'DatePrêt'), due: t('DueDate', 'Échéance'), returned: t('Returned', 'Rendu'),
    ratingId: t('RatingID', 'AvisID'), stars: t('Stars', 'Étoiles'), comment: t('Comment', 'Commentaire'),
    venueName: t('VenueName', 'NomLieu'), postal: t('PostalCode', 'CodePostal'), venuePhone: t('VenuePhone', 'TéléphoneLieu'), code: 'Code', present: t('Present', 'Présent') };
  const N = lessonNames(t);
  const FORM = { books: t('frmBooks', 'frmLivres'), meetings: t('frmMeetings', 'frmRéunions'), members: t('frmMembers', 'frmMembres') };
  const QRY = t('qryBooksByGenre', 'qryLivresParGenre');

  // --- Data ---
  const genres = [t('Novel', 'Roman'), t('Mystery', 'Policier'), t('Science fiction', 'Science-fiction'), t('Fantasy', 'Fantasy'), t('History', 'Histoire'), t('Biography', 'Biographie'), t('Poetry', 'Poésie'), t('Cooking', 'Cuisine')];
  const langs = [t('English', 'Anglais'), t('French', 'Français'), t('Spanish', 'Espagnol')];
  // [title en, title fr, author, genre, pages, price, language, year]
  const books = [
    ['The Lantern Keeper', 'La gardienne du phare', 'Mara Ellison', 0, 312, 14.9, 0, 2019], ['Salt and Starlight', 'Sel et clarté des étoiles', 'Odile Marchetti', 0, 268, 12.5, 1, 2021],
    ['A Quiet Orchard', 'Un verger tranquille', 'Tomas Wren', 0, 344, 15.0, 0, 2017], ['The Clockmaker\'s Debt', 'La dette de l\'horloger', 'Ines Calderon', 1, 401, 16.9, 2, 2022],
    ['Fog over Pier Nine', 'Brume sur le quai neuf', 'Hugo Sandberg', 1, 288, 13.5, 0, 2020], ['The Missing Cellist', 'Le violoncelliste disparu', 'Lena Voss', 1, 322, 14.2, 1, 2018],
    ['Orbit of Small Things', 'L\'orbite des petites choses', 'Kenji Aldous', 2, 456, 17.5, 0, 2023], ['The Last Greenhouse', 'La dernière serre', 'Naomi Brandt', 2, 379, 15.9, 0, 2021],
    ['Signals from Kepler Row', 'Signaux de la rue Kepler', 'Yann Delorme', 2, 298, 13.9, 1, 2016], ['The Ember Crown', 'La couronne de braise', 'Isolde Farrow', 3, 512, 18.9, 0, 2022],
    ['Wolves of the Paper Sea', 'Les loups de la mer de papier', 'Dario Quint', 3, 436, 16.5, 2, 2019], ['A Door in the Hedge', 'Une porte dans la haie', 'Elin Hartwell', 3, 355, 14.5, 0, 2020],
    ['Bridges of the Old Quarter', 'Les ponts du vieux quartier', 'Paolo Verhoeven', 4, 390, 21.0, 1, 2015], ['The Salt Road', 'La route du sel', 'Margit Olsen', 4, 462, 22.5, 0, 2018],
    ['Harvests and Hunger', 'Moissons et famines', 'Adel Rousseau', 4, 340, 19.9, 1, 2021], ['A Life in Ink', 'Une vie d\'encre', 'Greta Lindahl', 5, 410, 19.0, 0, 2017],
    ['The Cartographer\'s Daughter', 'La fille du cartographe', 'Bruno Eastwick', 5, 372, 18.4, 0, 2020], ['Letters from a Lighthouse', 'Lettres d\'un phare', 'Camille Ferrand', 5, 244, 12.9, 1, 2014],
    ['Small Hours, Open Window', 'Petites heures, fenêtre ouverte', 'Noor Halvorsen', 6, 96, 9.9, 0, 2022], ['Rain on the Tin Roof', 'Pluie sur le toit de tôle', 'Teodor Brisk', 6, 88, 9.5, 2, 2019],
    ['The Patient Oven', 'Le four patient', 'Marta Ilves', 7, 224, 24.9, 0, 2021], ['Soups for Slow Evenings', 'Soupes des soirs lents', 'Luc Armand', 7, 192, 21.5, 1, 2018],
    ['Bread, Salt, Time', 'Pain, sel, temps', 'Anja Kessler', 7, 208, 23.0, 0, 2020], ['The Weight of Rivers', 'Le poids des fleuves', 'Selma Okoro', 0, 298, 13.9, 0, 2023],
  ];
  const people = [['Alice', 'Marlowe'], ['Bastien', 'Girard'], ['Chloe', 'Whitaker'], ['Dmitri', 'Novak'], ['Elsa', 'Berglund'], ['Farid', 'Haddad'], ['Grace', 'Okonkwo'], ['Hector', 'Valdez'],
    ['Iris', 'Lemaire'], ['Jonas', 'Petrov'], ['Katia', 'Moreau'], ['Leo', 'Fontaine'], ['Mina', 'Takeda'], ['Noel', 'Brennan']];
  const venues = [[t('Maple Street Library', 'Bibliothèque du Tilleul'), '10110'], [t('The Corner Tea Room', 'Le salon de thé du coin'), '10120'], [t('Harbor Community Hall', 'Salle des fêtes du Port'), '10130'], [t('Anna\'s Living Room', 'Le salon d\'Anna'), '10110']];
  const comments = [t('Could not put it down.', 'Impossible de le lâcher.'), t('Slow start, wonderful ending.', 'Début lent, fin magnifique.'), t('Not for me, but well written.', 'Pas pour moi, mais bien écrit.'),
    t('Lovely characters.', 'Personnages attachants.'), t('A bit long.', 'Un peu long.'), t('Will read again.', 'À relire.'), null, null];
  const summaries = [t('Lively discussion about the ending.', 'Discussion animée sur la fin.'), t('Everyone loved the first chapter.', 'Tout le monde a aimé le premier chapitre.'),
    t('Split opinions; tea and cake helped.', 'Avis partagés ; le thé et le gâteau ont aidé.'), t('We agreed to read something shorter next time.', 'On a décidé de lire plus court la prochaine fois.')];

  // --- Tables (one lesson each: see the lessons below) ---
  const genreLookup = lk(`SELECT GenreID, Genre FROM Genres ORDER BY Genre`, [0, 2800]);
  const bookLookup = lk(`SELECT ${F.bookId}, ${F.title} FROM ${T.books} ORDER BY ${F.title}`, [0, 4200]);
  const memberLookup = lk(`SELECT ${F.memberId}, ${F.first} & " " & ${F.last} FROM ${T.members} ORDER BY ${F.last}`, [0, 3400]);
  const optional = { required: undefined };   // fk() is required by default
  const ops = [
    { op: 'table.create', name: T.genres, description: t('Book categories (lookup list).', 'Catégories de livres (liste de choix).'), fields: [auto(F.genreId), text(F.genre, 40, { required: true, indexed: 'yesNoDuplicates' })] },
    { op: 'table.create', name: T.books, description: t('The club\'s books: text, numbers, currency, dates, a lookup and an attachment.', 'Les livres du club : texte, nombres, monétaire, dates, une liste de choix et une pièce jointe.'),
      indexes: [{ name: t('AuthorTitle', 'AuteurTitre'), fields: [F.author, F.title] }],
      fields: [auto(F.bookId), text(F.title, 120, { required: true }), text(F.author, 80), fk(F.genreId, { ...optional, lookup: genreLookup, caption: 'Genre' }),
        int(F.pages, { validationRule: 'Between 1 And 3000', validationText: t('A book has between 1 and 3000 pages.', 'Un livre a entre 1 et 3000 pages.') }),
        money(F.price),
        text(F.isbn, 17, { indexed: 'yesNoDuplicates' }), text(F.language, 20),
        date(F.published), { name: F.cover, type: 'attachment' }] },
    { op: 'table.create', name: T.members, description: t('The club members: required values, defaults, a mask, a hyperlink and a photo.', 'Les membres du club : valeurs obligatoires, par défaut, un masque, un lien hypertexte et une photo.'),
      fields: [auto(F.memberId), text(F.first, 40, { required: true }), text(F.last, 40, { required: true }), text(F.email, 80, { indexed: 'yesDuplicates' }),
        text(F.phone, 20, { inputMask: t('(000) 000-0000;;_', '00 00 00 00 00;;_') }), date(F.joined, { defaultValue: 'Date()', required: true }), yes(F.active, { defaultValue: 'True' }),
        text(F.favGenre, 40, { lookup: { kind: 'values', values: genres, limitToList: false } }), { name: F.website, type: 'hyperlink' }, memo(F.notes), { name: F.photo, type: 'attachment' }] },
    { op: 'table.create', name: T.venues, description: t('Meeting places: input masks.', 'Lieux de réunion : masques de saisie.'), fields: [auto(F.venueId), text(F.venueName, 60, { required: true }),
      text(F.postal, 5, { inputMask: '00000;0;_' }), text(F.venuePhone, 20, { inputMask: t('(000) 000-0000;;_', '00 00 00 00 00;;_') }), text(F.code, 6, { inputMask: '>LL\\-000;0;_', description: t('Two letters, a dash, three digits.', 'Deux lettres, un tiret, trois chiffres.') })] },
    { op: 'table.create', name: T.meetings, description: t('Monthly meetings: dates, yes/no, long text, lookups.', 'Réunions mensuelles : dates, oui/non, texte long, listes de choix.'),
      fields: [auto(F.meetingId), { ...date(F.meetingDate, { defaultValue: 'Date()', required: true }) }, fk(F.bookId, { ...optional, lookup: bookLookup }), fk(F.hostId, { ...optional, lookup: memberLookup }), fk(F.venueId, { ...optional, lookup: lk(`SELECT ${F.venueId}, ${F.venueName} FROM ${T.venues}`, [0, 4000]) }),
        yes(F.held), memo(F.summary)] },
    { op: 'table.create', name: T.loans, description: t('Book loans: defaults, required values and a table validation rule.', 'Prêts de livres : valeurs par défaut, obligatoires et règle de validation de table.'),
      validationRule: `[${F.due}]>=[${F.loanDate}]`, validationText: t('The due date cannot be before the loan date.', 'L\'échéance ne peut pas précéder la date de prêt.'),
      fields: [auto(F.loanId), fk(F.bookId, { ...optional, lookup: bookLookup }), fk(F.memberId, { lookup: memberLookup }), date(F.loanDate, { defaultValue: 'Date()', required: true }), date(F.due), yes(F.returned, { defaultValue: 'False' })] },
    { op: 'table.create', name: T.ratings, description: t('Ratings: a validation rule and its message.', 'Avis : une règle de validation et son message.'),
      fields: [auto(F.ratingId), fk(F.bookId, { lookup: bookLookup }), fk(F.memberId, { lookup: memberLookup }),
        int(F.stars, { required: true, validationRule: 'Between 1 And 5', validationText: t('Give 1 to 5 stars.', 'Donnez de 1 à 5 étoiles.') }), text(F.comment, 120)] },
    { op: 'table.create', name: T.attendance, description: t('Who came to which meeting: a primary key made of two fields.', 'Qui est venu à quelle réunion : une clé primaire de deux champs.'),
      indexes: [{ name: t('ByMember', 'ParMembre'), fields: [F.memberId] }],
      fields: [long(F.meetingId, { primaryKey: true }), long(F.memberId, { primaryKey: true }), yes(F.present, { defaultValue: 'True' })] },
  ];
  // Solutions: the design each exercise asks for.
  const solTable = (i, fields, extra = {}) => ({ op: 'table.create', name: sol(i), description: t(`Solution of lesson ${i}.`, `Solution de la leçon ${i}.`), ...extra, fields: [auto('ID'), ...fields] });
  ops.push(
    solTable(1, [text(F.title, 120, { required: true }), int(F.pages), money(F.price, { format: 'Currency', decimalPlaces: 2 }), text(t('Publisher', 'Éditeur'), 50)]),
    solTable(2, [date(t('NextMeeting', 'ProchaineRéunion'), { defaultValue: 'Date()+30' })]),
    solTable(3, [memo(t('FavoriteQuote', 'CitationPréférée')), { name: t('Blog', 'Blog'), type: 'hyperlink' }]),
    solTable(4, [fk(F.bookId), date(F.due, { defaultValue: 'Date()+21' })]),
    solTable(5, [money(F.price, { validationRule: '<=500', validationText: t('A book never costs more than 500.', 'Un livre ne coûte jamais plus de 500.') })]),
    solTable(6, [text(F.isbn, 17, { inputMask: '000-0-00-000000-0;0;_' })]),
    solTable(7, [text(F.first, 40), text(F.last, 40), text(F.email, 80, { indexed: 'yesNoDuplicates' })], { indexes: [{ name: t('NameIndex', 'IndexNom'), fields: [F.last, F.first] }] }),
    solTable(8, [text(F.language, 20, { lookup: { kind: 'values', values: [langs[0], langs[1], langs[2]], limitToList: true } })]),
  );

  // --- Rows ---
  ops.push({ op: 'rows.insert', table: T.genres, rows: genres.map((g) => ({ [F.genre]: g })) });
  ops.push({ op: 'rows.insert', table: T.members, rows: people.map(([a, b], i) => ({ [F.first]: a, [F.last]: b, [F.email]: `${a.toLowerCase()}.${b.toLowerCase()}@example.org`,
    [F.phone]: t(`(555) 010-${String(100 + i * 7).slice(-4).padStart(4, '0')}`, `01 99 00 ${String(10 + i * 3).padStart(2, '0')} ${String(20 + i * 4).padStart(2, '0')}`),
    [F.joined]: dayOffset(-900 + i * 55), [F.active]: i !== 6 && i !== 11, [F.favGenre]: genres[r.rnd(genres.length)], [F.website]: i % 3 === 0 ? `https://example.org/${a.toLowerCase()}` : null,
    [F.notes]: i % 4 === 0 ? t('Brings the cake.', 'Apporte le gâteau.') : null })) });
  ops.push({ op: 'rows.insert', table: T.venues, rows: venues.map(([name, zip], i) => ({ [F.venueName]: name, [F.postal]: zip, [F.venuePhone]: t(`(555) 010-02${10 + i}`, `01 99 00 4${i} 1${i}`), [F.code]: `AB-${100 + i * 11}` })) });
  ops.push({ op: 'rows.insert', table: T.books, rows: books.map((b) => ({ [F.title]: t(b[0], b[1]), [F.author]: b[2], [F.genreId]: b[3] + 1, [F.pages]: b[4], [F.price]: b[5],
    [F.isbn]: `978-${b[3]}-${String(10 + r.rnd(80))}-${String(100000 + r.rnd(899999))}-${r.rnd(10)}`, [F.language]: langs[b[6]], [F.published]: `${b[7]}-${String(1 + r.rnd(12)).padStart(2, '0')}-${String(1 + r.rnd(28)).padStart(2, '0')}` })) });
  const meetingDays = Array.from({ length: 12 }, (_, i) => -300 + i * 30);
  ops.push({ op: 'rows.insert', table: T.meetings, rows: meetingDays.map((d, i) => ({ [F.meetingDate]: dayOffset(d), [F.bookId]: 1 + (i * 2) % books.length, [F.hostId]: 1 + (i * 5) % people.length,
    [F.venueId]: 1 + i % venues.length, [F.held]: d < 0, [F.summary]: d < 0 ? summaries[i % summaries.length] : null })) });
  const loans = [];
  for (let i = 0; i < 28; i++) { const d = -r.between(2, 90); loans.push({ [F.bookId]: 1 + r.rnd(books.length), [F.memberId]: 1 + r.rnd(people.length), [F.loanDate]: dayOffset(d), [F.due]: dayOffset(d + 21), [F.returned]: d < -40 || r.chance(0.3) }); }
  ops.push({ op: 'rows.insert', table: T.loans, rows: loans });
  ops.push({ op: 'rows.insert', table: T.ratings, rows: Array.from({ length: 40 }, () => ({ [F.bookId]: 1 + r.rnd(books.length), [F.memberId]: 1 + r.rnd(people.length), [F.stars]: r.between(2, 5), [F.comment]: r.pick(comments) })) });
  const att = [];
  meetingDays.forEach((d, i) => { if (d < 0) people.forEach((_, m) => { if (r.chance(0.65)) att.push({ [F.meetingId]: i + 1, [F.memberId]: m + 1, [F.present]: true }); }); });
  ops.push({ op: 'rows.insert', table: T.attendance, rows: att });

  ops.push({ op: 'query.create', name: QRY, description: t('Books and average price per genre.', 'Livres et prix moyen par genre.'),
    sql: `SELECT Genres.Genre, Count(${T.books}.${F.bookId}) AS ${t('BookCount', 'NbLivres')}, Avg(${T.books}.${F.price}) AS ${t('AveragePrice', 'PrixMoyen')} FROM Genres INNER JOIN ${T.books} ON Genres.GenreID = ${T.books}.GenreID GROUP BY Genres.Genre ORDER BY Genres.Genre` });

  // --- Forms ---
  const combo = (src, l, tp, w, sql, caption, widths = [0, 4200]) => k.field(src, l, tp, w, { kind: 'comboBox', props: { RowSourceType: 'tableQuery', RowSource: sql, ColumnCount: widths.length,
    ColumnWidths: widths.join(';'), BoundColumn: 1, LimitToList: true } }, caption);
  const forms = [];
  forms.push(k.recordForm(FORM.books, t('Book card', 'Fiche livre'), { source: table(T.books), width: 20, title: t('Books', 'Livres'), sub: t('Text, numbers, currency, a date with its date picker and a lookup', 'Texte, nombres, monétaire, une date avec son calendrier et une liste de choix'),
    height: 6.6, close: t('Close', 'Fermer'), fields: [
      k.field(F.title, 1.2, 0.5, 11.6, {}, t('Title', 'Titre')), k.field(F.isbn, 13.2, 0.5, 5.6, {}, 'ISBN'),
      k.field(F.author, 1.2, 2.3, 8.4, {}, t('Author', 'Auteur')), combo(F.genreId, 10, 2.3, 8.8, genreLookup.table, 'Genre', [0, 3400]),
      k.field(F.pages, 1.2, 4.1, 3.4, { props: { TextAlign: 'right' } }), k.field(F.price, 5.0, 4.1, 3.6, { props: { Format: 'currency', TextAlign: 'right' } }, t('Price', 'Prix')),
      k.field(F.language, 9.0, 4.1, 4.2, {}, t('Language', 'Langue')), k.field(F.published, 13.6, 4.1, 5.2, { props: { Format: 'shortDate', ShowDatePicker: 'forDates' } }, t('Published', 'Parution'))] }));
  forms.push(k.recordForm(FORM.meetings, t('Meeting card', 'Fiche réunion'), { source: table(T.meetings), width: 20, title: t('Meetings', 'Réunions'), sub: t('Date picker, yes/no, long text and lookups', 'Calendrier, oui/non, texte long et listes de choix'),
    height: 9.6, close: t('Close', 'Fermer'), fields: [
      k.field(F.meetingDate, 1.2, 0.5, 5.2, { props: { Format: 'longDate', ShowDatePicker: 'forDates' } }, t('Date', 'Date')), combo(F.bookId, 6.8, 0.5, 12, bookLookup.table, t('Book', 'Livre')),
      combo(F.hostId, 1.2, 2.3, 8.4, memberLookup.table, t('Host', 'Hôte'), [0, 3400]), combo(F.venueId, 10, 2.3, 8.8, `SELECT ${F.venueId}, ${F.venueName} FROM ${T.venues}`, t('Venue', 'Lieu'), [0, 4000]),
      k.check(F.held, 1.2, 4.5, t('Meeting held', 'Réunion tenue')), k.field(F.summary, 1.2, 5.3, 17.6, { height: 3.4}, t('Summary', 'Résumé'))] }));
  forms.push(k.recordForm(FORM.members, t('Member card', 'Fiche membre'), { source: table(T.members), width: 20, title: t('Members', 'Membres'), sub: t('Required values, defaults, a mask, a hyperlink, long text and a photo', 'Valeurs obligatoires, par défaut, un masque, un lien, du texte long et une photo'),
    height: 11, close: t('Close', 'Fermer'), fields: [
      k.field(F.first, 1.2, 0.5, 5.6, {}, t('First name', 'Prénom')), k.field(F.last, 7.2, 0.5, 5.6, {}, t('Last name', 'Nom')), k.check(F.active, 13.6, 1.3, t('Active member', 'Membre actif')),
      k.field(F.email, 1.2, 2.3, 8.4, {}, t('Email', 'Courriel')), k.field(F.phone, 10.0, 2.3, 4.2, {}, t('Phone', 'Téléphone')), k.field(F.joined, 14.6, 2.3, 4.2, { props: { Format: 'shortDate', ShowDatePicker: 'forDates' } }, t('Joined', 'Adhésion')),
      k.field(F.favGenre, 1.2, 4.1, 5.6, { kind: 'comboBox', props: { RowSourceType: 'valueList', RowSource: genres.join(';'), ColumnCount: 1, BoundColumn: 1, LimitToList: false } }, t('Favorite genre', 'Genre favori')),
      k.field(F.website, 7.2, 4.1, 11.6, {}, t('Website', 'Site web')),
      k.field(F.notes, 1.2, 5.9, 10.4, { height: 3.0 }, 'Notes'), k.field(F.photo, 12.2, 5.9, 6.6, { kind: 'attachment', height: 4.2, props: { BackColor: '#ffffff' } }, t('Photo', 'Photo'))] }));

  // --- Lessons ---
  const lessons = [
    { title: t('Text, numbers and currency', 'Texte, nombres et monétaire'), example: ex('form', FORM.books), solution: ex('table', sol(1)),
      explanation: t('Short Text holds up to 255 characters, Number has sizes (Integer, Long Integer, Double...), Currency keeps exact amounts with a currency format. Pick the smallest type that fits: it keeps the data clean and the file small.',
        'Texte court : jusqu\'à 255 caractères. Nombre : plusieurs tailles (Entier, Entier long, Double...). Monétaire : montants exacts avec un format monétaire. Choisissez le plus petit type qui convient : les données restent propres et le fichier léger.'),
      exercise: t('Open the Books table in design view. Add a Short Text field Publisher (50 characters) and show Price with two decimals. Compare with the solution.', 'Ouvrez la table Livres en mode création. Ajoutez un champ Texte court Éditeur (50 caractères) et affichez Prix avec deux décimales. Comparez avec la solution.') },
    { title: t('Dates and yes/no', 'Dates et oui/non'), example: ex('form', FORM.meetings), solution: ex('table', sol(2)),
      explanation: t('A Date/Time field shows a date picker in forms and datasheets. Yes/No is a checkbox. A default of Date() fills in today\'s date for each new record.',
        'Un champ Date/Heure affiche un calendrier dans les formulaires et les feuilles de données. Oui/Non est une case à cocher. La valeur par défaut Date() propose la date du jour pour chaque nouvel enregistrement.'),
      exercise: t('In Meetings, add a Date/Time field NextMeeting whose default value is Date()+30 (thirty days from now).', 'Dans Réunions, ajoutez un champ Date/Heure ProchaineRéunion dont la valeur par défaut est Date()+30 (dans trente jours).') },
    { title: t('Long text, links, attachments', 'Texte long, liens, fichiers'), example: ex('form', FORM.members), solution: ex('table', sol(3)),
      explanation: t('Long Text stores notes of any length. Hyperlink stores a clickable address. Attachment stores files, such as the member\'s photo, inside the database; a picture is an image attachment.',
        'Texte long : des notes de toute longueur. Lien hypertexte : une adresse sur laquelle on clique. Pièce jointe : des fichiers, comme la photo du membre, rangés dans la base ; une image est une pièce jointe de type image.'),
      exercise: t('Add to Members a Long Text field FavoriteQuote and a Hyperlink field Blog. Then drop a photo onto a member card.', 'Ajoutez à Membres un champ Texte long CitationPréférée et un champ Lien hypertexte Blog. Puis déposez une photo sur une fiche membre.') },
    { title: t('Defaults and required values', 'Défauts et champs obligatoires'), example: ex('table', T.loans), solution: ex('table', sol(4)),
      explanation: t('A required field cannot stay empty. A default value is filled in for you: here the loan date is today and the loan is not returned. Defaults save typing and avoid blanks.',
        'Un champ obligatoire ne peut pas rester vide. Une valeur par défaut est remplie pour vous : ici la date de prêt est aujourd\'hui et le livre n\'est pas rendu. Les valeurs par défaut évitent la saisie et les oublis.'),
      exercise: t('In Loans, make the book required and give DueDate the default Date()+21 (three weeks).', 'Dans Prêts, rendez le livre obligatoire et donnez à Échéance la valeur par défaut Date()+21 (trois semaines).') },
    { title: t('Validation rules and messages', 'Validation et messages'), example: ex('table', T.ratings), solution: ex('table', sol(5)),
      explanation: t('A validation rule refuses values that make no sense, and its message tells the user why. Stars must be between 1 and 5. A table rule can compare fields: in Loans, the due date cannot precede the loan date.',
        'Une règle de validation refuse les valeurs absurdes et son message explique pourquoi. Les étoiles vont de 1 à 5. Une règle de table peut comparer des champs : dans Prêts, l\'échéance ne peut pas précéder la date de prêt.'),
      exercise: t('Try to enter 9 stars. Then add a rule to Price: it must not exceed 500, with a message.', 'Essayez de saisir 9 étoiles. Puis ajoutez une règle à Prix : il ne doit pas dépasser 500, avec un message.') },
    { title: t('Input masks', 'Masques de saisie'), example: ex('table', T.venues), solution: ex('table', sol(6)),
      explanation: t('An input mask guides typing: digits only for a postal code, a phone number layout, two letters then three digits for a code. The mask shapes what can be typed; a validation rule checks what is stored.',
        'Un masque de saisie guide la frappe : des chiffres seulement pour un code postal, la forme d\'un numéro de téléphone, deux lettres puis trois chiffres pour un code. Le masque guide la frappe ; la règle de validation contrôle ce qui est enregistré.'),
      exercise: t('Add the mask 000-0-00-000000-0 to the ISBN field of Books.', 'Ajoutez le masque 000-0-00-000000-0 au champ ISBN de Livres.') },
    { title: t('Indexes and primary keys', 'Index et clés primaires'), example: ex('table', T.attendance), solution: ex('table', sol(7)),
      explanation: t('A primary key identifies each row: an AutoNumber, or several fields together as in Attendance (meeting + member). An index speeds up searches; a unique index also refuses duplicates, like the Email of a member.',
        'Une clé primaire identifie chaque ligne : un NuméroAuto, ou plusieurs champs ensemble comme dans Présences (réunion + membre). Un index accélère les recherches ; un index unique refuse en plus les doublons, comme le courriel d\'un membre.'),
      exercise: t('Make Email unique, then create an index on LastName + FirstName in the Indexes dialog.', 'Rendez Courriel unique, puis créez un index sur Nom + Prénom dans la boîte de dialogue Index.') },
    { title: t('Lookups: choosing from a list', 'Listes de choix'), example: ex('table', T.books), solution: ex('table', sol(8)),
      explanation: t('A lookup field offers a list instead of free typing: either fixed values (like the favorite genre of a member) or the rows of another table (Genre shows names, stores the number). Limit To List refuses anything not in the list.',
        'Un champ de liste de choix propose une liste au lieu d\'une saisie libre : soit des valeurs fixes (comme le genre favori d\'un membre), soit les lignes d\'une autre table (Genre montre les noms, stocke le numéro). « Limiter à liste » refuse tout ce qui n\'y est pas.'),
      exercise: t('Turn Language into a value list (English, French, Spanish) limited to the list.', 'Transformez Langue en liste de valeurs (Anglais, Français, Espagnol) limitée à la liste.') },
  ];

  const texts = commonTexts(t, meta.title[lang], t('Book club: every field type, step by step', 'Club de lecture : chaque type de champ, pas à pas'));
  const tut = tutorial(k, N, texts, lessons);
  ops.push(...tut.ops, ...forms, tut.home);

  const nav = [
    [t('Start here', 'Pour commencer'), [`form:${N.form}`, `table:${N.table}`]],
    [t('Examples', 'Exemples'), [`form:${FORM.books}`, `form:${FORM.meetings}`, `form:${FORM.members}`, ...[T.genres, T.books, T.members, T.meetings, T.loans, T.ratings, T.venues, T.attendance].map((x) => `table:${x}`), `query:${QRY}`]],
    [t('Solutions', 'Solutions'), Array.from({ length: 8 }, (_, i) => `table:${sol(i + 1)}`)],
    [t('Behind the scenes', 'Dans les coulisses'), [`query:${N.query}`, `macro:${N.macroExample}`, `macro:${N.macroSolution}`, `module:${N.module}`]],
  ];
  return { title: meta.title[lang], ops, startup: { appTitle: meta.title[lang], startupForm: N.form }, nav };
}
