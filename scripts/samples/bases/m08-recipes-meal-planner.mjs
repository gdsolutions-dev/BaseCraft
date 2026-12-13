// M08 Recipes and meal planner (Papier): recipes with their ingredients, a meal plan by day, and a shopping list that scales every recipe to the servings planned.
import { auto, text, long, dbl, date, memo, table, query, today, DAY, run, act, CATEGORIES } from '../lib.mjs';
import { fk } from '../data/helpers.mjs';
import { start, cond } from '../data/batch-m1.mjs';

export const meta = {
  id: 'm08', series: 'template', order: 8, style: 'papier', icon: 'ChefHat',
  category: CATEGORIES.homeFamily,
  title: { en: 'Recipes and meal planner', fr: 'Recettes et planning des repas' },
  description: { en: 'Keep your recipes with their ingredients, plan breakfast, lunch and dinner day by day, and get the shopping list of the coming week, scaled to the number of servings and sorted by store aisle.',
    fr: 'Gardez vos recettes avec leurs ingrédients, planifiez petit-déjeuner, déjeuner et dîner jour après jour, et obtenez la liste de courses de la semaine à venir, adaptée au nombre de couverts et classée par rayon.' },
  tags: { en: ['recipes', 'meal plan', 'shopping list', 'ingredients', 'cooking'], fr: ['recettes', 'repas', 'courses', 'ingrédients', 'cuisine'] },
};

export function build(lang) {
  const c = start(lang, meta, 2108), { t, h, r } = c, { fld, combo, raw, shortDate } = h;
  const T = { rec: t('Recipes', 'Recettes'), ing: t('Ingredients', 'Ingrédients'), line: t('RecipeLines', 'LignesRecette'), plan: t('MealPlan', 'PlanRepas') };
  const MEAL = { b: t('Breakfast', 'Petit-déjeuner'), l: t('Lunch', 'Déjeuner'), d: t('Dinner', 'Dîner') };
  const COURSE = { b: t('Breakfast', 'Petit-déjeuner'), m: t('Main course', 'Plat'), s: t('Dessert', 'Dessert') };
  const F = { recId: t('RecipeID', 'RecetteID'), rec: t('Recipe', 'Recette'), course: t('Course', 'Type'), base: t('BaseServings', 'CouvertsDeBase'), prep: t('PrepMinutes', 'MinutesPréparation'), steps: t('Instructions', 'Préparation'), photo: t('Photo', 'Photo'),
    ingId: t('IngredientID', 'IngrédientID'), ing: t('Ingredient', 'Ingrédient'), unit: t('Unit', 'Unité'), aisle: t('Aisle', 'Rayon'), lineId: t('LineID', 'LigneID'), qty: t('Quantity', 'Quantité'),
    planId: t('PlanID', 'PlanID'), planDate: t('PlanDate', 'DatePlan'), meal: t('Meal', 'Repas'), serv: t('Servings', 'Couverts'), needed: t('Needed', 'Besoin'), nIng: t('IngredientCount', 'NbIngrédients'), times: t('TimesPlanned', 'FoisPlanifiée'), when: t('WhenText', 'Quand'), qtyText: t('NeededText', 'BesoinTexte') };

  // ---- data ----
  const AI = { pantry: t('Pantry', 'Épicerie'), produce: t('Produce', 'Fruits et légumes'), meat: t('Meat and fish', 'Viande et poisson'), dairy: t('Dairy', 'Produits laitiers'), bakery: t('Bakery', 'Boulangerie') };
  const ings = [[t('Pasta', 'Pâtes'), 'g', 'pantry'], [t('Tomato', 'Tomate'), t('pc', 'pièce'), 'produce'], [t('Onion', 'Oignon'), t('pc', 'pièce'), 'produce'], [t('Garlic', 'Ail'), t('clove', 'gousse'), 'produce'], [t('Olive oil', 'Huile d\'olive'), 'ml', 'pantry'],
    [t('Chicken breast', 'Blanc de poulet'), 'g', 'meat'], [t('Rice', 'Riz'), 'g', 'pantry'], [t('Cream', 'Crème fraîche'), 'ml', 'dairy'], [t('Grated cheese', 'Fromage râpé'), 'g', 'dairy'], [t('Eggs', 'Œufs'), t('pc', 'pièce'), 'dairy'],
    [t('Flour', 'Farine'), 'g', 'pantry'], [t('Milk', 'Lait'), 'ml', 'dairy'], [t('Butter', 'Beurre'), 'g', 'dairy'], [t('Potato', 'Pomme de terre'), 'g', 'produce'], [t('Carrot', 'Carotte'), 'g', 'produce'],
    [t('Salmon fillet', 'Pavé de saumon'), 'g', 'meat'], [t('Lemon', 'Citron'), t('pc', 'pièce'), 'produce'], [t('Spinach', 'Épinards'), 'g', 'produce'], [t('Ground beef', 'Bœuf haché'), 'g', 'meat'], [t('Bread', 'Pain'), t('slice', 'tranche'), 'bakery'],
    [t('Oats', 'Flocons d\'avoine'), 'g', 'pantry'], [t('Banana', 'Banane'), t('pc', 'pièce'), 'produce'], [t('Yogurt', 'Yaourt'), t('pc', 'pièce'), 'dairy'], [t('Bell pepper', 'Poivron'), t('pc', 'pièce'), 'produce'], [t('Chickpeas', 'Pois chiches'), 'g', 'pantry'],
    [t('Coconut milk', 'Lait de coco'), 'ml', 'pantry'], [t('Curry paste', 'Pâte de curry'), 'g', 'pantry'], [t('Zucchini', 'Courgette'), t('pc', 'pièce'), 'produce'], [t('Sugar', 'Sucre'), 'g', 'pantry'], [t('Honey', 'Miel'), 'g', 'pantry']];
  const pc = t('pc', 'pièce');
  ings.push([t('Bacon', 'Lardons'), 'g', 'meat'], [t('Mushroom', 'Champignon'), 'g', 'produce'], [t('Broccoli', 'Brocoli'), 'g', 'produce'], [t('Cucumber', 'Concombre'), pc, 'produce'], [t('Lettuce', 'Salade'), pc, 'produce'],
    [t('Feta', 'Feta'), 'g', 'dairy'], [t('Black beans', 'Haricots noirs'), 'g', 'pantry'], [t('Tortilla', 'Tortilla'), pc, 'bakery'], [t('Soy sauce', 'Sauce soja'), 'ml', 'pantry'], [t('Ginger', 'Gingembre'), 'g', 'produce'],
    [t('Noodles', 'Nouilles'), 'g', 'pantry'], [t('Cod fillet', 'Filet de cabillaud'), 'g', 'meat'], [t('Shrimp', 'Crevettes'), 'g', 'meat'], [t('Sausage', 'Saucisse'), pc, 'meat'], [t('Lentils', 'Lentilles'), 'g', 'pantry'],
    [t('Apple', 'Pomme'), pc, 'produce'], [t('Strawberries', 'Fraises'), 'g', 'produce'], [t('Dark chocolate', 'Chocolat noir'), 'g', 'pantry'], [t('Baking powder', 'Levure chimique'), 'g', 'pantry'], [t('Vanilla extract', 'Extrait de vanille'), 'ml', 'pantry'],
    [t('Parmesan', 'Parmesan'), 'g', 'dairy'], [t('Mozzarella', 'Mozzarella'), 'g', 'dairy'], [t('Basil', 'Basilic'), 'g', 'produce'], [t('Pizza dough', 'Pâte à pizza'), 'g', 'bakery'], [t('Baguette', 'Baguette'), pc, 'bakery'],
    [t('Canned tuna', 'Thon en boîte'), 'g', 'pantry'], [t('Cumin', 'Cumin'), 'g', 'pantry'], [t('Peas', 'Petits pois'), 'g', 'produce'], [t('Cabbage', 'Chou'), 'g', 'produce'], [t('Pork chop', 'Côte de porc'), pc, 'meat']);
  // [EN name, FR name, course, minutes, EN steps, FR steps, [[ingredient index, quantity for 4 servings]]]
  const recs = [
    ['Tomato pasta', 'Pâtes à la tomate', 'm', 25, 'Soften the onion and garlic in oil, add the chopped tomatoes and simmer 15 minutes. Toss with the cooked pasta and top with cheese.', 'Faire revenir l\'oignon et l\'ail dans l\'huile, ajouter les tomates coupées et laisser mijoter 15 minutes. Mélanger aux pâtes cuites et parsemer de fromage.', [[0, 400], [1, 6], [2, 1], [3, 2], [4, 30], [8, 60]]],
    ['Lemon salmon', 'Saumon au citron', 'm', 30, 'Roast the potatoes 20 minutes, add the salmon with lemon and butter for 10 more. Serve on wilted spinach.', 'Rôtir les pommes de terre 20 minutes, ajouter le saumon avec le citron et le beurre pour 10 minutes. Servir sur des épinards fondus.', [[15, 600], [16, 2], [13, 800], [12, 30], [17, 200]]],
    ['Chicken curry', 'Curry de poulet', 'm', 40, 'Brown the chicken with onion and peppers, stir in the curry paste and coconut milk, simmer 20 minutes. Serve over rice.', 'Dorer le poulet avec l\'oignon et les poivrons, ajouter la pâte de curry et le lait de coco, mijoter 20 minutes. Servir sur du riz.', [[5, 600], [6, 300], [25, 400], [26, 40], [2, 1], [23, 2]]],
    ['Veggie omelette', 'Omelette aux légumes', 'm', 15, 'Sauté the zucchini and pepper in butter, pour in the beaten eggs, add cheese and fold.', 'Faire sauter la courgette et le poivron au beurre, verser les œufs battus, ajouter le fromage et replier.', [[9, 8], [27, 1], [23, 1], [8, 80], [12, 20]]],
    ['Shepherd\'s pie', 'Hachis parmentier', 'm', 60, 'Brown the beef with onion and carrots, cover with mashed potato and cheese, bake 30 minutes.', 'Dorer le bœuf avec l\'oignon et les carottes, couvrir de purée et de fromage, cuire 30 minutes au four.', [[18, 500], [13, 900], [2, 1], [14, 200], [11, 100], [12, 40], [8, 80]]],
    ['Pancakes', 'Crêpes', 's', 30, 'Whisk flour, eggs and milk into a smooth batter, rest 15 minutes and cook thin pancakes in butter.', 'Fouetter farine, œufs et lait en une pâte lisse, laisser reposer 15 minutes et cuire de fines crêpes au beurre.', [[10, 250], [9, 3], [11, 500], [12, 30], [28, 30]]],
    ['Porridge', 'Porridge', 'b', 10, 'Simmer the oats in milk for 5 minutes, top with sliced banana and honey.', 'Faire mijoter les flocons dans le lait 5 minutes, garnir de banane en rondelles et de miel.', [[20, 200], [11, 600], [21, 2], [29, 40]]],
    ['Yogurt bowl', 'Bol de yaourt', 'b', 5, 'Spoon the yogurt into bowls, add banana, oats and a drizzle of honey.', 'Répartir le yaourt dans des bols, ajouter la banane, les flocons et un filet de miel.', [[22, 4], [21, 2], [29, 30], [20, 60]]],
    ['Chickpea stew', 'Ragoût de pois chiches', 'm', 35, 'Soften onion and garlic, add tomatoes, carrots and chickpeas, simmer 25 minutes and stir in the spinach.', 'Faire revenir l\'oignon et l\'ail, ajouter tomates, carottes et pois chiches, mijoter 25 minutes et incorporer les épinards.', [[24, 500], [1, 4], [2, 1], [14, 200], [17, 150], [4, 20], [3, 2]]],
    ['Creamy chicken rice', 'Poulet crémeux au riz', 'm', 35, 'Brown the chicken with onion and garlic, add the rice and a little water, finish with the cream.', 'Dorer le poulet avec l\'oignon et l\'ail, ajouter le riz et un peu d\'eau, finir avec la crème.', [[5, 500], [6, 300], [7, 200], [2, 1], [3, 2]]],
    ['French toast', 'Pain perdu', 'b', 15, 'Soak the bread in eggs, milk and sugar, then fry in butter until golden.', 'Tremper le pain dans les œufs, le lait et le sucre, puis le dorer au beurre.', [[19, 8], [9, 3], [11, 300], [28, 40], [12, 20]]],
    ['Tomato soup', 'Soupe de tomates', 'm', 30, 'Simmer the tomatoes, onion and carrot 20 minutes, blend, add cream and serve with toasted bread.', 'Faire mijoter tomates, oignon et carotte 20 minutes, mixer, ajouter la crème et servir avec du pain grillé.', [[1, 8], [2, 1], [14, 150], [7, 100], [4, 20], [19, 4]]],
    ['Lemon cake', 'Gâteau au citron', 's', 55, 'Cream butter and sugar, beat in the eggs, fold in flour, yogurt and lemon zest, bake 40 minutes.', 'Crémer le beurre et le sucre, ajouter les œufs, incorporer farine, yaourt et zeste de citron, cuire 40 minutes.', [[10, 250], [28, 200], [9, 4], [12, 150], [16, 2], [22, 1]]],
    ['Homemade burgers', 'Burgers maison', 'm', 30, 'Shape the beef into patties, pan-fry 4 minutes a side, serve in bread with tomato, onion and cheese.', 'Former des steaks de bœuf, cuire 4 minutes de chaque côté, servir dans du pain avec tomate, oignon et fromage.', [[18, 600], [19, 4], [1, 2], [2, 1], [8, 80]]],
  ];
  recs.push(
    ['Spaghetti carbonara', 'Spaghetti carbonara', 'm', 25, 'Cook the spaghetti, crisp the bacon, toss both with the beaten eggs and parmesan off the heat.', 'Cuire les spaghetti, faire croustiller les lardons, mélanger le tout avec les œufs battus et le parmesan hors du feu.', [[0, 400], [30, 150], [9, 3], [50, 80]]],
    ['Mushroom risotto', 'Risotto aux champignons', 'm', 40, 'Soften the onion, add the rice and mushrooms, then stir in hot water ladle by ladle for 20 minutes. Finish with butter and parmesan.', 'Faire revenir l\'oignon, ajouter le riz et les champignons, puis incorporer de l\'eau chaude louche par louche pendant 20 minutes. Finir avec le beurre et le parmesan.', [[6, 320], [31, 300], [2, 1], [12, 30], [50, 60], [57, 150]]],
    ['Beef tacos', 'Tacos au bœuf', 'm', 30, 'Brown the beef with onion and cumin, warm the tortillas and fill them with beef, lettuce, tomato and cheese.', 'Dorer le bœuf avec l\'oignon et le cumin, réchauffer les tortillas et les garnir de bœuf, salade, tomate et fromage.', [[18, 500], [37, 8], [1, 3], [2, 1], [8, 100], [34, 1], [56, 5]]],
    ['Shrimp stir-fry', 'Sauté de crevettes', 'm', 20, 'Stir-fry the garlic, ginger and pepper, add the shrimp and boiled noodles, season with soy sauce.', 'Faire sauter l\'ail, le gingembre et le poivron, ajouter les crevettes et les nouilles cuites, assaisonner de sauce soja.', [[42, 400], [40, 300], [23, 2], [38, 40], [39, 15], [3, 2]]],
    ['Greek salad', 'Salade grecque', 'm', 15, 'Chop the tomatoes, cucumber and onion, add the feta and dress with olive oil.', 'Couper les tomates, le concombre et l\'oignon, ajouter la feta et assaisonner d\'huile d\'olive.', [[1, 4], [33, 1], [35, 200], [2, 1], [4, 30]]],
    ['Baked cod', 'Cabillaud au four', 'm', 30, 'Roast the potatoes 20 minutes, add the cod with lemon and butter and the broccoli for 10 more.', 'Rôtir les pommes de terre 20 minutes, ajouter le cabillaud avec le citron et le beurre et le brocoli pour 10 minutes.', [[41, 600], [13, 700], [16, 1], [12, 30], [32, 300]]],
    ['Sausage and lentils', 'Saucisses aux lentilles', 'm', 45, 'Brown the sausages, add onion, carrots, cabbage and lentils with water and simmer 30 minutes.', 'Dorer les saucisses, ajouter l\'oignon, les carottes, le chou et les lentilles avec de l\'eau et mijoter 30 minutes.', [[43, 6], [44, 300], [14, 200], [2, 1], [58, 200]]],
    ['Margherita pizza', 'Pizza margherita', 'm', 35, 'Roll out the dough, spread crushed tomatoes, add mozzarella and bake 15 minutes. Top with basil.', 'Étaler la pâte, répartir les tomates écrasées, ajouter la mozzarella et cuire 15 minutes. Parsemer de basilic.', [[53, 500], [1, 4], [51, 250], [52, 10], [4, 20]]],
    ['Tuna pasta salad', 'Salade de pâtes au thon', 'm', 20, 'Cook and cool the pasta, mix with tuna, tomatoes, cucumber and olive oil.', 'Cuire et refroidir les pâtes, mélanger avec le thon, les tomates, le concombre et l\'huile d\'olive.', [[0, 300], [55, 200], [1, 3], [33, 1], [4, 30]]],
    ['Broccoli cheese soup', 'Soupe brocoli fromage', 'm', 30, 'Simmer the broccoli, onion and potatoes in milk 20 minutes, blend and stir in the cheese.', 'Faire mijoter le brocoli, l\'oignon et les pommes de terre dans le lait 20 minutes, mixer et incorporer le fromage.', [[32, 500], [2, 1], [13, 300], [11, 300], [8, 100]]],
    ['Pork chops with apples', 'Côtes de porc aux pommes', 'm', 35, 'Pan-fry the chops in butter, add sliced apples and onion and cook 10 minutes.', 'Poêler les côtes au beurre, ajouter les pommes en tranches et l\'oignon et cuire 10 minutes.', [[59, 4], [45, 3], [12, 30], [2, 1]]],
    ['Black bean burritos', 'Burritos aux haricots noirs', 'm', 30, 'Warm the beans with rice, pepper and cumin, roll in tortillas with cheese.', 'Réchauffer les haricots avec le riz, le poivron et le cumin, rouler dans les tortillas avec le fromage.', [[36, 400], [37, 8], [6, 250], [23, 1], [8, 100], [56, 5]]],
    ['Apple crumble', 'Crumble aux pommes', 's', 50, 'Cook the apples with sugar, cover with a crumb of flour, butter and sugar, bake 30 minutes.', 'Cuire les pommes avec le sucre, couvrir d\'un sablé de farine, beurre et sucre, cuire 30 minutes.', [[45, 6], [10, 200], [12, 120], [28, 100]]],
    ['Chocolate mousse', 'Mousse au chocolat', 's', 30, 'Melt the chocolate, fold in the yolks and the whipped whites with sugar, chill 2 hours.', 'Faire fondre le chocolat, incorporer les jaunes et les blancs montés avec le sucre, réfrigérer 2 heures.', [[47, 200], [9, 6], [28, 40]]],
    ['Strawberry shortcake', 'Gâteau aux fraises', 's', 45, 'Bake a vanilla sponge, cool it and layer with sliced strawberries.', 'Cuire un gâteau à la vanille, le laisser refroidir et le garnir de fraises en tranches.', [[46, 400], [10, 250], [48, 10], [9, 3], [28, 150], [12, 100], [49, 5]]],
    ['Scrambled eggs on toast', 'Œufs brouillés sur toast', 'b', 10, 'Scramble the eggs gently in butter and serve on toasted bread.', 'Brouiller doucement les œufs au beurre et servir sur du pain grillé.', [[9, 8], [19, 4], [12, 20]]],
    ['Fruit smoothie', 'Smoothie aux fruits', 'b', 5, 'Blend the banana, strawberries, yogurt and milk until smooth.', 'Mixer la banane, les fraises, le yaourt et le lait jusqu\'à obtenir une texture lisse.', [[21, 2], [46, 200], [22, 2], [11, 300]]],
  );
  const mainIdx = recs.map((x, i) => (x[2] === 'm' ? i : -1)).filter((i) => i >= 0), brkIdx = recs.map((x, i) => (x[2] === 'b' ? i : -1)).filter((i) => i >= 0), dessIdx = recs.map((x, i) => (x[2] === 's' ? i : -1)).filter((i) => i >= 0);
  const nowMs = today(), isoPlus = (n) => new Date(nowMs + n * DAY).toISOString().slice(0, 10);
  const lines = [], plan = [];
  recs.forEach((x, i) => x[6].forEach(([ii, q]) => lines.push({ [F.recId]: i + 1, [F.ingId]: ii + 1, [F.qty]: q })));
  let m = 0;
  const pancakes = recs.findIndex((x) => x[0] === 'Pancakes');
  for (let d = -14; d <= 27; d++) {
    const dow = (new Date(nowMs + d * DAY).getUTCDay() + 6) % 7;
    if (d % 2 === 0 || dow >= 5) plan.push({ [F.planDate]: isoPlus(d), [F.meal]: MEAL.b, [F.recId]: (dow === 6 ? pancakes : brkIdx[(d + 14) % brkIdx.length]) + 1, [F.serv]: dow >= 5 ? 4 : 2 });
    plan.push({ [F.planDate]: isoPlus(d), [F.meal]: MEAL.l, [F.recId]: mainIdx[m++ % mainIdx.length] + 1, [F.serv]: dow >= 5 ? 4 : 2 });
    plan.push({ [F.planDate]: isoPlus(d), [F.meal]: MEAL.d, [F.recId]: mainIdx[m++ % mainIdx.length] + 1, [F.serv]: 4 });
  }
  c.table(T.rec, t('Your recipes with the servings they are written for.', 'Vos recettes avec le nombre de couverts pour lesquels elles sont écrites.'),
    [auto(F.recId), text(F.rec, 80, { required: true, indexed: 'yesNoDuplicates' }), text(F.course, 30, { required: true, validationRule: Object.values(COURSE).map((x) => `"${x}"`).join(' Or '), validationText: t('Pick Breakfast, Main course or Dessert.', 'Choisissez Petit-déjeuner, Plat ou Dessert.') }),
      long(F.base, { required: true, defaultValue: '4', validationRule: '>0', validationText: t('Servings must be above 0.', 'Les couverts doivent être supérieurs à 0.') }), long(F.prep, { format: 'Standard' }), memo(F.steps), { name: F.photo, type: 'attachment' }],
    recs.map(([en, fr, co, min, se, sf]) => ({ [F.rec]: t(en, fr), [F.course]: COURSE[co], [F.base]: 4, [F.prep]: min, [F.steps]: t(se, sf) })));
  c.table(T.ing, t('Every ingredient with its unit and the store aisle where you find it.', 'Chaque ingrédient avec son unité et le rayon où le trouver.'),
    [auto(F.ingId), text(F.ing, 60, { required: true, indexed: 'yesNoDuplicates' }), text(F.unit, 20, { required: true }), text(F.aisle, 30, { required: true })], ings.map(([n, u, a]) => ({ [F.ing]: n, [F.unit]: u, [F.aisle]: AI[a] })));
  c.table(T.line, t('The ingredients of each recipe, for its base servings.', 'Les ingrédients de chaque recette, pour ses couverts de base.'),
    [auto(F.lineId), fk(F.recId), fk(F.ingId), dbl(F.qty, { required: true, format: 'Standard', validationRule: '>0', validationText: t('The quantity must be above 0.', 'La quantité doit être supérieure à 0.') })], lines);
  c.table(T.plan, t('What is cooked at each meal, and for how many people.', 'Ce qui est cuisiné à chaque repas, et pour combien de personnes.'),
    [auto(F.planId), date(F.planDate, { required: true, indexed: 'yesDuplicates', defaultValue: 'Date()' }), text(F.meal, 20, { required: true, defaultValue: `"${MEAL.d}"`, validationRule: Object.values(MEAL).map((x) => `"${x}"`).join(' Or '), validationText: t('Pick Breakfast, Lunch or Dinner.', 'Choisissez Petit-déjeuner, Déjeuner ou Dîner.') }),
      fk(F.recId), long(F.serv, { required: true, defaultValue: '4', validationRule: '>0', validationText: t('Servings must be above 0.', 'Les couverts doivent être supérieurs à 0.') })], plan);
  c.rel(T.rec, F.recId, T.line, F.recId, 'RecipesLines', { cascadeDelete: true }); c.rel(T.ing, F.ingId, T.line, F.ingId, 'IngredientsLines'); c.rel(T.rec, F.recId, T.plan, F.recId, 'RecipesPlan');

  // ---- queries ----
  const Q = { rec: t('qryRecipes', 'qryRecettes'), lines: t('qryRecipeLines', 'qryLignesRecette'), week: t('qryWeekPlan', 'qryPlanSemaine'), shop: t('qryShoppingList', 'qryListeCourses'), next: t('qryNextMeals', 'qryProchainsRepas'), used: t('qryMostPlanned', 'qryLesPlusPlanifiées'),
    course: t('qryMealsByCourse', 'qryRepasParType'), pivot: t('qryXtabMealsByCourse', 'qryAnalyseRepasParTypeEtRepas') };
  const re = (f) => `[${T.rec}].[${f}]`, ig = (f) => `[${T.ing}].[${f}]`, li = (f) => `[${T.line}].[${f}]`, pl = (f) => `[${T.plan}].[${f}]`;
  const mealOrder = `IIf(${pl(F.meal)} = "${MEAL.b}", 1, IIf(${pl(F.meal)} = "${MEAL.l}", 2, 3))`;
  const planRec = `[${T.rec}] INNER JOIN [${T.plan}] ON ${re(F.recId)} = ${pl(F.recId)}`;
  c.query(Q.rec, t('Every recipe with its number of ingredients, the quickest first.', 'Chaque recette avec son nombre d\'ingrédients, la plus rapide d\'abord.'),
    `SELECT ${re(F.recId)}, ${re(F.rec)}, ${re(F.course)}, ${re(F.base)}, ${re(F.prep)}, Count(${li(F.lineId)}) AS [${F.nIng}] FROM [${T.rec}] LEFT JOIN [${T.line}] ON ${re(F.recId)} = ${li(F.recId)} GROUP BY ${re(F.recId)}, ${re(F.rec)}, ${re(F.course)}, ${re(F.base)}, ${re(F.prep)} ORDER BY ${re(F.prep)}, ${re(F.rec)}`);
  c.query(Q.lines, t('The ingredients of every recipe with quantity and unit.', 'Les ingrédients de chaque recette avec quantité et unité.'),
    `SELECT ${li(F.lineId)}, ${li(F.recId)}, ${ig(F.ing)}, ${li(F.qty)}, ${ig(F.unit)} FROM [${T.ing}] INNER JOIN [${T.line}] ON ${ig(F.ingId)} = ${li(F.ingId)} ORDER BY ${li(F.lineId)}`);
  c.query(Q.week, t('The meals planned for the next 7 days, in order.', 'Les repas planifiés pour les 7 prochains jours, dans l\'ordre.'),
    `SELECT ${pl(F.planId)}, ${pl(F.planDate)}, ${pl(F.meal)}, ${re(F.rec)}, ${pl(F.serv)}, ${re(F.prep)} FROM ${planRec} WHERE ${pl(F.planDate)} >= Date() AND ${pl(F.planDate)} <= Date() + 6 ORDER BY ${pl(F.planDate)}, ${mealOrder}`);
  c.query(Q.shop, t('What to buy for the next 7 days: each recipe scaled to the servings planned, by aisle.', 'Quoi acheter pour les 7 prochains jours : chaque recette adaptée aux couverts planifiés, par rayon.'),
    `SELECT ${ig(F.aisle)}, ${ig(F.ing)}, ${ig(F.unit)}, Round(Sum(${li(F.qty)} * ${pl(F.serv)} / ${re(F.base)}), 1) AS [${F.needed}] FROM [${T.ing}] INNER JOIN ([${T.rec}] INNER JOIN ([${T.plan}] INNER JOIN [${T.line}] ON ${pl(F.recId)} = ${li(F.recId)}) ON ${re(F.recId)} = ${pl(F.recId)}) ON ${ig(F.ingId)} = ${li(F.ingId)} WHERE ${pl(F.planDate)} >= Date() AND ${pl(F.planDate)} <= Date() + 6 GROUP BY ${ig(F.aisle)}, ${ig(F.ing)}, ${ig(F.unit)} ORDER BY ${ig(F.aisle)}, ${ig(F.ing)}`);
  c.query(Q.next, t('The next three meals planned (the dashboard list).', 'Les trois prochains repas planifiés (la liste de l\'accueil).'),
    `SELECT TOP 3 ${re(F.rec)}, ${pl(F.meal)} & " - " & Format(${pl(F.planDate)}, "${t('mm/dd', 'dd/mm')}") AS [${F.when}], ${pl(F.planDate)} FROM ${planRec} WHERE ${pl(F.planDate)} >= Date() ORDER BY ${pl(F.planDate)}, ${mealOrder}`);
  c.query(Q.used, t('How many times each recipe is planned, the most often first.', 'Combien de fois chaque recette est planifiée, la plus fréquente d\'abord.'),
    `SELECT ${re(F.rec)}, Count(${pl(F.planId)}) AS [${F.times}] FROM ${planRec} GROUP BY ${re(F.rec)} ORDER BY Count(${pl(F.planId)}) DESC, ${re(F.rec)}`);
  c.query(Q.course, t('The meals planned for each kind of recipe.', 'Les repas planifiés pour chaque type de recette.'),
    `SELECT ${re(F.course)}, Count(${pl(F.planId)}) AS [${F.times}] FROM ${planRec} GROUP BY ${re(F.course)} ORDER BY Count(${pl(F.planId)}) DESC`);
  c.direct(Q.pivot, t('How many meals of each kind of recipe at breakfast, lunch and dinner.', 'Combien de repas de chaque type de recette au petit-déjeuner, déjeuner et dîner.'),
    `TRANSFORM Count(${pl(F.planId)}) SELECT ${re(F.course)} FROM ${planRec} GROUP BY ${re(F.course)} PIVOT ${pl(F.meal)}`);

  // ---- forms ----
  const FM = { rec: t('frmRecipe', 'frmRecette'), line: t('frmRecipeLine', 'frmLigneRecette'), plan: t('frmMealPlan', 'frmPlanRepas'), list: t('frmRecipes', 'frmRecettes'), week: t('frmWeek', 'frmSemaine'), shop: t('frmShopping', 'frmCourses'), charts: t('frmMealCharts', 'frmGraphiquesRepas'), sub: t('subRecipeLines', 'sfrmLignesRecette') };
  const repeat = run(act('SetWarnings', { WarningsOn: 'no' }),
    act('RunSQL', { SQLStatement: `INSERT INTO [${T.plan}] ([${F.planDate}], [${F.meal}], [${F.recId}], [${F.serv}]) SELECT a.[${F.planDate}] + 7, a.[${F.meal}], a.[${F.recId}], a.[${F.serv}] FROM [${T.plan}] AS a WHERE a.[${F.planDate}] >= Date() AND a.[${F.planDate}] <= Date() + 6 AND NOT EXISTS (SELECT * FROM [${T.plan}] AS b WHERE b.[${F.planDate}] = a.[${F.planDate}] + 7 AND b.[${F.meal}] = a.[${F.meal}])` }),
    act('SetWarnings', { WarningsOn: 'yes' }), act('Requery'),
    act('MessageBox', { Message: t('The meals of the next 7 days are copied one week later (days already planned are kept).', 'Les repas des 7 prochains jours sont copiés une semaine plus tard (les jours déjà planifiés sont conservés).'), Type: 'information', Title: meta.title[lang] }));
  c.sub(FM.sub, t('The ingredients of a recipe', 'Les ingrédients d\'une recette'), query(Q.lines), [[t('Ingredient', 'Ingrédient'), F.ing, 5.6, {}], [t('Quantity', 'Quantité'), F.qty, 2.8, { TextAlign: 'right' }], [t('Unit', 'Unité'), F.unit, 2.4, {}]], { OrderBy: `${F.lineId}` });
  c.entry(FM.rec, t('A recipe with its ingredients', 'Une recette avec ses ingrédients'), table(T.rec), t('Recipe', 'Recette'), t('Quantities are written for the base servings; the shopping list scales them to what you plan', 'Les quantités sont écrites pour les couverts de base ; la liste de courses les adapte à ce que vous planifiez'), [
    fld(F.recId, t('No.', 'N°'), 2, { props: { Locked: true, TabStop: false } }), fld(F.rec, t('Recipe', 'Recette'), 8), combo(F.course, t('Course', 'Type'), 4.4, Object.values(COURSE).join(';'), '4000', { RowSourceType: 'valueList', ColumnCount: 1, BoundColumn: 1 }),
    fld(F.base, t('Servings', 'Couverts'), 3), fld(F.prep, t('Minutes', 'Minutes'), 3), fld(F.photo, t('Photo', 'Photo'), 6, { kind: 'attachment', height: 2.6 }), fld(F.steps, t('Instructions', 'Préparation'), 17.6, { height: 2.2 })],
  (top) => ({ controls: [h.kick('lblSubHead', top + 0.2, t('Ingredients', 'Ingrédients')), h.sub('subLines', 1.2, top + 0.9, 11.6, 5.2, FM.sub, F.recId)], height: 6.8 }));
  c.entry(FM.line, t('Add an ingredient to a recipe', 'Ajouter un ingrédient à une recette'), table(T.line), t('Recipe ingredient', 'Ingrédient de recette'), t('Pick the recipe and the ingredient, then the quantity for the base servings', 'Choisissez la recette et l\'ingrédient, puis la quantité pour les couverts de base'), [
    combo(F.recId, t('Recipe', 'Recette'), 9, `SELECT [${F.recId}], [${F.rec}] FROM [${T.rec}] ORDER BY [${F.rec}]`, '0;7000'), combo(F.ingId, t('Ingredient', 'Ingrédient'), 7, `SELECT [${F.ingId}], [${F.ing}] FROM [${T.ing}] ORDER BY [${F.ing}]`, '0;5500'), fld(F.qty, t('Quantity', 'Quantité'), 4)]);
  c.entry(FM.plan, t('Plan a meal', 'Planifier un repas'), table(T.plan), t('Meal plan', 'Planning des repas'), t('Pick the day, meal and recipe; Copy to next week needs Enable Content', 'Jour, repas et recette ; Copier sur la semaine suivante demande Activer le contenu'), [
    fld(F.planDate, t('Day', 'Jour'), 4, { props: shortDate }), combo(F.meal, t('Meal', 'Repas'), 4.6, Object.values(MEAL).join(';'), '4200', { RowSourceType: 'valueList', ColumnCount: 1, BoundColumn: 1 }),
    combo(F.recId, t('Recipe', 'Recette'), 8, `SELECT [${F.recId}], [${F.rec}] FROM [${T.rec}] ORDER BY [${F.rec}]`, '0;6500'), fld(F.serv, t('Servings', 'Couverts'), 3),
    raw(7, 1.3, (x, y) => c.k.button('btnNextWeek', x, y + 0.2, 6.6, t('Copy to next week', 'Copier sur la semaine suivante'), repeat, { secondary: true }))]);
  c.list(FM.list, t('Every recipe', 'Toutes les recettes'), query(Q.rec), t('Recipes', 'Recettes'), t('The quickest first; the ones under 20 minutes in green', 'Les plus rapides d\'abord ; celles de moins de 20 minutes en vert'), [
    [t('Recipe', 'Recette'), F.rec, 6.4, { FontWeight: 'bold' }], [t('Course', 'Type'), F.course, 3.8], [t('Servings', 'Couverts'), F.base, 2.4, { TextAlign: 'right' }],
    [t('Minutes', 'Minutes'), F.prep, 2.4, { TextAlign: 'right', FormatConditions: cond({ op: 'expression', a: `[${F.prep}]<20`, ...c.S.ok }) }], [t('Ingredients', 'Ingrédients'), F.nIng, 2.8, { TextAlign: 'right' }]], {});
  c.list(FM.week, t('The meals of the next 7 days', 'Les repas des 7 prochains jours'), query(Q.week), t('This week', 'Cette semaine'), t('Breakfast, lunch and dinner day by day; today in bold', 'Petit-déjeuner, déjeuner et dîner jour après jour ; aujourd\'hui en gras'), [
    [t('Day', 'Jour'), F.planDate, 2.8, { Format: 'shortDate', FormatConditions: cond({ op: 'expression', a: `[${F.planDate}]=Date()`, bold: true, ...c.S.ok }) }], [t('Meal', 'Repas'), F.meal, 3.4], [t('Recipe', 'Recette'), F.rec, 6.2, { FontWeight: 'bold' }],
    [t('Servings', 'Couverts'), F.serv, 2.4, { TextAlign: 'right' }], [t('Minutes', 'Minutes'), F.prep, 2.4, { TextAlign: 'right', Format: 'generalNumber' }]], {});
  c.list(FM.shop, t('The shopping list of the next 7 days', 'La liste de courses des 7 prochains jours'), query(Q.shop), t('Shopping list', 'Liste de courses'), t('Quantities are scaled to the servings planned; sorted by aisle', 'Les quantités sont adaptées aux couverts planifiés ; classée par rayon'), [
    [t('Aisle', 'Rayon'), F.aisle, 4.4, { FontWeight: 'bold' }], [t('Ingredient', 'Ingrédient'), F.ing, 5.8], [t('Quantity', 'Quantité'), F.needed, 2.8, { TextAlign: 'right', Format: 'generalNumber' }], [t('Unit', 'Unité'), F.unit, 2.4]], {});
  c.page(FM.charts, t('The most planned recipes and the meals by course', 'Les recettes les plus planifiées et les repas par type'), t('Charts', 'Graphiques'), t('What comes back most often on your table', 'Ce qui revient le plus souvent sur votre table'), [
    c.chart('chtUsed', 0.6, 0.3, 13.4, 8.4, { type: 'columnClustered', source: query(Q.used), axis: F.rec, values: [F.times], names: [t('Times planned', 'Fois planifiée')], title: t('Times each recipe is planned', 'Nombre de fois où chaque recette est planifiée') }),
    c.chart('chtCourse', 14.4, 0.3, 9, 8.4, { type: 'doughnut', source: query(Q.course), axis: F.course, values: [F.times], names: [t('Meals', 'Repas')], title: t('Meals by course', 'Repas par type') })], 9.2);

  // ---- reports ----
  c.report({ name: t('rptShoppingList', 'rptListeCourses'), description: t('The shopping list of the next 7 days by aisle', 'La liste de courses des 7 prochains jours par rayon'), source: Q.shop, title: t('Shopping list', 'Liste de courses'), sub: t('For the next 7 days, by store aisle', 'Pour les 7 prochains jours, par rayon'), group: { field: F.aisle },
    cols: [[t('Ingredient', 'Ingrédient'), F.ing, 8, { FontWeight: 'bold' }], [t('Quantity', 'Quantité'), F.needed, 3.6, { TextAlign: 'right', Format: 'generalNumber' }], [t('Unit', 'Unité'), F.unit, 3, {}]], order: `${F.aisle}, ${F.ing}` });
  c.report({ name: t('rptWeekPlan', 'rptPlanSemaine'), description: t('The meals of the next 7 days', 'Les repas des 7 prochains jours'), source: Q.week, title: t('Meal plan of the week', 'Planning de la semaine'), sub: t('Breakfast, lunch and dinner', 'Petit-déjeuner, déjeuner et dîner'), group: { field: F.planDate, expr: `=Format([${F.planDate}], "${t('mm/dd/yyyy', 'dd/mm/yyyy')}")` },
    cols: [[t('Meal', 'Repas'), F.meal, 4, {}], [t('Recipe', 'Recette'), F.rec, 7, { FontWeight: 'bold' }], [t('Servings', 'Couverts'), F.serv, 2.4, { TextAlign: 'right' }], [t('Minutes', 'Minutes'), F.prep, 2.4, { TextAlign: 'right', Format: 'generalNumber' }]], order: `${F.planDate}` });
  c.report({ name: t('rptRecipeBook', 'rptLivreRecettes'), description: t('The recipes by course', 'Les recettes par type'), source: Q.rec, title: t('Recipe book', 'Livre de recettes'), sub: t('Recipes by course with preparation time', 'Recettes par type avec temps de préparation'), group: { field: F.course },
    cols: [[t('Recipe', 'Recette'), F.rec, 7, { FontWeight: 'bold' }], [t('Servings', 'Couverts'), F.base, 2.6, { TextAlign: 'right' }], [t('Minutes', 'Minutes'), F.prep, 2.6, { TextAlign: 'right' }], [t('Ingredients', 'Ingrédients'), F.nIng, 3, { TextAlign: 'right' }]], order: `${F.course}, ${F.prep}` });

  // ---- dashboard ----
  c.dash({ name: t('frmHome', 'frmAccueil'), appTitle: t('Meal planner', 'Repas'), sub: `=DCount("*","${T.rec}") & " ${t('recipes · next meals below', 'recettes · prochains repas ci-dessous')}"`,
    nav: [[t('Overview', 'Vue d\'ensemble'), run(act('Beep'))], [t('This week', 'Cette semaine'), c.open(FM.week)], [t('Shopping list', 'Liste de courses'), c.open(FM.shop)], [t('Plan a meal', 'Planifier un repas'), c.open(FM.plan)], [t('Recipes', 'Recettes'), c.open(FM.list)],
      [t('Recipe form', 'Fiche recette'), c.open(FM.rec)], [t('Charts', 'Graphiques'), c.open(FM.charts)], [t('Shopping report', 'Courses (état)'), c.openRpt(t('rptShoppingList', 'rptListeCourses'))], [t('Week report', 'Semaine (état)'), c.openRpt(t('rptWeekPlan', 'rptPlanSemaine'))]],
    kpis: [[t('Meals this week', 'Repas cette semaine'), `=DCount("*","${Q.week}")`], [t('Recipes', 'Recettes'), `=DCount("*","${T.rec}")`], [t('Cooking minutes', 'Minutes de cuisine'), `=DSum("${F.prep}","${Q.week}")`]],
    list: { source: Q.next, name: F.rec, qty: F.when, unit: '', qtyWidth: 190 },
    buttons: [[t('Shopping list', 'Liste de courses'), c.open(FM.shop)], [t('Plan a meal', 'Planifier un repas'), run(act('OpenForm', { FormName: FM.plan, DataMode: 'add' }))]] });
  return c.finish({ relationsLayout: { [T.rec]: { x: 30, y: 40 }, [T.line]: { x: 310, y: 40 }, [T.ing]: { x: 590, y: 40 }, [T.plan]: { x: 30, y: 230 } } });
}
