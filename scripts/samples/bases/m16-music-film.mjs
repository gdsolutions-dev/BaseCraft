// M16 Music and film collection (Brut): formats, artists, albums (many-to-many with artists), tracks, films, wish list. English and French from one structure: t(en, fr).
import { CATEGORIES, rng, dayOffset, auto, text, int, money, date, yes, memo, table, query, run, act, today } from '../lib.mjs';
import { fk, lk } from '../data/helpers.mjs';
import { app, people } from '../data/batch-m2.mjs';
import { listForm } from '../data/subforms.mjs';

export const meta = {
  id: 'm16', series: 'template', order: 16, style: 'brut', icon: 'Music',
  category: CATEGORIES.collections,
  title: { en: 'Music and film collection', fr: 'Collection de musique et de films' },
  description: { en: 'Catalog your albums, tracks and films, link albums to several artists, total the listening time, and keep a wish list of what to buy next.',
    fr: 'Cataloguez vos albums, titres et films, reliez les albums à plusieurs artistes, totalisez les durées d\'écoute et gardez une liste d\'envies de ce qu\'il vous reste à acheter.' },
  tags: { en: ['music', 'albums', 'films', 'wish list', 'collection'], fr: ['musique', 'albums', 'films', 'liste d\'envies', 'collection'] },
};

export function build(lang) {
  const A = app(meta, lang), { t, k, h } = A, { fld, combo } = h;
  const T = { fmt: t('Formats', 'Supports'), art: t('Artists', 'Artistes'), alb: t('Albums', 'Albums'), aa: t('AlbumArtists', 'ArtistesAlbum'), trk: t('Tracks', 'Titres'), film: t('Films', 'Films') };
  const F = { mid: t('FormatID', 'SupportID'), format: t('Format', 'Support'), kind: t('Kind', 'Sorte'),
    rid: t('ArtistID', 'ArtisteID'), artist: t('Artist', 'Artiste'), country: t('Country', 'Pays'),
    aid: t('AlbumID', 'AlbumID'), title: t('Title', 'Titre'), year: t('Year', 'Année'), genre: t('Genre', 'Genre'), status: t('Status', 'Statut'), rating: t('Rating', 'Note'), price: t('Price', 'Prix'), prio: t('Priority', 'Priorité'), added: t('AddedOn', 'AjoutéLe'),
    xid: t('LinkID', 'LienID'), role: t('Role', 'Rôle'),
    tid: t('TrackID', 'TitreID'), no: t('TrackNo', 'NumTitre'), name: t('TrackTitle', 'TitreMorceau'), sec: t('Seconds', 'Secondes'),
    fid: t('FilmID', 'FilmID'), director: t('Director', 'Réalisateur'), min: t('Minutes', 'Minutes'),
    tracks: t('Tracks', 'Morceaux'), total: t('TotalMinutes', 'TotalMinutes'), label: t('Label', 'Libellé'), n: t('Count', 'Nombre'), dec: t('Decade', 'Décennie') };
  const ST = { own: t('Owned', 'Possédé'), wish: t('Wish list', 'Envie') };
  const MUSIC = [t('Rock', 'Rock'), t('Jazz', 'Jazz'), t('Classical', 'Classique'), t('Electronic', 'Électro'), t('Folk', 'Folk'), t('Hip-hop', 'Hip-hop'), t('Pop', 'Pop'), t('Soundtrack', 'Bande originale')];
  const FILM = [t('Drama', 'Drame'), t('Comedy', 'Comédie'), t('Thriller', 'Thriller'), t('Science fiction', 'Science-fiction'), t('Animation', 'Animation'), t('Documentary', 'Documentaire')];
  const Q = { alb: t('qryAlbumDetail', 'qryDétailAlbums'), link: t('qryAlbumArtists', 'qryArtistesDesAlbums'), wish: t('qryAlbumWishList', 'qryAlbumsEnvies'), top: t('qryTopWishes', 'qryTroisEnviesPrioritaires'), filmWish: t('qryFilmWishList', 'qryFilmsEnvies'),
    byFmt: t('qryMinutesByFormat', 'qryMinutesParSupport'), byGenre: t('qryAlbumsByGenre', 'qryAlbumsParGenre'), best: t('qryBestRated', 'qryMieuxNotés'), dur: t('qryAlbumDuration', 'qryDuréeAlbums'), films: t('qryFilmDetail', 'qryDétailFilms') };
  const G = { start: t('Start', 'Accueil'), entry: t('Data entry', 'Saisie'), lists: t('Lists', 'Listes'), reports: t('Reports and charts', 'États et graphiques'), q: t('Queries', 'Requêtes'), data: t('Data', 'Données'), tools: t('Tools', 'Outils') };
  A.order(G.start, G.entry, G.lists, G.reports, G.q, G.data, G.tools, A.hidden);
  const FORM = { alb: t('frmAlbum', 'frmAlbum'), film: t('frmFilm', 'frmFilm'), art: t('frmArtist', 'frmArtiste'), al: t('lstAlbums', 'lstAlbums'), fl: t('lstFilms', 'lstFilms'), wl: t('lstWishList', 'lstEnvies'), fwl: t('lstFilmWishList', 'lstFilmsEnvies'),
    charts: t('frmCollectionCharts', 'frmGraphiquesCollection'), subT: t('sfrmAlbumTracks', 'sfrmTitresAlbum'), subA: t('sfrmAlbumArtists', 'sfrmArtistesAlbum'), subR: t('sfrmArtistAlbums', 'sfrmAlbumsArtiste'), home: t('frmCollectionHome', 'frmAccueilCollection') };
  const RPT = { alb: t('rptAlbumCatalog', 'rptCatalogueAlbums'), film: t('rptFilmCatalog', 'rptCatalogueFilms'), wish: t('rptWishList', 'rptListeEnvies') };
  const MCR = t('mcrMarkOwned', 'mcrMarquerPossédé');

  // --- Data ---
  const r = rng(1601), td = today();
  const fmts = [[t('CD', 'CD'), t('Music', 'Musique')], [t('Vinyl', 'Vinyle'), t('Music', 'Musique')], [t('Digital album', 'Album numérique'), t('Music', 'Musique')], [t('Blu-ray', 'Blu-ray'), t('Film', 'Film')], [t('DVD', 'DVD'), t('Film', 'Film')], [t('Digital film', 'Film numérique'), t('Film', 'Film')]];
  const bandA = lang === 'fr' ? ['Quillefeuille', 'Mousse et Moelle', 'Le Verger de Fer-Blanc', 'Pylônes de Velours', 'Okra Phare', 'Cadets du Marais Salé', 'Fil Brindille', 'Les Dés à Coudre de Minuit', 'Bouilloire de Cuivre', 'Orchestre du Lavoir'] : ['Quillfeather Union', 'Marrow & Moss', 'The Tin Orchard', 'Velvet Pylons', 'Okra Lighthouse', 'Saltmarsh Cadets', 'Brindle Wireless', 'The Midnight Thimbles', 'Copperkettle', 'Lavoir Orchestra'];
  const solo = people(r, lang, 26).map((p) => `${p.first} ${p.last}`);
  const artistNames = [...bandA, ...solo, ...(lang === 'fr' ? ['Trio Marguerite', 'Quatuor des Pins', 'Chorale du Dé à Coudre', 'Fanfare du Port'] : ['Marguerite Trio', 'Pine Quartet', 'The Thimble Choir', 'Harbor Brass Band'])];
  const artists = artistNames.map((n) => ({ [F.artist]: n, [F.country]: lang === 'fr' ? r.pick(['France', 'Belgique', 'Canada', 'Suisse']) : r.pick(['United States', 'United Kingdom', 'Canada', 'Ireland']) }));
  const wordsA = lang === 'fr' ? ['Lumières', 'Rivages', 'Chroniques', 'Saisons', 'Mirages', 'Passages', 'Échos', 'Horizons', 'Fragments', 'Vagues'] : ['Lights', 'Shores', 'Chronicles', 'Seasons', 'Mirages', 'Passages', 'Echoes', 'Horizons', 'Fragments', 'Waves'];
  const wordsB = lang === 'fr' ? ['du Nord', 'd\'Hiver', 'en Bleu', 'de Minuit', 'Perdus', 'Lointains', 'd\'Argent', 'du Matin', 'd\'Automne', 'en Or', 'en Mer', 'de Pierre', 'pour Deux', 'de Poussière', 'à la Maison', 'au Printemps'] : ['of the North', 'in Winter', 'in Blue', 'at Midnight', 'Lost', 'Far Away', 'of Silver', 'at Dawn', 'of Autumn', 'in Gold', 'at Sea', 'in Stone', 'for Two', 'of Dust', 'at Home', 'in Spring'];
  const albums = [], links = [], tracks = [], seen = new Set();
  while (albums.length < 120) {
    const title = `${wordsA[r.rnd(10)]} ${wordsB[r.rnd(16)]}`; if (seen.has(title)) continue; seen.add(title);
    const i = albums.length, own = i < 98, f = r.rnd(3) + 1;
    albums.push({ [F.title]: title, [F.year]: r.between(1968, 2025), [F.mid]: f, [F.genre]: r.pick(MUSIC), [F.status]: own ? ST.own : ST.wish, [F.rating]: own ? r.between(2, 5) : null, [F.price]: [9, 12, 15, 18, 25, 30][r.rnd(6)], [F.prio]: own ? null : r.between(1, 3), [F.added]: dayOffset(-r.between(1, 1500)) });
    const main = r.between(1, artists.length);
    links.push({ [F.aid]: i + 1, [F.rid]: main, [F.role]: t('Main artist', 'Artiste principal') });
    if (r.chance(0.2)) { let g = r.between(1, artists.length); if (g === main) g = g % artists.length + 1; links.push({ [F.aid]: i + 1, [F.rid]: g, [F.role]: t('Guest', 'Invité') }); }
    const n = r.between(8, 14);
    for (let n1 = 1; n1 <= n; n1++) tracks.push({ [F.aid]: i + 1, [F.no]: n1, [F.name]: `${r.pick(wordsA)} ${r.pick(wordsB)}`, [F.sec]: r.between(110, 430) });
  }
  const films = []; const FW = [['The Salt Cartographer', 'Le Cartographe de sel'], ['Lanterns over Quillhaven', 'Lanternes sur Quillhaven'], ['A Summer in Brindleport', 'Un été à Brindleport'], ['The Marmot Ledger', 'Le Registre des marmottes'], ['Orchard of Paper Moons', 'Le Verger des lunes en papier'], ['The Weatherglass Heist', 'Le Casse du baromètre'],
    ['Seven Doors to Tamsin Bay', 'Sept portes sur la baie de Tamsin'], ['Hollow Kettle Road', 'Le Chemin de la Bouilloire creuse'], ['The Velvet Almanac', 'L\'Almanach de velours'], ['Moonrise at Oddfellow Pier', 'Minuit sur la jetée Oddfellow'], ['The Kite Ministry', 'Le Ministère des cerfs-volants'], ['Glass Harbor Nights', 'Les Nuits du port de verre'],
    ['The Understudy Orchestra', 'L\'Orchestre des doublures'], ['The Thimble Prince', 'Le Prince au dé à coudre'], ['Ferryman of Lower Vesk', 'Le Passeur de Vesk-Bas'], ['A Map of Small Graces', 'La Carte des petites grâces']];
    const dirs = people(r, lang, 12).map((p) => `${p.first} ${p.last}`);
  for (let i = 0; i < 64; i++) { const own = i < 52, seq = Math.floor(i / FW.length), base = seq ? films[i % FW.length] : null; films.push({ [F.title]: t(...FW[i % FW.length]) + (seq ? ` ${['II', 'III', 'IV'][seq - 1]}` : ''), [F.year]: base ? Math.min(2025, base[F.year] + seq * r.between(2, 4)) : r.between(1975, 2014), [F.director]: base ? base[F.director] : r.pick(dirs), [F.mid]: r.between(4, 6), [F.genre]: r.pick(FILM), [F.min]: r.between(80, 170), [F.status]: own ? ST.own : ST.wish, [F.rating]: own ? r.between(2, 5) : null, [F.prio]: own ? null : r.between(1, 3) }); }

  const fmtLk = lk(`SELECT [${F.mid}], [${F.format}] FROM [${T.fmt}] ORDER BY [${F.mid}]`, [0, 3600]);
  A.table(G.data, T.fmt, t('Formats of albums and films.', 'Supports des albums et des films.'), [auto(F.mid), text(F.format, 30, { required: true }), text(F.kind, 12)], fmts.map(([a, b]) => ({ [F.format]: a, [F.kind]: b })));
  A.table(G.data, T.art, t('Bands and solo artists.', 'Groupes et artistes solo.'), [auto(F.rid), text(F.artist, 60, { required: true, indexed: 'yesNoDuplicates' }), text(F.country, 30)], artists);
  A.table(G.data, T.alb, t('Albums, owned or on the wish list.', 'Albums, possédés ou sur la liste d\'envies.'), [auto(F.aid), text(F.title, 80, { required: true, indexed: 'yesDuplicates' }), int(F.year), fk(F.mid, { lookup: fmtLk }), text(F.genre, 30, { indexed: 'yesDuplicates' }), text(F.status, 12, { indexed: 'yesDuplicates' }), int(F.rating, { validationRule: 'Between 1 And 5', validationText: t('The rating goes from 1 to 5.', 'La note va de 1 à 5.') }), money(F.price, { format: 'Currency' }), int(F.prio, { validationRule: 'Between 1 And 3', validationText: t('Priority is 1 (high) to 3.', 'La priorité va de 1 (haute) à 3.') }), date(F.added)], albums);
  A.table(G.data, T.aa, t('Which artists play on which album (many to many).', 'Quels artistes jouent sur quel album (plusieurs à plusieurs).'), [auto(F.xid), fk(F.aid), fk(F.rid, { lookup: lk(`SELECT [${F.rid}], [${F.artist}] FROM [${T.art}] ORDER BY [${F.artist}]`, [0, 4200]) }), text(F.role, 30)], links);
  A.table(G.data, T.trk, t('Tracks of each album, with their length in seconds.', 'Titres de chaque album, avec leur durée en secondes.'), [auto(F.tid), fk(F.aid), int(F.no), text(F.name, 80, { required: true }), int(F.sec, { validationRule: 'Between 1 And 7200', validationText: t('Between 1 and 7200 seconds.', 'Entre 1 et 7200 secondes.') })], tracks);
  A.table(G.data, T.film, t('Films, owned or on the wish list.', 'Films, possédés ou sur la liste d\'envies.'), [auto(F.fid), text(F.title, 80, { required: true, indexed: 'yesDuplicates' }), int(F.year), text(F.director, 60), fk(F.mid, { lookup: fmtLk }), text(F.genre, 30), int(F.min), text(F.status, 12, { indexed: 'yesDuplicates' }), int(F.rating, { validationRule: 'Between 1 And 5', validationText: t('The rating goes from 1 to 5.', 'La note va de 1 à 5.') }), int(F.prio)], films);
  A.rel(T.fmt, F.mid, T.alb, F.mid, 'FormatsAlbums'); A.rel(T.fmt, F.mid, T.film, F.mid, 'FormatsFilms');
  A.rel(T.alb, F.aid, T.aa, F.aid, 'AlbumsLinks', { cascadeDelete: true }); A.rel(T.art, F.rid, T.aa, F.rid, 'ArtistsLinks'); A.rel(T.alb, F.aid, T.trk, F.aid, 'AlbumsTracks', { cascadeDelete: true });

  // --- Queries ---
  A.query(G.q, Q.dur, t('Tracks and total minutes per album.', 'Nombre de titres et minutes totales par album.'), `SELECT [${F.aid}], Count(*) AS [${F.tracks}], Int(Sum([${F.sec}]) / 60) AS [${F.total}] FROM [${T.trk}] GROUP BY [${F.aid}]`);
  A.query(G.q, Q.alb, t('Albums with format and listening time.', 'Albums avec support et durée d\'écoute.'), `SELECT [${T.alb}].[${F.aid}], [${T.alb}].[${F.title}], [${T.alb}].[${F.year}], [${T.fmt}].[${F.format}], [${T.alb}].[${F.genre}], [${T.alb}].[${F.status}], [${T.alb}].[${F.rating}], [${T.alb}].[${F.price}], [${T.alb}].[${F.prio}], Nz([${Q.dur}].[${F.tracks}], 0) AS [${F.tracks}], Nz([${Q.dur}].[${F.total}], 0) AS [${F.total}] FROM [${T.fmt}] INNER JOIN ([${T.alb}] LEFT JOIN [${Q.dur}] ON [${T.alb}].[${F.aid}] = [${Q.dur}].[${F.aid}]) ON [${T.fmt}].[${F.mid}] = [${T.alb}].[${F.mid}]`);
  A.query(G.q, Q.link, t('Every album with each of its artists (many to many).', 'Chaque album avec chacun de ses artistes (plusieurs à plusieurs).'), `SELECT [${T.alb}].[${F.title}] AS [${F.title}], [${T.art}].[${F.artist}], [${T.aa}].[${F.role}], [${T.alb}].[${F.year}] FROM [${T.art}] INNER JOIN ([${T.alb}] INNER JOIN [${T.aa}] ON [${T.alb}].[${F.aid}] = [${T.aa}].[${F.aid}]) ON [${T.art}].[${F.rid}] = [${T.aa}].[${F.rid}] ORDER BY [${T.art}].[${F.artist}], [${T.alb}].[${F.year}]`);
  A.query(G.q, Q.wish, t('Albums on the wish list, by priority.', 'Albums sur la liste d\'envies, par priorité.'), `SELECT [${F.title}], [${F.year}], [${F.genre}], [${F.format}], [${F.price}], [${F.prio}] FROM [${Q.alb}] WHERE [${F.status}] = '${ST.wish}' ORDER BY [${F.prio}], [${F.title}]`);
  A.query(G.q, Q.top, t('The three wishes to fulfil first.', 'Les trois envies à satisfaire d\'abord.'), `SELECT TOP 3 [${F.title}] & " · " & [${F.year}] AS [${F.label}], ${t(`Format([${F.price}], "$#,##0.00")`, `Format([${F.price}], "#,##0.00") & " €"`)} AS [${t('Display', 'Affichage')}] FROM [${Q.wish}] ORDER BY [${F.prio}], [${F.title}]`);
  A.query(G.q, Q.filmWish, t('Films on the wish list.', 'Films sur la liste d\'envies.'), `SELECT [${F.title}], [${F.year}], [${F.director}], [${F.genre}], [${F.prio}] FROM [${T.film}] WHERE [${F.status}] = '${ST.wish}' ORDER BY [${F.prio}], [${F.title}]`);
  A.query(G.q, Q.byFmt, t('Listening time (minutes) by format.', 'Durée d\'écoute (minutes) par support.'), `SELECT [${F.format}], Count(*) AS [${F.n}], Sum([${F.total}]) AS [${F.total}] FROM [${Q.alb}] WHERE [${F.status}] = '${ST.own}' GROUP BY [${F.format}]`);
  A.query(G.q, Q.byGenre, t('Owned albums per genre.', 'Albums possédés par genre.'), `SELECT [${F.genre}], Count(*) AS [${F.n}], Sum([${F.total}]) AS [${F.total}] FROM [${Q.alb}] WHERE [${F.status}] = '${ST.own}' GROUP BY [${F.genre}] ORDER BY Count(*) DESC`);
  A.query(G.q, Q.best, t('Albums rated 5 out of 5.', 'Albums notés 5 sur 5.'), `SELECT [${F.title}], [${F.year}], [${F.genre}] FROM [${Q.alb}] WHERE [${F.rating}] = 5 ORDER BY [${F.title}]`);
  A.query(G.q, Q.films, t('Films with their format.', 'Films avec leur support.'), `SELECT [${T.film}].[${F.fid}], [${T.film}].[${F.title}], [${T.film}].[${F.year}], [${T.film}].[${F.director}], [${T.fmt}].[${F.format}], [${T.film}].[${F.genre}], [${T.film}].[${F.min}], [${T.film}].[${F.status}], [${T.film}].[${F.rating}] FROM [${T.fmt}] INNER JOIN [${T.film}] ON [${T.fmt}].[${F.mid}] = [${T.film}].[${F.mid}]`);
  A.macro(G.tools, MCR, t('Marks the album on screen as owned, clears its wish priority and saves it.', 'Marque l\'album à l\'écran comme possédé, efface sa priorité d\'envie et l\'enregistre.'), [act('SetValue', { Item: `[Forms]![${FORM.alb}]![cboStatus]`, Expression: `"${ST.own}"` }), act('SetValue', { Item: `[Forms]![${FORM.alb}]![txtPrio]`, Expression: 'Null' }), act('SaveRecord')]);

  // --- Forms ---
  const stat = (name) => ({ kind: 'comboBox', name, props: { RowSourceType: 'valueList', RowSource: Object.values(ST).join(';'), ColumnCount: 1 } });
  A.subForm(A.hidden, FORM.subT, t('Tracks of an album (subform).', 'Titres d\'un album (sous-formulaire).'), table(T.trk), [[t('No.', 'N°'), F.no, 1.4, A.right], [t('Title', 'Titre'), F.name, 6], [t('Seconds', 'Secondes'), F.sec, 2.4, A.right]]);
  {
    const op = listForm(k, FORM.subA, t('Artists of an album (subform).', 'Artistes d\'un album (sous-formulaire).'), table(T.aa), [[t('Artist', 'Artiste'), F.rid, 4.2], [t('Role', 'Rôle'), F.role, 3.2]]);
    const cell = op.doc.sections.find((x) => x.kind === 'detail').controls[0]; cell.kind = 'comboBox';   // the cell shows the artist name, not the id
    Object.assign(cell.props, { RowSourceType: 'tableQuery', RowSource: `SELECT [${F.rid}], [${F.artist}] FROM [${T.art}] ORDER BY [${F.artist}]`, ColumnCount: 2, ColumnWidths: '0;2400', BoundColumn: 1, LimitToList: true });
    A.form(A.hidden, op);
  }
  A.subForm(A.hidden, FORM.subR, t('Albums of an artist (subform).', 'Albums d\'un artiste (sous-formulaire).'), query(Q.link), [[t('Album', 'Album'), F.title, 7], [t('Role', 'Rôle'), F.role, 3.4], [t('Year', 'Année'), F.year, 2, A.right]]);
  A.card(G.entry, FORM.alb, t('One album with artists and tracks', 'Un album avec ses artistes et ses titres'), table(T.alb), t('Album', 'Album'), t('Artists, tracks and status of one album', 'Artistes, titres et statut d\'un album'),
    [fld(F.title, t('Title', 'Titre'), 8), fld(F.year, t('Year', 'Année'), 2.6), combo(F.mid, t('Format', 'Support'), 4.4, `SELECT [${F.mid}], [${F.format}] FROM [${T.fmt}]`, '0;2800'), fld(F.genre, t('Genre', 'Genre'), 3.8, { kind: 'comboBox', props: { RowSourceType: 'valueList', RowSource: MUSIC.join(';'), ColumnCount: 1 } }),
      fld(F.status, t('Status', 'Statut'), 3.4, stat('cboStatus')), fld(F.rating, t('Rating', 'Note'), 2.2), fld(F.price, t('Price', 'Prix'), 2.8, { props: A.money }), fld(F.prio, t('Priority', 'Priorité'), 2.4, { name: 'txtPrio' }),
      h.raw(5, 1.3, (x, y) => k.button('btnOwn', x, y + 0.6, 5, t('Mark as owned', 'Marquer possédé'), run(act('RunMacro', { MacroName: MCR })), { secondary: true }))],
    (y) => ({ height: 5.2, controls: [h.kick('lblA', y + 0.2, t('ARTISTS', 'ARTISTES')), h.sub('subA', 1.2, y + 0.9, 8, 3.6, FORM.subA, F.aid), k.kicker('lblT', 9.8, y + 0.2, 7, t('TRACKS', 'TITRES')), h.sub('subT', 9.8, y + 0.9, 9, 3.6, FORM.subT, F.aid)] }));
  A.card(G.entry, FORM.film, t('One film', 'Un film'), table(T.film), t('Film', 'Film'), t('Add a film you own or want', 'Ajoutez un film que vous avez ou voulez'),
    [fld(F.title, t('Title', 'Titre'), 9), fld(F.year, t('Year', 'Année'), 2.6), fld(F.director, t('Director', 'Réalisateur'), 7), combo(F.mid, t('Format', 'Support'), 4.4, `SELECT [${F.mid}], [${F.format}] FROM [${T.fmt}]`, '0;2800'), fld(F.genre, t('Genre', 'Genre'), 4, { kind: 'comboBox', props: { RowSourceType: 'valueList', RowSource: FILM.join(';'), ColumnCount: 1 } }), fld(F.min, t('Minutes', 'Minutes'), 2.6), fld(F.status, t('Status', 'Statut'), 3.4, stat('cboFilmStatus')), fld(F.rating, t('Rating', 'Note'), 2.2), fld(F.prio, t('Priority', 'Priorité'), 2.4)]);
  A.card(G.entry, FORM.art, t('One artist with their albums', 'Un artiste avec ses albums'), table(T.art), t('Artist', 'Artiste'), t('Every album an artist appears on', 'Tous les albums sur lesquels apparaît un artiste'),
    [fld(F.artist, t('Name', 'Nom'), 9), fld(F.country, t('Country', 'Pays'), 6)], A.withSub(t('ALBUMS', 'ALBUMS'), FORM.subR, F.artist, 5));
  A.list(G.lists, FORM.al, t('Albums', 'Albums'), query(Q.alb), t('Albums', 'Albums'), t('Rated 5 in green; the wish list is on its own list', 'Notés 5 en vert ; la liste d\'envies a sa propre liste'),
    [[t('Title', 'Titre'), F.title, 5.6, { FontWeight: 'bold' }], [t('Year', 'Année'), F.year, 1.8, A.right], [t('Format', 'Support'), F.format, 3.2], [t('Genre', 'Genre'), F.genre, 3], [t('Status', 'Statut'), F.status, 2.6], [t('Tracks', 'Titres'), F.tracks, 1.8, A.right], [t('Min.', 'Min.'), F.total, 1.6, A.right], [t('Rating', 'Note'), F.rating, 1.8, { ...A.right, FormatConditions: A.fc({ op: 'expression', a: `[${F.rating}] = 5`, fore: A.green, bold: true }) }]],
    { props: { OrderBy: F.title }, totals: [[t('Total minutes', 'Total minutes'), `=Sum([${F.total}])`, 1.2, 4, A.right]] });
  A.list(G.lists, FORM.fl, t('Films', 'Films'), query(Q.films), t('Films', 'Films'), t('Everything on the shelf', 'Tout ce qui est sur l\'étagère'),
    [[t('Title', 'Titre'), F.title, 6, { FontWeight: 'bold' }], [t('Year', 'Année'), F.year, 1.8, A.right], [t('Director', 'Réalisateur'), F.director, 4.4], [t('Format', 'Support'), F.format, 3], [t('Genre', 'Genre'), F.genre, 3], [t('Min.', 'Min.'), F.min, 1.6, A.right], [t('Status', 'Statut'), F.status, 2.4]], { props: { OrderBy: F.title }, totals: [[t('Total minutes', 'Total minutes'), `=Sum([${F.min}])`, 1.2, 4, A.right]] });
  A.list(G.lists, FORM.fwl, t('Film wish list', 'Films envies'), query(Q.filmWish), t('Film wish list', 'Films envies'), t('Priority 1 in bold red: watch or buy first', 'Priorité 1 en rouge gras : à voir ou acheter d\'abord'),
    [[t('Film', 'Film'), F.title, 7, { FontWeight: 'bold' }], [t('Year', 'Année'), F.year, 1.8, A.right], [t('Director', 'Réalisateur'), F.director, 5], [t('Genre', 'Genre'), F.genre, 3.4], [t('Priority', 'Priorité'), F.prio, 2.2, { ...A.right, FormatConditions: A.fc({ op: 'expression', a: `[${F.prio}] = 1`, fore: A.red, bold: true }) }]], { props: { OrderBy: `${F.prio}, ${F.title}` } });
  A.list(G.lists, FORM.wl, t('Wish list', 'Liste d\'envies'), query(Q.wish), t('Wish list', 'Liste d\'envies'), t('Priority 1 in bold red: buy first', 'Priorité 1 en rouge gras : à acheter d\'abord'),
    [[t('Album', 'Album'), F.title, 6.4, { FontWeight: 'bold' }], [t('Year', 'Année'), F.year, 1.8, A.right], [t('Genre', 'Genre'), F.genre, 3.4], [t('Format', 'Support'), F.format, 3.4], [t('Price', 'Prix'), F.price, 2.6, A.money], [t('Priority', 'Priorité'), F.prio, 2.2, { ...A.right, FormatConditions: A.fc({ op: 'expression', a: `[${F.prio}] = 1`, fore: A.red, bold: true }) }]],
    { totals: [[t('Wish list cost', 'Coût de la liste'), `=Sum([${F.price}])`, 1.2, 4, A.money]] });

  // --- Reports and charts ---
  A.reportAdd(G.reports, RPT.alb, t('Owned albums grouped by genre, with minutes', 'Albums possédés regroupés par genre, avec les minutes'), query(Q.alb), t('Album catalog', 'Catalogue des albums'),
    [[t('Title', 'Titre'), F.title, 6.6], [t('Year', 'Année'), F.year, 1.6, A.right], [t('Format', 'Support'), F.format, 3.6], [t('Tracks', 'Titres'), F.tracks, 1.8, A.right], [t('Minutes', 'Minutes'), F.total, 2.2, A.right]],
    { group: F.genre, sum: [3, 4], orderBy: `${F.genre}, ${F.title}`, grand: t('Whole collection', 'Toute la collection'), subtitle: t('Tracks and listening time per genre', 'Titres et durée d\'écoute par genre') });
  A.reportAdd(G.reports, RPT.film, t('Films grouped by format', 'Films regroupés par support'), query(Q.films), t('Film catalog', 'Catalogue des films'),
    [[t('Title', 'Titre'), F.title, 6.6], [t('Year', 'Année'), F.year, 1.6, A.right], [t('Director', 'Réalisateur'), F.director, 4.6], [t('Genre', 'Genre'), F.genre, 3.2], [t('Min.', 'Min.'), F.min, 1.6, A.right]],
    { group: F.format, sum: [4], orderBy: `${F.format}, ${F.title}`, grand: t('Total minutes', 'Total minutes'), subtitle: t('Film nights, shelf by shelf', 'Soirées cinéma, étagère par étagère') });
  A.reportAdd(G.reports, RPT.wish, t('Wish list with prices', 'Liste d\'envies avec les prix'), query(Q.wish), t('Wish list', 'Liste d\'envies'),
    [[t('Album', 'Album'), F.title, 6.6], [t('Year', 'Année'), F.year, 1.6, A.right], [t('Format', 'Support'), F.format, 3.6], [t('Priority', 'Priorité'), F.prio, 2, A.right], [t('Price', 'Prix'), F.price, 2.6, A.money]],
    { sum: [4], orderBy: `${F.prio}, ${F.title}`, grand: t('Total to spend', 'Total à dépenser'), subtitle: t('What to buy next, most wanted first', 'Que racheter ensuite, le plus voulu d\'abord') });
  A.chartPage(G.reports, FORM.charts, t('Owned albums by genre and listening time by format', 'Albums possédés par genre et durée d\'écoute par support'), t('Collection charts', 'Graphiques de la collection'), t('What you listen to', 'Ce que vous écoutez'), [
    ['chtGenre', { type: 'barClustered', source: query(Q.byGenre), axis: F.genre, group: 'none', values: [F.n], title: t('Albums per genre', 'Albums par genre'), h: 9, series: [A.ser(F.n, t('Albums', 'Albums'), A.colors[0])], extra: { ChartSort: 'valueDesc' } }],
    ['chtFormat', { type: 'pie', source: query(Q.byFmt), axis: F.format, group: 'none', values: [F.total], title: t('Minutes by format', 'Minutes par support'), h: 9 }]]);

  // --- Dashboard ---
  const open = (n) => A.openForm(n), rep = A.openReport;
  A.dashboard(G.start, { name: FORM.home, description: t('Home of the collection', 'Accueil de la collection'), appTitle: t('Music and films', 'Musique et films'),
    sub: `=DCount("${F.aid}","${T.alb}","[${F.status}]='${ST.own}'") & " ${t('albums · ', 'albums · ')}" & DCount("${F.fid}","${T.film}","[${F.status}]='${ST.own}'") & " ${t('films · the first wishes', 'films · les premières envies')}"`,
    nav: [[t('Overview', 'Accueil'), open(FORM.home)], [t('Albums', 'Albums'), open(FORM.al)], [t('New album', 'Nouvel album'), open(FORM.alb)], [t('Films', 'Films'), open(FORM.fl)], [t('New film', 'Nouveau film'), open(FORM.film)], [t('Artists', 'Artistes'), open(FORM.art)],
      [t('Wish list', 'Envies'), open(FORM.wl)], [t('Film wishes', 'Films envies'), open(FORM.fwl)], [t('Album report', 'État des albums'), rep(RPT.alb)], [t('Charts', 'Graphiques'), open(FORM.charts)]],
    kpis: [[t('Albums', 'Albums'), `=DCount("${F.aid}","${T.alb}","[${F.status}]='${ST.own}'")`], [t('Films', 'Films'), `=DCount("${F.fid}","${T.film}","[${F.status}]='${ST.own}'")`], [t('Wishes', 'Envies'), `=DCount("${F.aid}","${T.alb}","[${F.status}]='${ST.wish}'") + DCount("${F.fid}","${T.film}","[${F.status}]='${ST.wish}'")`]],
    list: { source: Q.top, name: F.label, qty: t('Display', 'Affichage'), unit: '', qtyWidth: 64 },
    buttons: [[t('+ New album', '+ Nouvel album'), open(FORM.alb)], [t('Wish list', 'Envies'), open(FORM.wl)]], close: [t('Close', 'Fermer'), run(act('CloseDatabase'))] });
  return A.result({ allowEmpty: [Q.filmWish, Q.best] });
}
