// M07 Home inventory (Bento): rooms, categories and items with photo and invoice attachments, insured value by room, warranties ending soon.
import { auto, text, money, long, date, memo, table, query, today, DAY, run, act, CATEGORIES, cardPng } from '../lib.mjs';
import { fk } from '../data/helpers.mjs';
import { start, cond, ctlName } from '../data/batch-m1.mjs';

export const meta = {
  id: 'm07', series: 'template', order: 7, style: 'bento', icon: 'Package',
  category: CATEGORIES.homeFamily,
  title: { en: 'Home inventory', fr: 'Inventaire du domicile' },
  description: { en: 'Catalog everything you own room by room, with a photo and the invoice of each item, its purchase price and insured value. See the total value per room and which warranties end soon.',
    fr: 'Cataloguez tout ce que vous possédez pièce par pièce, avec la photo et la facture de chaque objet, son prix d\'achat et sa valeur assurée. Voyez la valeur totale par pièce et les garanties qui se terminent bientôt.' },
  tags: { en: ['inventory', 'insurance', 'warranty', 'belongings', 'rooms'], fr: ['inventaire', 'assurance', 'garantie', 'biens', 'pièces'] },
};

export function build(lang) {
  const c = start(lang, meta, 2107), { t, h, r } = c, { fld, combo, raw, shortDate } = h;
  const money0 = c.money0;
  const T = { room: t('Rooms', 'Pièces'), cat: t('Categories', 'Catégories'), item: t('Items', 'Objets') };
  const F = { roomId: t('RoomID', 'PièceID'), room: t('Room', 'Pièce'), floor: t('Floor', 'Étage'), catId: t('CategoryID', 'CatégorieID'), cat: t('Category', 'Catégorie'), itemId: t('ItemID', 'ObjetID'), item: t('Item', 'Objet'), brand: t('Brand', 'Marque'),
    bought: t('PurchaseDate', 'DateAchat'), price: t('Price', 'Prix'), value: t('InsuredValue', 'ValeurAssurée'), serial: t('SerialNumber', 'NuméroSérie'), warranty: t('WarrantyEnd', 'FinGarantie'), photo: t('Photo', 'Photo'), invoice: t('Invoice', 'Facture'),
    notes: t('Notes', 'Remarques'), count: t('Items', 'Nombre'), total: t('TotalValue', 'ValeurTotale'), days: t('DaysLeft', 'JoursRestants') };

  // ---- data ----
  const rooms = [[t('Living room', 'Salon'), 0], [t('Kitchen', 'Cuisine'), 0], [t('Master bedroom', 'Chambre parentale'), 1], [t('Kids bedroom', 'Chambre des enfants'), 1], [t('Office', 'Bureau'), 1], [t('Garage', 'Garage'), 0], [t('Bathroom', 'Salle de bains'), 1], [t('Garden shed', 'Abri de jardin'), 0]];
  const cats = [t('Furniture', 'Mobilier'), t('Electronics', 'Électronique'), t('Appliances', 'Électroménager'), t('Tools', 'Outils'), t('Art and decor', 'Art et décoration'), t('Sports', 'Sport'), t('Jewelry', 'Bijoux'), t('Other', 'Divers')];
  // [room, category, EN name, FR name, brand, price in USD, price in EUR]
  const tpl = [
    [0, 0, 'Leather sofa', 'Canapé en cuir', 'Nordhaus', 1450, 1290], [0, 1, '55-inch TV', 'Téléviseur 140 cm', 'Veltrix', 620, 560], [0, 1, 'Soundbar', 'Barre de son', 'Sonora', 240, 220], [0, 0, 'Coffee table', 'Table basse', 'Oakline', 310, 280],
    [0, 4, 'Framed harbor print', 'Estampe du port encadrée', 'Atelier Mer', 180, 160], [0, 0, 'Bookcase', 'Bibliothèque', 'Oakline', 390, 350], [0, 1, 'Game console', 'Console de jeux', 'Gamora', 480, 440],
    [1, 2, 'Refrigerator', 'Réfrigérateur', 'Frostel', 1250, 1090], [1, 2, 'Dishwasher', 'Lave-vaisselle', 'Aquaclean', 720, 650], [1, 2, 'Oven', 'Four', 'Thermia', 840, 760], [1, 2, 'Coffee machine', 'Machine à café', 'Brewmaster', 260, 230],
    [1, 2, 'Microwave', 'Four à micro-ondes', 'Thermia', 130, 120], [1, 0, 'Dining table', 'Table à manger', 'Oakline', 890, 790], [1, 0, 'Six dining chairs', 'Six chaises', 'Oakline', 420, 380], [1, 2, 'Stand mixer', 'Robot pâtissier', 'Brewmaster', 380, 340],
    [2, 0, 'King bed', 'Lit double', 'Nordhaus', 1100, 980], [2, 0, 'Mattress', 'Matelas', 'Reposa', 950, 860], [2, 0, 'Wardrobe', 'Armoire', 'Oakline', 720, 650], [2, 1, 'Bedside lamp pair', 'Paire de lampes de chevet', 'Lumi', 90, 80],
    [2, 6, 'Gold necklace', 'Collier en or', 'Orfèvre Lenoir', 760, 690], [2, 6, 'Wristwatch', 'Montre-bracelet', 'Chrono', 540, 490],
    [3, 0, 'Bunk bed', 'Lits superposés', 'Nordhaus', 680, 610], [3, 1, 'Tablet', 'Tablette', 'Quillpad', 320, 290], [3, 5, 'Kids bicycle', 'Vélo enfant', 'Cyclo', 210, 190], [3, 0, 'Toy chest', 'Coffre à jouets', 'Oakline', 120, 110],
    [4, 1, 'Laptop', 'Ordinateur portable', 'Lumora', 1450, 1320], [4, 1, 'Monitor', 'Écran', 'Veltrix', 330, 300], [4, 1, 'Printer', 'Imprimante', 'Printa', 190, 170], [4, 0, 'Desk', 'Bureau', 'Oakline', 540, 490], [4, 0, 'Office chair', 'Fauteuil de bureau', 'Ergon', 410, 370],
    [4, 1, 'Wireless router', 'Routeur sans fil', 'Netora', 150, 140], [4, 1, 'Camera', 'Appareil photo', 'Optika', 890, 810],
    [5, 3, 'Cordless drill', 'Perceuse sans fil', 'Forgé', 160, 145], [5, 3, 'Tool chest', 'Servante d\'atelier', 'Forgé', 340, 310], [5, 5, 'Road bicycle', 'Vélo de route', 'Cyclo', 1250, 1130], [5, 2, 'Chest freezer', 'Congélateur coffre', 'Frostel', 480, 430],
    [5, 3, 'Pressure washer', 'Nettoyeur haute pression', 'Aquaclean', 210, 190], [5, 5, 'Kayak', 'Kayak', 'Rivière', 780, 700], [5, 3, 'Workbench', 'Établi', 'Forgé', 290, 260],
    [6, 2, 'Washing machine', 'Lave-linge', 'Aquaclean', 780, 700], [6, 2, 'Dryer', 'Sèche-linge', 'Aquaclean', 690, 620], [6, 4, 'Wall mirror', 'Miroir mural', 'Atelier Mer', 140, 125],
    [7, 3, 'Lawn mower', 'Tondeuse', 'Verdura', 420, 380], [7, 3, 'Hedge trimmer', 'Taille-haie', 'Verdura', 130, 115], [7, 7, 'Garden furniture set', 'Salon de jardin', 'Oakline', 560, 500], [7, 7, 'Barbecue', 'Barbecue', 'Flamme', 390, 350],
  ];

  // more belongings, [room, category, EN name, FR name, brand, price in USD]; the euro price is derived
  const more = [
    [0,0,'Armchair','Fauteuil','Nordhaus',520],[0,0,'Side table','Table d\'appoint','Oakline',130],[0,4,'Floor vase','Vase de sol','Atelier Mer',95],[0,4,'Wall clock','Horloge murale','Atelier Mer',70],[0,1,'Bluetooth speaker','Enceinte Bluetooth','Sonora',110],
    [0,7,'Area rug','Tapis','Tisserand',340],[0,1,'Streaming box','Boîtier de streaming','Veltrix',90],[0,4,'Oil painting','Peinture à l\'huile','Atelier Mer',450],[0,0,'TV stand','Meuble TV','Oakline',260],[0,7,'Board game collection','Collection de jeux de société','Gamora',150],
    [1,2,'Toaster','Grille-pain','Brewmaster',45],[1,2,'Electric kettle','Bouilloire électrique','Brewmaster',40],[1,2,'Blender','Mixeur','Brewmaster',95],[1,2,'Air fryer','Friteuse à air','Thermia',120],[1,2,'Rice cooker','Cuiseur à riz','Thermia',60],
    [1,7,'Cookware set','Batterie de cuisine','Ferrado',280],[1,7,'Knife block set','Set de couteaux','Ferrado',190],[1,7,'Dinner service','Service de table','Porcelis',220],[1,0,'Bar stools','Tabourets de bar','Oakline',240],[1,2,'Range hood','Hotte aspirante','Thermia',310],
    [2,0,'Nightstands','Tables de chevet','Oakline',280],[2,0,'Dresser','Commode','Oakline',460],[2,1,'Alarm clock radio','Radio-réveil','Sonora',35],[2,4,'Wall mirror','Miroir','Atelier Mer',120],[2,6,'Diamond earrings','Boucles d\'oreilles en diamant','Orfèvre Lenoir',980],
    [2,6,'Silver bracelet','Bracelet en argent','Orfèvre Lenoir',210],[2,7,'Luggage set','Set de valises','Voyago',260],[2,7,'Duvet and pillows','Couette et oreillers','Reposa',180],[2,1,'Bedroom TV','Téléviseur de chambre','Veltrix',280],[2,2,'Humidifier','Humidificateur','Aquaclean',70],
    [3,0,'Kids desk','Bureau d\'enfant','Oakline',160],[3,0,'Bookshelf','Étagère à livres','Oakline',110],[3,1,'Kids headphones','Casque enfant','Sonora',45],[3,5,'Scooter','Trottinette','Cyclo',85],[3,5,'Soccer goals','Buts de foot','Sportiva',90],
    [3,7,'Building bricks collection','Collection de briques de construction','Gamora',140],[3,1,'Handheld console','Console portable','Gamora',180],[3,5,'Skateboard','Skateboard','Sportiva',75],[3,7,'Musical keyboard','Clavier de musique','Sonora',210],[3,0,'Beanbag chair','Pouf','Nordhaus',60],
    [4,1,'External hard drive','Disque dur externe','Datavault',85],[4,1,'Webcam','Webcam','Optika',70],[4,1,'Keyboard','Clavier','Quillpad',90],[4,1,'Mouse','Souris','Quillpad',45],[4,1,'Desk lamp','Lampe de bureau','Lumi',55],[4,1,'Scanner','Scanner','Printa',160],
    [4,0,'Filing cabinet','Classeur à tiroirs','Ergon',190],[4,1,'Headset','Casque-micro','Sonora',120],[4,1,'Docking station','Station d\'accueil','Quillpad',210],[4,1,'Smartphone','Téléphone portable','Quillpad',650],[4,1,'Uninterruptible power supply','Onduleur','Datavault',130],
    [5,3,'Circular saw','Scie circulaire','Forgé',150],[5,3,'Ladder','Échelle','Forgé',120],[5,3,'Socket set','Jeu de douilles','Forgé',95],[5,3,'Air compressor','Compresseur d\'air','Forgé',230],[5,3,'Angle grinder','Meuleuse d\'angle','Forgé',85],
    [5,5,'Mountain bicycle','VTT','Cyclo',720],[5,5,'Camping tent','Tente de camping','Rivière',260],[5,5,'Paddleboard','Paddle','Rivière',520],[5,7,'Roof box','Coffre de toit','Voyago',330],[5,7,'Car vacuum cleaner','Aspirateur auto','Aquaclean',70],[5,3,'Jigsaw','Scie sauteuse','Forgé',90],
    [6,2,'Hair dryer','Sèche-cheveux','Thermia',60],[6,2,'Electric toothbrushes','Brosses à dents électriques','Aquaclean',140],[6,7,'Bathroom scale','Pèse-personne','Reposa',40],[6,0,'Vanity cabinet','Meuble vasque','Oakline',380],[6,2,'Water heater','Chauffe-eau','Thermia',650],
    [6,2,'Towel warmer','Sèche-serviettes','Thermia',210],[6,7,'Towel set','Linge de bain','Reposa',90],
    [7,3,'Wheelbarrow','Brouette','Verdura',95],[7,3,'Leaf blower','Souffleur de feuilles','Verdura',140],[7,3,'Chainsaw','Tronçonneuse','Verdura',320],[7,3,'Garden tool set','Set d\'outils de jardin','Verdura',110],[7,7,'Patio heater','Chauffage de terrasse','Flamme',230],
    [7,7,'Garden hose reel','Enrouleur de tuyau','Verdura',75],[7,3,'Lawn edger','Coupe-bordures','Verdura',120],[7,5,'Hammock','Hamac','Rivière',130],[7,7,'Garden lights','Éclairage de jardin','Lumi',100],
  ];
  tpl.push(...more.map(([ri, ci, en, fr, brand, usd]) => [ri, ci, en, fr, brand, usd, Math.round(usd * 0.9)]));
  const nowMs = today(), isoDay = (ago) => new Date(nowMs - ago * DAY).toISOString().slice(0, 10), isoPlus = (n) => new Date(nowMs + n * DAY).toISOString().slice(0, 10);
  const items = tpl.map(([ri, ci, en, fr, brand, usd, eur], i) => {
    const price = t(usd, eur), insured = Math.round(price * (0.55 + r.rand() * 0.4));
    const years = [0, 2, 2, 3, 5][i % 5], ago = r.between(60, 1900);
    const wEnd = years ? isoDay(ago - years * 365) : null;
    return { [F.item]: t(en, fr), [F.roomId]: ri + 1, [F.catId]: ci + 1, [F.brand]: brand, [F.bought]: isoDay(ago), [F.price]: price, [F.value]: insured,
      [F.serial]: ci === 1 || ci === 2 || ci === 3 ? `SN-${String(10000 + i * 37 + r.between(0, 36))}` : null, [F.warranty]: wEnd };
  });
  c.table(T.room, t('The rooms of the home.', 'Les pièces du domicile.'), [auto(F.roomId), text(F.room, 40, { required: true, indexed: 'yesNoDuplicates' }), long(F.floor, { defaultValue: '0' })], rooms.map(([n, fl]) => ({ [F.room]: n, [F.floor]: fl })));
  c.table(T.cat, t('Kinds of belongings.', 'Types de biens.'), [auto(F.catId), text(F.cat, 40, { required: true, indexed: 'yesNoDuplicates' })], cats.map((n) => ({ [F.cat]: n })));
  c.table(T.item, t('Everything you own, with its photo and invoice.', 'Tout ce que vous possédez, avec sa photo et sa facture.'),
    [auto(F.itemId), text(F.item, 80, { required: true, indexed: 'yesDuplicates' }), fk(F.roomId), fk(F.catId), text(F.brand, 40), date(F.bought), money(F.price, { format: 'Currency', validationRule: '>=0', validationText: t('The price cannot be negative.', 'Le prix ne peut pas être négatif.') }),
      money(F.value, { format: 'Currency', validationRule: '>=0', validationText: t('The value cannot be negative.', 'La valeur ne peut pas être négative.') }), text(F.serial, 30), date(F.warranty, { indexed: 'yesDuplicates' }),
      { name: F.photo, type: 'attachment' }, { name: F.invoice, type: 'attachment' }, memo(F.notes)], items);
  c.rel(T.room, F.roomId, T.item, F.roomId, 'RoomsItems'); c.rel(T.cat, F.catId, T.item, F.catId, 'CategoriesItems');

  // ---- queries ----
  const Q = { items: t('qryItems', 'qryObjets'), room: t('qryValueByRoom', 'qryValeurParPièce'), cat: t('qryValueByCategory', 'qryValeurParCatégorie'), soon: t('qryWarrantiesEnding', 'qryGarantiesBientôtFinies'), next: t('qryNextWarranties', 'qryProchainesGaranties'), pivot: t('qryXtabValueRoomCategory', 'qryAnalyseValeurPièceCatégorie') };
  const i_ = (f) => `[${T.item}].[${f}]`, rm = (f) => `[${T.room}].[${f}]`, ct = (f) => `[${T.cat}].[${f}]`;
  const from = `[${T.room}] INNER JOIN ([${T.cat}] INNER JOIN [${T.item}] ON ${ct(F.catId)} = ${i_(F.catId)}) ON ${rm(F.roomId)} = ${i_(F.roomId)}`;
  c.query(Q.items, t('Every item with its room and category, the most valuable first.', 'Chaque objet avec sa pièce et sa catégorie, le plus précieux d\'abord.'),
    `SELECT ${i_(F.itemId)}, ${i_(F.item)}, ${rm(F.room)}, ${ct(F.cat)}, ${i_(F.brand)}, ${i_(F.bought)}, ${i_(F.price)}, ${i_(F.value)}, ${i_(F.warranty)} FROM ${from} ORDER BY ${i_(F.value)} DESC, ${i_(F.item)}`);
  c.query(Q.room, t('The number of items and the insured value of each room, the most valuable first.', 'Le nombre d\'objets et la valeur assurée de chaque pièce, la plus précieuse d\'abord.'),
    `SELECT ${rm(F.room)}, Count(${i_(F.itemId)}) AS [${F.count}], Sum(${i_(F.value)}) AS [${F.total}] FROM ${from} GROUP BY ${rm(F.room)} ORDER BY Sum(${i_(F.value)}) DESC`);
  c.query(Q.cat, t('The number of items and the insured value of each category, the most valuable first.', 'Le nombre d\'objets et la valeur assurée de chaque catégorie, la plus précieuse d\'abord.'),
    `SELECT ${ct(F.cat)}, Count(${i_(F.itemId)}) AS [${F.count}], Sum(${i_(F.value)}) AS [${F.total}] FROM ${from} GROUP BY ${ct(F.cat)} ORDER BY Sum(${i_(F.value)}) DESC`);
  c.query(Q.soon, t('Items whose warranty ends within 90 days, the soonest first.', 'Objets dont la garantie se termine dans les 90 jours, le plus proche d\'abord.'),
    `SELECT ${i_(F.itemId)}, ${i_(F.item)}, ${rm(F.room)}, ${i_(F.brand)}, ${i_(F.warranty)}, ${i_(F.warranty)} - Date() AS [${F.days}], ${i_(F.value)} FROM ${from} WHERE ${i_(F.warranty)} >= Date() AND ${i_(F.warranty)} <= Date() + 90 ORDER BY ${i_(F.warranty)}`);
  c.query(Q.next, t('The three warranties that end first, with the days left as text (the dashboard list).', 'Les trois garanties qui se terminent en premier, avec les jours restants en texte (la liste de l\'accueil).'),
    `SELECT TOP 3 ${i_(F.item)}, ${i_(F.warranty)}, IIf(${i_(F.warranty)} - Date() = 1, "${t('1 day left', '1 jour')}", (${i_(F.warranty)} - Date()) & " ${t('days left', 'jours')}") AS [${F.days}] FROM [${T.item}] WHERE ${i_(F.warranty)} >= Date() ORDER BY ${i_(F.warranty)}, ${i_(F.item)}`);
  c.direct(Q.pivot, t('The insured value of each room by category.', 'La valeur assurée de chaque pièce par catégorie.'),
    `TRANSFORM Sum(${i_(F.value)}) SELECT ${rm(F.room)} FROM ${from} GROUP BY ${rm(F.room)} PIVOT ${ct(F.cat)}`);

  // ---- forms ----
  const FM = { item: t('frmItem', 'frmObjet'), room: t('frmRoom', 'frmPièce'), list: t('frmItems', 'frmObjets'), soon: t('frmWarranties', 'frmGaranties'), charts: t('frmValueCharts', 'frmGraphiquesValeur'), sub: t('subRoomItems', 'sfrmObjetsPièce') };
  const red = '#b42318', num = { TextAlign: 'right', Format: 'currency' };
  const priceCtl = ctlName('txt', F.price), valueCtl = ctlName('txt', F.value);
  const useValue = run(act('SetValue', { Item: `[Forms]![${FM.item}]![${valueCtl}]`, Expression: `[${priceCtl}]` }), act('SaveRecord'),
    act('MessageBox', { Message: t('The insured value now equals the purchase price.', 'La valeur assurée est maintenant égale au prix d\'achat.'), Type: 'information', Title: meta.title[lang] }));
  c.sub(FM.sub, t('The items of a room', 'Les objets d\'une pièce'), table(T.item), [[t('Item', 'Objet'), F.item, 5.6, {}], [t('Brand', 'Marque'), F.brand, 3.4, {}], [t('Value', 'Valeur'), F.value, 3.2, num]], { OrderBy: `${F.value} DESC` });
  c.entry(FM.item, t('An item with its photo and invoice', 'Un objet avec sa photo et sa facture'), table(T.item), t('Item', 'Objet'), t('Add the photo and the invoice with the attachment buttons; Use the price as value copies the purchase price', 'Ajoutez la photo et la facture avec les boutons de pièces jointes ; Valeur = prix copie le prix d\'achat'), [
    fld(F.itemId, t('No.', 'N°'), 2, { props: { Locked: true, TabStop: false } }), fld(F.item, t('Item', 'Objet'), 8), fld(F.brand, t('Brand', 'Marque'), 5),
    combo(F.roomId, t('Room', 'Pièce'), 6, `SELECT [${F.roomId}], [${F.room}] FROM [${T.room}] ORDER BY [${F.room}]`, '0;4500'), combo(F.catId, t('Category', 'Catégorie'), 6, `SELECT [${F.catId}], [${F.cat}] FROM [${T.cat}] ORDER BY [${F.cat}]`, '0;4500'),
    fld(F.bought, t('Purchased', 'Acheté le'), 4, { props: shortDate }), fld(F.price, t('Price', 'Prix'), 3.6, { props: num }), fld(F.value, t('Insured value', 'Valeur assurée'), 3.8, { props: num }),
    raw(5.6, 1.3, (x, y) => c.k.button('btnUseValue', x, y + 0.2, 5.4, t('Use the price as value', 'Valeur = prix d\'achat'), useValue, { secondary: true })),
    fld(F.serial, t('Serial number', 'Numéro de série'), 6), fld(F.warranty, t('Warranty ends', 'Fin de garantie'), 4, { props: shortDate }),
    fld(F.photo, t('Photo', 'Photo'), 8, { kind: 'attachment', height: 3.2 }), fld(F.invoice, t('Invoice', 'Facture'), 8, { kind: 'attachment', height: 3.2 })]);
  c.entry(FM.room, t('A room with its items', 'Une pièce avec ses objets'), table(T.room), t('Room', 'Pièce'), t('The items kept in this room, the most valuable first', 'Les objets rangés dans cette pièce, le plus précieux d\'abord'), [
    fld(F.roomId, t('No.', 'N°'), 2, { props: { Locked: true, TabStop: false } }), fld(F.room, t('Room', 'Pièce'), 9), fld(F.floor, t('Floor', 'Étage'), 3)],
  (top) => ({ controls: [h.kick('lblSubHead', top + 0.2, t('Items', 'Objets')), h.sub('subItems', 1.2, top + 0.9, 13.2, 6.4, FM.sub, F.roomId)], height: 7.8 }));
  c.list(FM.list, t('Every item', 'Tous les objets'), query(Q.items), t('Items', 'Objets'), t('The most valuable first; warranties already over in grey', 'Les plus précieux d\'abord ; garanties échues en gris'), [
    [t('Item', 'Objet'), F.item, 4.2, { FontWeight: 'bold' }], [t('Room', 'Pièce'), F.room, 4, ], [t('Category', 'Catégorie'), F.cat, 3, ], [t('Bought', 'Acheté'), F.bought, 2.4, { Format: 'shortDate' }], [t('Price', 'Prix'), F.price, 2.4, num], [t('Value', 'Valeur'), F.value, 2.6, num],
    [t('Warranty', 'Garantie'), F.warranty, 2.4, { Format: 'shortDate', FormatConditions: cond({ op: 'expression', a: `[${F.warranty}]<Date()`, fore: '#8a8a8a' }) }]],
  { totals: [[t('Insured value', 'Valeur assurée'), `=DSum("${F.value}","${Q.items}")`, 11.5, 5.6, { Format: 'currency', TextAlign: 'right' }]] });
  c.list(FM.soon, t('Warranties ending within 90 days', 'Garanties qui se terminent sous 90 jours'), query(Q.soon), t('Warranties ending soon', 'Garanties bientôt finies'), t('Within 30 days in red: check the invoice before it is too late', 'Dans les 30 jours en rouge : vérifiez la facture avant qu\'il soit trop tard'), [
    [t('Ends', 'Fin'), F.warranty, 2.6, { Format: 'shortDate' }], [t('In days', 'Dans (j)'), F.days, 2, { TextAlign: 'right', FormatConditions: cond({ op: 'expression', a: `[${F.days}]<=30`, ...c.S.alert }) }], [t('Item', 'Objet'), F.item, 5.6, { FontWeight: 'bold' }],
    [t('Room', 'Pièce'), F.room, 3.6], [t('Brand', 'Marque'), F.brand, 3], [t('Value', 'Valeur'), F.value, 2.6, num]],
  { totals: [[t('Value covered', 'Valeur couverte'), `=DSum("${F.value}","${Q.soon}")`, 11.5, 5.6, { Format: 'currency', TextAlign: 'right' }]] });
  c.page(FM.charts, t('Insured value by room and by category', 'Valeur assurée par pièce et par catégorie'), t('Charts', 'Graphiques'), t('Where the value of the home is concentrated', 'Où se concentre la valeur du domicile'), [
    c.chart('chtRoom', 0.6, 0.3, 9.4, 8.4, { type: 'doughnut', source: query(Q.room), axis: F.room, values: [F.total], names: [t('Value', 'Valeur')], title: t('Insured value by room', 'Valeur assurée par pièce') }),
    c.chart('chtCategory', 10.4, 0.3, 13, 8.4, { type: 'columnClustered', source: query(Q.cat), axis: F.cat, values: [F.total], names: [t('Value', 'Valeur')], title: t('Insured value by category', 'Valeur assurée par catégorie') })], 9.2);

  // ---- reports ----
  c.report({ name: t('rptInventoryByRoom', 'rptInventaireParPièce'), description: t('Every item grouped by room with the insured value', 'Chaque objet groupé par pièce avec la valeur assurée'), source: Q.items, title: t('Inventory by room', 'Inventaire par pièce'), sub: t('Items with price and insured value', 'Objets avec prix et valeur assurée'), group: { field: F.room },
    cols: [[t('Item', 'Objet'), F.item, 5.4, { FontWeight: 'bold' }], [t('Category', 'Catégorie'), F.cat, 3.6], [t('Bought', 'Acheté'), F.bought, 2.6, { Format: 'shortDate' }], [t('Price', 'Prix'), F.price, 2.6, { ...num, sum: true }], [t('Value', 'Valeur'), F.value, 2.6, { ...num, sum: true }]], order: `${F.room}, ${F.value} DESC`, grand: t('The whole home', 'Tout le domicile') });
  c.report({ name: t('rptInsuranceList', 'rptListeAssurance'), description: t('The items by category for an insurance declaration', 'Les objets par catégorie pour une déclaration d\'assurance'), source: Q.items, title: t('Insurance list', 'Liste pour l\'assurance'), sub: t('Items by category with the insured value', 'Objets par catégorie avec la valeur assurée'), group: { field: F.cat },
    cols: [[t('Item', 'Objet'), F.item, 5.6, { FontWeight: 'bold' }], [t('Room', 'Pièce'), F.room, 4, ], [t('Brand', 'Marque'), F.brand, 3.4], [t('Value', 'Valeur'), F.value, 3.2, { ...num, sum: true }]], order: `${F.cat}, ${F.value} DESC`, grand: t('Total insured value', 'Valeur assurée totale') });

  // ---- dashboard ----
  c.dash({ name: t('frmHome', 'frmAccueil'), appTitle: t('Home inventory', 'Inventaire'), sub: `=DCount("*","${T.item}") & " ${t('items · ', 'objets · ')}" & DCount("*","${T.room}") & " ${t('rooms', 'pièces')}"`,
    nav: [[t('Overview', 'Vue d\'ensemble'), run(act('Beep'))], [t('Items', 'Objets'), c.open(FM.list)], [t('Warranties', 'Garanties'), c.open(FM.soon)], [t('Item form', 'Fiche objet'), c.open(FM.item)], [t('Rooms', 'Pièces'), c.open(FM.room)],
      [t('Charts', 'Graphiques'), c.open(FM.charts)], [t('By room', 'Par pièce'), c.openRpt(t('rptInventoryByRoom', 'rptInventaireParPièce'))], [t('Insurance list', 'Liste assurance'), c.openRpt(t('rptInsuranceList', 'rptListeAssurance'))]],
    kpis: [[t('Insured value', 'Valeur assurée'), money0(`DSum("${F.value}","${Q.items}")`)], [t('Items', 'Objets'), `=DCount("*","${T.item}")`], [t('Ending in 90 days', 'Fin sous 90 jours'),`=DCount("*","${Q.soon}")`]],
    list: { source: Q.next, name: F.item, qty: F.days, unit: '', qtyWidth: 120 },
    buttons: [[t('Warranties', 'Garanties'), c.open(FM.soon)], [t('New item', 'Nouvel objet'), run(act('OpenForm', { FormName: FM.item, DataMode: 'add' }))]] });
  // a photo on one item in six, and an invoice on one in twenty-five
  const attachments = [];
  items.forEach((it, i) => {
    const id = i + 1, ini = (it[F.item]).split(/[^A-Za-zÀ-ÿ0-9]+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
    if (i % 6 === 0) attachments.push({ table: T.item, keyField: F.itemId, key: id, field: F.photo, files: [{ name: `photo-${String(id).padStart(3, '0')}.png`, bytes: cardPng({ text: ini, size: 256, bg: c.S.accent, fg: c.S.onAccent }) }] });
    if (i % 25 === 0) attachments.push({ table: T.item, keyField: F.itemId, key: id, field: F.invoice, files: [{ name: `invoice-${String(id).padStart(3, '0')}.png`, bytes: cardPng({ text: 'INV', size: 192, bg: c.S.muted, fg: c.S.onAccent }) }] });
  });
  return c.finish({ attachments, allowEmpty: [Q.soon], relationsLayout: { [T.room]: { x: 30, y: 40 }, [T.item]: { x: 310, y: 90 }, [T.cat]: { x: 30, y: 230 } } });
}
