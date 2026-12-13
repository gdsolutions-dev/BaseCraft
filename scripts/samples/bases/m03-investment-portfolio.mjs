// M03 Investment portfolio (Nocturne): securities, trades, daily prices and dividends; holdings, gains, allocation and a price chart; Python refreshes the last prices.
import { auto, text, money, dbl, date, memo, table, query, today, DAY, run, act, CATEGORIES } from '../lib.mjs';
import { fk } from '../data/helpers.mjs';
import { start, cond, J } from '../data/batch-m1.mjs';

export const meta = {
  id: 'm03', series: 'template', order: 3, style: 'nocturne', icon: 'TrendingUp',
  category: CATEGORIES.personalFinance,
  title: { en: 'Investment portfolio', fr: 'Portefeuille d\'investissements' },
  description: { en: 'Follow your stocks, funds and bonds: record every buy and sell, keep the daily prices and the dividends, and see at once what each position is worth, what it gained or lost and how the portfolio is split.',
    fr: 'Suivez vos actions, fonds et obligations : saisissez chaque achat et chaque vente, gardez les cours quotidiens et les dividendes, et voyez tout de suite ce que vaut chaque ligne, son gain ou sa perte et la répartition du portefeuille.' },
  tags: { en: ['investments', 'stocks', 'portfolio', 'dividends', 'gains'], fr: ['investissements', 'actions', 'portefeuille', 'dividendes', 'plus-values'] },
};

export function build(lang) {
  const c = start(lang, meta, 2103), { t, h, r } = c, { fld, combo, shortDate } = h;
  const money0 = (expr, plus) => c.money0(expr, { plus });
  const T = { sec: t('Securities', 'Titres'), tr: t('Trades', 'Opérations'), pr: t('Prices', 'Cours'), dv: t('Dividends', 'Dividendes') };
  const BUY = t('Buy', 'Achat'), SELL = t('Sell', 'Vente');
  const TYPES = { stock: t('Stock', 'Action'), fund: t('Fund', 'Fonds'), bond: t('Bond', 'Obligation') };
  const F = { secId: t('SecurityID', 'TitreID'), ticker: t('Ticker', 'Code'), name: t('Name', 'Nom'), type: t('Type', 'Catégorie'), sector: t('Sector', 'Secteur'), last: t('LastPrice', 'DernierCours'),
    trId: t('TradeID', 'OpérationID'), date: t('TradeDate', 'DateOpération'), side: t('Side', 'Sens'), qty: t('Quantity', 'Quantité'), price: t('Price', 'Prix'), fee: t('Fees', 'Frais'),
    prId: t('PriceID', 'CoursID'), prDate: t('PriceDate', 'DateCours'), close: t('Close', 'Clôture'), dvId: t('DividendID', 'DividendeID'), pay: t('PayDate', 'DatePaiement'), amount: t('Amount', 'Montant'),
    shares: t('Shares', 'Parts'), avg: t('AverageCost', 'CoûtMoyen'), value: t('Value', 'Valeur'), gain: t('Gain', 'Plusvalue'), gainPct: t('GainPct', 'PlusvaluePct'), total: t('Total', 'Total'), count: t('Payments', 'Versements') };

  // ---- data: 8 securities, a year of daily closes each, trades at those closes, quarterly dividends ----
  const secs = [
    ['AURG', t('Aurora Grid Energy', 'Aurore Réseaux Énergie'), 'stock', t('Energy', 'Énergie'), 48, 0.0021, 0.030, 0.55],
    ['NVLT', t('Novalite Systems', 'Novalite Systèmes'), 'stock', t('Technology', 'Technologie'), 112, 0.0034, 0.042, 0],
    ['HBRH', t('Harborhealth Group', 'Groupe Santé du Port'), 'stock', t('Health', 'Santé'), 76, 0.0016, 0.024, 0.62],
    ['MPLB', t('Maplebridge Bank', 'Banque Pont-Érable'), 'stock', t('Finance', 'Finance'), 31, 0.0012, 0.027, 0.34],
    ['WRLD', t('World Index Fund', 'Fonds Indice Monde'), 'fund', t('Diversified', 'Diversifié'), 94, 0.0020, 0.014, 0.41],
    ['GRNF', t('Green Future Fund', 'Fonds Avenir Vert'), 'fund', t('Sustainable', 'Durable'), 58, 0.0025, 0.020, 0],
    ['TRSB', t('Treasury Bond 2034', 'Obligation d\'État 2034'), 'bond', t('Government', 'État'), 100, 0.0002, 0.006, 0.9],
    ['CRPB', t('Corporate Bonds', 'Obligations privées'), 'bond', t('Corporate', 'Entreprises'), 98, 0.0003, 0.007, 1.1]];
  const WEEKS = 52, DAYS = WEEKS * 5, nowMs = today(), bdays = [];
  for (let d = 0; bdays.length <= DAYS; d++) { const ms = nowMs - d * DAY; if (![0, 6].includes(new Date(ms).getUTCDay())) bdays.unshift(new Date(ms).toISOString().slice(0, 10)); }
  const LAST = DAYS - 1, at = (w) => Math.max(0, LAST - w * 5), iso = (idx) => bdays[idx];   // the series ends one business day before today: the sample CSV file brings the last day
  const prices = [], series = secs.map((s) => {
    let p = s[4] * (0.8 + r.rand() * 0.1); const out = [];
    for (let d = 0; d < DAYS; d++) { p = Math.max(s[4] * 0.55, p * (1 + s[5] / 5 + (r.rand() - 0.5) * 2 * s[6] / 2.2)); out.push(Math.round(p * 100) / 100); }
    return out; // out[0] is the oldest business day
  });
  const csvDay = bdays[DAYS], csvClose = secs.map((s, i) => Math.round(series[i][LAST] * (1 + (r.rand() - 0.5) * 0.02) * 100) / 100);
  secs.forEach((s, i) => series[i].forEach((p, j) => prices.push({ [F.secId]: i + 1, [F.prDate]: iso(j), [F.close]: p })));
  const trades = [], dividends = [];
  secs.forEach((s, i) => {
    let held = 0; const events = [];
    const buy = (w, q) => events.push([w, BUY, q]);
    buy(WEEKS - 3 - r.between(0, 6), r.between(6, 30) * (s[2] === 'bond' ? 5 : 1));
    for (let n = r.between(2, 4); n > 0; n--) buy(r.between(4, WEEKS - 12), r.between(2, 14) * (s[2] === 'bond' ? 5 : 1));
    if (i % 3 === 1) events.push([r.between(6, 20), SELL, 0]);
    events.sort((a, b) => b[0] - a[0]);
    for (const [w, side, q0] of events) {
      const price = series[i][at(w)], q = side === SELL ? Math.floor(held / 3) : q0;
      if (q <= 0) continue;
      held += side === BUY ? q : -q;
      trades.push({ [F.secId]: i + 1, [F.date]: iso(at(w)), [F.side]: side, [F.qty]: q, [F.price]: Math.round(price * (1 + (r.rand() - 0.5) * 0.004) * 100) / 100, [F.fee]: side === BUY && s[2] !== 'fund' ? 4.95 : side === SELL ? 4.95 : 0 });
    }
    if (s[7] > 0) for (let w = WEEKS - 10; w >= 1; w -= 13) {
      const sharesThen = trades.filter((x) => x[F.secId] === i + 1 && x[F.date] <= iso(at(w))).reduce((a, x) => a + (x[F.side] === BUY ? 1 : -1) * x[F.qty], 0);
      if (sharesThen > 0) dividends.push({ [F.secId]: i + 1, [F.pay]: iso(at(w)), [F.amount]: Math.round(sharesThen * s[7] * 100) / 100 });
    }
  });
  trades.sort((a, b) => (a[F.date] < b[F.date] ? -1 : a[F.date] > b[F.date] ? 1 : 0));
  dividends.sort((a, b) => (a[F.pay] < b[F.pay] ? -1 : 1));

  c.table(T.sec, t('The stocks, funds and bonds you follow; Last price is refreshed from the Prices table.', 'Les actions, fonds et obligations suivis ; le dernier cours est rafraîchi depuis la table Cours.'),
    [auto(F.secId), text(F.ticker, 8, { required: true, indexed: 'yesNoDuplicates' }), text(F.name, 60, { required: true }), text(F.type, 20, { required: true }), text(F.sector, 30), money(F.last, { format: 'Currency' })],
    secs.map((s, i) => ({ [F.ticker]: s[0], [F.name]: s[1], [F.type]: TYPES[s[2]], [F.sector]: s[3], [F.last]: series[i][LAST] })));
  c.table(T.tr, t('Every buy and sell with its price and fees.', 'Chaque achat et chaque vente avec son prix et ses frais.'),
    [auto(F.trId), fk(F.secId), date(F.date, { required: true, indexed: 'yesDuplicates', defaultValue: 'Date()' }), text(F.side, 10, { required: true, validationRule: `"${BUY}" Or "${SELL}"`, validationText: t(`The side is ${BUY} or ${SELL}.`, `Le sens est ${BUY} ou ${SELL}.`) }),
      dbl(F.qty, { required: true, validationRule: '>0', validationText: t('The quantity must be above 0.', 'La quantité doit être supérieure à 0.') }), money(F.price, { required: true, format: 'Currency' }), money(F.fee, { format: 'Currency', defaultValue: '0' })], trades);
  c.table(T.pr, t('The closing price of each security, one row per business day.', 'Le cours de clôture de chaque titre, une ligne par jour ouvré.'),
    [auto(F.prId), fk(F.secId), date(F.prDate, { required: true }), money(F.close, { required: true, format: 'Currency' })], prices,
    { indexes: [{ name: t('PriceIndex', 'IndexCours'), fields: [F.secId, F.prDate] }] });
  c.table(T.dv, t('Dividends and coupons received.', 'Dividendes et coupons reçus.'), [auto(F.dvId), fk(F.secId), date(F.pay, { required: true, indexed: 'yesDuplicates' }), money(F.amount, { required: true, format: 'Currency' })], dividends);
  const sep = lang === 'fr' ? ';' : ',', csvNum = (x) => (lang === 'fr' ? String(x).replace('.', ',') : String(x));
  F.file = t('FileName', 'NomFichier'); F.content = t('Content', 'Contenu'); F.fileId = t('FileID', 'FichierID');
  T.imp = t('ImportedPrices', 'CoursImportés'); T.files = t('SampleFiles', 'FichiersExemples');
  const csvText = [[F.ticker, F.prDate, F.close].join(sep), ...secs.map((x, i) => [x[0], csvDay, csvNum(csvClose[i].toFixed(2))].join(sep))].join('\n');
  c.table(T.imp, t('Where the lines of a CSV price file land: append the file here (External data) or link it under this name, then use Add imported prices.', 'Là où arrivent les lignes d\'un fichier CSV de cours : ajoutez le fichier ici (Données externes) ou liez-le sous ce nom, puis utilisez Ajouter les cours importés.'),
    [auto(t('ImportID', 'ImportID')), text(F.ticker, 8), date(F.prDate), money(F.close, { format: 'Currency' })], []);
  c.table(T.files, t('The text of a sample CSV price file: select it, copy it, save it as a file.', 'Le texte d\'un fichier CSV de cours exemple : sélectionnez-le, copiez-le, enregistrez-le comme fichier.'), [auto(F.fileId), text(F.file, 60, { required: true }), memo(F.content)], [{ [F.file]: 'prices-update.csv', [F.content]: csvText }]);
  c.rel(T.sec, F.secId, T.tr, F.secId, 'SecuritiesTrades'); c.rel(T.sec, F.secId, T.pr, F.secId, 'SecuritiesPrices'); c.rel(T.sec, F.secId, T.dv, F.secId, 'SecuritiesDividends');

  // ---- queries ----
  const Q = { hold: t('qryHoldings', 'qryPositions'), top: t('qryLargestHoldings', 'qryPlusGrossesPositions'), tr: t('qryTradeLog', 'qryJournalOpérations'), alloc: t('qryAllocation', 'qryRépartition'),
    div: t('qryDividendLog', 'qryJournalDividendes'), hist: t('qryPriceHistory', 'qryHistoriqueCours') };
  const s = (f) => `[${T.sec}].[${f}]`, tr = (f) => `[${T.tr}].[${f}]`;
  const buyQty = `Sum(IIf(${tr(F.side)} = "${BUY}", ${tr(F.qty)}, 0))`, soldQty = `Sum(IIf(${tr(F.side)} = "${SELL}", ${tr(F.qty)}, 0))`;
  const buyCost = `Sum(IIf(${tr(F.side)} = "${BUY}", ${tr(F.qty)} * ${tr(F.price)} + ${tr(F.fee)}, 0))`, sellNet = `Sum(IIf(${tr(F.side)} = "${SELL}", ${tr(F.qty)} * ${tr(F.price)} - ${tr(F.fee)}, 0))`;
  Q.basis = t('qryCostBasis', 'qryPrixDeRevient');
  const bs = (f) => `[${Q.basis}].[${f}]`, F2 = { bought: t('BoughtQty', 'QuantitéAchetée'), sold: t('SoldQty', 'QuantitéVendue'), cost: t('BuyCost', 'CoûtAchats'), net: t('SellNet', 'ProduitVentes') };
  c.query(Q.basis, t('Per security: quantities bought and sold, the cost of the buys with their fees and the net proceeds of the sells.', 'Par titre : quantités achetées et vendues, coût des achats frais compris et produit net des ventes.'),
    `SELECT ${s(F.ticker)}, ${s(F.name)}, ${s(F.type)}, ${s(F.last)}, ${buyQty} AS [${F2.bought}], ${soldQty} AS [${F2.sold}], ${buyCost} AS [${F2.cost}], ${sellNet} AS [${F2.net}] FROM [${T.sec}] INNER JOIN [${T.tr}] ON ${s(F.secId)} = ${tr(F.secId)} GROUP BY ${s(F.ticker)}, ${s(F.name)}, ${s(F.type)}, ${s(F.last)}`);
  const avgCost = `${bs(F2.cost)} / ${bs(F2.bought)}`, sharesNow = `(${bs(F2.bought)} - ${bs(F2.sold)})`;
  F.realized = t('Realized', 'Réalisé');
  const holdSql = (top) => `SELECT ${top}${bs(F.ticker)}, ${bs(F.name)}, ${bs(F.type)}, ${sharesNow} AS [${F.shares}], Round(${avgCost}, 2) AS [${F.avg}], ${bs(F.last)}, Round(${sharesNow} * ${bs(F.last)}, 2) AS [${F.value}], Round(${sharesNow} * (${bs(F.last)} - ${avgCost}), 2) AS [${F.gain}], Round((${bs(F.last)} / (${avgCost}) - 1) * 100, 1) AS [${F.gainPct}], Round(${bs(F2.net)} - ${bs(F2.sold)} * ${avgCost}, 2) AS [${F.realized}] FROM [${Q.basis}] WHERE ${sharesNow} > 0 ORDER BY ${sharesNow} * ${bs(F.last)} DESC`;
  c.query(Q.hold, t('The current positions: shares held, average cost (fees included), value, unrealized gain and gain already realized by sells, the largest first.', 'Les positions actuelles : parts détenues, coût moyen (frais compris), valeur, plus-value latente et gain déjà réalisé par les ventes, la plus grosse d\'abord.'), holdSql(''));
  c.query(Q.top, t('The three largest positions by value, with the value as formatted text (the dashboard list).', 'Les trois plus grosses positions par valeur, avec la valeur en texte formaté (la liste de l\'accueil).'),
    `SELECT TOP 3 [${Q.hold}].[${F.name}], ${c.fmt(`[${Q.hold}].[${F.value}]`, 2)} AS [${F.value}] FROM [${Q.hold}] ORDER BY [${Q.hold}].[${F.value}] DESC`);
  c.query(Q.tr, t('Every trade with the security name, latest first.', 'Chaque opération avec le nom du titre, la plus récente d\'abord.'),
    `SELECT ${tr(F.trId)}, ${tr(F.date)}, ${s(F.ticker)}, ${s(F.name)}, ${tr(F.side)}, ${tr(F.qty)}, ${tr(F.price)}, ${tr(F.fee)} FROM [${T.sec}] INNER JOIN [${T.tr}] ON ${s(F.secId)} = ${tr(F.secId)} ORDER BY ${tr(F.date)} DESC, ${tr(F.trId)} DESC`);
  c.query(Q.alloc, t('The value of the portfolio by kind of security.', 'La valeur du portefeuille par catégorie de titre.'),
    `SELECT [${Q.hold}].[${F.type}], Round(Sum([${Q.hold}].[${F.value}]), 2) AS [${F.value}] FROM [${Q.hold}] GROUP BY [${Q.hold}].[${F.type}] ORDER BY [${Q.hold}].[${F.type}]`);
  c.query(Q.div, t('Every dividend with the security name, latest first.', 'Chaque dividende avec le nom du titre, le plus récent d\'abord.'),
    `SELECT [${T.dv}].[${F.dvId}], [${T.dv}].[${F.pay}], ${s(F.ticker)}, ${s(F.name)}, [${T.dv}].[${F.amount}] FROM [${T.sec}] INNER JOIN [${T.dv}] ON ${s(F.secId)} = [${T.dv}].[${F.secId}] ORDER BY [${T.dv}].[${F.pay}] DESC`);
  c.query(Q.hist, t('Daily closing prices with the ticker (source of the price chart).', 'Cours de clôture quotidiens avec le code (source du graphique des cours).'),
    `SELECT [${T.pr}].[${F.prDate}], ${s(F.ticker)}, [${T.pr}].[${F.close}] FROM [${T.sec}] INNER JOIN [${T.pr}] ON ${s(F.secId)} = [${T.pr}].[${F.secId}] ORDER BY [${T.pr}].[${F.prDate}], ${s(F.ticker)}`);

  // ---- Python: copy the latest daily close into Securities ----
  const TITLE = meta.title[lang];
  c.module(t('PriceTools', 'OutilsCours'), t('Refreshes the last price of every security from the Prices table.', 'Rafraîchit le dernier cours de chaque titre depuis la table Cours.'), `import basecraft


def refresh_prices():
    ${J(t('Copies the most recent close of every security into Last price and tells how many changed.', 'Copie le dernier cours de chaque titre dans Dernier cours et annonce combien ont changé.'))}
    changed = 0
    try:
        with transaction():
            for sec in db.open_recordset(${J(`SELECT [${F.secId}], [${F.last}] FROM [${T.sec}]`)}):
                latest = None
                for p in db.open_recordset(${J(`SELECT TOP 1 [${F.close}] FROM [${T.pr}] WHERE [${F.secId}] = `)} + str(int(sec[${J(F.secId)}])) + ${J(` ORDER BY [${F.prDate}] DESC`)}):
                    latest = p[${J(F.close)}]
                if latest is not None and latest != sec[${J(F.last)}]:
                    db.execute(${J(`UPDATE [${T.sec}] SET [${F.last}] = `)} + str(float(latest)) + ${J(` WHERE [${F.secId}] = `)} + str(int(sec[${J(F.secId)}])))
                    changed += 1
    except basecraft.BaseCraftError as e:
        msgbox(${J(t('The prices were not refreshed: ', 'Les cours n\'ont pas été rafraîchis : '))} + e.description, icon="critical", title=${J(TITLE)})
        return
    me.requery()
    if changed == 0:
        msgbox(${J(t('The last prices are already up to date.', 'Les derniers cours sont déjà à jour.'))}, title=${J(TITLE)})
    else:
        msgbox(f${J(t('{changed} last prices updated.', '{changed} derniers cours mis à jour.'))}, title=${J(TITLE)})


def add_imported_prices():
    ${J(t('Adds the lines of the imported or linked CSV file to Prices (a day already there is skipped), then refreshes the last prices.', 'Ajoute les lignes du fichier CSV importé ou lié à Cours (un jour déjà présent est ignoré), puis rafraîchit les derniers cours.'))}
    lines = list(db.open_recordset(${J(T.imp)}))
    if not lines:
        msgbox(${J(t('The table ImportedPrices is empty: bring the CSV file in first (see the steps on this form).', 'La table CoursImportés est vide : amenez d\'abord le fichier CSV (voir les étapes de ce formulaire).'))}, icon="information", title=${J(TITLE)})
        return
    ids = {}
    for sec in db.open_recordset(${J(`SELECT [${F.secId}], [${F.ticker}] FROM [${T.sec}]`)}):
        ids[str(sec[${J(F.ticker)}]).strip().upper()] = int(sec[${J(F.secId)}])
    known = set()
    for p in db.open_recordset(${J(T.pr)}):
        known.add((int(p[${J(F.secId)}]), str(p[${J(F.prDate)}])[:10]))
    added = 0
    with transaction():
        prices = db.open_recordset(${J(T.pr)})
        for ln in lines:
            sid = ids.get(str(ln[${J(F.ticker)}]).strip().upper())
            day = str(ln[${J(F.prDate)}])[:10]
            if sid is None or ln[${J(F.close)}] is None or (sid, day) in known:
                continue
            prices.add({${J(F.secId)}: sid, ${J(F.prDate)}: day, ${J(F.close)}: float(ln[${J(F.close)}])})
            known.add((sid, day))
            added += 1
    msgbox(f${J(t('{added} prices added.', '{added} cours ajoutés.'))}, title=${J(TITLE)})
    refresh_prices()
`);

  // ---- forms ----
  const FM = { trade: t('frmTrade', 'frmOpération'), sec: t('frmSecurity', 'frmTitre'), hold: t('frmHoldings', 'frmPositions'), log: t('frmTradeLog', 'frmJournalOpérations'), div: t('frmDividends', 'frmDividendes'),
    imp: t('frmImportPrices', 'frmImportCours'), charts: t('frmPortfolioCharts', 'frmGraphiquesPortefeuille'), subPr: t('subSecurityPrices', 'sfrmCoursTitre'), subTr: t('subSecurityTrades', 'sfrmOpérationsTitre') };
  const green = '#4fd18b', red = '#ff7a7a', num = { TextAlign: 'right', Format: 'currency' }, secRows = `SELECT [${F.secId}], [${F.ticker}] & " - " & [${F.name}] FROM [${T.sec}] ORDER BY [${F.ticker}]`;
  const pm = (f) => cond({ op: 'expression', a: `[${f}]<0`, ...c.S.alert }, { op: 'expression', a: `[${f}]>0`, ...c.S.ok });
  c.sub(FM.subPr, t('The latest daily closes of a security', 'Les derniers cours quotidiens d\'un titre'), table(T.pr), [[t('Date', 'Date'), F.prDate, 3, { Format: 'shortDate' }], [t('Close', 'Clôture'), F.close, 3.4, num]], { OrderBy: `${F.prDate} DESC` });
  c.sub(FM.subTr, t('The trades of a security', 'Les opérations d\'un titre'), table(T.tr), [[t('Date', 'Date'), F.date, 2.8, { Format: 'shortDate' }], [t('Side', 'Sens'), F.side, 2.4], [t('Quantity', 'Quantité'), F.qty, 2.6, { TextAlign: 'right' }], [t('Price', 'Prix'), F.price, 3, num]], { OrderBy: `${F.date} DESC` });
  c.entry(FM.trade, t('Enter a buy or a sell', 'Saisir un achat ou une vente'), table(T.tr), t('Trade', 'Opération'), t('Pick the security, the side, the quantity and the price', 'Choisissez le titre, le sens, la quantité et le prix'), [
    combo(F.secId, t('Security', 'Titre'), 9, secRows, '0;6400'), fld(F.date, t('Date', 'Date'), 4, { props: shortDate }),
    combo(F.side, t('Side', 'Sens'), 3.4, `${BUY};${SELL}`, '3000', { RowSourceType: 'valueList', ColumnCount: 1, BoundColumn: 1 }), fld(F.qty, t('Quantity', 'Quantité'), 3.6), fld(F.price, t('Price', 'Prix'), 3.6, { props: num }), fld(F.fee, t('Fees', 'Frais'), 3.6, { props: num })]);
  c.entry(FM.sec, t('A security with its prices and trades', 'Un titre avec ses cours et ses opérations'), table(T.sec), t('Security', 'Titre'), t('Last price comes from the daily prices; Refresh prices needs Enable Content', 'Le dernier cours vient des cours quotidiens ; Rafraîchir les cours demande Activer le contenu'), [
    fld(F.ticker, t('Ticker', 'Code'), 3.4), fld(F.name, t('Name', 'Nom'), 9), combo(F.type, t('Type', 'Catégorie'), 4, `${Object.values(TYPES).join(';')}`, '3600', { RowSourceType: 'valueList', ColumnCount: 1, BoundColumn: 1 }), fld(F.sector, t('Sector', 'Secteur'), 5),
    fld(F.last, t('Last price', 'Dernier cours'), 4, { props: { ...num, Locked: true, TabStop: false } }), h.raw(5, 1.3, (x, y) => c.k.button('btnRefresh', x, y + 0.2, 5, t('Refresh prices', 'Rafraîchir les cours'), '=refresh_prices()'))],
  (top) => ({ controls: [h.kick('lblSubHead', top + 0.2, t('Latest prices and trades', 'Derniers cours et opérations')), h.sub('subPr', 1.2, top + 0.9, 8.4, 5.6, FM.subPr, F.secId), h.sub('subTr', 9.8, top + 0.9, 8.4, 5.6, FM.subTr, F.secId)], height: 7.2 }));
  const step = (n, en, fr) => h.raw(17.6, 0.75, (x, y) => c.k.label(`lblStep${n}`, x, y, 17.6, `${n}. ${t(en, fr)}`));
  c.entry(FM.imp, t('Bring a CSV price file in', 'Importer un fichier CSV de cours'), table(T.files), t('Import prices', 'Importer des cours'), t('A link cannot travel with a template, so the sample file is kept here as text', 'Un lien ne voyage pas avec un modèle : le fichier exemple est gardé ici sous forme de texte'), [
    fld(F.file, t('File name', 'Nom du fichier'), 17.6, { props: { Locked: true } }), fld(F.content, t('Text of the file', 'Texte du fichier'), 17.6, { height: 3.2, props: { Locked: true, FontName: 'Consolas', ScrollBars: 'vertical' } }),
    h.raw(17.6, 0.7, (x, y) => c.k.label('lblStepGap', x, y, 17.6, ' ')),
    step(1, 'Select the text above, copy it (Ctrl+A, Ctrl+C), paste it in Notepad and save it as prices-update.csv.', 'Sélectionnez le texte ci-dessus, copiez-le (Ctrl+A, Ctrl+C), collez-le dans le Bloc-notes et enregistrez-le sous prices-update.csv.'),
    step(2, 'Database tools tab, Import, Text file: choose the file, Append a copy to the table ImportedPrices.', 'Onglet Données externes, Importer, Fichier texte : choisissez le fichier, Ajouter une copie à la table CoursImportés.'),
    step(3, 'Or link the file instead (Link to the data source) and give the link the name ImportedPrices: the prices follow the file.', 'Ou liez le fichier (Lier à la source de données) en donnant au lien le nom CoursImportés : les cours suivent le fichier.'),
    h.raw(6, 1.3, (x, y) => c.k.button('btnAddPrices', x, y + 0.2, 6, t('Add imported prices', 'Ajouter les cours importés'), '=add_imported_prices()'))]);
  c.list(FM.hold, t('Current positions', 'Positions actuelles'), query(Q.hold), t('Holdings', 'Positions'), t('Gains in green, losses in red; fees are in the average cost', 'Gains en vert, pertes en rouge ; les frais sont dans le coût moyen'), [
    [t('Ticker', 'Code'), F.ticker, 2, { FontWeight: 'bold' }], [t('Name', 'Nom'), F.name, 3.7], [t('Shares', 'Parts'), F.shares, 1.3, { TextAlign: 'right' }], [t('Avg cost', 'Coût moyen'), F.avg, 2.1, num], [t('Last', 'Cours'), F.last, 2, num],
    [t('Value', 'Valeur'), F.value, 2.6, num], [t('Gain', 'Plus-value'), F.gain, 2.6, { ...num, FormatConditions: pm(F.gain) }], [t('%', '%'), F.gainPct, 1.5, { TextAlign: 'right', FormatConditions: pm(F.gainPct) }], [t('Realized', 'Réalisé'), F.realized, 2.3, { ...num, FormatConditions: pm(F.realized) }]],
    { totals: [[t('Portfolio value', 'Valeur du portefeuille'), `=DSum("${F.value}","${Q.hold}")`, 12.5, 4.6, { Format: 'currency', TextAlign: 'right' }]] });
  c.list(FM.log, t('Every trade', 'Toutes les opérations'), query(Q.tr), t('Trades', 'Opérations'), t('Latest first', 'Les plus récentes d\'abord'), [
    [t('Date', 'Date'), F.date, 2.8, { Format: 'shortDate' }], [t('Ticker', 'Code'), F.ticker, 2.2, { FontWeight: 'bold' }], [t('Name', 'Nom'), F.name, 6], [t('Side', 'Sens'), F.side, 2.4, { FormatConditions: cond({ op: 'expression', a: `[${F.side}]="${SELL}"`, ...c.S.alert }, { op: 'expression', a: `[${F.side}]="${BUY}"`, ...c.S.ok }) }],
    [t('Quantity', 'Quantité'), F.qty, 2.2, { TextAlign: 'right' }], [t('Price', 'Prix'), F.price, 3, num]], { props: { OrderBy: `${F.date} DESC` } });
  c.list(FM.div, t('Dividends received', 'Dividendes reçus'), query(Q.div), t('Dividends', 'Dividendes'), t('Latest first', 'Les plus récents d\'abord'), [
    [t('Date', 'Date'), F.pay, 2.8, { Format: 'shortDate' }], [t('Ticker', 'Code'), F.ticker, 2.2, { FontWeight: 'bold' }], [t('Name', 'Nom'), F.name, 8], [t('Amount', 'Montant'), F.amount, 3.4, num]],
    { totals: [[t('Total received', 'Total perçu'), `=DSum("${F.amount}","${Q.div}")`, 12.5, 4.6, { Format: 'currency', TextAlign: 'right' }]], props: { OrderBy: `${F.pay} DESC` } });
  c.page(FM.charts, t('Price history, gains and allocation', 'Historique des cours, gains et répartition'), t('Charts', 'Graphiques'), t('Prices day by day, the gain of each position and the split by kind', 'Les cours jour après jour, le gain de chaque position et la répartition par catégorie'), [
    c.chart('chtPrices', 0.6, 0.3, 22.8, 7.4, { type: 'line', source: query(Q.hist), axis: F.prDate, values: [F.close], agg: 'avg', group: 'month', names: [t('Close', 'Clôture')], title: t('Daily closing price', 'Cours de clôture quotidien'),
      extra: { ChartLegend: F.ticker, HasLegend: true, ChartSeries: undefined } }),
    c.chart('chtGain', 0.6, 8.0, 11.2, 7.4, { type: 'columnClustered', source: query(Q.hold), axis: F.ticker, values: [F.gain], names: [t('Gain', 'Plus-value')], title: t('Gain by position', 'Plus-value par position') }),
    c.chart('chtAlloc', 12.2, 8.0, 11.2, 7.4, { type: 'doughnut', source: query(Q.alloc), axis: F.type, values: [F.value], names: [t('Value', 'Valeur')], title: t('Allocation', 'Répartition') })], 15.6);

  // ---- reports ----
  c.report({ name: t('rptHoldings', 'rptPositions'), description: t('The positions by kind with value and gain', 'Les positions par catégorie avec valeur et gain'), source: Q.hold, title: t('Portfolio statement', 'Relevé de portefeuille'), sub: t('Positions by kind of security', 'Positions par catégorie de titre'), group: { field: F.type },
    cols: [[t('Ticker', 'Code'), F.ticker, 2, { FontWeight: 'bold' }], [t('Name', 'Nom'), F.name, 5], [t('Shares', 'Parts'), F.shares, 1.8, { TextAlign: 'right' }], [t('Last', 'Cours'), F.last, 2.4, num], [t('Value', 'Valeur'), F.value, 3.2, { ...num, sum: true }], [t('Gain', 'Plus-value'), F.gain, 3, { ...num, sum: true }]],
    order: `${F.type}, ${F.value} DESC`, grand: t('Portfolio', 'Portefeuille') });
  c.report({ name: t('rptDividends', 'rptDividendes'), description: t('The dividends received, by security', 'Les dividendes perçus, par titre'), source: Q.div, title: t('Dividends received', 'Dividendes perçus'), sub: t('By security, with totals', 'Par titre, avec totaux'), group: { field: F.name },
    cols: [[t('Date', 'Date'), F.pay, 3, { Format: 'shortDate' }], [t('Ticker', 'Code'), F.ticker, 3], [t('Amount', 'Montant'), F.amount, 3.6, { ...num, sum: true }]], order: `${F.name}, ${F.pay}`, grand: t('All securities', 'Tous les titres') });

  // ---- dashboard ----
  c.dash({ name: t('frmHome', 'frmAccueil'), appTitle: t('Investment portfolio', 'Portefeuille'), sub: `=DCount("*","${Q.hold}") & " ${t('positions', 'positions')} · ${t('3 largest below', '3 plus grosses ci-dessous')}"`,
    nav: [[t('Overview', 'Vue d\'ensemble'), run(act('Beep'))], [t('Holdings', 'Positions'), c.open(FM.hold)], [t('New trade', 'Nouvelle opération'), c.open(FM.trade)], [t('Trades', 'Opérations'), c.open(FM.log)], [t('Dividends', 'Dividendes'), c.open(FM.div)],
      [t('Charts', 'Graphiques'), c.open(FM.charts)], [t('Statement', 'Relevé'), c.openRpt(t('rptHoldings', 'rptPositions'))], [t('Securities', 'Titres'), c.open(FM.sec)]],
    kpis: [[t('Portfolio value', 'Valeur'), money0(`DSum("${F.value}","${Q.hold}")`)], [t('Total gain', 'Plus-value'), money0(`DSum("${F.gain}","${Q.hold}") + DSum("${F.realized}","${Q.hold}")`, true)], [t('Dividends', 'Dividendes'), money0(`DSum("${F.amount}","${T.dv}")`)]],
    list: { source: Q.top, name: F.name, qty: F.value, unit: '', qtyWidth: 120 },
    buttons: [[t('New trade', 'Nouvelle opération'), run(act('OpenForm', { FormName: FM.trade, DataMode: 'add' }))], [t('Import prices', 'Importer des cours'), c.open(FM.imp)]] });
  return c.finish({ relationsLayout: { [T.sec]: { x: 30, y: 120 }, [T.tr]: { x: 330, y: 20 }, [T.pr]: { x: 330, y: 190 }, [T.dv]: { x: 330, y: 330 } } });
}
