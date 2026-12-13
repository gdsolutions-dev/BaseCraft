// T03 "Select queries" (theme: an online shop). English and French from one structure: t(en, fr) picks the text.
import { kit, STYLES } from '../lib.mjs';
import { tutorial } from '../tutorial.mjs';
import { shopTables } from '../data/shop.mjs';
import { commonTexts, lessonNames } from '../data/tutorial-texts.mjs';
import { solName, ex } from '../data/helpers.mjs';

export const meta = {
  id: 't03', series: 'tutorial', order: 3, style: 'studio', icon: 'Search',
  category: { en: 'Tutorials', fr: 'Tutoriels' },
  title: { en: 'Select queries', fr: 'Requêtes Sélection' },
  description: { en: 'Eight short lessons on sorting, criteria, calculated fields, joins, parameters, totals, Top N and the design grid versus SQL view, with an online shop as the example.',
    fr: 'Huit courtes leçons sur le tri, les critères, les champs calculés, les jointures, les paramètres, les totaux, les N premiers et la grille de création face au mode SQL, avec une boutique en ligne en exemple.' },
  tags: { en: ['tutorial', 'queries', 'criteria', 'joins', 'totals', 'parameters', 'SQL'], fr: ['tutoriel', 'requêtes', 'critères', 'jointures', 'totaux', 'paramètres', 'SQL'] },
};

export function build(lang) {
  const t = (en, fr) => (lang === 'fr' ? fr : en);
  const k = kit(STYLES[meta.style]);
  const { T, F, ops, statuses, cats } = shopTables(t);
  const sol = solName(t);
  const amount = `${T.lines}.${F.qty} * ${T.lines}.${F.unitPrice}`;
  const A = { amount: t('Amount', 'Montant'), total: t('Total', 'Total'), orders: t('Orders', 'NbCommandes'), spent: t('Spent', 'Dépensé'), sales: t('Sales', 'Ventes'), avg: t('AveragePrice', 'PrixMoyen'),
    products: t('Products', 'NbProduits'), withTax: t('PriceWithTax', 'PrixTTC'), label: t('Label', 'Libellé'), customer: t('Customer', 'Client') };
  const custName = `${T.customers}.${F.first} & " " & ${T.customers}.${F.last}`;
  const Q = { byPrice: t('qryProductsByPrice', 'qryProduitsParPrix'), cheap: t('qryAffordableProducts', 'qryProduitsAbordables'), amounts: t('qryLineAmounts', 'qryMontantsLignes'), inner: t('qryCustomersWithOrders', 'qryClientsAvecCommandes'),
    between: t('qryOrdersBetween', 'qryCommandesEntre'), bycat: t('qrySalesByCategory', 'qryVentesParCatégorie'), top5: t('qryTop5Products', 'qryTop5Produits'), summary: t('qryOrderSummary', 'qryRésuméCommandes') };
  const prm = { start: t('[Start date]', '[Date de début]'), end: t('[End date]', '[Date de fin]'), country: t('[Which country?]', '[Quel pays ?]') };
  const qrys = [
    [Q.byPrice, t('Products with their category, most expensive first.', 'Produits avec leur catégorie, les plus chers d\'abord.'),
      `SELECT ${T.products}.${F.product}, ${T.categories}.${F.category}, ${T.products}.${F.price} FROM ${T.categories} INNER JOIN ${T.products} ON ${T.categories}.${F.categoryId} = ${T.products}.${F.categoryId} ORDER BY ${T.products}.${F.price} DESC, ${T.products}.${F.product}`],
    [sol(1), t('Solution of lesson 1: customers sorted by country, then last name.', 'Solution de la leçon 1 : clients triés par pays, puis par nom.'),
      `SELECT ${F.country}, ${F.last}, ${F.first}, ${F.city} FROM ${T.customers} ORDER BY ${F.country}, ${F.last}`],
    [Q.cheap, t('Products under 20 that are still sold, in the Kitchen or Garden category.', 'Produits de moins de 20 encore vendus, des catégories Cuisine ou Jardin.'),
      `SELECT ${T.products}.${F.product}, ${T.categories}.${F.category}, ${T.products}.${F.price} FROM ${T.categories} INNER JOIN ${T.products} ON ${T.categories}.${F.categoryId} = ${T.products}.${F.categoryId} WHERE ${T.products}.${F.price} < 20 AND ${T.products}.${F.discontinued} = False AND ${T.categories}.${F.category} IN ("${cats[0]}", "${cats[1]}") ORDER BY ${T.products}.${F.price}`],
    [sol(2), t('Solution of lesson 2: orders of the last 30 days that are not delivered yet.', 'Solution de la leçon 2 : commandes des 30 derniers jours pas encore livrées.'),
      `SELECT ${F.orderId}, ${F.customerId}, ${F.orderDate}, ${F.status} FROM ${T.orders} WHERE ${F.orderDate} >= Date() - 30 AND ${F.status} <> "${statuses[0]}" ORDER BY ${F.orderDate} DESC`],
    [Q.amounts, t('Each order line with its amount: a calculated field.', 'Chaque ligne de commande avec son montant : un champ calculé.'),
      `SELECT ${T.lines}.${F.orderId}, ${T.products}.${F.product}, ${T.lines}.${F.qty}, ${T.lines}.${F.unitPrice}, ${amount} AS ${A.amount} FROM ${T.products} INNER JOIN ${T.lines} ON ${T.products}.${F.productId} = ${T.lines}.${F.productId} ORDER BY ${T.lines}.${F.orderId}`],
    [sol(3), t('Solution of lesson 3: price with 20% tax, and a label made of name and category.', 'Solution de la leçon 3 : prix TTC à 20 %, et un libellé fait du nom et de la catégorie.'),
      `SELECT ${T.products}.${F.product} & " (" & ${T.categories}.${F.category} & ")" AS ${A.label}, ${T.products}.${F.price}, Round(${T.products}.${F.price} * 1.2, 2) AS ${A.withTax} FROM ${T.categories} INNER JOIN ${T.products} ON ${T.categories}.${F.categoryId} = ${T.products}.${F.categoryId} ORDER BY ${T.products}.${F.product}`],
    [Q.inner, t('Customers and their orders: an inner join keeps only customers who ordered.', 'Clients et leurs commandes : une jointure interne ne garde que les clients qui ont commandé.'),
      `SELECT ${T.customers}.${F.last}, ${T.customers}.${F.first}, ${T.orders}.${F.orderId}, ${T.orders}.${F.orderDate} FROM ${T.customers} INNER JOIN ${T.orders} ON ${T.customers}.${F.customerId} = ${T.orders}.${F.customerId} ORDER BY ${T.customers}.${F.last}, ${T.orders}.${F.orderDate}`],
    [sol(4), t('Solution of lesson 4: every customer, with the number of orders (0 for those who never ordered).', 'Solution de la leçon 4 : tous les clients, avec leur nombre de commandes (0 pour ceux qui n\'ont jamais commandé).'),
      `SELECT ${T.customers}.${F.last}, ${T.customers}.${F.first}, Count(${T.orders}.${F.orderId}) AS ${A.orders} FROM ${T.customers} LEFT JOIN ${T.orders} ON ${T.customers}.${F.customerId} = ${T.orders}.${F.customerId} GROUP BY ${T.customers}.${F.customerId}, ${T.customers}.${F.last}, ${T.customers}.${F.first} ORDER BY Count(${T.orders}.${F.orderId}), ${T.customers}.${F.last}`],
    [Q.between, t('Orders between two dates asked when the query runs.', 'Commandes entre deux dates demandées à l\'exécution de la requête.'),
      `SELECT ${F.orderId}, ${F.customerId}, ${F.orderDate}, ${F.status} FROM ${T.orders} WHERE ${F.orderDate} Between ${prm.start} And ${prm.end} ORDER BY ${F.orderDate}`],
    [sol(5), t('Solution of lesson 5: customers of the country you type.', 'Solution de la leçon 5 : clients du pays que vous saisissez.'),
      `SELECT ${F.last}, ${F.first}, ${F.city}, ${F.country} FROM ${T.customers} WHERE ${F.country} = ${prm.country} ORDER BY ${F.last}`],
    [Q.bycat, t('Sales per category: Group By, Sum and Count.', 'Ventes par catégorie : Regroupement, Somme et Compte.'),
      `SELECT ${T.categories}.${F.category}, Count(${T.lines}.${F.lineId}) AS ${t('Lines', 'NbLignes')}, Sum(${amount}) AS ${A.sales} FROM ${T.categories} INNER JOIN (${T.products} INNER JOIN ${T.lines} ON ${T.products}.${F.productId} = ${T.lines}.${F.productId}) ON ${T.categories}.${F.categoryId} = ${T.products}.${F.categoryId} GROUP BY ${T.categories}.${F.category} ORDER BY Sum(${amount}) DESC`],
    [sol(6), t('Solution of lesson 6: order lines, total spent and average line amount per customer.', 'Solution de la leçon 6 : lignes de commande, total dépensé et montant moyen d\'une ligne par client.'),
      `SELECT ${T.customers}.${F.last}, ${T.customers}.${F.first}, Count(${T.lines}.${F.lineId}) AS ${t('Lines', 'NbLignes')}, Sum(${amount}) AS ${A.spent}, Avg(${amount}) AS ${t('AverageLine', 'LigneMoyenne')} FROM ${T.customers} INNER JOIN (${T.orders} INNER JOIN ${T.lines} ON ${T.orders}.${F.orderId} = ${T.lines}.${F.orderId}) ON ${T.customers}.${F.customerId} = ${T.orders}.${F.customerId} GROUP BY ${T.customers}.${F.customerId}, ${T.customers}.${F.last}, ${T.customers}.${F.first} ORDER BY ${T.customers}.${F.last}`],
    [Q.top5, t('The five best-selling products (Top N).', 'Les cinq produits les plus vendus (N premiers).'),
      `SELECT TOP 5 ${T.products}.${F.product}, Sum(${T.lines}.${F.qty}) AS ${t('UnitsSold', 'UnitésVendues')}, Sum(${amount}) AS ${A.sales} FROM ${T.products} INNER JOIN ${T.lines} ON ${T.products}.${F.productId} = ${T.lines}.${F.productId} GROUP BY ${T.products}.${F.product} ORDER BY Sum(${amount}) DESC`],
    [sol(7), t('Solution of lesson 7: the ten customers who spent the most.', 'Solution de la leçon 7 : les dix clients qui ont le plus dépensé.'),
      `SELECT TOP 10 ${T.customers}.${F.last}, ${T.customers}.${F.first}, Sum(${amount}) AS ${A.spent} FROM ${T.customers} INNER JOIN (${T.orders} INNER JOIN ${T.lines} ON ${T.orders}.${F.orderId} = ${T.lines}.${F.orderId}) ON ${T.customers}.${F.customerId} = ${T.orders}.${F.customerId} GROUP BY ${T.customers}.${F.customerId}, ${T.customers}.${F.last}, ${T.customers}.${F.first} ORDER BY Sum(${amount}) DESC`],
    [Q.summary, t('One line per order: customer, city, number of lines and total, for orders above 100.', 'Une ligne par commande : client, ville, nombre de lignes et total, pour les commandes de plus de 100.'),
      `SELECT ${T.orders}.${F.orderId}, ${custName} AS ${A.customer}, ${T.customers}.${F.city}, Count(${T.lines}.${F.lineId}) AS ${t('Lines', 'NbLignes')}, Sum(${amount}) AS ${A.total} FROM ${T.customers} INNER JOIN (${T.orders} INNER JOIN ${T.lines} ON ${T.orders}.${F.orderId} = ${T.lines}.${F.orderId}) ON ${T.customers}.${F.customerId} = ${T.orders}.${F.customerId} GROUP BY ${T.orders}.${F.orderId}, ${custName}, ${T.customers}.${F.city} HAVING Sum(${amount}) > 100 ORDER BY Sum(${amount}) DESC`],
    [sol(8), t('Solution of lesson 8: orders of French customers above 100, built in the grid and read in SQL.', 'Solution de la leçon 8 : commandes de plus de 100 des clients français, construites dans la grille et lues en SQL.'),
      `SELECT ${T.orders}.${F.orderId}, ${T.customers}.${F.last}, ${T.customers}.${F.city}, Sum(${amount}) AS ${A.total} FROM ${T.customers} INNER JOIN (${T.orders} INNER JOIN ${T.lines} ON ${T.orders}.${F.orderId} = ${T.lines}.${F.orderId}) ON ${T.customers}.${F.customerId} = ${T.orders}.${F.customerId} WHERE ${T.customers}.${F.country} = "${t('France', 'France')}" GROUP BY ${T.orders}.${F.orderId}, ${T.customers}.${F.last}, ${T.customers}.${F.city} HAVING Sum(${amount}) > 100 ORDER BY Sum(${amount}) DESC`],
  ];
  for (const [name, description, sql] of qrys) ops.push({ op: 'query.create', name, description, sql });

  const lessons = [
    { title: t('Choosing fields and sorting', 'Choisir les champs et trier'), example: ex('query', Q.byPrice), solution: ex('query', sol(1)),
      explanation: t('A select query shows some fields of some tables, in the order you want. Sorting is by one or several fields, each ascending or descending: here by price, most expensive first, then by name for equal prices. The query only reads: the tables do not change.',
        'Une requête Sélection affiche certains champs de certaines tables, dans l\'ordre voulu. Le tri porte sur un ou plusieurs champs, croissant ou décroissant : ici par prix, du plus cher au moins cher, puis par nom à prix égal. La requête ne fait que lire : les tables ne changent pas.'),
      exercise: t('Create a query on Customers showing Country, LastName, FirstName and City, sorted by country and then by last name.', 'Créez une requête sur Clients qui affiche Pays, Nom, Prénom et Ville, triée par pays puis par nom.') },
    { title: t('Criteria', 'Critères'), example: ex('query', Q.cheap), solution: ex('query', sol(2)),
      explanation: t('A criterion keeps only the rows that match it: a comparison (< 20), a list (In ("Kitchen", "Garden")), a range (Between), a pattern (Like "*pot*") or Is Null. Criteria on different fields in the same row are combined with And; on separate rows of the grid, with Or. Dates: Date() is today.',
        'Un critère ne garde que les lignes qui le respectent : une comparaison (< 20), une liste (Dans ("Cuisine" ; "Jardin")), un intervalle (Entre), un motif (Comme "*pot*") ou Est Null. Des critères sur des champs différents dans la même ligne se combinent par Et ; sur des lignes séparées de la grille, par Ou. Pour les dates, Date() est aujourd\'hui.'),
      exercise: t('Create a query on Orders showing the orders of the last 30 days whose status is not Delivered, newest first (criteria: >= Date()-30 and <> "Delivered").',
        'Créez une requête sur Commandes qui affiche les commandes des 30 derniers jours dont le statut n\'est pas « Livrée », la plus récente d\'abord (critères : >= Date()-30 et <> "Livrée").') },
    { title: t('Calculated fields', 'Champs calculés'), example: ex('query', Q.amounts), solution: ex('query', sol(3)),
      explanation: t('A calculated field is an expression with a name: Amount: [Quantity] * [UnitPrice]. It can use arithmetic, text joined with &, and functions such as Round, IIf or Format. It is computed for each row, and nothing is stored in the table.',
        'Un champ calculé est une expression avec un nom : Montant: [Quantité] * [PrixUnitaire]. Elle peut utiliser l\'arithmétique, du texte assemblé avec &, et des fonctions comme Arrondi, VraiFaux ou Format. Elle est calculée pour chaque ligne et rien n\'est stocké dans la table.'),
      exercise: t('On Products, add a field PriceWithTax = Round([Price] * 1.2, 2) and a field Label that joins the name and the category in brackets, like "Yoga mat (Sports)".',
        'Sur Produits, ajoutez un champ PrixTTC = Arrondi([Prix] * 1,2 ; 2) et un champ Libellé qui assemble le nom et la catégorie entre parenthèses, comme « Tapis de yoga (Sport) ».') },
    { title: t('Joins: inner and outer', 'Jointures : interne et externe'), example: ex('query', Q.inner), solution: ex('query', sol(4)),
      explanation: t('An inner join keeps the rows that match on both sides: customers who never ordered do not appear. A left outer join keeps every row of the left table, with empty values on the right when nothing matches. Double-click the join line in the grid to choose.',
        'Une jointure interne garde les lignes qui se correspondent des deux côtés : les clients qui n\'ont jamais commandé n\'apparaissent pas. Une jointure externe gauche garde toutes les lignes de la table de gauche, avec des valeurs vides à droite quand rien ne correspond. Double-cliquez sur le trait de jointure dans la grille pour choisir.'),
      exercise: t('List every customer with the number of orders, including customers with none (0). Put the customers with no order first.',
        'Listez tous les clients avec leur nombre de commandes, y compris ceux qui n\'en ont aucune (0). Mettez d\'abord les clients sans commande.') },
    { title: t('Parameters', 'Paramètres'), example: ex('query', Q.between), solution: ex('query', sol(5)),
      explanation: t('A name in square brackets that is not a field is a parameter: BaseCraft asks for its value each time the query runs. It makes one query serve many questions: here, any period.',
        'Un nom entre crochets qui n\'est pas un champ est un paramètre : BaseCraft en demande la valeur à chaque exécution de la requête. Une seule requête répond ainsi à beaucoup de questions : ici, n\'importe quelle période.'),
      exercise: t('Create a query listing the customers of a country asked at run time: criterion [Which country?] on the Country field.',
        'Créez une requête qui liste les clients d\'un pays demandé à l\'exécution : critère [Quel pays ?] sur le champ Pays.') },
    { title: t('Totals and grouping', 'Totaux et regroupements'), example: ex('query', Q.bycat), solution: ex('query', sol(6)),
      explanation: t('The Totals button (Query Design tab) adds the Total row, which turns a query into a summary: Group By makes one row per value, and each other field gets Sum, Count, Avg, Min or Max. A field set to Where filters the rows before grouping; a criterion on a Sum or a Count filters the groups afterwards.',
        'Le bouton Totaux (onglet Conception de requêtes) ajoute la ligne Opération, qui transforme une requête en synthèse : Regroupement fait une ligne par valeur, et chaque autre champ reçoit Somme, Compte, Moyenne, Min ou Max. Un champ réglé sur Où filtre les lignes avant le regroupement ; un critère sur une Somme ou un Compte filtre les groupes ensuite.'),
      exercise: t('For each customer, show the number of order lines, the total spent (Sum of quantity times unit price) and the average line amount.',
        'Pour chaque client, affichez le nombre de lignes de commande, le total dépensé (somme de la quantité fois le prix unitaire) et le montant moyen d\'une ligne.') },
    { title: t('Top N', 'Les N premiers'), example: ex('query', Q.top5), solution: ex('query', sol(7)),
      explanation: t('Sort by what matters, then set Return to 5 (or TOP 5 in SQL): only the first five rows are kept. A Top N always follows the sort order, so sort first.',
        'Triez sur ce qui compte, puis réglez Renvoyer sur 5 (ou TOP 5 en SQL) : seules les cinq premières lignes sont gardées. Un « N premiers » suit toujours l\'ordre de tri : triez d\'abord.'),
      exercise: t('Find the ten customers who spent the most: total per customer, sorted descending, Top 10.',
        'Trouvez les dix clients qui ont le plus dépensé : total par client, tri décroissant, 10 premiers.') },
    { title: t('Design grid and SQL view', 'Grille de création et mode SQL'), example: ex('query', Q.summary), solution: ex('query', sol(8)),
      explanation: t('Every query exists in two views: the design grid and SQL. Switch with Query Design > Views > SQL View: the grid writes the SQL for you, and what you type in SQL appears in the grid. Learn to read SQL, and use whichever is quicker.',
        'Chaque requête existe en deux modes : la grille de création et le SQL. Basculez avec Conception de requêtes > Affichages > Mode SQL : la grille écrit le SQL pour vous, et ce que vous tapez en SQL apparaît dans la grille. Apprenez à lire le SQL et utilisez le plus rapide des deux.'),
      exercise: t('Open the example in Design view, then SQL view. Build in the grid: per order of a French customer, number, last name, city and total, totals above 100 only. Read the SQL you get.',
        'Ouvrez l\'exemple en mode Création puis SQL. Construisez dans la grille : par commande d\'un client français, numéro, nom, ville et total, totaux supérieurs à 100. Lisez le SQL obtenu.') },
  ];

  const names = lessonNames(t);
  const texts = commonTexts(t, meta.title[lang], t('Online shop: ask the data the right questions', 'Boutique en ligne : poser les bonnes questions aux données'));
  const tut = tutorial(k, names, texts, lessons);
  ops.push(...tut.ops, tut.home);
  const nav = [
    [t('Start here', 'Pour commencer'), [`form:${names.form}`, `table:${names.table}`]],
    [t('Examples', 'Exemples'), [...Object.values(Q).map((x) => `query:${x}`), ...[T.categories, T.products, T.customers, T.orders, T.lines].map((x) => `table:${x}`)]],
    [t('Solutions', 'Solutions'), Array.from({ length: 8 }, (_, i) => `query:${sol(i + 1)}`)],
    [t('Behind the scenes', 'Dans les coulisses'), [`query:${names.query}`, `macro:${names.macroExample}`, `macro:${names.macroSolution}`, `module:${names.module}`]],
  ];
  return { title: meta.title[lang], ops, startup: { appTitle: meta.title[lang], startupForm: names.form }, nav,
    relationsLayout: { [T.categories]: { x: 24, y: 24 }, [T.products]: { x: 290, y: 24 }, [T.lines]: { x: 556, y: 24 }, [T.orders]: { x: 556, y: 280 }, [T.customers]: { x: 290, y: 280 } } };
}
