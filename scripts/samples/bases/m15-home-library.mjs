// M15 Home library (Papier): authors, books, friends and loans. English and French from one structure: t(en, fr).
import { CATEGORIES, cardPng, rng, dayOffset, auto, text, int, date, memo, table, query, run, act, today, DAY } from '../lib.mjs';
import { fk } from '../data/helpers.mjs';
import { app, people } from '../data/batch-m2.mjs';

export const meta = {
  id: 'm15', series: 'template', order: 15, style: 'papier', icon: 'Library',
  category: CATEGORIES.collections,
  title: { en: 'Home library', fr: 'Bibliothèque de la maison' },
  description: { en: 'Catalog your books by ISBN, keep a reading list, and never lose a book again: see who has borrowed what and which loans are overdue.',
    fr: 'Cataloguez vos livres par ISBN, gardez une liste de lecture et ne perdez plus un livre : voyez qui a emprunté quoi et quels prêts sont en retard.' },
  tags: { en: ['books', 'library', 'loans', 'ISBN', 'reading list'], fr: ['livres', 'bibliothèque', 'prêts', 'ISBN', 'liste de lecture'] },
};

const isbn13 = (n) => { const d = '978' + String(100000000 + n * 7919 % 900000000).padStart(9, '0'); let s = 0; for (let i = 0; i < 12; i++) s += Number(d[i]) * (i % 2 ? 3 : 1); return d + ((10 - s % 10) % 10); };

export function build(lang) {
  const A = app(meta, lang), { t, k, h } = A, { fld, combo } = h;
  const T = { auth: t('Authors', 'Auteurs'), book: t('Books', 'Livres'), fr: t('Friends', 'Amis'), loan: t('Loans', 'Prêts') };
  const F = { aid: t('AuthorID', 'AuteurID'), author: t('Author', 'Auteur'), country: t('Country', 'Pays'),
    bid: t('BookID', 'LivreID'), title: t('Title', 'Titre'), isbn: t('ISBN', 'ISBN'), year: t('Year', 'Année'), genre: t('Genre', 'Genre'), pages: t('Pages', 'Pages'), status: t('ReadingStatus', 'Lecture'), rating: t('Rating', 'Note'), shelf: t('Shelf', 'Étagère'), cover: t('Cover', 'Couverture'),
    fid: t('FriendID', 'AmiID'), friend: t('Friend', 'Ami'), phone: t('Phone', 'Téléphone'), email: t('Email', 'Courriel'),
    lid: t('LoanID', 'PretID'), lent: t('LoanDate', 'DatePret'), due: t('DueDate', 'DateRetour'), ret: t('ReturnedOn', 'RenduLe'), over: t('DaysOverdue', 'JoursDeRetard'), label: t('Label', 'Libellé'), n: t('Count', 'Nombre'), month: t('LoanMonth', 'MoisPret') };
  const ST = { to: t('To read', 'À lire'), now: t('Reading', 'En cours'), done: t('Read', 'Lu') };
  const GENRES = [t('Novel', 'Roman'), t('Mystery', 'Policier'), t('Science fiction', 'Science-fiction'), t('History', 'Histoire'), t('Biography', 'Biographie'), t('Cooking', 'Cuisine'), t('Travel', 'Voyage'), t('Comics', 'Bande dessinée'), t('Children', 'Jeunesse'), t('Poetry', 'Poésie')];
  const Q = { books: t('qryBookList', 'qryListeLivres'), loans: t('qryLoanDetail', 'qryDétailPrêts'), over: t('qryOverdueLoans', 'qryPrêtsEnRetard'), top: t('qryThreeLatestOverdue', 'qryTroisRetardsPrincipaux'), onLoan: t('qryBooksOnLoan', 'qryLivresPrêtés'), read: t('qryReadingList', 'qryListeDeLecture'),
    byGenre: t('qryBooksByGenre', 'qryLivresParGenre'), byMonth: t('qryLoansByMonth', 'qryPrêtsParMois'), best: t('qryBestRated', 'qryMieuxNotés') };
  const G = { start: t('Start', 'Accueil'), entry: t('Data entry', 'Saisie'), lists: t('Lists', 'Listes'), reports: t('Reports and charts', 'États et graphiques'), q: t('Queries', 'Requêtes'), data: t('Data', 'Données'), tools: t('Tools', 'Outils') };
  A.order(G.start, G.entry, G.lists, G.reports, G.q, G.data, G.tools, A.hidden);
  const FORM = { book: t('frmBook', 'frmLivre'), loan: t('frmLoan', 'frmPrêt'), fr: t('frmFriend', 'frmAmi'), auth: t('frmAuthor', 'frmAuteur'), bl: t('lstBooks', 'lstLivres'), ll: t('lstLoans', 'lstPrêts'), rl: t('lstReadingList', 'lstListeDeLecture'),
    charts: t('frmLibraryCharts', 'frmGraphiquesBibliothèque'), subL: t('sfrmBookLoans', 'sfrmPrêtsLivre'), subF: t('sfrmFriendLoans', 'sfrmPrêtsAmi'), subA: t('sfrmAuthorBooks', 'sfrmLivresAuteur'), home: t('frmLibraryHome', 'frmAccueilBibliothèque') };
  const RPT = { cat: t('rptCatalogByGenre', 'rptCatalogueParGenre'), loans: t('rptLoansByFriend', 'rptPrêtsParAmi'), over: t('rptOverdueLoans', 'rptPrêtsEnRetard') };
  const MCR = t('mcrReturnBook', 'mcrRendreLivre');

  // --- Data ---
  const r = rng(1501), td = today();
  const NA = 60, authors = people(r, lang, NA).map((p) => ({ [F.author]: `${p.first} ${p.last}`, [F.country]: lang === 'fr' ? r.pick(['France', 'Belgique', 'Suisse', 'Canada', 'Italie']) : r.pick(['United States', 'United Kingdom', 'Canada', 'Ireland', 'Australia']) }));
  const adjM = ['silencieux', 'dernier', 'lointain', 'oublié', 'tranquille', 'blanc', 'perdu', 'ancien', 'rouge', 'mince', 'étroit', 'sauvage', 'pâle', 'profond', 'ardent', 'fragile'], adjF = ['silencieuse', 'dernière', 'lointaine', 'oubliée', 'tranquille', 'blanche', 'perdue', 'ancienne', 'rouge', 'mince', 'étroite', 'sauvage', 'pâle', 'profonde', 'ardente', 'fragile'];
  const nounM = ['Verger', 'Voyage', 'Phare', 'Chemin', 'Pont', 'Hiver', 'Rivage', 'Message'], nounF = ['Maison', 'Lettre', 'Saison', 'Clé', 'Vallée', 'Horloge', 'Île', 'Promesse'];
  const adjE = ['Silent', 'Last', 'Distant', 'Forgotten', 'Quiet', 'White', 'Lost', 'Old', 'Red', 'Thin', 'Narrow', 'Wild', 'Pale', 'Deep', 'Burning', 'Fragile'], nounE = ['Orchard', 'Journey', 'Lighthouse', 'Road', 'Bridge', 'Winter', 'Shore', 'Message', 'House', 'Letter', 'Season', 'Key', 'Valley', 'Clock', 'Island', 'Promise'];
  const seen = new Set(), books = [], order = r.shuffle([...Array(NA).keys()]);   // every author owns at least one book
  while (books.length < 260) {
    const a = r.rnd(adjM.length), nn = r.rnd(16); let base;
    if (lang === 'fr') base = nn < 8 ? `Le ${nounM[nn]} ${adjM[a]}` : `La ${nounF[nn - 8]} ${adjF[a]}`; else base = `The ${adjE[a]} ${nounE[nn]}`;
    if (seen.has(base)) continue; seen.add(base);
    const vols = r.chance(0.2) ? r.between(2, 3) : 0, aid = books.length < NA ? order[books.length] + 1 : r.between(1, NA), genre = r.pick(GENRES), y0 = r.between(1965, 2022);   // a series starts at Vol. 1
    for (let v = 1; v <= Math.max(1, vols); v++) {
      const i = books.length, st = r.chance(0.6) ? ST.done : r.chance(0.5) ? ST.to : ST.now, title = vols ? `${base} (${lang === 'fr' ? 'tome' : 'Vol.'} ${v})` : base;
      books.push({ [F.title]: title, [F.aid]: aid, [F.isbn]: isbn13(i + 11), [F.year]: Math.min(2025, y0 + (v - 1) * r.between(1, 3)), [F.genre]: genre, [F.pages]: r.between(90, 720), [F.status]: st, [F.rating]: st === ST.done ? r.between(2, 5) : null, [F.shelf]: `${'ABCDEF'[i % 6]}${1 + (i % 5)}` });
    }
  }
  const frs = people(r, lang, 18).map((p) => ({ [F.friend]: `${p.first} ${p.last}`, [F.phone]: p.phone, [F.email]: p.email }));
  // loans in natural order: a book is lent again only after it came back, and never while it is out
  const loans = [], freeAt = new Map(), out = new Set();
  for (let n = 0; n < 3000 && loans.length < 160; n++) {
    const b = r.between(1, books.length); if (out.has(b)) continue;
    const lent = Math.max(freeAt.get(b) ?? -900, r.chance(0.3) ? -60 : -900) + r.between(3, 120), len = r.between(7, 50);
    if (lent > -1) continue;
    const back = lent + len, open = back > 0;
    if (open) out.add(b); else freeAt.set(b, back);
    loans.push({ [F.bid]: b, [F.fid]: r.between(1, 18), [F.lent]: dayOffset(lent), [F.due]: dayOffset(lent + 28), [F.ret]: open ? null : dayOffset(back) });
  }
  const covers = books.map((b, i) => ({ table: T.book, keyField: F.bid, key: i + 1, field: F.cover, files: [{ name: `cover-${i + 1}.png`, bytes: cardPng({ text: b[F.title].replace(/^(The|Le|La) /, '').split(' ').slice(0, 2).map((w) => w[0]).join(''), size: 96, bg: A.colors[GENRES.indexOf(b[F.genre]) % 4], fg: '#ffffff' }) }] }));

  A.table(G.data, T.auth, t('Authors of the books.', 'Auteurs des livres.'), [auto(F.aid), text(F.author, 60, { required: true, indexed: 'yesNoDuplicates' }), text(F.country, 30)], authors);
  A.table(G.data, T.book, t('The catalog: one row per book on the shelves.', 'Le catalogue : une ligne par livre sur les étagères.'), [auto(F.bid), text(F.title, 100, { required: true, indexed: 'yesDuplicates' }), fk(F.aid), text(F.isbn, 13, { indexed: 'yesNoDuplicates', validationRule: 'Like "#############"', validationText: t('An ISBN-13 has 13 digits.', 'Un ISBN-13 comporte 13 chiffres.') }), int(F.year), text(F.genre, 30, { indexed: 'yesDuplicates' }), int(F.pages), text(F.status, 12, { indexed: 'yesDuplicates' }), int(F.rating, { validationRule: 'Between 1 And 5', validationText: t('The rating goes from 1 to 5.', 'La note va de 1 à 5.') }), text(F.shelf, 6), { name: F.cover, type: 'attachment' }], books);
  A.table(G.data, T.fr, t('Friends and family who borrow books.', 'Amis et famille qui empruntent des livres.'), [auto(F.fid), text(F.friend, 60, { required: true }), text(F.phone, 20), text(F.email, 80)], frs);
  A.table(G.data, T.loan, t('Loans: a book, a friend, a due date, and the day it came back.', 'Prêts : un livre, un ami, une date de retour et le jour où il est revenu.'), [auto(F.lid), fk(F.bid), fk(F.fid), date(F.lent, { required: true }), date(F.due), date(F.ret)], loans);
  A.rel(T.auth, F.aid, T.book, F.aid, 'AuthorsBooks'); A.rel(T.book, F.bid, T.loan, F.bid, 'BooksLoans', { cascadeDelete: true }); A.rel(T.fr, F.fid, T.loan, F.fid, 'FriendsLoans');

  // --- Queries ---
  A.query(G.q, Q.books, t('Books with their author.', 'Livres avec leur auteur.'), `SELECT [${T.book}].[${F.bid}], [${T.book}].[${F.title}], [${T.auth}].[${F.author}], [${T.book}].[${F.isbn}], [${T.book}].[${F.year}], [${T.book}].[${F.genre}], [${T.book}].[${F.pages}], [${T.book}].[${F.status}], [${T.book}].[${F.rating}], [${T.book}].[${F.shelf}] FROM [${T.auth}] INNER JOIN [${T.book}] ON [${T.auth}].[${F.aid}] = [${T.book}].[${F.aid}]`);
  A.query(G.q, Q.loans, t('Loans with book, friend and days overdue.', 'Prêts avec le livre, l\'ami et les jours de retard.'), `SELECT [${T.loan}].[${F.lid}], [${T.book}].[${F.bid}], [${T.book}].[${F.title}], [${T.fr}].[${F.fid}], [${T.fr}].[${F.friend}], [${T.loan}].[${F.lent}], [${T.loan}].[${F.due}], [${T.loan}].[${F.ret}], IIf(IsNull([${T.loan}].[${F.ret}]) And [${T.loan}].[${F.due}] < Date(), DateDiff("d", [${T.loan}].[${F.due}], Date()), 0) AS [${F.over}] FROM [${T.fr}] INNER JOIN ([${T.book}] INNER JOIN [${T.loan}] ON [${T.book}].[${F.bid}] = [${T.loan}].[${F.bid}]) ON [${T.fr}].[${F.fid}] = [${T.loan}].[${F.fid}]`);
  A.query(G.q, Q.over, t('Overdue loans, the longest overdue first.', 'Prêts en retard, du plus en retard au moins en retard.'), `SELECT [${F.title}], [${F.friend}], [${F.lent}], [${F.due}], [${F.over}] FROM [${Q.loans}] WHERE [${F.over}] > 0 ORDER BY [${F.over}] DESC`);
  A.query(G.q, Q.top, t('The three loans most overdue.', 'Les trois prêts les plus en retard.'), `SELECT TOP 3 [${F.title}] & " · " & [${F.friend}] AS [${F.label}], [${F.over}] FROM [${Q.over}] ORDER BY [${F.over}] DESC`);
  A.query(G.q, Q.onLoan, t('Books that are out right now.', 'Livres actuellement prêtés.'), `SELECT [${F.title}], [${F.friend}], [${F.lent}], [${F.due}] FROM [${Q.loans}] WHERE [${F.ret}] IS NULL ORDER BY [${F.due}]`);
  A.query(G.q, Q.read, t('The reading list: books still to read.', 'La liste de lecture : les livres encore à lire.'), `SELECT [${F.title}], [${F.author}], [${F.genre}], [${F.pages}] FROM [${Q.books}] WHERE [${F.status}] = '${ST.to}' ORDER BY [${F.author}], [${F.title}]`);
  A.query(G.q, Q.byGenre, t('Number of books per genre.', 'Nombre de livres par genre.'), `SELECT [${F.genre}], Count(*) AS [${F.n}] FROM [${T.book}] GROUP BY [${F.genre}] ORDER BY Count(*) DESC`);
  A.query(G.q, Q.byMonth, t('Loans per month, for the chart.', 'Prêts par mois, pour le graphique.'), `SELECT [${F.lent}], [${F.lid}] FROM [${T.loan}] WHERE [${F.lent}] >= DateAdd("m", -12, Date())`);
  A.query(G.q, Q.best, t('Books rated 5 out of 5.', 'Livres notés 5 sur 5.'), `SELECT [${F.title}], [${F.author}], [${F.genre}] FROM [${Q.books}] WHERE [${F.rating}] = 5 ORDER BY [${F.author}]`);
  A.macro(G.tools, MCR, t('Stamps today as the return date of the loan on screen and saves it.', 'Inscrit aujourd\'hui comme date de retour du prêt à l\'écran et l\'enregistre.'), [act('SetValue', { Item: `[Forms]![${FORM.loan}]![txt${F.ret}]`, Expression: 'Date()' }), act('SaveRecord')]);

  // --- Forms ---
  A.subForm(A.hidden, FORM.subL, t('Loans of a book (subform).', 'Prêts d\'un livre (sous-formulaire).'), table(T.loan), [[t('Lent', 'Prêté'), F.lent, 2.8, { Format: 'shortDate' }], [t('Due', 'Retour'), F.due, 2.8, { Format: 'shortDate' }], [t('Returned', 'Rendu'), F.ret, 2.8, { Format: 'shortDate' }]]);
  A.subForm(A.hidden, FORM.subF, t('Loans of a friend (subform).', 'Prêts d\'un ami (sous-formulaire).'), query(Q.loans), [[t('Book', 'Livre'), F.title, 7], [t('Lent', 'Prêté'), F.lent, 2.8, { Format: 'shortDate' }], [t('Returned', 'Rendu'), F.ret, 2.8, { Format: 'shortDate' }], [t('Overdue (d)', 'Retard (j)'), F.over, 2.6, { ...A.right, FormatConditions: A.fc({ op: 'expression', a: `[${F.over}] > 0`, fore: A.red, bold: true }) }]]);
  A.subForm(A.hidden, FORM.subA, t('Books of an author (subform).', 'Livres d\'un auteur (sous-formulaire).'), table(T.book), [[t('Title', 'Titre'), F.title, 8], [t('Year', 'Année'), F.year, 2, A.right], [t('Genre', 'Genre'), F.genre, 3.6], [t('Status', 'Lecture'), F.status, 2.6]]);
  A.card(G.entry, FORM.book, t('One book with its loans', 'Un livre avec ses prêts'), table(T.book), t('Book', 'Livre'), t('Catalog entry, reading status and loan history', 'Fiche du catalogue, lecture et historique des prêts'),
    [fld(F.title, t('Title', 'Titre'), 11), combo(F.aid, t('Author', 'Auteur'), 7, `SELECT [${F.aid}], [${F.author}] FROM [${T.auth}] ORDER BY [${F.author}]`, '0;4800'), fld(F.isbn, t('ISBN (13 digits)', 'ISBN (13 chiffres)'), 5), fld(F.year, t('Year', 'Année'), 2.6), fld(F.pages, t('Pages', 'Pages'), 2.6), fld(F.genre, t('Genre', 'Genre'), 4.4, { kind: 'comboBox', props: { RowSourceType: 'valueList', RowSource: GENRES.join(';'), ColumnCount: 1 } }),
      fld(F.status, t('Reading', 'Lecture'), 3.6, { kind: 'comboBox', props: { RowSourceType: 'valueList', RowSource: Object.values(ST).join(';'), ColumnCount: 1 } }), fld(F.rating, t('Rating', 'Note'), 2.4), fld(F.shelf, t('Shelf', 'Étagère'), 2.6)],
    (y) => ({ height: 5.2, controls: [h.kick('lblL', y + 0.2, t('LOANS', 'PRÊTS')), h.sub('subL', 1.2, y + 0.9, 9.6, 3.6, FORM.subL, F.bid), k.kicker('lblC', 11.2, y + 0.2, 7, t('COVER', 'COUVERTURE')), k.field(F.cover, 11.2, y + 0.9, 5, { kind: 'attachment', height: 3.6, props: { BackColor: '#ffffff' } }, '')] }));
  A.card(G.entry, FORM.loan, t('One loan', 'Un prêt'), table(T.loan), t('Loan', 'Prêt'), t('Lend a book, or note that it came back', 'Prêtez un livre, ou notez qu\'il est revenu'),
    [combo(F.bid, t('Book', 'Livre'), 11, `SELECT [${F.bid}], [${F.title}] FROM [${T.book}] ORDER BY [${F.title}]`, '0;7200'), combo(F.fid, t('Friend', 'Ami'), 7, `SELECT [${F.fid}], [${F.friend}] FROM [${T.fr}] ORDER BY [${F.friend}]`, '0;4800'), fld(F.lent, t('Lent on', 'Prêté le'), 4.2, { props: A.date }), fld(F.due, t('Due on', 'À rendre le'), 4.2, { props: A.date }), fld(F.ret, t('Returned on', 'Rendu le'), 4.2, { props: A.date }),
      h.raw(5, 1.3, (x, y) => k.button('btnReturn', x, y + 0.6, 5, t('Returned today', 'Rendu aujourd\'hui'), run(act('RunMacro', { MacroName: MCR })), { secondary: true }))]);
  A.card(G.entry, FORM.fr, t('One friend with the books borrowed', 'Un ami avec les livres empruntés'), table(T.fr), t('Friend', 'Ami'), t('Who borrowed what', 'Qui a emprunté quoi'),
    [fld(F.friend, t('Name', 'Nom'), 8), fld(F.phone, t('Phone', 'Téléphone'), 5), fld(F.email, t('Email', 'Courriel'), 8)], A.withSub(t('LOANS', 'PRÊTS'), FORM.subF, F.fid, 5));
  A.card(G.entry, FORM.auth, t('One author with their books', 'Un auteur avec ses livres'), table(T.auth), t('Author', 'Auteur'), t('Everything you own by one author', 'Tout ce que vous possédez d\'un auteur'),
    [fld(F.author, t('Name', 'Nom'), 8), fld(F.country, t('Country', 'Pays'), 6)], A.withSub(t('BOOKS', 'LIVRES'), FORM.subA, F.aid, 5));
  A.list(G.lists, FORM.bl, t('The catalog', 'Le catalogue'), query(Q.books), t('Books', 'Livres'), t('Everything on the shelves', 'Tout ce qui est sur les étagères'),
    [[t('Title', 'Titre'), F.title, 6.4, { FontWeight: 'bold' }], [t('Author', 'Auteur'), F.author, 4.4], [t('Genre', 'Genre'), F.genre, 3], [t('Year', 'Année'), F.year, 1.8, A.right], [t('Status', 'Lecture'), F.status, 2.4], [t('Shelf', 'Étagère'), F.shelf, 1.8], [t('ISBN', 'ISBN'), F.isbn, 3.4]], { props: { OrderBy: F.title } });
  A.list(G.lists, FORM.ll, t('Loans, overdue first', 'Prêts, les retards d\'abord'), query(Q.loans), t('Loans', 'Prêts'), t('Overdue loans in bold red', 'Les prêts en retard en rouge gras'),
    [[t('Book', 'Livre'), F.title, 6.4, { FontWeight: 'bold' }], [t('Friend', 'Ami'), F.friend, 4.4], [t('Lent', 'Prêté'), F.lent, 2.8, { Format: 'shortDate' }], [t('Due', 'Retour'), F.due, 2.8, { Format: 'shortDate' }], [t('Returned', 'Rendu'), F.ret, 2.8, { Format: 'shortDate' }], [t('Overdue (d)', 'Retard (j)'), F.over, 2.6, { ...A.right, FormatConditions: A.fc({ op: 'expression', a: `[${F.over}] > 0`, fore: A.red, bold: true }) }]], { props: { OrderBy: `${F.over} DESC, ${F.lent} DESC` } });
  A.list(G.lists, FORM.rl, t('Reading list', 'Liste de lecture'), query(Q.read), t('Reading list', 'Liste de lecture'), t('Books waiting for you', 'Les livres qui vous attendent'),
    [[t('Title', 'Titre'), F.title, 7, { FontWeight: 'bold' }], [t('Author', 'Auteur'), F.author, 5], [t('Genre', 'Genre'), F.genre, 3.4], [t('Pages', 'Pages'), F.pages, 2, A.right]], {});

  // --- Reports and charts ---
  A.reportAdd(G.reports, RPT.cat, t('Catalog grouped by genre', 'Catalogue regroupé par genre'), query(Q.books), t('Catalog by genre', 'Catalogue par genre'),
    [[t('Title', 'Titre'), F.title, 6.6], [t('Author', 'Auteur'), F.author, 4.6], [t('Year', 'Année'), F.year, 1.6, A.right], [t('Pages', 'Pages'), F.pages, 1.8, A.right], [t('Shelf', 'Étagère'), F.shelf, 2.2]],
    { group: F.genre, orderBy: `${F.genre}, ${F.title}`, subtitle: t('Every book, shelf by shelf', 'Chaque livre, étagère par étagère') });
  A.reportAdd(G.reports, RPT.loans, t('Loans grouped by friend', 'Prêts regroupés par ami'), query(Q.loans), t('Loans by friend', 'Prêts par ami'),
    [[t('Book', 'Livre'), F.title, 7], [t('Lent', 'Prêté'), F.lent, 3, { Format: 'shortDate' }], [t('Returned', 'Rendu'), F.ret, 3, { Format: 'shortDate' }], [t('Overdue (d)', 'Retard (j)'), F.over, 2.8, A.right]],
    { group: F.friend, sum: [3], orderBy: `${F.friend}, ${F.lent}`, noBold: true, grand: t('Days overdue', 'Jours de retard'), subtitle: t('Who borrowed what, with the days overdue', 'Qui a emprunté quoi, avec les jours de retard') });
  A.reportAdd(G.reports, RPT.over, t('Overdue loans to chase', 'Prêts en retard à relancer'), query(Q.over), t('Overdue loans', 'Prêts en retard'),
    [[t('Book', 'Livre'), F.title, 6.4], [t('Friend', 'Ami'), F.friend, 4.3], [t('Lent', 'Prêté'), F.lent, 2.6, { Format: 'shortDate' }], [t('Due', 'Retour'), F.due, 2.6, { Format: 'shortDate' }], [t('Days', 'Jours'), F.over, 1.8, A.right]], { orderBy: `${F.over} DESC`, subtitle: t('Time to send a message', 'Il est temps d\'envoyer un message') });
  A.chartPage(G.reports, FORM.charts, t('Books per genre and loans per month', 'Livres par genre et prêts par mois'), t('Library charts', 'Graphiques de la bibliothèque'), t('What you own and how it travels', 'Ce que vous possédez et comment cela circule'), [
    ['chtGenre', { type: 'pie', source: query(Q.byGenre), axis: F.genre, group: 'none', values: [F.n], title: t('Books per genre', 'Livres par genre'), h: 9 }],
    ['chtLoans', { type: 'columnClustered', source: query(Q.byMonth), axis: F.lent, group: 'month', values: [F.lid], agg: 'count', title: t('Loans per month', 'Prêts par mois'), h: 9, series: [A.ser(F.lid, t('Loans', 'Prêts'), A.colors[1])] }]]);

  // --- Dashboard ---
  const open = (n) => A.openForm(n), rep = A.openReport;
  A.dashboard(G.start, { name: FORM.home, description: t('Home of the library', 'Accueil de la bibliothèque'), appTitle: meta.title[lang],
    sub: `=DCount("${F.bid}","${T.book}") & " ${t('books · the most overdue loans', 'livres · les prêts les plus en retard')}"`,
    nav: [[t('Overview', 'Accueil'), open(FORM.home)], [t('Books', 'Livres'), open(FORM.bl)], [t('New book', 'Nouveau livre'), open(FORM.book)], [t('Lend a book', 'Prêter un livre'), open(FORM.loan)], [t('Loans', 'Prêts'), open(FORM.ll)], [t('Friends', 'Amis'), open(FORM.fr)],
      [t('Reading list', 'Liste de lecture'), open(FORM.rl)], [t('Overdue loans', 'Prêts en retard'), rep(RPT.over)], [t('Charts', 'Graphiques'), open(FORM.charts)]],
    kpis: [[t('Books', 'Livres'), `=DCount("${F.bid}","${T.book}")`], [t('On loan', 'Prêtés'), `=DCount("${F.lid}","${T.loan}","[${F.ret}] Is Null")`], [t('Overdue', 'En retard'), `=DCount("${F.title}","${Q.over}")`]],
    list: { source: Q.top, name: F.label, qty: F.over, unit: t('days', 'j'), qtyWidth: 64 },
    buttons: [[t('+ Lend a book', '+ Prêter un livre'), open(FORM.loan)], [t('Reading list', 'Liste de lecture'), open(FORM.rl)]], close: [t('Close', 'Fermer'), run(act('CloseDatabase'))] });
  return A.result({ allowEmpty: [Q.over, Q.top, Q.onLoan], attachments: covers });
}
