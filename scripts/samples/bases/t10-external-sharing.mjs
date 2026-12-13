// T10 "External data and sharing" (theme: supplier price lists). English and French from one structure: t(en, fr) picks the text.
// Templates cannot ship with working links (a copy lives elsewhere), so the CSV files are texts stored in a table: the learner saves them as files and links them.
// The solutions show what each step gives (forms over local copies of the data) or list the steps (text forms).
import { rng, kit, STYLES, auto, text, money, int, memo, table, query } from '../lib.mjs';
import { tutorial } from '../tutorial.mjs';
import { commonTexts, lessonNames } from '../data/tutorial-texts.mjs';
import { formHelpers } from '../data/forms.mjs';
import { solName, ex } from '../data/helpers.mjs';

export const meta = {
  id: 't10', series: 'tutorial', order: 10, style: 'studio', icon: 'Share2',
  category: { en: 'Tutorials', fr: 'Tutoriels' },
  title: { en: 'External data and sharing', fr: 'Données externes et partage' },
  description: { en: 'Eight short lessons on linking and importing a CSV file, following a file that changes, exporting to Excel, the Linked Table Manager, a runtime copy, serving a base on the network and saving it for Access, with supplier price lists as the example.',
    fr: 'Huit courtes leçons sur la liaison et l\'importation d\'un fichier CSV, le suivi d\'un fichier qui change, l\'exportation vers Excel, le Gestionnaire de tables liées, une copie runtime, la mise en réseau d\'une base et son enregistrement pour Access, avec des tarifs de fournisseurs en exemple.' },
  tags: { en: ['tutorial', 'linked tables', 'import', 'export', 'csv', 'excel', 'runtime', 'web', 'access'], fr: ['tutoriel', 'tables liées', 'importation', 'exportation', 'csv', 'excel', 'runtime', 'web', 'access'] },
};

export function build(lang) {
  const t = (en, fr) => (lang === 'fr' ? fr : en);
  const k = kit(STYLES[meta.style]);
  const h = formHelpers(k, t);
  const { fld, list, card } = h;
  const r = rng(1010);
  const sol = solName(t);

  // --- Names ---
  const T = { suppliers: t('Suppliers', 'Fournisseurs'), prices: t('PriceListExample', 'TarifExemple'), updated: t('PriceListUpdated', 'TarifMisÀJour'), files: t('SampleFiles', 'FichiersExemples') };
  const F = { supId: t('SupplierID', 'FournisseurID'), name: t('SupplierName', 'NomFournisseur'), contact: t('Contact', 'Contact'), city: t('City', 'Ville'),
    code: t('ItemCode', 'CodeArticle'), item: t('ItemName', 'NomArticle'), price: t('UnitPrice', 'PrixUnitaire'), lead: t('LeadDays', 'DélaiJours'),
    fileId: t('FileID', 'FichierID'), file: t('FileName', 'NomFichier'), content: t('Content', 'Contenu'),
    oldPrice: t('OldPrice', 'AncienPrix'), newPrice: t('NewPrice', 'NouveauPrix'), change: t('ChangePercent', 'VariationPourcent') };
  const Q = { changes: t('qryPriceChanges', 'qryChangementsPrix') };
  const FORM = { files: t('frmSampleFiles', 'frmFichiersExemples'), suppliers: t('frmSuppliers', 'frmFournisseurs') };

  // --- Data: the price list (file 1) and its updated version (file 2) ---
  const items = [['PA-100', t('Copier paper, 500 sheets', 'Papier copieur, 500 feuilles'), 4.9, 2], ['PN-210', t('Ballpoint pens, box of 50', 'Stylos à bille, boîte de 50'), 8.5, 2], ['ST-305', t('Stapler, desktop', 'Agrafeuse de bureau'), 6.2, 3], ['EN-120', t('Envelopes C5, box of 500', 'Enveloppes C5, boîte de 500'), 11.4, 3],
    ['FD-410', t('Folders, pack of 25', 'Chemises, paquet de 25'), 7.8, 2], ['NB-515', t('Notebooks A5, pack of 10', 'Cahiers A5, paquet de 10'), 12.6, 4], ['MK-620', t('Whiteboard markers, set of 8', 'Marqueurs tableau blanc, lot de 8'), 9.3, 3], ['LB-710', t('Label sheets, pack of 100', 'Planches d\'étiquettes, paquet de 100'), 14.9, 5],
    ['CL-805', t('Desk calendar', 'Calendrier de bureau'), 5.5, 6], ['TB-910', t('Tape dispenser', 'Dévidoir de ruban adhésif'), 7.1, 3], ['SH-125', t('Shredder bags, roll of 20', 'Sacs de destructeur, rouleau de 20'), 16.4, 7], ['CH-260', t('Office chair mat', 'Tapis de chaise de bureau'), 39, 10],
    ['LP-330', t('LED desk lamp', 'Lampe de bureau LED'), 27.5, 8], ['BK-440', t('Archive boxes, pack of 10', 'Boîtes d\'archive, paquet de 10'), 21.8, 5]];
  const raised = new Set([0, 1, 3, 5, 8, 11, 12]);
  const newItems = items.map(([c, n, p, d], i) => [c, n, raised.has(i) ? Math.round(p * (1 + (3 + r.rnd(10)) / 100) * 10) / 10 : p, i === 13 ? d + 2 : d]);
  const num = (x) => (lang === 'fr' ? String(x).replace('.', ',') : String(x));
  const sep = lang === 'fr' ? ';' : ',';
  // Quotes inside a name are not escaped: none of the sample names has one.
  const csv = (rows) => [[F.code, F.item, F.price, F.lead].join(sep), ...rows.map(([c, n, p, d]) => [c, n.includes(sep) ? `"${n}"` : n, num(p.toFixed(2)), d].join(sep))].join('\n');
  const suppliers = [['Harbor Light Supplies', 'Marta Lindqvist', 'Lille'], ['Blue Heron Office', 'Rafael Ortega', 'Marseille'], ['Tidewater Print', 'Ingrid Bauer', 'Strasbourg'], ['Kestrel Logistics', 'Callum Reid', 'Rennes'],
    ['Pinecone Nursery', 'Amara Diallo', 'Lyon'], ['Cobalt Design', 'Alice Marlowe', 'Nantes'], ['Lantern Row Books', 'Bastien Girard', 'Rouen'], ['Redwood Accounting', 'Chloe Whitaker', 'Tours']];
  const priceFields = [text(F.code, 12, { primaryKey: true }), text(F.item, 80, { required: true }), money(F.price, { format: 'Currency' }), int(F.lead)];
  const priceRows = (rows) => rows.map(([c, n, p, d]) => ({ [F.code]: c, [F.item]: n, [F.price]: p, [F.lead]: d }));
  const ops = [
    { op: 'table.create', name: T.suppliers, description: t('The suppliers of the price lists.', 'Les fournisseurs des tarifs.'), fields: [auto(F.supId), text(F.name, 60, { required: true }), text(F.contact, 60), text(F.city, 40)] },
    { op: 'table.create', name: T.prices, description: t('The price list as the first CSV file gives it, kept here as a local table.', 'Le tarif tel que le premier fichier CSV le donne, gardé ici dans une table locale.'), fields: priceFields },
    { op: 'table.create', name: T.updated, description: t('The price list as the updated CSV file gives it, kept here as a local table.', 'Le tarif tel que le fichier CSV mis à jour le donne, gardé ici dans une table locale.'), fields: priceFields.map((f) => ({ ...f })) },
    { op: 'table.create', name: T.files, description: t('The text of two CSV files: select it, copy it, save it as a file.', 'Le texte de deux fichiers CSV : sélectionnez-le, copiez-le, enregistrez-le comme fichier.'), fields: [auto(F.fileId), text(F.file, 60, { required: true }), memo(F.content)] },
    { op: 'rows.insert', table: T.suppliers, rows: suppliers.map(([n, c, v]) => ({ [F.name]: n, [F.contact]: c, [F.city]: v })) },
    { op: 'rows.insert', table: T.prices, rows: priceRows(items) },
    { op: 'rows.insert', table: T.updated, rows: priceRows(newItems) },
    { op: 'rows.insert', table: T.files, rows: [{ [F.file]: 'price-list.csv', [F.content]: csv(items) }, { [F.file]: 'price-list-updated.csv', [F.content]: csv(newItems) }] },
    { op: 'query.create', name: Q.changes, description: t('Items whose price changed between the two files.', 'Les articles dont le prix a changé entre les deux fichiers.'),
      sql: `SELECT [${T.prices}].[${F.code}], [${T.prices}].[${F.item}], [${T.prices}].[${F.price}] AS [${F.oldPrice}], [${T.updated}].[${F.price}] AS [${F.newPrice}], Round(([${T.updated}].[${F.price}] - [${T.prices}].[${F.price}]) / [${T.prices}].[${F.price}] * 100, 1) AS [${F.change}] FROM [${T.prices}] INNER JOIN [${T.updated}] ON [${T.prices}].[${F.code}] = [${T.updated}].[${F.code}] WHERE [${T.updated}].[${F.price}] <> [${T.prices}].[${F.price}]` },
  ];

  // --- Forms ---
  const priceCols = [[t('Code', 'Code'), F.code, 3], [t('Item', 'Article'), F.item, 9], [t('Unit price', 'Prix unitaire'), F.price, 3.2, { Format: 'currency', TextAlign: 'right' }], [t('Lead days', 'Délai (jours)'), F.lead, 3, { TextAlign: 'right' }]];
  const forms = [];
  forms.push(card(FORM.files, t('The text of the two CSV files, to copy and save', 'Le texte des deux fichiers CSV, à copier et enregistrer'), table(T.files), t('Sample files', 'Fichiers exemples'), t('Select the text, copy it (Ctrl+A, Ctrl+C), paste it in Notepad and save it with the name above', 'Sélectionnez le texte, copiez-le (Ctrl+A, Ctrl+C), collez-le dans le Bloc-notes et enregistrez-le sous le nom ci-dessus'),
      [fld(F.file, t('File name', 'Nom du fichier'), 17.6, { props: { Locked: true } }), fld(F.content, t('Text of the file', 'Texte du fichier'), 17.6, { height: 8, props: { Locked: true, FontName: 'Consolas', ScrollBars: 'vertical' } })]),
    list(FORM.suppliers, t('The suppliers', 'Les fournisseurs'), table(T.suppliers), t('Suppliers', 'Fournisseurs'), t('The base to share in lessons 6 to 8', 'La base à partager dans les leçons 6 à 8'),
      [[t('No.', 'N°'), F.supId, 1.4, { TextAlign: 'right' }], [t('Supplier', 'Fournisseur'), F.name, 6.4], [t('Contact', 'Contact'), F.contact, 5], [t('City', 'Ville'), F.city, 4]], { props: { OrderBy: F.name } }),
    list(sol(1), t('Solution of lesson 1: what the linked table shows', 'Solution de la leçon 1 : ce que montre la table liée'), table(T.prices), t('Linked table', 'Table liée'),
      t('A linked table is read-only: a change is refused. This list stands for it', 'Une table liée est en lecture seule : une modification est refusée. Cette liste la représente'), priceCols, { props: { AllowEdits: false, OrderBy: F.code } }),
    list(sol(2), t('Solution of lesson 2: the imported table, which can be edited', 'Solution de la leçon 2 : la table importée, que l\'on peut modifier'), table(T.prices), t('Imported table', 'Table importée'),
      t('An imported table is a copy inside the base: you can edit it', 'Une table importée est une copie dans la base : vous pouvez la modifier'), priceCols, { props: { OrderBy: F.code } }),
    list(sol(3), t('Solution of lesson 3: the prices after the file changed', 'Solution de la leçon 3 : les prix après le changement du fichier'), table(T.updated), t('Updated price list', 'Tarif mis à jour'),
      t('What the linked table shows once it reads the updated file', 'Ce que la table liée montre quand elle lit le fichier mis à jour'), priceCols, { props: { AllowEdits: false, OrderBy: F.code } }),
    list(sol(4), t('Solution of lesson 4: the rows of the exported query', 'Solution de la leçon 4 : les lignes de la requête exportée'), query(Q.changes), t('Price changes', 'Changements de prix'), t('What the Excel sheet holds after the export', 'Ce que contient la feuille Excel après l\'exportation'),
      [[t('Code', 'Code'), F.code, 3], [t('Item', 'Article'), F.item, 8], [t('Old price', 'Ancien prix'), F.oldPrice, 3, { Format: 'currency', TextAlign: 'right' }], [t('New price', 'Nouveau prix'), F.newPrice, 3, { Format: 'currency', TextAlign: 'right' }], [t('Change %', 'Variation %'), F.change, 2.6, { TextAlign: 'right' }]], { props: { AllowEdits: false, OrderBy: F.code } }),
    list(sol(5), t('Solution of lesson 5: the local table after Convert to Local Table', 'Solution de la leçon 5 : la table locale après Convertir en table locale'), table(T.prices), t('Local table', 'Table locale'),
      t('The data stays and the table is now yours to edit', 'Les données restent et la table est maintenant à vous pour la modifier'), priceCols, { props: { OrderBy: F.code } }));

  // Text forms: the steps of a lesson, one per line.
  const stepsForm = (name, description, title, subtitle, steps) => {
    const rowH = 1.5, hgt = steps.length * rowH + 0.8;
    return k.recordForm(name, description, { source: null, width: 20, title, sub: subtitle, height: hgt, close: t('Close', 'Fermer'), fields: steps.map((s, i) =>
      k.ctl('label', `lblStep${i + 1}`, 1.2, 0.5 + i * rowH, 17.6, rowH - 0.2, { Caption: `${i + 1}. ${s}`, FontName: k.S.fontBody, FontSize: 11, ForeColor: k.S.ink })) });
  };
  forms.push(stepsForm(sol(6), t('Solution of lesson 6: make a runtime copy', 'Solution de la leçon 6 : faire une copie runtime'), t('Save for runtime', 'Enregistrer pour le runtime'), t('Users run the forms and cannot change the design', 'Les utilisateurs exécutent les formulaires et ne peuvent pas changer la conception'), [
    t(`In File > Options > Current Database, set the application title and choose ${FORM.suppliers} as the Display Form.`, `Dans Fichier > Options > Base de données active, réglez le titre de l'application et choisissez ${FORM.suppliers} comme Afficher le formulaire.`),
    t('Tick Open in run mode, close the base and open it again to check what your users will see.', 'Cochez Ouvrir en mode exécution, fermez la base puis rouvrez-la pour vérifier ce que verront vos utilisateurs.'),
    t('Choose File > Save for runtime (*.basecraftr). Your own .basecraft stays open.', 'Choisissez Fichier > Enregistrer pour le runtime (*.basecraftr). Votre .basecraft reste ouvert.'),
    t('Give the .basecraftr file to your users: a double-click opens it with no design tools. Keep the .basecraft, it is the one you design in.', 'Donnez le fichier .basecraftr à vos utilisateurs : un double-clic l\'ouvre sans outils de conception. Gardez le .basecraft, c\'est celui où vous concevez.')]),
  stepsForm(sol(7), t('Solution of lesson 7: serve the base on the network', 'Solution de la leçon 7 : mettre la base en réseau'), t('Serve on the network', 'Servir sur le réseau'), t('People use it in Chrome or Edge, with nothing to install', 'Les gens l\'utilisent dans Chrome ou Edge, sans rien installer'), [
    t('Open the base and enable its content (macros and Python are active content: the base is not served without it).', 'Ouvrez la base et activez son contenu (les macros et Python sont du contenu actif : sans cela la base n\'est pas servie).'),
    t('Choose File > Serve on the network, then Choose what to publish and tick the forms people may open.', 'Choisissez Fichier > Servir sur le réseau, puis Choisir ce qu\'il faut publier et cochez les formulaires que les gens peuvent ouvrir.'),
    t('Add an account: a name, a password of 10 characters at least, and its roles.', 'Ajoutez un compte : un nom, un mot de passe d\'au moins 10 caractères, et ses rôles.'),
    t('Keep the port 8443, choose This PC only to try, or Everyone on the network to share, and click Start serving.', 'Gardez le port 8443, choisissez Ce PC uniquement pour essayer, ou Tout le monde sur le réseau pour partager, puis cliquez sur Démarrer le service.'),
    t('In Chrome or Edge, open https://this-pc:8443/ with the address the panel gives, accept the certificate warning once, and sign in. The base must stay open.', 'Dans Chrome ou Edge, ouvrez https://ce-pc:8443/ avec l\'adresse que donne le panneau, acceptez une fois l\'avertissement de certificat et connectez-vous. La base doit rester ouverte.')]),
  stepsForm(sol(8), t('Solution of lesson 8: save the base for Access', 'Solution de la leçon 8 : enregistrer la base pour Access'), t('Save As Access', 'Enregistrer sous Access'), t('A copy that Microsoft Access opens', 'Une copie que Microsoft Access ouvre'), [
    t('Use a Windows PC where Microsoft Access is installed (elsewhere BaseCraft writes a folder to finish in Access).', 'Utilisez un PC Windows où Microsoft Access est installé (ailleurs BaseCraft écrit un dossier à terminer dans Access).'),
    t('Choose File > Save As > Access Database (.accdb) and name the file.', 'Choisissez Fichier > Enregistrer sous > Base de données Access (.accdb) et nommez le fichier.'),
    t('Open the .accdb in Access: tables, relationships, queries, linked tables, forms, reports, macros and VBA code are there.', 'Ouvrez le .accdb dans Access : tables, relations, requêtes, tables liées, formulaires, états, macros et code VBA s\'y trouvent.'),
    t('Code written in Python is kept as comments in the VBA code: it does not run in Access.', 'Le code écrit en Python est gardé en commentaires dans le code VBA : il ne s\'exécute pas dans Access.')]));

  // --- Lessons ---
  const lessons = [
    { title: t('Link a CSV file', 'Lier un fichier CSV'), example: ex('form', FORM.files), solution: ex('form', sol(1)),
      explanation: t('A linked table reads a file where it is: nothing is copied into the base. The link keeps the file\'s full path, so leave the file in its place. A linked table is read-only; BaseCraft never writes to the file.',
        'Une table liée lit un fichier là où il se trouve : rien n\'est copié dans la base. Le lien garde le chemin complet du fichier, laissez donc le fichier à sa place. Une table liée est en lecture seule ; BaseCraft n\'écrit jamais dans le fichier.'),
      exercise: t('Save the text of price-list.csv as a file. In External Data > Text File, pick it, choose Link to the data source by creating a linked table, and name it PriceList.', 'Enregistrez le texte de price-list.csv comme fichier. Dans Données externes > Fichier texte, choisissez-le, cochez Lier à la source de données en créant une table liée, et nommez-la PriceList.') },
    { title: t('Import a CSV file', 'Importer un fichier CSV'), example: ex('form', FORM.files), solution: ex('form', sol(2)),
      explanation: t('Importing copies the rows into a table of the base. The file is no longer needed, and the copy can be edited. The wizard shows how each field is read: check the delimiter, the field names row and each field\'s type.',
        'Importer copie les lignes dans une table de la base. Le fichier n\'est plus nécessaire et la copie peut être modifiée. L\'assistant montre comment chaque champ est lu : vérifiez le séparateur, la ligne des noms de champs et le type de chaque champ.'),
      exercise: t('Import price-list.csv into a new table named ImportedPrices. Check the decimal separator and the encoding (UTF-8), make UnitPrice a Currency field, then change one price in the datasheet.', 'Importez price-list.csv dans une nouvelle table nommée ImportedPrices. Vérifiez le séparateur décimal et l\'encodage (UTF-8), faites de PrixUnitaire un champ Monétaire, puis modifiez un prix dans la feuille de données.') },
    { title: t('A file that changes', 'Un fichier qui change'), example: ex('form', FORM.files), solution: ex('form', sol(3)),
      explanation: t('When a linked file\'s size or date changes, the next read shows the new content: no refresh needed. Change Source in the Linked Table Manager points the link to another file of the same kind, keeping its settings.',
        'Quand la taille ou la date d\'un fichier lié change, la lecture suivante montre le nouveau contenu : aucune actualisation n\'est nécessaire. Modifier la source, dans le Gestionnaire de tables liées, dirige le lien vers un autre fichier du même type, en gardant ses réglages.'),
      exercise: t('With PriceList linked, save the text of price-list-updated.csv over price-list.csv and open the table again. Then save it as its own file and use Change Source to point the link at it.', 'Avec PriceList liée, enregistrez le texte de price-list-updated.csv à la place de price-list.csv et rouvrez la table. Puis enregistrez-le comme fichier à part et utilisez Modifier la source pour y diriger le lien.') },
    { title: t('Export to Excel', 'Exporter vers Excel'), example: ex('query', Q.changes), solution: ex('form', sol(4)),
      explanation: t('External Data > Export sends a table or a query to Excel or a text file, as it is shown. An Excel sheet can be linked in its turn: pick Excel instead of Text File in the link wizard. Only .xlsx and .xlsm files are read.',
        'Données externes > Exporter envoie une table ou une requête vers Excel ou un fichier texte, telle qu\'elle est affichée. Une feuille Excel peut à son tour être liée : choisissez Excel au lieu de Fichier texte dans l\'assistant de liaison. Seuls les fichiers .xlsx et .xlsm sont lus.'),
      exercise: t(`Export the ${Q.changes} query to an Excel workbook, open it in Excel, then link that workbook in BaseCraft as a table named PriceChanges.`, `Exportez la requête ${Q.changes} dans un classeur Excel, ouvrez-le dans Excel, puis liez ce classeur dans BaseCraft sous le nom PriceChanges.`) },
    { title: t('Linked Table Manager', 'Gestionnaire de tables liées'), example: ex('form', FORM.files), solution: ex('form', sol(5)),
      explanation: t('The Linked Table Manager lists every link, with its file and its state, such as File not found. Refresh Link reads the file again at once; Convert to Local Table imports the current content so you can edit it.',
        'Le Gestionnaire de tables liées liste chaque lien, avec son fichier et son état, comme Fichier introuvable. Actualiser le lien relit le fichier tout de suite ; Convertir en table locale importe le contenu actuel pour que vous puissiez le modifier.'),
      exercise: t('Open the Linked Table Manager (External Data), find PriceList and read its file and state. Then use Convert to Local Table and change one price.', 'Ouvrez le Gestionnaire de tables liées (Données externes), trouvez PriceList et lisez son fichier et son état. Puis utilisez Convertir en table locale et modifiez un prix.') },
    { title: t('A runtime copy', 'Une copie runtime'), example: ex('form', FORM.suppliers), solution: ex('form', sol(6)),
      explanation: t('A .basecraftr file opens in runtime mode: users run your forms, reports and macros but cannot change the design. Save for runtime writes a checked copy and keeps your own .basecraft open.',
        'Un fichier .basecraftr s\'ouvre en mode runtime : les utilisateurs exécutent vos formulaires, états et macros mais ne peuvent pas changer la conception. Enregistrer pour le runtime écrit une copie vérifiée et laisse votre .basecraft ouvert.'),
      exercise: t(`Set ${FORM.suppliers} as the Display Form, then File > Save for runtime. Open the .basecraftr file and see which tools are missing.`, `Choisissez ${FORM.suppliers} comme formulaire à afficher, puis Fichier > Enregistrer pour le runtime. Ouvrez le fichier .basecraftr et regardez quels outils manquent.`) },
    { title: t('Serve on the network', 'Servir sur le réseau'), example: ex('form', FORM.suppliers), solution: ex('form', sol(7)),
      explanation: t('Serve on the network lets people use your open base in Chrome or Edge, with a BaseCraft account of your PC. Nothing is installed on their side. The base must stay open on your PC while they work. A form is only usable there once its tables can be read: publish the tables it needs too.',
        'Servir sur le réseau permet aux gens d\'utiliser votre base ouverte dans Chrome ou Edge, avec un compte BaseCraft de votre PC. Rien n\'est installé de leur côté. La base doit rester ouverte sur votre PC pendant qu\'ils travaillent. Un formulaire n\'y est utilisable que si ses tables peuvent être lues : publiez aussi les tables dont il a besoin.'),
      exercise: t(`Publish ${FORM.suppliers}, add an account, start serving for This PC only and open the address in your browser.`, `Publiez ${FORM.suppliers}, ajoutez un compte, démarrez le service pour Ce PC uniquement et ouvrez l'adresse dans votre navigateur.`) },
    { title: t('Save for Access', 'Enregistrer pour Access'), example: ex('form', FORM.suppliers), solution: ex('form', sol(8)),
      explanation: t('Save As > Access Database writes a copy that Microsoft Access opens, with the tables, relationships, queries, forms, reports and macros. It works best on Windows with Access installed. Keep working in the .basecraft.',
        'Enregistrer sous > Base de données Access écrit une copie que Microsoft Access ouvre, avec les tables, relations, requêtes, formulaires, états et macros. Cela fonctionne mieux sous Windows avec Access installé. Continuez à travailler dans le .basecraft.'),
      exercise: t('Save this base as an .accdb file, then open it in Access and look at the objects that came across.', 'Enregistrez cette base en fichier .accdb, puis ouvrez-la dans Access et regardez les objets qui sont passés.') },
  ];

  const names = lessonNames(t);
  const texts = commonTexts(t, meta.title[lang], t('Supplier price lists: link, import, export and share a base', 'Tarifs de fournisseurs : lier, importer, exporter et partager une base'));
  const tut = tutorial(k, names, texts, lessons);
  ops.push(...forms, ...tut.ops, tut.home);
  const nav = [
    [t('Start here', 'Pour commencer'), [`form:${names.form}`, `table:${names.table}`]],
    [t('Examples', 'Exemples'), [`form:${FORM.files}`, `form:${FORM.suppliers}`, `query:${Q.changes}`]],
    [t('Solutions', 'Solutions'), [1, 2, 3, 4, 5, 6, 7, 8].map((i) => `form:${sol(i)}`)],
    [t('Data', 'Données'), [T.suppliers, T.prices, T.updated, T.files].map((x) => `table:${x}`)],
    [t('Behind the scenes', 'Dans les coulisses'), [`query:${names.query}`, `macro:${names.macroExample}`, `macro:${names.macroSolution}`, `module:${names.module}`]],
  ];
  return { title: meta.title[lang], ops, startup: { appTitle: meta.title[lang], startupForm: names.form }, nav };
}
