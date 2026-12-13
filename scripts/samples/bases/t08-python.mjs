// T08 "Python" (theme: expense reports). English and French from one structure: t(en, fr) picks the text.
// Each example object lacks the feature its exercise asks for; the solution has it (a form, and for most lessons a module "Solution_N").
import { rng, dayOffset, kit, STYLES, auto, text, long, money, date, table, query } from '../lib.mjs';
import { tutorial } from '../tutorial.mjs';
import { commonTexts, lessonNames } from '../data/tutorial-texts.mjs';
import { formHelpers } from '../data/forms.mjs';
import { solName, ex, fk, rel } from '../data/helpers.mjs';

export const meta = {
  id: 't08', series: 'tutorial', order: 8, style: 'studio', icon: 'FileCode',
  category: { en: 'Tutorials', fr: 'Tutoriels' },
  title: { en: 'Python', fr: 'Python' },
  description: { en: 'Eight short lessons on Python in BaseCraft: the Immediate window, functions in calculated controls, reading and updating records, events, message and input boxes, pandas and error handling, with expense reports as the example.',
    fr: 'Huit courtes leçons sur Python dans BaseCraft : la fenêtre Exécution, les fonctions dans les contrôles calculés, la lecture et la mise à jour des enregistrements, les événements, les boîtes de message et de saisie, pandas et la gestion des erreurs, avec des notes de frais en exemple.' },
  tags: { en: ['tutorial', 'python', 'modules', 'recordsets', 'events', 'pandas', 'errors'], fr: ['tutoriel', 'python', 'modules', 'jeux d\'enregistrements', 'événements', 'pandas', 'erreurs'] },
};

const J = JSON.stringify;

export function build(lang) {
  const t = (en, fr) => (lang === 'fr' ? fr : en);
  const k = kit(STYLES[meta.style]);
  const h = formHelpers(k, t);
  const { fld, list, card, shortDate } = h;
  const r = rng(1008);
  const sol = solName(t);
  const MOD = (i) => `Solution_${i}`;

  // --- Names ---
  const T = { employees: t('Employees', 'Employés'), categories: t('Categories', 'Catégories'), expenses: t('Expenses', 'Frais'), review: t('ReviewQueue', 'ÀValider') };
  const F = { empId: t('EmployeeID', 'EmployéID'), first: t('FirstName', 'Prénom'), last: t('LastName', 'Nom'), dept: t('Department', 'Service'), catId: t('CategoryID', 'CatégorieID'), cat: t('CategoryName', 'NomCatégorie'),
    expId: t('ExpenseID', 'FraisID'), date: t('ExpenseDate', 'DateFrais'), desc: t('Description', 'Libellé'), amount: t('Amount', 'Montant'), status: t('Status', 'Statut'), employee: t('Employee', 'Employé'), category: t('Category', 'Catégorie') };
  const Q = { expenses: t('qryExpenses', 'qryFrais') };
  const FORM = { list: t('frmExpenseList', 'frmListeFrais'), employee: t('frmEmployeeCard', 'frmFicheEmployé'), review: t('frmReviewQueue', 'frmÀValider'), expense: t('frmExpenseCard', 'frmFicheFrais') };
  const STATUS = { submitted: t('Submitted', 'Soumis'), approved: t('Approved', 'Approuvé'), rejected: t('Rejected', 'Refusé') };
  const TITLE = t('Expense reports', 'Notes de frais');
  const ctlName = (src) => `txt${src.replace(/[^A-Za-z0-9]/g, '')}`;

  // --- Data ---
  const people = [['Alma', 'Aubert', 0], ['Bruno', 'Bianchi', 1], ['Camille', 'Carvalho', 0], ['David', 'Delmas', 2], ['Esther', 'Engel', 1], ['Fabien', 'Ferreira', 2], ['Giulia', 'Gauthier', 3], ['Hannes', 'Hoffmann', 0], ['Isabel', 'Ivanov', 3], ['Jorge', 'Jouve', 1]];
  const depts = [t('Sales', 'Ventes'), t('Operations', 'Exploitation'), t('Finance', 'Finances'), t('Support', 'Assistance')];
  const cats = [[t('Travel', 'Déplacements'), [t('Train ticket', 'Billet de train'), t('Taxi to the client', 'Taxi vers le client'), t('Airport parking', 'Parking aéroport')], 20, 220], [t('Meals', 'Repas'), [t('Team lunch', 'Déjeuner d\'équipe'), t('Client dinner', 'Dîner client'), t('Coffee with a partner', 'Café avec un partenaire')], 8, 140],
    [t('Lodging', 'Hébergement'), [t('Hotel, one night', 'Hôtel, une nuit'), t('Hotel, two nights', 'Hôtel, deux nuits')], 90, 380], [t('Supplies', 'Fournitures'), [t('Printer paper', 'Papier d\'imprimante'), t('Notebooks', 'Cahiers'), t('USB cables', 'Câbles USB')], 6, 90],
    [t('Training', 'Formation'), [t('Online course', 'Cours en ligne'), t('Workshop fee', 'Frais d\'atelier')], 60, 450], [t('Software', 'Logiciels'), [t('Monthly subscription', 'Abonnement mensuel'), t('License renewal', 'Renouvellement de licence')], 12, 300]];
  const expenses = [];
  for (let i = 0; i < 90; i++) {
    const c = r.rnd(cats.length), [, descs, lo, hi] = cats[c], x = r.rnd(100);
    expenses.push({ emp: 1 + r.rnd(people.length), cat: c + 1, date: dayOffset(-r.between(2, 330)), desc: r.pick(descs), amount: Math.round((lo + r.rnd(hi - lo + 1) + r.rnd(100) / 100) * 100) / 100, status: x < 60 ? STATUS.approved : x < 90 ? STATUS.submitted : STATUS.rejected });
  }
  expenses.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const rowOf = (e) => ({ [F.empId]: e.emp, [F.catId]: e.cat, [F.date]: e.date, [F.desc]: e.desc, [F.amount]: e.amount, [F.status]: e.status });
  const queue = expenses.filter((e) => e.status === STATUS.submitted).map((e, i) => ({ [F.expId]: i + 1, ...rowOf(e) }));
  const expFields = (id) => [id, fk(F.empId), fk(F.catId), date(F.date, { required: true }), text(F.desc, 80, { required: true }), money(F.amount, { required: true, format: 'Currency' }), text(F.status, 20, { defaultValue: J(STATUS.submitted) })];
  const ops = [
    { op: 'table.create', name: T.employees, description: t('The employees who claim expenses.', 'Les employés qui demandent un remboursement.'), fields: [auto(F.empId), text(F.first, 40, { required: true }), text(F.last, 40, { required: true }), text(F.dept, 40)] },
    { op: 'table.create', name: T.categories, description: t('The kinds of expenses.', 'Les types de frais.'), fields: [auto(F.catId), text(F.cat, 40, { required: true })] },
    { op: 'table.create', name: T.expenses, description: t('One row per expense claimed.', 'Une ligne par frais demandé.'), fields: expFields(auto(F.expId)) },
    { op: 'table.create', name: T.review, description: t('A copy of the submitted expenses, to practice updates on (the Reset button restores it).', 'Une copie des frais soumis, pour s\'exercer aux mises à jour (le bouton Réinitialiser la restaure).'), fields: expFields(long(F.expId, { primaryKey: true })) },
    { op: 'rows.insert', table: T.employees, rows: people.map(([f, l, d]) => ({ [F.first]: f, [F.last]: l, [F.dept]: depts[d] })) },
    { op: 'rows.insert', table: T.categories, rows: cats.map(([n]) => ({ [F.cat]: n })) },
    { op: 'rows.insert', table: T.expenses, rows: expenses.map(rowOf) },
    { op: 'rows.insert', table: T.review, rows: queue },
    rel(T.employees, F.empId, T.expenses, F.empId, 'EmployeesExpenses'), rel(T.categories, F.catId, T.expenses, F.catId, 'CategoriesExpenses'),
    { op: 'query.create', name: Q.expenses, description: t('Expenses with the employee and category names.', 'Les frais avec le nom de l\'employé et de la catégorie.'),
      sql: `SELECT [${T.expenses}].[${F.expId}], [${T.employees}].[${F.last}] & ", " & [${T.employees}].[${F.first}] AS [${F.employee}], [${T.categories}].[${F.cat}] AS [${F.category}], [${T.expenses}].[${F.date}], [${T.expenses}].[${F.desc}], [${T.expenses}].[${F.amount}], [${T.expenses}].[${F.status}] FROM ([${T.expenses}] INNER JOIN [${T.employees}] ON [${T.expenses}].[${F.empId}] = [${T.employees}].[${F.empId}]) INNER JOIN [${T.categories}] ON [${T.expenses}].[${F.catId}] = [${T.categories}].[${F.catId}]` },
  ];

  // --- Python: a reset module (not a lesson), and the solution modules ---
  const cols = [F.expId, F.empId, F.catId, F.date, F.desc, F.amount, F.status], colList = cols.map((c) => `[${c}]`).join(', ');
  ops.push({ op: 'module.create', name: t('Sandbox', 'BacÀSable'), description: t('Restores the review queue from the submitted expenses.', 'Restaure la file à valider à partir des frais soumis.'),
    code: `${J(t('Restores the review queue: used by the Reset button of the forms.', 'Restaure la file à valider : utilisé par le bouton Réinitialiser des formulaires.'))}
import basecraft


def reset_queue():
    ${J(t('Empties the review queue and copies the submitted expenses again.', 'Vide la file à valider et recopie les frais soumis.'))}
    try:
        with transaction():
            db.execute(${J(`DELETE FROM [${T.review}]`)})
            db.execute(${J(`INSERT INTO [${T.review}] (${colList}) SELECT ${colList} FROM [${T.expenses}] WHERE [${F.status}] = '${STATUS.submitted.replace(/'/g, "''")}'`)})
    except basecraft.BaseCraftError as e:
        msgbox(${J(t('The review queue could not be restored: ', 'La file à valider n\'a pas pu être restaurée : '))} + e.description, icon="critical", title=${J(TITLE)})
        return
    me.requery()
    msgbox(${J(t('The review queue is back to its original data.', 'La file à valider a retrouvé ses données d\'origine.'))}, title=${J(TITLE)})
` });
  const SUB = STATUS.submitted.replace(/'/g, "''"), APP = STATUS.approved.replace(/'/g, "''");
  const code = {
    2: `def with_tax(amount, rate=0.2):
    ${J(t('The amount with tax added; rate is 0.2 for 20 percent.', 'Le montant avec la taxe ajoutée ; rate vaut 0.2 pour 20 %.'))}
    if amount is None:
        return None
    return round(float(amount) * (1 + rate), 2)
`,
    3: `def total_by_employee(employee_id):
    ${J(t('What an employee has claimed, all expenses together.', 'Ce qu\'un employé a demandé, tous frais confondus.'))}
    total = 0
    sql = ${J(`SELECT [${F.amount}] FROM [${T.expenses}] WHERE [${F.empId}] = `)} + str(int(employee_id))
    for row in db.open_recordset(sql):
        total += row[${J(F.amount)}]
    return total
`,
    4: `import basecraft


def approve_small(limit=50):
    ${J(t('Approves the submitted expenses below limit and returns how many.', 'Approuve les frais soumis inférieurs à limit et en renvoie le nombre.'))}
    sql = (${J(`UPDATE [${T.review}] SET [${F.status}] = '${APP}' WHERE [${F.status}] = '${SUB}' AND [${F.amount}] < `)}
           + str(float(limit)))
    with transaction():
        return db.execute(sql)


def on_approve_click():
    ${J(t('Button: approves, shows the new statuses, tells the result.', 'Bouton : approuve, affiche les nouveaux statuts, annonce le résultat.'))}
    try:
        count = approve_small()
    except basecraft.BaseCraftError as e:
        msgbox(${J(t('Nothing was approved: ', 'Rien n\'a été approuvé : '))} + e.description, icon="critical", title=${J(TITLE)})
        return
    me.requery()
    msgbox(f${J(t('{count} expenses approved.', '{count} frais approuvés.'))}, title=${J(TITLE)})
`,
    5: `def check_amount():
    ${J(t('Before Update: refuses an amount of 0 or less, or above 5000.', 'Avant MAJ : refuse un montant de 0 ou moins, ou supérieur à 5000.'))}
    amount = me[${J(ctlName(F.amount))}].value
    if amount is None or amount <= 0 or amount > 5000:
        msgbox(${J(t('An expense must be between 0.01 and 5,000.', 'Un frais doit être compris entre 0,01 et 5 000.'))}, icon="warning", title=${J(TITLE)})
        docmd.cancel_event()
`,
    6: `import math


def ask_minimum():
    ${J(t('Asks for a minimum amount and shows only the expenses from that amount up.', 'Demande un montant minimum et n\'affiche que les frais à partir de ce montant.'))}
    answer = inputbox(${J(t('Minimum amount?', 'Montant minimum ?'))}, title=${J(TITLE)}, default="100")
    if answer is None:
        return
    try:
        minimum = float(answer.replace(",", "."))
        if not math.isfinite(minimum):
            raise ValueError(answer)   # nan and inf are not amounts
    except ValueError:
        msgbox(${J(t('Please type a number.', 'Tapez un nombre, s\'il vous plaît.'))}, icon="warning", title=${J(TITLE)})
        return
    me.apply_filter(${J(`[${F.amount}] >= `)} + str(minimum))


def show_all():
    ${J(t('Shows every expense again.', 'Réaffiche tous les frais.'))}
    me.show_all_records()
`,
    7: `def totals_by_category():
    ${J(t('Total claimed per category, biggest first, in a message box.', 'Total demandé par catégorie, du plus grand au plus petit, dans une boîte de message.'))}
    df = db.open_recordset(${J(Q.expenses)}).to_pandas()
    df[${J(F.amount)}] = df[${J(F.amount)}].astype(float)
    totals = df.groupby(${J(F.category)})[${J(F.amount)}].sum().sort_values(ascending=False)
    lines = [f"{name}: {value:.2f}" for name, value in totals.items()]
    msgbox("\\n".join(lines), title=${J(TITLE)})
`,
    8: `import basecraft


def try_bad_insert():
    ${J(t('Tries to add an expense with no description, which the table refuses, and says why.', 'Essaie d\'ajouter un frais sans libellé, que la table refuse, et dit pourquoi.'))}
    try:
        db.execute(
            ${J(`INSERT INTO [${T.review}] ([${F.expId}], [${F.empId}], [${F.catId}], `)}
            ${J(`[${F.date}], [${F.amount}]) VALUES (9999, 1, 1, Date(), 10)`)}
        )
    except basecraft.BaseCraftError as e:
        msgbox(${J(t('Refused, as it should be: ', 'Refusé, comme il se doit : '))} + e.description,
               icon="information", title=${J(TITLE)})
    else:
        db.execute(${J(`DELETE FROM [${T.review}] WHERE [${F.expId}] = 9999`)})
        msgbox(
            ${J(t('The table accepted it: check that Description is required.', 'La table l\'a accepté : vérifiez que Libellé est obligatoire.'))},
            icon="warning", title=${J(TITLE)})
`,
  };
  const modDesc = { 2: t('Lesson 2: with_tax', 'Leçon 2 : with_tax'), 3: t('Lesson 3: total_by_employee', 'Leçon 3 : total_by_employee'), 4: t('Lesson 4: approve_small', 'Leçon 4 : approve_small'), 5: t('Lesson 5: check_amount', 'Leçon 5 : check_amount'),
    6: t('Lesson 6: ask_minimum', 'Leçon 6 : ask_minimum'), 7: t('Lesson 7: totals_by_category', 'Leçon 7 : totals_by_category'), 8: t('Lesson 8: try_bad_insert', 'Leçon 8 : try_bad_insert') };
  for (const i of Object.keys(code)) ops.push({ op: 'module.create', name: MOD(i), description: modDesc[i], code: `${J(modDesc[i])}\n${code[i]}` });

  // --- Forms ---
  const expCols = [[t('No.', 'N°'), F.expId, 1.4, { TextAlign: 'right' }], [t('Employee', 'Employé'), F.employee, 4.2], [t('Category', 'Catégorie'), F.category, 3.2], [t('Date', 'Date'), F.date, 2.6, { Format: 'shortDate' }], [t('Description', 'Libellé'), F.desc, 4.6],
    [t('Amount', 'Montant'), F.amount, 2.6, { Format: 'currency', TextAlign: 'right' }], [t('Status', 'Statut'), F.status, 2.4]];
  const exList = (name, description, subtitle, cols, extra = {}) => list(name, description, query(Q.expenses), t('Expenses', 'Frais'), subtitle, cols, { props: { OrderBy: F.date, ...(extra.props ?? {}) }, ...extra });
  const taxCol = [t('With tax', 'TTC'), `=with_tax([${F.amount}])`, 2.4, { Format: 'currency', TextAlign: 'right' }];
  const rvCols = [[t('No.', 'N°'), F.expId, 1.4, { TextAlign: 'right' }], [t('Date', 'Date'), F.date, 2.6, { Format: 'shortDate' }], [t('Description', 'Libellé'), F.desc, 6.4], [t('Amount', 'Montant'), F.amount, 2.8, { Format: 'currency', TextAlign: 'right' }], [t('Status', 'Statut'), F.status, 3]];
  const resetBtn = (left) => k.button('btnReset', left, 0.1, 3.6, t('Reset', 'Réinitialiser'), '=reset_queue()', { secondary: true });
  const review = (name, description, subtitle, extra = []) => list(name, description, table(T.review), t('Review queue', 'File à valider'), subtitle, rvCols, { props: { OrderBy: F.expId }, footExtra: [resetBtn(1.2), ...extra] });
  const empItems = [fld(F.first, t('First name', 'Prénom'), 8.4), fld(F.last, t('Last name', 'Nom'), 8.4), fld(F.dept, t('Department', 'Service'), 8.4)];
  const expCard = (name, description, subtitle, props = {}) => card(name, description, table(T.expenses), t('Expense', 'Frais'), subtitle, [fld(F.date, t('Date', 'Date'), 4.2, { props: shortDate }),
    fld(F.desc, t('Description', 'Libellé'), 12.2), fld(F.amount, t('Amount', 'Montant'), 4.2, { props: { Format: 'currency', TextAlign: 'right' } }), fld(F.status, t('Status', 'Statut'), 4.2)], undefined, props);
  // A form that shows code: the text of a module, and an optional button.
  const codeForm = (name, description, subtitle, lines, btn) => {
    const lh = 0.46, hgt = lines.length * lh + 0.8;
    const keep = (l) => l.replace(/^ +/, (m) => ' '.repeat(m.length)) || ' ';
    return k.recordForm(name, description, { source: null, width: 20, title: t('Python', 'Python'), sub: subtitle, height: hgt + (btn ? 1.8 : 0.4), close: t('Close', 'Fermer'), fields: [
      k.panel('pnlCode', 1.2, 0.5, 17.6, hgt, { BackColor: k.S.page }),
      ...lines.map((l, i) => k.ctl('label', `lblCode${i}`, 1.5, 0.9 + i * lh, 17.0, lh, { Caption: keep(l), FontName: 'Consolas', FontSize: 9, ForeColor: k.S.ink })),
      ...(btn ? [k.button('btnTry', 1.2, hgt + 0.9, 5, btn[0], btn[1])] : [])] });
  };
  const forms = [];
  forms.push(exList(FORM.list, t('The expenses, with no Python in sight', 'Les frais, sans une ligne de Python'), t('A continuous list of every expense', 'Une liste continue de tous les frais'), expCols),
    codeForm(sol(1), t('Solution of lesson 1: what to type in the Immediate window', 'Solution de la leçon 1 : ce qu\'il faut taper dans la fenêtre Exécution'), t('Press Ctrl+G, type a line, press Enter', 'Appuyez sur Ctrl+G, tapez une ligne, appuyez sur Entrée'), [
      `?len(db.open_recordset(${J(T.expenses)}))`, `?sum(row[${J(F.amount)}] for row in db.open_recordset(${J(T.expenses)}))`, '', `${t('# the first line prints how many expenses there are,', '# la première ligne affiche le nombre de frais,')}`, `${t('# the second one their total amount', '# la seconde leur montant total')}`]),
    exList(sol(2), t('Solution of lesson 2: a column that calls the with_tax function', 'Solution de la leçon 2 : une colonne qui appelle la fonction with_tax'), t('The With tax column is =with_tax([Amount])', 'La colonne TTC vaut =with_tax([Montant])'), [[expCols[0][0], expCols[0][1], 1.2, expCols[0][3]], [expCols[1][0], expCols[1][1], 3.6], [expCols[2][0], expCols[2][1], 3], [expCols[3][0], expCols[3][1], 2.4, expCols[3][3]], [expCols[4][0], expCols[4][1], 3.4], [expCols[5][0], expCols[5][1], 2.4, expCols[5][3]], taxCol, [expCols[6][0], expCols[6][1], 2.2]]),
    card(FORM.employee, t('An employee, with no total', 'Un employé, sans total'), table(T.employees), t('Employee', 'Employé'), t('Name and department', 'Nom et service'), empItems),
    card(sol(3), t('Solution of lesson 3: the total claimed, calculated by Python', 'Solution de la leçon 3 : le total demandé, calculé par Python'), table(T.employees), t('Employee', 'Employé'), t('Total claimed is =total_by_employee([EmployeeID])', 'Le total demandé vaut =total_by_employee([EmployéID])'),
      [...empItems, fld(`=total_by_employee([${F.empId}])`, t('Total claimed', 'Total demandé'), 8.4, { name: 'txtTotalClaimed', props: { Format: 'currency', TextAlign: 'right' } })]),
    review(FORM.review, t('The review queue, with no way to approve', 'La file à valider, sans moyen d\'approuver'), t('Submitted expenses waiting for a decision', 'Frais soumis en attente de décision')),
    review(sol(4), t('Solution of lesson 4: a button that approves the small expenses', 'Solution de la leçon 4 : un bouton qui approuve les petits frais'), t('Approve small expenses runs =on_approve_click()', 'Approuver les petits frais exécute =on_approve_click()'),
      [k.button('btnApprove', 5.2, 0.1, 5.2, t('Approve small expenses', 'Approuver les petits frais'), '=on_approve_click()')]),
    expCard(FORM.expense, t('An expense, saved whatever its amount', 'Un frais, enregistré quel que soit son montant'), t('Nothing checks the amount', 'Rien ne vérifie le montant')),
    expCard(sol(5), t('Solution of lesson 5: Before Update calls check_amount', 'Solution de la leçon 5 : Avant MAJ appelle check_amount'), t('Before Update is =check_amount()', 'Avant MAJ vaut =check_amount()'), { BeforeUpdate: '=check_amount()' }),
    exList(sol(6), t('Solution of lesson 6: a button that asks for a minimum amount', 'Solution de la leçon 6 : un bouton qui demande un montant minimum'), t('Minimum amount runs =ask_minimum(); Show all runs =show_all()', 'Montant minimum exécute =ask_minimum() ; Tout afficher exécute =show_all()'), expCols,
      { footExtra: [k.button('btnMinimum', 1.2, 0.1, 4.6, t('Minimum amount', 'Montant minimum'), '=ask_minimum()'), k.button('btnShowAll', 6.2, 0.1, 3.6, t('Show all', 'Tout afficher'), '=show_all()', { secondary: true })] }),
    codeForm(sol(7), t('Solution of lesson 7: totals per category with pandas', 'Solution de la leçon 7 : les totaux par catégorie avec pandas'), t('Totals by category runs =totals_by_category()', 'Totaux par catégorie exécute =totals_by_category()'), code[7].split('\n').slice(0, -1), [t('Totals by category', 'Totaux par catégorie'), '=totals_by_category()']),
    codeForm(sol(8), t('Solution of lesson 8: try and except around a refused insert', 'Solution de la leçon 8 : try et except autour d\'un ajout refusé'), t('Try a bad insert runs =try_bad_insert()', 'Essayer un mauvais ajout exécute =try_bad_insert()'), code[8].split('\n').slice(0, -1), [t('Try a bad insert', 'Essayer un mauvais ajout'), '=try_bad_insert()']));

  // --- Lessons ---
  const lessons = [
    { title: t('The Immediate window', 'La fenêtre Exécution'), example: ex('form', FORM.list), solution: ex('form', sol(1)),
      explanation: t('Press Ctrl+G to open the Immediate window and try Python on the spot. A line starting with ? prints a value. db.open_recordset("Table") reads a table; len() counts its rows. If Python does nothing, click Enable Content in the security bar.',
        'Appuyez sur Ctrl+G pour ouvrir la fenêtre Exécution et essayer Python sur-le-champ. Une ligne qui commence par ? affiche une valeur. db.open_recordset("Table") lit une table ; len() en compte les lignes. Si Python ne répond pas, cliquez sur Activer le contenu dans la barre de sécurité.'),
      exercise: t(`Open the Immediate window and print how many rows the ${T.expenses} table has, then their total amount.`, `Ouvrez la fenêtre Exécution et affichez le nombre de lignes de la table ${T.expenses}, puis leur montant total.`) },
    { title: t('A function in a control', 'Une fonction dans un contrôle'), example: ex('form', FORM.list), solution: ex('form', sol(2)),
      explanation: t('A module is a file of Python functions saved in the database. A text box can call one: its Control Source is =with_tax([Amount]), and the function receives the value of the field. Rows are calculated one by one.',
        'Un module est un fichier de fonctions Python enregistré dans la base. Une zone de texte peut en appeler une : sa Source contrôle est =with_tax([Montant]), et la fonction reçoit la valeur du champ. Les lignes sont calculées une à une.'),
      exercise: t('Create a module with with_tax(amount, rate=0.2) that returns the amount plus 20 percent, then add a With tax column to the list that calls it.', 'Créez un module avec with_tax(amount, rate=0.2) qui renvoie le montant plus 20 %, puis ajoutez à la liste une colonne TTC qui l\'appelle.') },
    { title: t('Read records in a loop', 'Lire des enregistrements'), example: ex('form', FORM.employee), solution: ex('form', sol(3)),
      explanation: t('db.open_recordset(sql) gives rows you walk with for. Each row reads a field as row["Amount"]. Build the SQL with the value after the = sign as text; int() makes sure it is a number.',
        'db.open_recordset(sql) donne des lignes que l\'on parcourt avec for. Chaque ligne lit un champ avec row["Montant"]. Construisez le SQL avec la valeur après le signe = sous forme de texte ; int() garantit que c\'est un nombre.'),
      exercise: t('Write total_by_employee(employee_id) that adds up the amounts of one employee, and show its result in a text box of the employee form.', 'Écrivez total_by_employee(employee_id) qui additionne les montants d\'un employé, et affichez son résultat dans une zone de texte du formulaire employé.') },
    { title: t('Update records', 'Mettre à jour des données'), example: ex('form', FORM.review), solution: ex('form', sol(4)),
      explanation: t('db.execute(sql) runs an action query without asking and returns how many records it changed. with transaction() keeps the changes together: all or none. An error is a BaseCraftError, which you catch with try and except. Reset restores the queue.',
        'db.execute(sql) exécute une requête action sans rien demander et renvoie le nombre d\'enregistrements modifiés. with transaction() garde les modifications ensemble : toutes ou aucune. Une erreur est une BaseCraftError, que l\'on attrape avec try et except. Réinitialiser restaure la file.'),
      exercise: t('Write approve_small(limit=50) that sets the status of the submitted expenses below limit to Approved, and a button that runs it, refreshes the list and tells how many were approved.', 'Écrivez approve_small(limit=50) qui passe à Approuvé le statut des frais soumis inférieurs à limit, et un bouton qui l\'exécute, réaffiche la liste et annonce combien ont été approuvés.') },
    { title: t('Python in an event', 'Python dans un événement'), example: ex('form', FORM.expense), solution: ex('form', sol(5)),
      explanation: t('In the Property Sheet, an event can hold =function(). Inside it, me is the form that fired the event, and me["txtAmount"].value reads a control. docmd.cancel_event() cancels what was about to happen, such as saving.',
        'Dans la feuille de propriétés, un événement peut contenir =fonction(). À l\'intérieur, me est le formulaire qui a déclenché l\'événement, et me["txtMontant"].value lit un contrôle. docmd.cancel_event() annule ce qui allait se produire, comme l\'enregistrement.'),
      exercise: t('Write check_amount() that refuses an amount of 0 or less, or above 5000, with a message, and call it from the form\'s Before Update.', 'Écrivez check_amount() qui refuse un montant de 0 ou moins, ou supérieur à 5000, avec un message, et appelez-la depuis Avant MAJ du formulaire.') },
    { title: t('Ask the user', 'Interroger l\'utilisateur'), example: ex('form', FORM.list), solution: ex('form', sol(6)),
      explanation: t('inputbox(prompt, title=...) asks for a text and returns None when the user cancels. The text must be checked before use: float() raises ValueError for a word. me.apply_filter(where) shows only the records that match.',
        'inputbox(prompt, title=...) demande un texte et renvoie None si l\'utilisateur annule. Il faut vérifier le texte avant de s\'en servir : float() lève ValueError pour un mot. me.apply_filter(where) n\'affiche que les enregistrements qui correspondent.'),
      exercise: t('Write ask_minimum() that asks for a minimum amount and filters the list, and add two buttons to the list: one that runs it and one that shows all the expenses again.', 'Écrivez ask_minimum() qui demande un montant minimum et filtre la liste, et ajoutez deux boutons à la liste : un qui l\'exécute et un qui réaffiche tous les frais.') },
    { title: t('Totals with pandas', 'Totaux avec pandas'), example: ex('table', T.expenses), solution: ex('form', sol(7)),
      explanation: t('pandas comes with BaseCraft and works offline. rs.to_pandas() turns a recordset into a table of data; groupby adds up per group and sort_values orders the result. to_pandas() already returns a DataFrame, so this code needs no import (import pandas only to use pandas on its own).',
        'pandas est fourni avec BaseCraft et fonctionne hors ligne. rs.to_pandas() transforme un jeu d\'enregistrements en tableau de données ; groupby additionne par groupe et sort_values trie le résultat. to_pandas() renvoie déjà un DataFrame : ce code n\'a besoin d\'aucun import (import pandas ne sert que pour utiliser pandas seul).'),
      exercise: t(`Write totals_by_category() that reads the ${Q.expenses} query into pandas and shows the total per category, biggest first, in a message box. Run it from the Immediate window.`, `Écrivez totals_by_category() qui lit la requête ${Q.expenses} dans pandas et affiche le total par catégorie, du plus grand au plus petit, dans une boîte de message. Lancez-la depuis la fenêtre Exécution.`) },
    { title: t('Handle errors', 'Gérer les erreurs'), example: ex('form', FORM.review), solution: ex('form', sol(8)),
      explanation: t('A refused write is not silent: the rules of the table raise a BaseCraftError, with e.description in the language of the interface. try runs the risky code, except catches only that error, and else runs when nothing went wrong.',
        'Une écriture refusée n\'est pas silencieuse : les règles de la table lèvent une BaseCraftError, avec e.description dans la langue de l\'interface. try exécute le code risqué, except n\'attrape que cette erreur, et else s\'exécute quand tout s\'est bien passé.'),
      exercise: t(`Write try_bad_insert() that adds a row with no Description to ${T.review}, catches the error and shows its description.`, `Écrivez try_bad_insert() qui ajoute à ${T.review} une ligne sans ${F.desc}, attrape l'erreur et affiche sa description.`) },
  ];

  const names = lessonNames(t);
  const texts = commonTexts(t, meta.title[lang], t('Expense reports: Python in functions, controls, events and boxes', 'Notes de frais : Python dans des fonctions, des contrôles, des événements et des boîtes'));
  const tut = tutorial(k, names, texts, lessons);
  ops.push(...forms, ...tut.ops, tut.home);
  const sols = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => `form:${sol(i)}`);
  const nav = [
    [t('Start here', 'Pour commencer'), [`form:${names.form}`, `table:${names.table}`]],
    [t('Examples', 'Exemples'), [FORM.list, FORM.employee, FORM.review, FORM.expense].map((x) => `form:${x}`)],
    [t('Solutions', 'Solutions'), [...sols, ...[2, 3, 4, 5, 6, 7, 8].map((i) => `module:${MOD(i)}`)]],
    [t('Data', 'Données'), [T.employees, T.categories, T.expenses, T.review].map((x) => `table:${x}`)],
    [t('Behind the scenes', 'Dans les coulisses'), [`query:${Q.expenses}`, `module:${t('Sandbox', 'BacÀSable')}`, `query:${names.query}`, `macro:${names.macroExample}`, `macro:${names.macroSolution}`, `module:${names.module}`]],
  ];
  return { title: meta.title[lang], ops, startup: { appTitle: meta.title[lang], startupForm: names.form }, nav,
    relationsLayout: { [T.categories]: { x: 24, y: 24 }, [T.expenses]: { x: 290, y: 24 }, [T.employees]: { x: 556, y: 24 } } };
}
