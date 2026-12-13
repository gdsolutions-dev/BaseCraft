// T04 "Advanced queries" (theme: the online shop of T03, own copy). Crosstab and action queries are written straight into the file (directQueries):
// the command line refuses them. The action queries work on a sandbox table, which the "Reset data" button restores from the real Products table.
import { kit, STYLES, text, long, int, money, yes, table } from '../lib.mjs';
import { tutorial } from '../tutorial.mjs';
import { shopTables } from '../data/shop.mjs';
import { commonTexts, lessonNames } from '../data/tutorial-texts.mjs';
import { formHelpers } from '../data/forms.mjs';
import { solName, ex } from '../data/helpers.mjs';

export const meta = {
  id: 't04', series: 'tutorial', order: 4, style: 'studio', icon: 'GitMerge',
  category: { en: 'Tutorials', fr: 'Tutoriels' },
  title: { en: 'Advanced queries', fr: 'Requêtes avancées' },
  description: { en: 'Nine short lessons on crosstab, union, subqueries, make-table, append, update and delete queries on a sandbox you can reset, and on finding duplicates and unmatched rows, with an online shop as the example.',
    fr: 'Neuf courtes leçons sur les requêtes analyse croisée, union, sous-requêtes, création de table, ajout, mise à jour et suppression sur un bac à sable qu\'on peut réinitialiser, et sur la recherche de doublons et de lignes sans correspondance, avec une boutique en ligne en exemple.' },
  tags: { en: ['tutorial', 'queries', 'crosstab', 'union', 'subquery', 'action queries', 'duplicates'], fr: ['tutoriel', 'requêtes', 'analyse croisée', 'union', 'sous-requête', 'requêtes action', 'doublons'] },
};

export function build(lang) {
  const t = (en, fr) => (lang === 'fr' ? fr : en);
  const J = JSON.stringify;
  const k = kit(STYLES[meta.style]);
  const { T, F, ops, statuses } = shopTables(t, { subscribers: true });
  const sol = solName(t);
  const h = formHelpers(k, t);
  const amount = `${T.lines}.${F.qty} * ${T.lines}.${F.unitPrice}`;
  const SB = t('SandboxProducts', 'ProduitsBac'), NEW = t('NewArrivals', 'Nouveautés');
  const MADE = [t('ExpensiveProducts', 'ProduitsChers'), t('FrenchCustomers', 'ClientsFrançais')];   // tables the make-table queries create
  const FR = 'France';
  const prodRows = ops.find((o) => o.op === 'rows.insert' && o.table === T.products).rows;
  const sandboxFields = () => [long(F.productId, { primaryKey: true }), text(F.product, 80), long(F.categoryId), money(F.price, { format: 'Currency' }), int(F.stock), yes(F.discontinued, { defaultValue: 'False' })];
  const cols = [F.productId, F.product, F.categoryId, F.price, F.stock, F.discontinued];
  const withId = (rows, base = 0) => rows.map((r, i) => ({ [F.productId]: base + i + 1, ...r }));
  ops.push(
    { op: 'table.create', name: SB, description: t('The sandbox: a copy of Products that the action queries change. The Reset data button restores it.', 'Le bac à sable : une copie de Produits que les requêtes action modifient. Le bouton Réinitialiser les données le restaure.'), fields: sandboxFields() },
    { op: 'table.create', name: NEW, description: t('New products waiting to be appended to the sandbox.', 'Nouveaux produits en attente d\'ajout au bac à sable.'), fields: sandboxFields() },
    { op: 'rows.insert', table: SB, rows: withId(prodRows) },
    { op: 'rows.insert', table: NEW, rows: [[t('Tea towel', 'Torchon'), 0, 6.5, 40], [t('Mixing bowl', 'Saladier'), 0, 14, 25], [t('Garden gloves', 'Gants de jardin'), 1, 9.5, 60], [t('Pencil case', 'Trousse'), 2, 7.5, 35], [t('Pocket kite', 'Cerf-volant de poche'), 3, 11, 20]]
      .map(([n, c, p, s], i) => ({ [F.productId]: 101 + i, [F.product]: n, [F.categoryId]: c + 1, [F.price]: p, [F.stock]: s, [F.discontinued]: false })) });
  const colList = cols.map((c) => `[${c}]`).join(', ');
  ops.push({ op: 'module.create', name: t('Sandbox', 'BacÀSable'), description: t('Restores the sandbox table from the real Products table.', 'Restaure la table du bac à sable à partir de la vraie table Produits.'), code: `${J('Restores the sandbox from the real Products table: used by the Reset data button.')}


def reset_sandbox():
    ${J('Empties the sandbox, copies the products again and deletes the tables the make-table queries created.')}
    db.execute(${J(`DELETE FROM [${SB}]`)})
    db.execute(${J(`INSERT INTO [${SB}] (${colList}) SELECT ${colList} FROM [${T.products}]`)})
    docmd.set_warnings(False)
    failed = []
    for name in ${J(MADE)}:
        try:
            db.open_recordset(f"SELECT 1 FROM [{name}]")
        except Exception:
            continue   # that table was never made
        try:
            docmd.delete_object("table", name)
        except Exception:
            failed.append(name)   # for example still open in a window
    try:
        me.requery()
    except Exception:
        pass
    if failed:
        msgbox(${J(t('The sandbox is back to its original data, but these tables could not be deleted (close them and try again): ', 'Le bac à sable a retrouvé ses données d\'origine, mais ces tables n\'ont pas pu être supprimées (fermez-les et réessayez) : '))} + ", ".join(failed))
    else:
        msgbox(${J(t('The sandbox is back to its original data.', 'Le bac à sable a retrouvé ses données d\'origine.'))})
` });

  // --- Selection queries (through the command line) ---
  const person = `${T.customers}.${F.first} & " " & ${T.customers}.${F.last}`;
  const Q = { cross: t('qrySalesCrosstab', 'qryVentesCroisées'), union: t('qryContacts', 'qryContacts'), sub: t('qryAboveAveragePrice', 'qryPrixAuDessusDeLaMoyenne'), make: t('qryMakeExpensiveProducts', 'qryCréerProduitsChers'),
    append: t('qryAppendNewArrivals', 'qryAjouterNouveautés'), update: t('qryRaiseKitchenPrices', 'qryAugmenterPrixCuisine'), del: t('qryDeleteDiscontinued', 'qrySupprimerAbandonnés'),
    dup: t('qryDuplicateEmails', 'qryCourrielsEnDouble'), unmatched: t('qryCustomersWithoutOrders', 'qryClientsSansCommande') };
  const sel = [
    [Q.union, t('Everyone we can write to: customers and subscribers, each address once (UNION).', 'Tous ceux à qui écrire : clients et abonnés, chaque adresse une seule fois (UNION).'),
      `SELECT ${person} AS ${t('FullName', 'NomComplet')}, ${T.customers}.${F.email} FROM ${T.customers} UNION SELECT ${T.subscribers}.${F.name}, ${T.subscribers}.${F.email} FROM ${T.subscribers}`],
    [sol(2), t('Solution of lesson 2: the same list with a Source column, keeping every row (UNION ALL).', 'Solution de la leçon 2 : la même liste avec une colonne Source, en gardant toutes les lignes (UNION ALL).'),
      `SELECT ${person} AS ${t('FullName', 'NomComplet')}, ${T.customers}.${F.email}, "${t('Customer', 'Client')}" AS Source FROM ${T.customers} UNION ALL SELECT ${T.subscribers}.${F.name}, ${T.subscribers}.${F.email}, "${t('Subscriber', 'Abonné')}" FROM ${T.subscribers}`],
    [Q.sub, t('Products priced above the average price (a subquery in the criterion).', 'Produits plus chers que le prix moyen (une sous-requête dans le critère).'),
      `SELECT ${F.product}, ${F.price} FROM ${T.products} WHERE ${F.price} > (SELECT Avg(${F.price}) FROM ${T.products}) ORDER BY ${F.price} DESC`],
    [sol(3), t('Solution of lesson 3: customers who ordered in the last 60 days (IN with a subquery).', 'Solution de la leçon 3 : clients qui ont commandé ces 60 derniers jours (IN avec une sous-requête).'),
      `SELECT ${F.last}, ${F.first}, ${F.city} FROM ${T.customers} WHERE ${F.customerId} IN (SELECT ${F.customerId} FROM ${T.orders} WHERE ${F.orderDate} >= Date() - 60) ORDER BY ${F.last}`],
    [Q.dup, t('Email addresses that appear more than once in Customers.', 'Adresses courriel qui apparaissent plusieurs fois dans Clients.'),
      `SELECT ${F.email}, Count(*) AS ${t('Copies', 'Occurrences')} FROM ${T.customers} GROUP BY ${F.email} HAVING Count(*) > 1 ORDER BY ${F.email}`],
    [sol(8), t('Solution of lesson 8: customers entered twice, found by first name, last name and city.', 'Solution de la leçon 8 : clients saisis deux fois, trouvés par prénom, nom et ville.'),
      `SELECT ${F.first}, ${F.last}, ${F.city}, Count(*) AS ${t('Copies', 'Occurrences')} FROM ${T.customers} GROUP BY ${F.first}, ${F.last}, ${F.city} HAVING Count(*) > 1 ORDER BY ${F.last}`],
    [Q.unmatched, t('Customers who never ordered: an outer join, keeping the rows with no match on the right.', 'Clients qui n\'ont jamais commandé : une jointure externe, en gardant les lignes sans correspondance à droite.'),
      `SELECT ${T.customers}.${F.last}, ${T.customers}.${F.first}, ${T.customers}.${F.city} FROM ${T.customers} LEFT JOIN ${T.orders} ON ${T.customers}.${F.customerId} = ${T.orders}.${F.customerId} WHERE ${T.orders}.${F.orderId} IS NULL ORDER BY ${T.customers}.${F.last}`],
    [sol(9), t('Solution of lesson 9: products nobody ever ordered.', 'Solution de la leçon 9 : produits que personne n\'a jamais commandés.'),
      `SELECT ${T.products}.${F.product}, ${T.products}.${F.price} FROM ${T.products} LEFT JOIN ${T.lines} ON ${T.products}.${F.productId} = ${T.lines}.${F.productId} WHERE ${T.lines}.${F.lineId} IS NULL ORDER BY ${T.products}.${F.product}`],
  ];
  for (const [name, description, sql] of sel) ops.push({ op: 'query.create', name, description, sql });

  // --- Crosstab and action queries (written straight into the file) ---
  const statusCols = `"${statuses[0]}", "${statuses[1]}", "${statuses[2]}", "${statuses[3]}"`;
  const directQueries = [
    { name: Q.cross, description: t('Sales per category (rows) and year (columns): a crosstab.', 'Ventes par catégorie (lignes) et par année (colonnes) : une requête analyse croisée.'),
      sql: `TRANSFORM Sum(${amount}) AS ${t('Sales', 'Ventes')} SELECT ${T.categories}.${F.category} FROM ${T.categories} INNER JOIN (${T.products} INNER JOIN (${T.orders} INNER JOIN ${T.lines} ON ${T.orders}.${F.orderId} = ${T.lines}.${F.orderId}) ON ${T.products}.${F.productId} = ${T.lines}.${F.productId}) ON ${T.categories}.${F.categoryId} = ${T.products}.${F.categoryId} GROUP BY ${T.categories}.${F.category} PIVOT Format(${T.orders}.${F.orderDate}, "yyyy")` },
    { name: sol(1), description: t('Solution of lesson 1: number of orders per country (rows) and status (columns).', 'Solution de la leçon 1 : nombre de commandes par pays (lignes) et par statut (colonnes).'),
      sql: `TRANSFORM Count(${T.orders}.${F.orderId}) AS ${t('Orders', 'NbCommandes')} SELECT ${T.customers}.${F.country} FROM ${T.customers} INNER JOIN ${T.orders} ON ${T.customers}.${F.customerId} = ${T.orders}.${F.customerId} GROUP BY ${T.customers}.${F.country} PIVOT ${T.orders}.${F.status} In (${statusCols})` },
    { name: Q.make, description: t('Make-table: copies the products of 25 or more into a new table ExpensiveProducts.', 'Création de table : copie les produits à 25 ou plus dans une nouvelle table ProduitsChers.'),
      sql: `SELECT ${F.productId}, ${F.product}, ${F.price} INTO [${MADE[0]}] FROM [${SB}] WHERE ${F.price} >= 25` },
    { name: sol(4), description: t('Solution of lesson 4: make-table of the French customers into FrenchCustomers.', 'Solution de la leçon 4 : création de table des clients français dans ClientsFrançais.'),
      sql: `SELECT ${F.customerId}, ${F.last}, ${F.first}, ${F.city} INTO [${MADE[1]}] FROM ${T.customers} WHERE ${F.country} = "${FR}"` },
    { name: Q.append, description: t('Append: adds the new arrivals to the sandbox.', 'Ajout : ajoute les nouveautés au bac à sable.'),
      sql: `INSERT INTO [${SB}] (${colList}) SELECT ${colList} FROM [${NEW}]` },
    { name: sol(5), description: t('Solution of lesson 5: appends a copy of every Toys product, with "Copy of" in front of the name.', 'Solution de la leçon 5 : ajoute une copie de chaque produit Jouets, avec « Copie de » devant le nom.'),
      sql: `INSERT INTO [${SB}] (${colList}) SELECT [${F.productId}] + 1000, "${t('Copy of ', 'Copie de ')}" & [${F.product}], [${F.categoryId}], [${F.price}], [${F.stock}], [${F.discontinued}] FROM [${SB}] WHERE [${F.categoryId}] = 4` },
    { name: Q.update, description: t('Update: raises the price of Kitchen products by 5%.', 'Mise à jour : augmente de 5 % le prix des produits Cuisine.'),
      sql: `UPDATE [${SB}] SET ${F.price} = ${F.price} * 1.05 WHERE ${F.categoryId} = 1` },
    { name: sol(6), description: t('Solution of lesson 6: marks as discontinued the products with no stock.', 'Solution de la leçon 6 : marque comme abandonnés les produits sans stock.'),
      sql: `UPDATE [${SB}] SET ${F.discontinued} = True WHERE ${F.stock} = 0` },
    { name: Q.del, description: t('Delete: removes the discontinued products from the sandbox.', 'Suppression : retire les produits abandonnés du bac à sable.'),
      sql: `DELETE FROM [${SB}] WHERE ${F.discontinued} = True` },
    { name: sol(7), description: t('Solution of lesson 7: deletes the products priced under 10 with a stock under 40.', 'Solution de la leçon 7 : supprime les produits à moins de 10 dont le stock est inférieur à 40.'),
      sql: `DELETE FROM [${SB}] WHERE ${F.price} < 10 AND ${F.stock} < 40` },
  ];

  // --- Sandbox form ---
  const W = 24, FN = t('frmSandbox', 'frmBacÀSable');
  const hint = t('Reset data restores this table from Products and deletes the tables made by the make-table queries.', 'Réinitialiser les données restaure cette table à partir de Produits et supprime les tables créées par les requêtes de création de table.');
  const form = h.list(FN, t('The sandbox table with the Reset data button.', 'La table du bac à sable avec le bouton Réinitialiser les données.'), table(SB), t('Sandbox', 'Bac à sable'), t('Run an action query, look here, then reset', 'Lancez une requête action, regardez ici, puis réinitialisez'),
    [[t('No.', 'N°'), F.productId, 1.6, { TextAlign: 'right' }], [t('Product', 'Produit'), F.product, 8], [t('Category', 'Catégorie'), F.categoryId, 2.6, { TextAlign: 'right' }],
      [t('Price', 'Prix'), F.price, 3, { Format: 'currency', TextAlign: 'right' }], [t('Stock', 'Stock'), F.stock, 2.4, { TextAlign: 'right' }], [t('Discontinued', 'Abandonné'), F.discontinued, 3.2, { check: true }]],
    { titleWidth: W - 9, props: { Caption: t('Sandbox', 'Bac à sable') },
      headExtra: [k.button('btnReset', W - k.S.gutter - 6.5, 0.7, 6.5, t('Reset data', 'Réinitialiser les données'), { embedded: { formatVersion: '1.0', items: [] } })],
      footExtra: [k.label('lblHint', k.S.gutter, 0.4, 17, hint)] });
  form.doc.sections[0].controls.find((c) => c.name === 'btnReset').props.OnClick = '=reset_sandbox()';

  // --- Lessons ---
  const exq = (name, view) => ex('query', name, view);
  const reset = t(' Reset data (Sandbox form) starts over.', ' Réinitialiser les données (formulaire Bac à sable) permet de recommencer.');
  const lessons = [
    { title: t('Crosstab queries', 'Requêtes analyse croisée'), example: exq(Q.cross), solution: exq(sol(1)),
      explanation: t('A crosstab summarizes a value in a grid: one field gives the rows (category), another the columns (year), and a total fills the cells (Sum of the amount). In SQL it is TRANSFORM, SELECT, GROUP BY and PIVOT. Nothing is stored: the grid is computed each time.',
        'Une analyse croisée résume une valeur dans une grille : un champ donne les lignes (la catégorie), un autre les colonnes (l\'année), et un total remplit les cases (somme du montant). En SQL : TRANSFORM, SELECT, GROUP BY et PIVOT. Rien n\'est stocké : la grille est recalculée à chaque fois.'),
      exercise: t('Build a crosstab of the number of orders: countries as rows, order statuses as columns.', 'Construisez une analyse croisée du nombre de commandes : les pays en lignes, les statuts de commande en colonnes.') },
    { title: t('Union queries', 'Requêtes union'), example: exq(Q.union), solution: exq(sol(2)),
      explanation: t('UNION stacks the rows of two SELECT statements that have the same number of columns, and removes duplicate rows. UNION ALL keeps them all. A union is written in SQL view only.',
        'UNION empile les lignes de deux instructions SELECT qui ont le même nombre de colonnes, et supprime les lignes en double. UNION ALL les garde toutes. Une union s\'écrit uniquement en mode SQL.'),
      exercise: t('Change the list so that a third column Source says "Customer" or "Subscriber", and keep every row (UNION ALL). How many more rows do you get (16)?', 'Modifiez la liste pour qu\'une troisième colonne Source indique « Client » ou « Abonné », et gardez toutes les lignes (UNION ALL). Combien de lignes de plus obtenez-vous (16) ?') },
    { title: t('Subqueries', 'Sous-requêtes'), example: exq(Q.sub), solution: exq(sol(3)),
      explanation: t('A subquery is a SELECT inside another query. As a single value, it can sit in a criterion: Price > (SELECT Avg(Price) ...). As a list, it follows IN: CustomerID IN (SELECT ...). The inner query is computed first.',
        'Une sous-requête est un SELECT placé dans une autre requête. Renvoyant une seule valeur, elle peut figurer dans un critère : Prix > (SELECT Avg(Prix) ...). Renvoyant une liste, elle suit IN : ClientID IN (SELECT ...). La requête interne est calculée en premier.'),
      exercise: t('List the customers who placed an order in the last 60 days, with IN and a subquery on Orders.', 'Listez les clients qui ont passé une commande ces 60 derniers jours, avec IN et une sous-requête sur Commandes.') },
    { title: t('Make-table queries', 'Requêtes création de table'), example: exq(Q.make, 'design'), solution: exq(sol(4), 'design'),
      explanation: t('A make-table query runs a SELECT and stores its result as a new table (SELECT ... INTO). Use it for a snapshot, an archive or a report base. It works on the sandbox here: the example opens in design view, so nothing runs until you choose Run.',
        'Une requête création de table exécute un SELECT et range son résultat dans une nouvelle table (SELECT ... INTO). Elle sert à faire un instantané, une archive ou une base de rapport. Ici elle travaille sur le bac à sable : l\'exemple s\'ouvre en mode création, rien ne s\'exécute avant que vous choisissiez Exécuter.'),
      exercise: t(`Make a table FrenchCustomers (number, last name, first name, city) for the customers whose country is France.${reset}`, `Créez une table ClientsFrançais (numéro, nom, prénom, ville) pour les clients dont le pays est France.${reset}`) },
    { title: t('Append queries', 'Requêtes ajout'), example: exq(Q.append, 'design'), solution: exq(sol(5), 'design'),
      explanation: t('An append query adds rows to an existing table (INSERT INTO ... SELECT). The fields are matched by the list you give. Run it twice and the second run is refused, because the keys already exist: that is why the sandbox has a Reset button.',
        'Une requête ajout ajoute des lignes à une table existante (INSERT INTO ... SELECT). Les champs sont associés selon la liste que vous donnez. Lancée deux fois, la seconde exécution est refusée, car les clés existent déjà : c\'est pourquoi le bac à sable a un bouton de réinitialisation.'),
      exercise: t(`Append to the sandbox a copy of every Toys product, named "Copy of ...", with its number plus 1000.${reset}`, `Ajoutez au bac à sable une copie de chaque produit Jouets, précédée de « Copie de », avec un numéro en plus de 1000.${reset}`) },
    { title: t('Update queries', 'Requêtes mise à jour'), example: exq(Q.update, 'design'), solution: exq(sol(6), 'design'),
      explanation: t('An update query changes values in many rows at once (UPDATE ... SET ... WHERE). Check the criteria first: build the same query as a select query, look at the rows it returns, then turn it into an update.',
        'Une requête mise à jour modifie des valeurs dans beaucoup de lignes à la fois (UPDATE ... SET ... WHERE). Vérifiez d\'abord les critères : construisez la même requête en sélection, regardez les lignes renvoyées, puis transformez-la en mise à jour.'),
      exercise: t(`Mark as discontinued every sandbox product whose stock is 0.${reset}`, `Marquez comme abandonné chaque produit du bac à sable dont le stock est 0.${reset}`) },
    { title: t('Delete queries', 'Requêtes suppression'), example: exq(Q.del, 'design'), solution: exq(sol(7), 'design'),
      explanation: t('A delete query removes the rows that match its criteria (DELETE FROM ... WHERE). Without a criterion it removes every row. Like all action queries it asks for confirmation, and it cannot be undone.',
        'Une requête suppression retire les lignes qui respectent ses critères (DELETE FROM ... WHERE). Sans critère, elle retire toutes les lignes. Comme toute requête action, elle demande confirmation et ne peut pas être annulée.'),
      exercise: t(`Delete the sandbox products that cost less than 10 and have a stock under 40.${reset}`, `Supprimez les produits du bac à sable qui coûtent moins de 10 et dont le stock est inférieur à 40.${reset}`) },
    { title: t('Finding duplicates', 'Trouver les doublons'), example: exq(Q.dup), solution: exq(sol(8)),
      explanation: t('Group by the field that must be unique and keep the groups whose Count is more than 1 (HAVING Count(*) > 1). Four customers were entered twice: the email address finds them because it is identical.',
        'Regroupez sur le champ qui doit être unique et gardez les groupes dont le Compte dépasse 1 (HAVING Count(*) > 1). Quatre clients ont été saisis deux fois : l\'adresse courriel les trouve car elle est identique.'),
      exercise: t('Find the same duplicates without using the email address: group by first name, last name and city.', 'Trouvez les mêmes doublons sans utiliser l\'adresse courriel : regroupez par prénom, nom et ville.') },
    { title: t('Finding unmatched rows', 'Lignes sans correspondance'), example: exq(Q.unmatched), solution: exq(sol(9)),
      explanation: t('Join the two tables with a left outer join, then keep the rows where the right side is empty (Is Null): they have no match. It finds customers without orders, products never sold, or orphan records.',
        'Joignez les deux tables par une jointure externe gauche, puis gardez les lignes dont le côté droit est vide (Est Null) : elles n\'ont pas de correspondance. On trouve ainsi les clients sans commande, les produits jamais vendus ou les enregistrements orphelins.'),
      exercise: t('Which products were never ordered? Join Products to OrderLines and keep the products with no line.', 'Quels produits n\'ont jamais été commandés ? Joignez Produits à LignesCommande et gardez les produits sans ligne.') },
  ];

  const names = lessonNames(t);
  const texts = commonTexts(t, meta.title[lang], t('Online shop: crosstab, union, subqueries and action queries', 'Boutique en ligne : analyse croisée, union, sous-requêtes et requêtes action'));
  const tut = tutorial(k, names, texts, lessons);
  ops.push(...tut.ops, form, tut.home);
  const nav = [
    [t('Start here', 'Pour commencer'), [`form:${names.form}`, `table:${names.table}`, `form:${FN}`]],
    [t('Examples', 'Exemples'), [...Object.values(Q).map((x) => `query:${x}`), ...[T.categories, T.products, T.customers, T.orders, T.lines, T.subscribers, SB, NEW].map((x) => `table:${x}`)]],
    [t('Solutions', 'Solutions'), Array.from({ length: 9 }, (_, i) => `query:${sol(i + 1)}`)],
    [t('Behind the scenes', 'Dans les coulisses'), [`query:${names.query}`, `macro:${names.macroExample}`, `macro:${names.macroSolution}`, `module:${names.module}`, `module:${t('Sandbox', 'BacÀSable')}`]],
  ];
  return { title: meta.title[lang], ops, directQueries, startup: { appTitle: meta.title[lang], startupForm: names.form }, nav,
    relationsLayout: { [T.categories]: { x: 24, y: 24 }, [T.products]: { x: 290, y: 24 }, [T.lines]: { x: 556, y: 24 }, [T.orders]: { x: 556, y: 280 }, [T.customers]: { x: 290, y: 280 }, [T.subscribers]: { x: 24, y: 280 } } };
}
