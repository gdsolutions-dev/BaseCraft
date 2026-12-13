// M33 Manufacturing and bills of materials (Nocturne). English and French from one structure: t(en, fr) picks the text.
// The bill of materials is a tree (finished product > assemblies > components); Python explodes it to plan the materials of the open work orders.
import { CATEGORIES } from '../lib.mjs';
import { toolbox, todayIso, J, run, act, table, query, auto, text, int, money, date, fk, lk, addDays, round2 } from '../data/batch-m4.mjs';

export const meta = {
  id: 'm33', series: 'template', order: 33, style: 'nocturne', icon: 'Factory',
  category: CATEGORIES.stockProduction,
  title: { en: 'Manufacturing and bills of materials', fr: 'Fabrication et nomenclatures' },
  description: { en: 'A furniture workshop: components, assemblies and finished products with multi-level bills of materials, work orders, and a Python material plan that explodes the bills and lists what to buy.',
    fr: 'Un atelier de meubles : composants, sous-ensembles et produits finis avec nomenclatures à plusieurs niveaux, ordres de fabrication, et un plan matières en Python qui explose les nomenclatures et liste ce qu\'il faut acheter.' },
  tags: { en: ['manufacturing', 'bill of materials', 'work orders', 'MRP', 'python', 'dark'], fr: ['fabrication', 'nomenclature', 'ordres de fabrication', 'MRP', 'python', 'sombre'] },
};

export function build(lang) {
  const x = toolbox(lang, meta.style, 3301);
  const { t, r, k, S, N, tb, q, rows, fc, bad, warn, good, open, rg, entry, lst, sublist, subctl, kick, page, chart, ser, colors, fld, combo, shortDate, rels, cur } = x;
  const T = N({ item: ['Items', 'Articles'], bom: ['BomLines', 'LignesNomenclature'], wo: ['WorkOrders', 'OrdresFabrication'], need: ['MaterialNeeds', 'BesoinsMatières'] });
  const F = N({ itemId: ['ItemID', 'ArticleID'], code: ['ItemCode', 'CodeArticle'], name: ['ItemName', 'NomArticle'], kind: ['Kind', 'Type'], unit: ['Unit', 'Unité'], cost: ['UnitCost', 'CoûtUnitaire'], onHand: ['OnHand', 'EnStock'], supplier: ['Supplier', 'Fournisseur'],
    bomId: ['BomID', 'NomenclatureID'], parentId: ['ParentID', 'ParentID'], compId: ['ComponentID', 'ComposantID'], qty: ['Quantity', 'Quantité'], woId: ['WorkOrderID', 'OrdreID'], woNo: ['OrderNo', 'NoOrdre'], due: ['DueDate', 'Échéance'], status: ['Status', 'Statut'], needId: ['NeedID', 'BesoinID'],
    needed: ['Needed', 'Besoin'], toBuy: ['ToBuy', 'AAcheter'], parentName: ['ParentName', 'NomParent'], compName: ['ComponentName', 'NomComposant'], compUnit: ['ComponentUnit', 'UnitéComposant'], compCost: ['ComponentCost', 'CoûtComposant'], lineCost: ['LineCost', 'CoûtLigne'],
    late: ['DaysLate', 'JoursRetard'], month: ['Month', 'Mois'], units: ['Units', 'Unités'], buyCost: ['BuyCost', 'CoûtAchat'], rolled: ['RolledCost', 'CoûtCumulé'] });
  const KIND = { comp: t('Component', 'Composant'), asm: t('Assembly', 'Sous-ensemble'), fin: t('Finished product', 'Produit fini') };
  const ST = { plan: t('Planned', 'Planifié'), wip: t('In progress', 'En cours'), done: t('Done', 'Terminé') };
  const c = (a, b) => `[${a}].[${b}]`;

  // --- Data: 18 components, 7 assemblies, 5 finished products ---
  const sups = [x.company(3), x.company(6), x.company(9), x.company(12), x.company(14)];
  const comps = [[t('Oak board 2 m', 'Planche de chêne 2 m'), 38, 0], [t('Pine board 2 m', 'Planche de pin 2 m'), 14.5, 0], [t('Plywood panel', 'Panneau de contreplaqué'), 22, 0], [t('Steel bracket', 'Équerre en acier'), 0.85, 1], [t('Screw pack (50)', 'Sachet de vis (50)'), 2.4, 1],
    [t('Wood glue 500 ml', 'Colle à bois 500 ml'), 6.9, 2], [t('Varnish 1 L', 'Vernis 1 L'), 15.6, 2], [t('Drawer slide pair', 'Paire de glissières'), 7.8, 1], [t('Felt pads (set)', 'Patins feutre (lot)'), 1.6, 3], [t('Cushion foam', 'Mousse d\'assise'), 9.4, 3],
    [t('Fabric 1 m', 'Tissu 1 m'), 11.2, 3], [t('Caster set (4)', 'Jeu de 4 roulettes'), 12.5, 4], [t('Metal tube 1 m', 'Tube métallique 1 m'), 5.6, 4], [t('Door hinge', 'Charnière'), 1.2, 1], [t('Handle', 'Poignée'), 2.1, 1], [t('Dowel pack', 'Sachet de tourillons'), 1.1, 0],
    [t('Sandpaper sheet', 'Feuille de papier de verre'), 0.4, 2], [t('Cardboard packaging', 'Emballage carton'), 3.2, 4]];
  const asms = [t('Table top', 'Plateau de table'), t('Leg set', 'Jeu de pieds'), t('Drawer unit', 'Bloc tiroir'), t('Shelf unit', 'Étagère'), t('Seat', 'Assise'), t('Chair frame', 'Piètement de chaise'), t('Cabinet body', 'Caisson')];
  const fins = [t('Oak dining table', 'Table à manger en chêne'), t('Bookshelf', 'Bibliothèque'), t('Office desk', 'Bureau'), t('Office chair', 'Chaise de bureau'), t('Storage cabinet', 'Meuble de rangement')];
  const items = [...comps.map(([n, cost, s]) => ({ name: n, kind: KIND.comp, unit: t('pc', 'pce'), cost, sup: sups[s] })), ...asms.map((n) => ({ name: n, kind: KIND.asm, unit: t('pc', 'pce'), cost: 0, sup: null })), ...fins.map((n) => ({ name: n, kind: KIND.fin, unit: t('pc', 'pce'), cost: 0, sup: null }))];
  items.forEach((it, i) => { it.code = `${it.kind === KIND.comp ? 'CP' : it.kind === KIND.asm ? 'SA' : 'FP'}-${String(100 + i)}`; });
  const id = (n) => items.findIndex((it) => it.name === n) + 1, cid = (i) => comps[i][0];   // ids are positions + 1
  const A = (i) => 18 + i + 1, Fp = (i) => 25 + i + 1;
  const bom = [];
  const B = (parent, list) => list.forEach(([comp, qty]) => bom.push({ parent, comp, qty }));
  B(A(0), [[1, 2], [6, 1], [7, 1], [16, 2], [17, 3]]); B(A(1), [[2, 2], [16, 2], [4, 4], [17, 2]]); B(A(2), [[3, 2], [8, 1], [15, 1], [5, 1], [6, 1]]); B(A(3), [[2, 3], [4, 6], [5, 1], [7, 1]]);
  B(A(4), [[3, 1], [10, 1], [11, 1]]); B(A(5), [[13, 4], [4, 2], [9, 1], [5, 1]]); B(A(6), [[3, 4], [14, 2], [15, 2], [5, 1], [6, 1]]);
  B(Fp(0), [[A(0), 1], [A(1), 1], [9, 1], [5, 1], [18, 1]]); B(Fp(1), [[A(3), 2], [4, 2], [5, 1], [18, 1]]); B(Fp(2), [[A(0), 1], [A(2), 2], [A(1), 1], [9, 1], [18, 1]]); B(Fp(3), [[A(4), 1], [A(5), 1], [12, 1], [5, 1], [18, 1]]); B(Fp(4), [[A(6), 1], [A(3), 1], [9, 1], [18, 1]]);
  const kids = (p) => bom.filter((b) => b.parent === p);
  const explode = (item, qty, tot) => { const ks = kids(item); if (!ks.length) { tot.set(item, (tot.get(item) ?? 0) + qty); return; } ks.forEach((b) => explode(b.comp, qty * b.qty, tot)); };
  const base0 = todayIso();
  const wos = [];
  for (let i = 0; i < 40; i++) {
    const due = addDays(base0, -70 + Math.round(i * 2.8) + r.rnd(3)), item = Fp(r.rnd(5)), late = due < base0;
    const status = due < addDays(base0, -12) ? ST.done : late ? (r.chance(0.5) ? ST.done : ST.wip) : due < addDays(base0, 6) ? ST.wip : ST.plan;
    wos.push({ no: `WO-${String(2400 + i)}`, item, qty: 2 + r.rnd(14), due, status });
  }
  wos[34].status = ST.wip; wos[34].due = addDays(base0, -4); wos[36].status = ST.wip; wos[36].due = addDays(base0, -2);   // two late orders for the alert
  const need = new Map(); wos.filter((w) => w.status !== ST.done).forEach((w) => explode(w.item, w.qty, need));
  items.forEach((it, i) => { if (it.kind === KIND.comp) { const n = need.get(i + 1) ?? 0; it.onHand = n ? Math.round(n * (i % 3 === 0 ? 0.55 : i % 3 === 1 ? 0.85 : 1.5)) + 5 : 40 + r.rnd(60); } });
  const needRows = [...need.entries()].sort((a, b) => a[0] - b[0]).map(([it, n]) => ({ [F.itemId]: it, [F.needed]: n, [F.onHand]: items[it - 1].onHand, [F.toBuy]: Math.max(0, n - items[it - 1].onHand) }));

  tb(T.item, t('Components, assemblies and finished products.', 'Composants, sous-ensembles et produits finis.'), [auto(F.itemId), text(F.code, 12, { required: true, indexed: 'yesNoDuplicates' }), text(F.name, 80, { required: true, indexed: 'yesDuplicates' }),
    text(F.kind, 20, { required: true, lookup: { kind: 'values', values: Object.values(KIND), limitToList: true } }), text(F.unit, 10), money(F.cost, { format: 'Currency', validationRule: '>=0', validationText: t('A cost cannot be negative.', 'Un coût ne peut pas être négatif.'), description: t('Purchase cost of a component; blank for what is made here.', 'Coût d\'achat d\'un composant ; vide pour ce qui est fabriqué ici.') }),
    int(F.onHand, { defaultValue: '0' }), text(F.supplier, 60)]);
  tb(T.bom, t('One row per component of an assembly: the bill of materials, level by level.', 'Une ligne par composant d\'un ensemble : la nomenclature, niveau par niveau.'), [auto(F.bomId),
    fk(F.parentId, { lookup: lk(`SELECT ${F.itemId}, ${F.name} FROM ${T.item} ORDER BY ${F.name}`, [0, 4000]) }), fk(F.compId, { lookup: lk(`SELECT ${F.itemId}, ${F.name} FROM ${T.item} ORDER BY ${F.name}`, [0, 4000]) }),
    int(F.qty, { required: true, defaultValue: '1', validationRule: '>0', validationText: t('The quantity must be above zero.', 'La quantité doit être supérieure à zéro.') })],
    { validationRule: `[${F.parentId}]<>[${F.compId}]`, validationText: t('An item cannot be its own component.', 'Un article ne peut pas être son propre composant.') });
  tb(T.wo, t('Work orders: how many of a finished product to build, and by when.', 'Ordres de fabrication : combien d\'un produit fini à fabriquer, et pour quand.'), [auto(F.woId), text(F.woNo, 12, { required: true, indexed: 'yesNoDuplicates' }),
    fk(F.itemId, { lookup: lk(`SELECT ${F.itemId}, ${F.name} FROM ${T.item} WHERE ${F.kind} = '${KIND.fin.replace(/'/g, "''")}' ORDER BY ${F.name}`, [0, 4000]) }), int(F.qty, { required: true, validationRule: '>0', validationText: t('The quantity must be above zero.', 'La quantité doit être supérieure à zéro.') }),
    date(F.due, { required: true, indexed: 'yesDuplicates' }), text(F.status, 20, { required: true, defaultValue: `"${ST.plan}"`, lookup: { kind: 'values', values: Object.values(ST), limitToList: true } })]);
  tb(T.need, t('The material plan filled by the Plan materials button: what the open work orders need.', 'Le plan matières rempli par le bouton Planifier les matières : ce dont les ordres ouverts ont besoin.'), [auto(F.needId), fk(F.itemId), int(F.needed), int(F.onHand), int(F.toBuy)]);
  rows[T.item] = items.map((it) => ({ [F.code]: it.code, [F.name]: it.name, [F.kind]: it.kind, [F.unit]: it.unit, [F.cost]: it.cost || null, [F.onHand]: it.onHand ?? null, [F.supplier]: it.sup }));
  rows[T.bom] = bom.map((b) => ({ [F.parentId]: b.parent, [F.compId]: b.comp, [F.qty]: b.qty }));
  rows[T.wo] = wos.map((w) => ({ [F.woNo]: w.no, [F.itemId]: w.item, [F.qty]: w.qty, [F.due]: w.due, [F.status]: w.status })); rows[T.need] = needRows;
  rels(T.item, F.itemId, T.bom, F.parentId); rels(T.item, F.itemId, T.bom, F.compId); rels(T.item, F.itemId, T.wo, F.itemId); rels(T.item, F.itemId, T.need, F.itemId);

  // --- Queries ---
  const Q = { bom: t('qryBomLines', 'qryLignesNomenclature'), orders: t('qryOpenOrders', 'qryOrdresOuverts'), short: t('qryShortages', 'qryManques'), month: t('qryUnitsByMonth', 'qryUnitésParMois'), costs: t('qryFirstLevelCost', 'qryCoûtPremierNiveau'), parents: t('qryWhereUsed', 'qryOùUtilisé') };
  const ST_DONE = ST.done.replace(/'/g, "''");
  q(Q.bom, t('Every bill-of-materials line with the names, unit and cost of the parent and the component.', 'Chaque ligne de nomenclature avec les noms, l\'unité et le coût du parent et du composant.'),
    `SELECT ${c(T.bom, F.bomId)}, ${c(T.bom, F.parentId)} AS [${F.itemId}], p.[${F.name}] AS [${F.parentName}], cmp.[${F.name}] AS [${F.compName}], cmp.[${F.unit}] AS [${F.compUnit}], ${c(T.bom, F.qty)}, cmp.[${F.cost}] AS [${F.compCost}], ${c(T.bom, F.qty)} * Nz(cmp.[${F.cost}], 0) AS [${F.lineCost}] FROM ([${T.bom}] INNER JOIN [${T.item}] AS p ON ${c(T.bom, F.parentId)} = p.[${F.itemId}]) INNER JOIN [${T.item}] AS cmp ON ${c(T.bom, F.compId)} = cmp.[${F.itemId}]`);
  q(Q.orders, t('Work orders with the product and how many days late they are.', 'Ordres de fabrication avec le produit et le nombre de jours de retard.'),
    `SELECT ${c(T.wo, F.woId)}, ${c(T.wo, F.woNo)}, ${c(T.item, F.name)}, ${c(T.wo, F.qty)}, ${c(T.wo, F.due)}, ${c(T.wo, F.status)}, IIf(${c(T.wo, F.status)} <> '${ST_DONE}' And ${c(T.wo, F.due)} < Date(), Date() - ${c(T.wo, F.due)}, 0) AS [${F.late}] FROM [${T.wo}] INNER JOIN [${T.item}] ON ${c(T.wo, F.itemId)} = ${c(T.item, F.itemId)}`);
  q(Q.short, t('Components to buy: the material plan where the open orders need more than the stock.', 'Composants à acheter : le plan matières où les ordres ouverts demandent plus que le stock.'),
    `SELECT ${c(T.need, F.needId)}, ${c(T.item, F.code)}, ${c(T.item, F.name)}, ${c(T.item, F.supplier)}, ${c(T.need, F.needed)}, ${c(T.need, F.onHand)}, ${c(T.need, F.toBuy)}, ${c(T.need, F.toBuy)} * ${c(T.item, F.cost)} AS [${F.buyCost}] FROM [${T.need}] INNER JOIN [${T.item}] ON ${c(T.need, F.itemId)} = ${c(T.item, F.itemId)} WHERE ${c(T.need, F.toBuy)} > 0`);
  q(Q.month, t('Units on order per due month (source of the chart).', 'Unités commandées par mois d\'échéance (source du graphique).'), `SELECT Format([${F.due}], "yyyy-mm") AS [${F.month}], Sum([${F.qty}]) AS [${F.units}] FROM [${T.wo}] GROUP BY Format([${F.due}], "yyyy-mm")`);
  q(Q.costs, t('Cost of the first level of each bill (purchased parts only).', 'Coût du premier niveau de chaque nomenclature (pièces achetées seulement).'), `SELECT [${F.parentName}], Count(*) AS [${F.units}], Sum([${F.lineCost}]) AS [${F.lineCost}] FROM [${Q.bom}] GROUP BY [${F.parentName}]`);
  q(Q.parents, t('Where each component is used: the number of assemblies that need it.', 'Où chaque composant est utilisé : le nombre d\'ensembles qui en ont besoin.'), `SELECT [${F.compName}], Count(*) AS [${F.units}], Sum([${F.qty}]) AS [${F.qty}] FROM [${Q.bom}] GROUP BY [${F.compName}]`);

  // --- Python: the material plan and the rolled-up cost ---
  const MOD = t('Planning', 'Planification');
  const pre = [{ op: 'module.create', name: MOD, description: t('Explodes the bills of materials of the open work orders into a material plan, and rolls a cost up the tree.', 'Explose les nomenclatures des ordres ouverts en plan matières, et cumule un coût le long de l\'arbre.'),
    code: `${J(t('Material planning: the Plan materials button and the rolled-up cost column.', 'Planification des matières : le bouton Planifier les matières et la colonne de coût cumulé.'))}
import basecraft


def _lines(item_id):
    ${J(t('The bill of materials of an item: a list of (component, quantity).', 'La nomenclature d\'un article : une liste de (composant, quantité).'))}
    sql = ${J(`SELECT [${F.compId}], [${F.qty}] FROM [${T.bom}] WHERE [${F.parentId}] = `)} + str(item_id)
    return [(row[${J(F.compId)}], row[${J(F.qty)}]) for row in db.open_recordset(sql)]


def _explode(item_id, qty, totals):
    ${J(t('Adds to totals the purchased components needed for qty of item_id, going down the tree.', 'Ajoute à totals les composants achetés nécessaires pour qty de item_id, en descendant l\'arbre.'))}
    lines = _lines(item_id)
    if not lines:
        totals[item_id] = totals.get(item_id, 0) + qty
        return
    for comp, per in lines:
        _explode(comp, qty * per, totals)


def rolled_cost(item_id):
    ${J(t('The cost of an item: its purchase cost, or the sum of its components, level by level.', 'Le coût d\'un article : son coût d\'achat, ou la somme de ses composants, niveau par niveau.'))}
    lines = _lines(item_id)
    if not lines:
        rows = list(db.open_recordset(${J(`SELECT [${F.cost}] FROM [${T.item}] WHERE [${F.itemId}] = `)} + str(item_id)))
        return float(rows[0][${J(F.cost)}] or 0) if rows else 0.0
    return float(sum(per * rolled_cost(comp) for comp, per in lines))


def plan_materials():
    ${J(t('Rebuilds the material plan from the work orders that are not done.', 'Reconstruit le plan matières à partir des ordres non terminés.'))}
    totals = {}
    for wo in list(db.open_recordset(${J(`SELECT [${F.itemId}], [${F.qty}] FROM [${T.wo}] WHERE [${F.status}] <> '${ST_DONE}'`)})):
        _explode(wo[${J(F.itemId)}], wo[${J(F.qty)}], totals)
    stock = {row[${J(F.itemId)}]: row[${J(F.onHand)}] or 0 for row in db.open_recordset(${J(`SELECT [${F.itemId}], [${F.onHand}] FROM [${T.item}]`)})}
    try:
        with transaction():
            db.execute(${J(`DELETE FROM [${T.need}]`)})
            for item_id, needed in sorted(totals.items()):
                have = stock.get(item_id, 0)
                db.execute(${J(`INSERT INTO [${T.need}] ([${F.itemId}], [${F.needed}], [${F.onHand}], [${F.toBuy}]) VALUES (`)} + ", ".join(str(v) for v in (item_id, needed, have, max(0, needed - have))) + ")")
    except basecraft.BaseCraftError as e:
        msgbox(${J(t('The plan failed: ', 'Le plan a échoué : '))} + e.description, icon="critical", title=${J(meta.title[lang])})
        return
    me.requery()
    msgbox(str(len(totals)) + ${J(t(' components planned.', ' composants planifiés.'))}, title=${J(meta.title[lang])})
` }];

  // --- Names ---
  const FRM = { dash: t('frmDashboard', 'frmTableauDeBord'), item: t('frmItems', 'frmArticles'), wo: t('frmWorkOrder', 'frmOrdreFabrication'), orders: t('frmWorkOrderList', 'frmListeOrdres'), short: t('frmShortages', 'frmManques'), items: t('frmItemList', 'frmListeArticles'),
    chart: t('frmProductionCharts', 'frmGraphiquesProduction'), sub: t('sfrBomLines', 'sfrLignesNomenclature') };
  const RPT = { bom: t('rptBillOfMaterials', 'rptNomenclatures'), buy: t('rptPurchaseList', 'rptListeAchats') };
  const num = { TextAlign: 'right' }, cur2 = { Format: 'Currency', TextAlign: 'right' };

  // --- Forms ---
  sublist(FRM.sub, t('The components of an item (subform)', 'Les composants d\'un article (sous-formulaire)'), query(Q.bom), [[t('Component', 'Composant'), F.compName, 6.4], [t('Qty', 'Qté'), F.qty, 1.6, num], [t('Unit', 'Unité'), F.compUnit, 1.6], [t('Unit cost', 'Coût unit.'), F.compCost, 2.4, cur2], [t('Line cost', 'Coût ligne'), F.lineCost, 2.6, cur2]]);
  entry(FRM.item, t('Item card with its bill of materials', 'Fiche article avec sa nomenclature'), table(T.item), t('Items', 'Articles'), t('Components, assemblies and finished products; the bill lists what an item is made of', 'Composants, sous-ensembles et produits finis ; la nomenclature dit de quoi un article est fait'),
    [fld(F.code, t('Code', 'Code'), 3.4), fld(F.name, t('Name', 'Nom'), 8.8), fld(F.kind, t('Kind', 'Type'), 4.6, { kind: 'comboBox', props: { RowSourceType: 'valueList', RowSource: Object.values(KIND).join(';'), ColumnCount: 1, BoundColumn: 1, LimitToList: true } }),
      fld(F.unit, t('Unit', 'Unité'), 2.6), fld(F.cost, t('Purchase cost', 'Coût d\'achat'), 3.4, { props: cur2 }), fld(F.onHand, t('On hand', 'En stock'), 3, { props: num }), fld(F.supplier, t('Supplier', 'Fournisseur'), 7.4)],
    (y) => ({ height: 5.6, controls: [kick('lblBom', y + 0.1, t('BILL OF MATERIALS', 'NOMENCLATURE')), subctl('subBom', 1.2, y + 0.8, 17.6, 4.2, FRM.sub, F.itemId),
      k.text('txtRolled', t('="Rolled cost: " & Format(rolled_cost([ItemID]),"$#,##0.00")', '="Coût cumulé : " & Format(rolled_cost([ArticleID]),"#,##0.00") & " €"'), 9.6, y + 0.05, 9.2, 0.7, { FontWeight: 'bold', number: true, ForeColor: S.accent, TextAlign: 'right' })] }));
  entry(FRM.wo, t('Create a work order', 'Créer un ordre de fabrication'), table(T.wo), t('Work order', 'Ordre de fabrication'), t('Pick the product and the quantity; set the status as the work progresses', 'Choisissez le produit et la quantité ; changez le statut au fil du travail'),
    [fld(F.woNo, t('Order no.', 'N° d\'ordre'), 3.6), combo(F.itemId, t('Product', 'Produit'), 8.4, `SELECT ${F.itemId}, ${F.name} FROM ${T.item} WHERE ${F.kind} = '${KIND.fin.replace(/'/g, "''")}' ORDER BY ${F.name}`), fld(F.qty, t('Quantity', 'Quantité'), 3, { props: num }),
      fld(F.due, t('Due date', 'Échéance'), 3.6, { props: shortDate }), fld(F.status, t('Status', 'Statut'), 4, { kind: 'comboBox', props: { RowSourceType: 'valueList', RowSource: Object.values(ST).join(';'), ColumnCount: 1, BoundColumn: 1, LimitToList: true } })]);
  lst(FRM.orders, t('Work orders by due date; red when late', 'Ordres de fabrication par échéance ; en rouge quand en retard'), query(Q.orders), t('Work orders', 'Ordres de fabrication'), t('Red: not done and past its due date', 'Rouge : non terminé et échéance dépassée'),
    [[t('Order', 'Ordre'), F.woNo, 2.6], [t('Product', 'Produit'), F.name, 6.6], [t('Qty', 'Qté'), F.qty, 1.6, num], [t('Due', 'Échéance'), F.due, 2.8, { Format: 'shortDate' }], [t('Status', 'Statut'), F.status, 3, { FormatConditions: fc(good(`[${F.status}]='${ST_DONE}'`, { bold: false })) }],
      [t('Days late', 'Jours de retard'), F.late, 2.6, { ...num, FormatConditions: fc(bad(`[${F.late}]>0`)) }]],
    { totals: [[t('Orders', 'Ordres'), `=DCount("*","${Q.orders}")`, 0.8, 3, {}]], footExtra: [k.button('btnPlan', 5, 1.1, 6, t('Plan materials', 'Planifier les matières'), '=plan_materials()')], props: { OrderBy: F.due } });
  lst(FRM.short, t('Components to buy for the open work orders', 'Composants à acheter pour les ordres ouverts'), query(Q.short), t('Shortages', 'Manques'), t('Press Plan materials in the work orders list to refresh it', 'Appuyez sur Planifier les matières dans la liste des ordres pour l\'actualiser'),
    [[t('Code', 'Code'), F.code, 2.2], [t('Component', 'Composant'), F.name, 6], [t('Supplier', 'Fournisseur'), F.supplier, 4.6], [t('Needed', 'Besoin'), F.needed, 2, num], [t('On hand', 'En stock'), F.onHand, 2, num], [t('To buy', 'À acheter'), F.toBuy, 2.2, { ...num, FormatConditions: fc(bad(`[${F.toBuy}]>0`)) }], [t('Cost', 'Coût'), F.buyCost, 2.6, cur2]],
    { totals: [[t('Purchase cost', 'Coût d\'achat'), `=DSum("${F.buyCost}","${Q.short}")`, 0.8, 4.4, { Format: 'Currency', TextAlign: 'right' }]], props: { OrderBy: `${F.toBuy} DESC` } });
  lst(FRM.items, t('All items with their stock and purchase cost', 'Tous les articles avec leur stock et leur coût d\'achat'), table(T.item), t('Items', 'Articles'), t('Components, assemblies and finished products; open an item card for its bill and rolled-up cost', 'Composants, sous-ensembles et produits finis ; ouvrez la fiche d\'un article pour sa nomenclature et son coût cumulé'),
    [[t('Code', 'Code'), F.code, 2.2], [t('Name', 'Nom'), F.name, 6.2], [t('Kind', 'Type'), F.kind, 3.6], [t('On hand', 'En stock'), F.onHand, 2, num], [t('Purchase cost', 'Coût d\'achat'), F.cost, 3, cur2], [t('Supplier', 'Fournisseur'), F.supplier, 5]], { props: { OrderBy: `${F.kind}, ${F.name}` } });
  const cw = (W2) => (W2 - 2 * x.g - 0.4) / 2;
  page(FRM.chart, t('Units on order per month and the components to buy', 'Unités commandées par mois et composants à acheter'), t('Production charts', 'Graphiques de production'), t('How much is due each month, and what is missing', 'Ce qui est dû chaque mois, et ce qui manque'), [
    chart('chtMonth', x.g, 0.3, cw(x.W), 8.6, { type: 'columnClustered', source: query(Q.month), axis: F.month, values: [F.units], title: t('Units due per month', 'Unités dues par mois'), series: [ser(F.units, t('Units', 'Unités'), colors[0])] }),
    chart('chtBuy', x.g + cw(x.W) + 0.4, 0.3, cw(x.W), 8.6, { type: 'barClustered', source: query(Q.short), axis: F.name, values: [F.toBuy], title: t('Components to buy', 'Composants à acheter'), sort: 'valueDesc', top: 8, series: [ser(F.toBuy, t('To buy', 'À acheter'), colors[1])] })], 9.4);

  // --- Reports ---
  const reports = [
    rg({ name: RPT.bom, desc: t('Bills of materials, one block per assembly or product', 'Nomenclatures, un bloc par ensemble ou produit'), source: query(Q.bom), title: t('Bills of materials', 'Nomenclatures'), sub: t('Components, quantities and first-level cost', 'Composants, quantités et coût du premier niveau'),
      group: { field: F.parentName }, orderBy: `${F.parentName}, ${F.compName}`, grandLabel: t('All bills', 'Toutes les nomenclatures'), cols: [{ cap: t('Component', 'Composant'), src: F.compName, w: 7.6 }, { cap: t('Qty', 'Qté'), src: F.qty, w: 1.8, align: 'right' }, { cap: t('Unit', 'Unité'), src: F.compUnit, w: 1.8 }, { cap: t('Unit cost', 'Coût unit.'), src: F.compCost, w: 3, align: 'right', fmt: 'Currency' }, { cap: t('Line cost', 'Coût ligne'), src: F.lineCost, w: 3.4, align: 'right', fmt: 'Currency', sum: true }] }),
    rg({ name: RPT.buy, desc: t('Purchase list by supplier', 'Liste d\'achats par fournisseur'), source: query(Q.short), title: t('Purchase list', 'Liste d\'achats'), sub: t('What the open work orders need beyond the stock', 'Ce que les ordres ouverts demandent au-delà du stock'),
      group: { field: F.supplier }, orderBy: `${F.supplier}, ${F.name}`, grandLabel: t('All suppliers', 'Tous les fournisseurs'), cols: [{ cap: t('Code', 'Code'), src: F.code, w: 2.4 }, { cap: t('Component', 'Composant'), src: F.name, w: 6 }, { cap: t('Needed', 'Besoin'), src: F.needed, w: 2, align: 'right' }, { cap: t('On hand', 'Stock'), src: F.onHand, w: 2, align: 'right' }, { cap: t('To buy', 'À acheter'), src: F.toBuy, w: 2.2, align: 'right', sum: true }, { cap: t('Cost', 'Coût'), src: F.buyCost, w: 2.8, align: 'right', fmt: 'Currency', sum: true }] }),
  ];

  // --- Dashboard ---
  const dashOps = x.dash({ name: FRM.dash, description: t('The workshop dashboard', 'Le tableau de bord de l\'atelier'), appTitle: t('The workshop', 'L\'atelier'),
    sub: t(`=DCount("*","Items") & " items · " & DCount("*","BomLines") & " bill lines · " & DCount("*","WorkOrders") & " work orders"`, `=DCount("*","Articles") & " articles · " & DCount("*","LignesNomenclature") & " lignes de nomenclature · " & DCount("*","OrdresFabrication") & " ordres"`),
    nav: [[t('Dashboard', 'Tableau de bord'), open(FRM.dash)], [t('Items', 'Articles'), open(FRM.item)], [t('Work orders', 'Ordres'), open(FRM.orders)], [t('Shortages', 'Manques'), open(FRM.short)], [t('All items', 'Tous les articles'), open(FRM.items)], [t('Charts', 'Graphiques'), open(FRM.chart)], [t('Bills', 'Nomenclatures'), x.openR(RPT.bom)]],
    kpis: [[t('Open orders', 'Ordres ouverts'), `=DCount("*","${T.wo}","[${F.status}]<>'${ST_DONE}'")`], [t('Late orders', 'Ordres en retard'), `=DCount("*","${Q.orders}","[${F.late}]>0")`], [t('Parts short', 'Pièces en manque'), `=DCount("*","${Q.short}")`]],
    list: { source: Q.short, name: F.name, qty: F.toBuy, unit: t('to buy', 'à acheter'), qtyWidth: 120, rows: 4, orderBy: `${F.toBuy} DESC`, caption: t('Biggest shortages (to buy)', 'Plus gros manques (à acheter)') },
    buttons: [[t('+ New work order', '+ Nouvel ordre'), open(FRM.wo, { DataMode: 'add' })], [t('Purchase list', 'Liste d\'achats'), x.openR(RPT.buy)]], close: [t('Close', 'Fermer'), run(act('CloseDatabase'))] });

  const out = x.finish({ title: meta.title[lang], startupForm: FRM.dash, pre, post: reports,
    nav: [[t('Start', 'Pour commencer'), [`form:${FRM.dash}`]], [t('Data entry', 'Saisie'), [`form:${FRM.item}`, `form:${FRM.wo}`]], [t('Lists and charts', 'Listes et graphiques'), [`form:${FRM.orders}`, `form:${FRM.short}`, `form:${FRM.items}`, `form:${FRM.chart}`]],
      [t('Reports', 'États'), [`report:${RPT.bom}`, `report:${RPT.buy}`]], [t('Queries', 'Requêtes'), [Q.bom, Q.orders, Q.short, Q.month, Q.costs, Q.parents].map((n) => `query:${n}`)],
      [t('Data', 'Données'), [T.item, T.bom, T.wo, T.need].map((n) => `table:${n}`)], [t('Behind the scenes', 'Dans les coulisses'), [`form:${FRM.dash}List`, `form:${FRM.sub}`, `module:${MOD}`]]] });
  out.ops.push(...dashOps);
  return out;
}
