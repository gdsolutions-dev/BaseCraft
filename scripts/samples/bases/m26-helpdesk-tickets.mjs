// M26 Helpdesk tickets (Console): customers, agents, tickets and comments, with priorities, SLA breaches and the tickets of each agent.
import { appBuilder, gridLayout, personName, companyName, emailOf, addDays, dow, dayOffset, auto, text, int, date, yes, memo, fk, lk, table, query } from '../data/batch-m3.mjs';
import { rng, CATEGORIES } from '../lib.mjs';

export const meta = {
  id: 'm26', series: 'template', order: 26, style: 'console', icon: 'Headset',
  category: CATEGORIES.business,
  title: { en: 'Helpdesk tickets', fr: 'Tickets du support' },
  description: { en: 'Run a small helpdesk: log tickets with a priority, follow the comments, see which tickets breached their service level and how many each agent holds.',
    fr: 'Tenez un petit support client : saisissez les tickets avec une priorité, suivez les commentaires, voyez les tickets qui ont dépassé leur délai de service et combien en détient chaque agent.' },
  tags: { en: ['helpdesk', 'tickets', 'support', 'SLA', 'customers', 'agents'], fr: ['support', 'tickets', 'assistance', 'délai de service', 'clients', 'agents'] },
};

export function build(lang) {
  const A = appBuilder(meta, lang);
  const { t, k, h, S, fc, alert } = A;
  const { fld, chk, combo, shortDate } = h;
  const r = rng(2601);
  const J = JSON.stringify;

  const T = { prio: t('Priorities', 'Priorités'), cust: t('Customers', 'Clients'), agent: t('Agents', 'Agents'), tick: t('Tickets', 'Tickets'), com: t('Comments', 'Commentaires') };
  const F = {
    pId: t('PriorityID', 'PrioritéID'), prio: t('PriorityName', 'NomPriorité'), sla: t('SlaDays', 'DélaiJours'), rank: t('Rank', 'Rang'),
    cId: t('CustomerID', 'ClientID'), co: t('Company', 'Société'), contact: t('Contact', 'Contact'), email: t('Email', 'Courriel'), plan: t('Plan', 'Formule'),
    aId: t('AgentID', 'AgentID'), agent: t('FullName', 'NomComplet'), team: t('Team', 'Équipe'),
    tId: t('TicketID', 'TicketID'), subject: t('Subject', 'Objet'), cat: t('Category', 'Catégorie'), status: t('Status', 'Statut'), opened: t('OpenedOn', 'OuvertLe'), closed: t('ClosedOn', 'ClôturéLe'),
    comId: t('CommentID', 'CommentaireID'), author: t('Author', 'Auteur'), day: t('CommentDate', 'DateCommentaire'), body: t('Body', 'Texte'), internal: t('Internal', 'Interne'),
    deadline: t('Deadline', 'Échéance'), late: t('DaysOver', 'JoursDeRetard'), label: t('Label', 'Libellé'), month: t('Month', 'Mois'), count: t('Tickets', 'Tickets'), open: t('OpenTickets', 'TicketsOuverts'), done: t('ResolvedTickets', 'TicketsRésolus'), breached: t('Breached', 'Dépassés'), pct: t('BreachRate', 'TauxDépassement'),
    prioName: t('Priority', 'Priorité'), agentName: t('Agent', 'Agent'), custName: t('Customer', 'Client'), age: t('AgeDays', 'AncienneténJours'),
  };
  const ST = { open: t('Open', 'Ouvert'), wait: t('Pending', 'En attente'), done: t('Resolved', 'Résolu') };
  const CAT = [t('Billing', 'Facturation'), t('Bug', 'Anomalie'), t('How-to', 'Question d\'usage'), t('Access', 'Accès'), t('Feature request', 'Demande d\'évolution')];
  const Q = {
    detail: t('qryTicketDetail', 'qryDétailTickets'), open: t('qryOpenTickets', 'qryTicketsOuverts'), late: t('qrySlaBreaches', 'qryDépassementsDélai'), byPrio: t('qrySlaByPriority', 'qryDélaiParPriorité'), byAgent: t('qryTicketsByAgent', 'qryTicketsParAgent'),
    byStatus: t('qryTicketsByStatus', 'qryTicketsParStatut'), byMonth: t('qryTicketsByMonth', 'qryTicketsParMois'), byCat: t('qryTicketsByCategory', 'qryTicketsParCatégorie'), tComments: t('qryTicketComments', 'qryCommentairesTicket'),
    top: t('qryWorstBreaches', 'qryPiresDépassements'), cTickets: t('qryCustomerTickets', 'qryTicketsClient'), cross: t('qryTicketsAgentStatus', 'qryTicketsAgentStatut'),
  };
  const N = {
    dash: t('frmDashboard', 'frmTableauDeBord'), tick: t('frmTicket', 'frmTicket'), cust: t('frmCustomers', 'frmClients'), open: t('frmOpenTickets', 'frmTicketsOuverts'), late: t('frmSlaBreaches', 'frmDépassementsDélai'), agents: t('frmAgentLoad', 'frmChargeAgents'),
    charts: t('frmHelpdeskCharts', 'frmGraphiquesSupport'), subCom: t('sfrTicketComments', 'sfrCommentairesTicket'), subTick: t('sfrCustomerTickets', 'sfrTicketsClient'), rOpen: t('rptOpenTickets', 'rptTicketsOuverts'), rSla: t('rptSlaByPriority', 'rptDélaiParPriorité'), rCust: t('rptTicketsByCustomer', 'rptTicketsParClient'), mod: t('helpdesk', 'support'),
  };

  // --- Data ---
  const prios = [[t('Low', 'Basse'), 10, 4], [t('Normal', 'Normale'), 5, 3], [t('High', 'Haute'), 2, 2], [t('Urgent', 'Urgente'), 1, 1]];
  const plans = [t('Free', 'Gratuite'), t('Pro', 'Pro'), t('Business', 'Entreprise')];
  const used = new Set(), custs = [];
  for (let i = 0; i < 60; i++) { const p = personName(lang, r); custs.push({ co: companyName(lang, r, used), contact: `${p.first} ${p.last}`, email: emailOf(p.first, p.last, 'customer.example'), plan: r.pick(plans) }); }
  const agentNames = [];
  const un = new Set();
  while (agentNames.length < 7) { const p = personName(lang, r), n = `${p.first} ${p.last}`; if (!un.has(n)) { un.add(n); agentNames.push(n); } }
  const agents = agentNames.map((n, i) => ({ name: n, team: i < 4 ? t('Tier 1', 'Niveau 1') : t('Tier 2', 'Niveau 2') }));
  const subjects = {
    0: [t('Invoice shows the wrong amount', 'La facture affiche un mauvais montant'), t('Refund for a double charge', 'Remboursement d\'un double prélèvement'), t('Change of billing address', 'Changement d\'adresse de facturation'), t('Receipt needed for last month', 'Reçu nécessaire pour le mois dernier')],
    1: [t('Export button does nothing', 'Le bouton d\'export ne fait rien'), t('Report shows empty totals', 'L\'état affiche des totaux vides'), t('Error when saving a record', 'Erreur à l\'enregistrement d\'une fiche'), t('Search is very slow', 'La recherche est très lente')],
    2: [t('How do I add a user?', 'Comment ajouter un utilisateur ?'), t('How to import a spreadsheet?', 'Comment importer un tableur ?'), t('Can I change the language?', 'Puis-je changer de langue ?'), t('Where are the backups kept?', 'Où sont conservées les sauvegardes ?')],
    3: [t('Locked out after a password reset', 'Bloqué après une réinitialisation du mot de passe'), t('New colleague cannot sign in', 'Un nouveau collègue ne peut pas se connecter'), t('Need read-only access for an auditor', 'Accès en lecture seule pour un auditeur')],
    4: [t('Add a dark theme', 'Ajouter un thème sombre'), t('Allow several attachments per record', 'Autoriser plusieurs pièces jointes par fiche'), t('Weekly summary by email', 'Résumé hebdomadaire par courriel')],
  };
  const tickets = [], comments = [];
  const bodies = [t('Thanks for reaching out, we are looking into it.', 'Merci de votre message, nous regardons cela.'), t('Could you send a screenshot?', 'Pouvez-vous envoyer une capture d\'écran ?'), t('It still happens after the update.', 'Cela se produit encore après la mise à jour.'),
    t('We found the cause and a fix is on the way.', 'Nous avons trouvé la cause et un correctif arrive.'), t('Works now, thank you!', 'Ça fonctionne maintenant, merci !'), t('Escalated to the second line.', 'Escaladé au niveau 2.'), t('Waiting for your reply to continue.', 'En attente de votre réponse pour continuer.')];
  const addTicket = (opened, forceOpen) => {
    const pi = r.pick([0, 1, 1, 1, 2, 2, 3]), [, sla] = prios[pi], res = Math.round(sla * (0.15 + r.rnd(170) / 100)) + (pi === 3 ? 0 : r.between(0, 1));
    const closedOff = opened + res, isOpen = forceOpen || closedOff > -0 || r.chance(opened > -20 ? 0.3 : opened > -45 ? 0.05 : 0);   // only recent tickets are still waiting
    const ci = r.between(0, 4);
    const id = tickets.length + 1;
    tickets.push({ cust: r.between(1, custs.length), agent: r.between(1, agents.length), prio: pi + 1, cat: CAT[ci], subject: r.pick(subjects[ci]), status: isOpen ? r.pick([ST.open, ST.open, ST.wait]) : ST.done, opened, closed: isOpen ? null : closedOff });
    const nc = r.between(1, 5), end = isOpen ? 0 : closedOff;
    for (let c = 0; c < nc; c++) comments.push({ tick: id, author: c % 2 === 0 ? custs[tickets[id - 1].cust - 1].contact : agents[tickets[id - 1].agent - 1].name, day: opened + Math.min(end - opened, Math.round((end - opened) * c / Math.max(1, nc - 1))), body: r.pick(bodies), internal: c % 2 === 1 && r.chance(0.25) });
  };
  for (let d = -150; d <= 0; d++) { if (dow(dayOffset(d)) === 0 || dow(dayOffset(d)) === 6) continue; for (let n = r.between(3, 9); n > 0; n--) addTicket(d, false); }
  for (let n = 0; n < 8; n++) addTicket(-r.between(6, 24), true);
  const vl = (vals) => ({ kind: 'values', values: vals, limitToList: true });

  // --- Tables ---
  A.table({ op: 'table.create', name: T.prio, description: t('Priorities with the days within which a ticket must be resolved.', 'Priorités avec le nombre de jours dans lequel un ticket doit être résolu.'), fields: [auto(F.pId), text(F.prio, 20, { required: true }), int(F.sla, { required: true, validationRule: '>0', validationText: t('The service level is at least one day.', 'Le délai est d\'au moins un jour.') }), int(F.rank)] });
  A.table({ op: 'table.create', name: T.cust, description: t('Customers who write to the helpdesk.', 'Clients qui écrivent au support.'), fields: [auto(F.cId), text(F.co, 60, { required: true, indexed: 'yesDuplicates' }), text(F.contact, 60), text(F.email, 80), text(F.plan, 20, { lookup: vl(plans) })] });
  A.table({ op: 'table.create', name: T.agent, description: t('Support agents.', 'Agents du support.'), fields: [auto(F.aId), text(F.agent, 60, { required: true }), text(F.team, 20)] });
  A.table({ op: 'table.create', name: T.tick, description: t('One row per ticket; the deadline is the opening date plus the days of its priority.', 'Une ligne par ticket ; l\'échéance est la date d\'ouverture plus les jours de sa priorité.'),
    fields: [auto(F.tId), fk(F.cId, { lookup: lk(`SELECT [${F.cId}], [${F.co}] FROM [${T.cust}] ORDER BY [${F.co}]`, [0, 4200]) }), fk(F.aId, { lookup: lk(`SELECT [${F.aId}], [${F.agent}] FROM [${T.agent}]`, [0, 3600]) }), fk(F.pId, { lookup: lk(`SELECT [${F.pId}], [${F.prio}] FROM [${T.prio}] ORDER BY [${F.rank}]`, [0, 2400]) }),
      text(F.cat, 30, { lookup: vl(CAT) }), text(F.subject, 120, { required: true, indexed: 'yesDuplicates' }), text(F.status, 20, { defaultValue: `"${ST.open}"`, indexed: 'yesDuplicates', lookup: vl([ST.open, ST.wait, ST.done]) }), date(F.opened, { required: true, defaultValue: 'Date()', indexed: 'yesDuplicates' }), date(F.closed)],
    validationRule: `[${F.closed}] Is Null Or [${F.closed}]>=[${F.opened}]`, validationText: t('A ticket cannot be closed before it was opened.', 'Un ticket ne peut pas être clôturé avant d\'avoir été ouvert.') });
  A.table({ op: 'table.create', name: T.com, description: t('The conversation of each ticket; internal notes are not shown to the customer.', 'La conversation de chaque ticket ; les notes internes ne sont pas montrées au client.'),
    fields: [auto(F.comId), fk(F.tId, { lookup: lk(`SELECT [${F.tId}], [${F.subject}] FROM [${T.tick}]`, [0, 6000]) }), text(F.author, 60), date(F.day, { required: true, defaultValue: 'Date()' }), text(F.body, 255), yes(F.internal, { defaultValue: 'False' })] });
  A.rows(T.prio, prios.map(([n, d, rk]) => ({ [F.prio]: n, [F.sla]: d, [F.rank]: rk })));
  A.rows(T.cust, custs.map((c) => ({ [F.co]: c.co, [F.contact]: c.contact, [F.email]: c.email, [F.plan]: c.plan })));
  A.rows(T.agent, agents.map((a) => ({ [F.agent]: a.name, [F.team]: a.team })));
  A.rows(T.tick, tickets.map((x) => ({ [F.cId]: x.cust, [F.aId]: x.agent, [F.pId]: x.prio, [F.cat]: x.cat, [F.subject]: x.subject, [F.status]: x.status, [F.opened]: dayOffset(x.opened), [F.closed]: x.closed === null ? null : dayOffset(x.closed) })));
  A.rows(T.com, comments.map((c) => ({ [F.tId]: c.tick, [F.author]: c.author, [F.day]: dayOffset(c.day), [F.body]: c.body, [F.internal]: c.internal })));
  A.rel(T.prio, F.pId, T.tick, F.pId, 'PrioritiesTickets'); A.rel(T.cust, F.cId, T.tick, F.cId, 'CustomersTickets'); A.rel(T.agent, F.aId, T.tick, F.aId, 'AgentsTickets'); A.rel(T.tick, F.tId, T.com, F.tId, 'TicketsComments');

  // --- Queries ---
  const tk = (f) => `[${T.tick}].[${f}]`;
  const dl = `DateAdd("d", [${T.prio}].[${F.sla}], ${tk(F.opened)})`;
  const over = `IIf(${tk(F.closed)} Is Null, DateDiff("d", ${dl}, Date()), DateDiff("d", ${dl}, ${tk(F.closed)}))`;
  A.query(Q.detail, t('Every ticket with its customer, agent, priority, deadline and the days over the deadline (0 when on time).', 'Chaque ticket avec son client, son agent, sa priorité, son échéance et les jours de dépassement (0 si dans les temps).'),
    `SELECT ${tk(F.tId)}, [${T.cust}].[${F.cId}] , [${T.cust}].[${F.co}] AS [${F.custName}], [${T.agent}].[${F.agent}] AS [${F.agentName}], [${T.prio}].[${F.prio}] AS [${F.prioName}], [${T.prio}].[${F.rank}], ${tk(F.cat)}, ${tk(F.subject)}, ${tk(F.status)}, ${tk(F.opened)}, ${tk(F.closed)}, ${dl} AS [${F.deadline}], IIf(${over} > 0, ${over}, 0) AS [${F.late}], "#" & ${tk(F.tId)} & " " & ${tk(F.subject)} AS [${F.label}], Format(${tk(F.opened)}, "yyyy-mm") AS [${F.month}], DateDiff("d", ${tk(F.opened)}, Date()) AS [${F.age}] FROM ((([${T.tick}] INNER JOIN [${T.cust}] ON ${tk(F.cId)} = [${T.cust}].[${F.cId}]) INNER JOIN [${T.agent}] ON ${tk(F.aId)} = [${T.agent}].[${F.aId}]) INNER JOIN [${T.prio}] ON ${tk(F.pId)} = [${T.prio}].[${F.pId}])`);
  A.query(Q.open, t('Tickets not resolved yet.', 'Tickets pas encore résolus.'), `SELECT * FROM [${Q.detail}] WHERE [${F.status}] <> "${ST.done}"`, 'lists');
  A.query(Q.late, t('Open tickets past their deadline, the worst first.', 'Tickets ouverts au-delà de leur échéance, les pires d\'abord.'), `SELECT * FROM [${Q.detail}] WHERE [${F.status}] <> "${ST.done}" AND [${F.late}] > 0`, 'lists');
  A.query(Q.byPrio, t('Tickets and service level breaches per priority.', 'Tickets et dépassements de délai par priorité.'),
    `SELECT [${F.prioName}], [${F.rank}], Count(*) AS [${F.count}], Sum(IIf([${F.late}] > 0, 1, 0)) AS [${F.breached}], Round(100 * Sum(IIf([${F.late}] > 0, 1, 0)) / Count(*), 0) AS [${F.pct}] FROM [${Q.detail}] GROUP BY [${F.prioName}], [${F.rank}]`, 'lists');
  A.query(Q.byAgent, t('Open and resolved tickets per agent.', 'Tickets ouverts et résolus par agent.'),
    `SELECT [${F.agentName}], Sum(IIf([${F.status}] <> "${ST.done}", 1, 0)) AS [${F.open}], Sum(IIf([${F.status}] = "${ST.done}", 1, 0)) AS [${F.done}], Sum(IIf([${F.status}] <> "${ST.done}" AND [${F.late}] > 0, 1, 0)) AS [${F.breached}] FROM [${Q.detail}] GROUP BY [${F.agentName}]`, 'lists');
  A.query(Q.top, t('The three worst open breaches (dashboard list).', 'Les trois pires dépassements ouverts (liste du tableau de bord).'), `SELECT TOP 3 [${F.late}], IIf(Len([${F.subject}]) <= 34, [${F.subject}], Left([${F.subject}], InStrRev(Left([${F.subject}], 34), " ") - 1) & "…") AS [${F.label}] FROM [${Q.late}] ORDER BY [${F.late}] DESC`);
  A.query(Q.byStatus, t('Tickets per status (source of a chart).', 'Tickets par statut (source d\'un graphique).'), `SELECT [${F.status}], Count(*) AS [${F.count}] FROM [${Q.detail}] GROUP BY [${F.status}]`);
  A.query(Q.byMonth, t('Tickets opened per month (source of a chart).', 'Tickets ouverts par mois (source d\'un graphique).'), `SELECT [${F.month}], Count(*) AS [${F.count}] FROM [${Q.detail}] GROUP BY [${F.month}]`);
  A.query(Q.byCat, t('Tickets per category (source of a chart).', 'Tickets par catégorie (source d\'un graphique).'), `SELECT [${F.cat}], Count(*) AS [${F.count}] FROM [${Q.detail}] GROUP BY [${F.cat}]`);
  A.query(Q.tComments, t('Comments of a ticket (subform source).', 'Commentaires d\'un ticket (source de sous-formulaire).'), `SELECT [${F.comId}], [${F.tId}], [${F.day}], [${F.author}], [${F.body}], [${F.internal}] FROM [${T.com}]`);
  A.query(Q.cTickets, t('Tickets of a customer (subform source).', 'Tickets d\'un client (source de sous-formulaire).'), `SELECT [${F.cId}], [${F.tId}], [${F.subject}], [${F.status}], [${F.opened}], [${F.late}] FROM [${Q.detail}]`);
  A.direct(Q.cross, `TRANSFORM Count(*) AS [${F.count}] SELECT [${F.agentName}] FROM [${Q.detail}] GROUP BY [${F.agentName}] PIVOT [${F.status}]`, t('Tickets of each agent by status: a crosstab.', 'Tickets de chaque agent par statut : une analyse croisée.'), 'lists');

  // --- Python: resolve the ticket shown on the form ---
  A.module({ name: N.mod, description: t('Marks the ticket shown on the form as resolved today.', 'Marque comme résolu aujourd\'hui le ticket affiché dans le formulaire.'),
    code: `import datetime

TITLE = ${J(t('Resolve ticket', 'Résoudre le ticket'))}


def resolve_ticket():
    ${J(t('Button: sets the status to Resolved and the closing date to today.', 'Bouton : passe le statut à Résolu et la date de clôture à aujourd\'hui.'))}
    status = me[${J('cbo' + F.status.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]/g, ''))}]
    if status.value == ${J(ST.done)}:
        msgbox(${J(t('This ticket is already resolved.', 'Ce ticket est déjà résolu.'))}, icon="information", title=TITLE)
        return
    status.value = ${J(ST.done)}
    me[${J('txt' + F.closed.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]/g, ''))}].value = datetime.date.today()
    msgbox(${J(t('Resolved. Save the record to keep it.', 'Résolu. Enregistrez la fiche pour le conserver.'))}, title=TITLE)
` });

  // --- Forms ---
  const num = { TextAlign: 'right' }, dmy = { Format: 'shortDate' };
  const box = (vals) => ({ kind: 'comboBox', props: { RowSourceType: 'valueList', RowSource: vals.join(';'), LimitToList: true } });
  const lateRule = { FormatConditions: fc({ op: 'greaterEqual', a: '1', ...alert }) };
  A.sub({ name: N.subCom, desc: t('Comments of a ticket (subform)', 'Commentaires d\'un ticket (sous-formulaire)'), source: query(Q.tComments), order: `${F.day}, ${F.comId}`,
    cols: [[t('Date', 'Date'), F.day, 2.6, dmy], [t('Author', 'Auteur'), F.author, 4], [t('Comment', 'Commentaire'), F.body, 8.4], [t('Internal', 'Interne'), F.internal, 1.8, A.yn]] });
  A.sub({ name: N.subTick, desc: t('Tickets of a customer (subform)', 'Tickets d\'un client (sous-formulaire)'), source: query(Q.cTickets), order: `${F.opened} DESC`,
    cols: [[t('No.', 'N°'), F.tId, 1.4, num], [t('Subject', 'Objet'), F.subject, 7], [t('Status', 'Statut'), F.status, 2.6], [t('Opened', 'Ouvert le'), F.opened, 2.6, dmy], [t('Over', 'Retard'), F.late, 1.4, { ...num, ...lateRule }]] });
  {
  const op = A.card({ name: N.tick, desc: t('Log and follow a ticket', 'Saisir et suivre un ticket'), tbl: T.tick, title: t('Ticket', 'Ticket'), sub: t('Resolve needs Enable Content (Python); the conversation is below', 'Résoudre demande Activer le contenu (Python) ; la conversation est en dessous'),
    items: [fld(F.subject, t('Subject', 'Objet'), 17.6), combo(F.cId, t('Customer', 'Client'), 8.6, `SELECT [${F.cId}], [${F.co}] FROM [${T.cust}] ORDER BY [${F.co}]`, '0;5000'), combo(F.aId, t('Agent', 'Agent'), 5.6, `SELECT [${F.aId}], [${F.agent}] FROM [${T.agent}]`, '0;3600'),
      combo(F.pId, t('Priority', 'Priorité'), 3.2, `SELECT [${F.pId}], [${F.prio}] FROM [${T.prio}] ORDER BY [${F.rank}]`, '0;2200'), fld(F.cat, t('Category', 'Catégorie'), 5.6, box(CAT)), fld(F.status, t('Status', 'Statut'), 4.2, box([ST.open, ST.wait, ST.done])),
      fld(F.opened, t('Opened', 'Ouvert le'), 3.8, { props: shortDate }), fld(F.closed, t('Closed', 'Clôturé le'), 3.8, { props: shortDate })],
    subform: { name: N.subCom, caption: t('Conversation', 'Conversation'), height: 4.4, link: F.tId },
    props: {} });
  op.doc.sections.find((s) => s.kind === 'formFooter').controls.push(k.button('btnResolve', S.gutter + 0.2, 0.1, 4.6, t('Resolve ticket', 'Résoudre le ticket'), '=resolve_ticket()'));
  }
  A.card({ name: N.cust, desc: t('Customers and their tickets', 'Les clients et leurs tickets'), tbl: T.cust, title: t('Customers', 'Clients'), sub: t('Contact, plan and every ticket of the customer below', 'Contact, formule et tous les tickets du client en dessous'),
    items: [fld(F.co, t('Company', 'Société'), 8.6), fld(F.contact, t('Contact', 'Contact'), 8.8), fld(F.email, t('Email', 'Courriel'), 12), fld(F.plan, t('Plan', 'Formule'), 5.4, box(plans))], subform: { name: N.subTick, caption: t('Tickets', 'Tickets'), height: 5.2, link: F.cId } });
  A.list({ name: N.open, desc: t('Open tickets, breaches highlighted', 'Tickets ouverts, dépassements en évidence'), source: query(Q.open), title: t('Open tickets', 'Tickets ouverts'), sub: t('Newest first; tickets past their deadline are highlighted', 'Les plus récents d\'abord ; les tickets au-delà de leur échéance sont en évidence'), order: `${F.opened} DESC`,
    cols: [[t('No.', 'N°'), F.tId, 1.4, num], [t('Subject', 'Objet'), F.subject, 6.2], [t('Customer', 'Client'), F.custName, 4.2], [t('Agent', 'Agent'), F.agentName, 3.4], [t('Priority', 'Priorité'), F.prioName, 2], [t('Opened', 'Ouvert le'), F.opened, 2.4, dmy], [t('Over', 'Retard'), F.late, 1.4, { ...num, ...lateRule }]] });
  A.list({ name: N.late, desc: t('Open tickets past their deadline', 'Tickets ouverts au-delà de leur échéance'), source: query(Q.late), title: t('SLA breaches', 'Dépassements de délai'), sub: t('Open tickets past the deadline of their priority, the worst first', 'Tickets ouverts au-delà de l\'échéance de leur priorité, les pires d\'abord'), order: `${F.late} DESC`,
    cols: [[t('No.', 'N°'), F.tId, 1.4, num], [t('Subject', 'Objet'), F.subject, 6.2], [t('Customer', 'Client'), F.custName, 4.2], [t('Agent', 'Agent'), F.agentName, 3.4], [t('Priority', 'Priorité'), F.prioName, 2], [t('Deadline', 'Échéance'), F.deadline, 2.4, dmy], [t('Days over', 'Jours de retard'), F.late, 2, { ...num, ...lateRule }]] });
  A.list({ name: N.agents, desc: t('Tickets of each agent', 'Tickets de chaque agent'), source: query(Q.byAgent), title: t('Agent workload', 'Charge des agents'), sub: t('Open, breached and resolved tickets per agent', 'Tickets ouverts, en dépassement et résolus par agent'), order: `${F.open} DESC`,
    cols: [[t('Agent', 'Agent'), F.agentName, 6], [t('Open', 'Ouverts'), F.open, 2.6, num], [t('Breached', 'Dépassés'), F.breached, 2.6, { ...num, ...lateRule }], [t('Resolved', 'Résolus'), F.done, 2.6, num]] });
  A.chartForm({ name: N.charts, desc: t('Tickets per agent, status, month and category', 'Tickets par agent, statut, mois et catégorie'), title: t('Helpdesk charts', 'Graphiques du support'), sub: t('Five months of tickets', 'Cinq mois de tickets'), chartHeight: 8.4,
    charts: [{ name: 'chtAgent', o: { type: 'columnClustered', source: query(Q.byAgent), axis: F.agentName, values: [F.open, F.done], names: [t('Open', 'Ouverts'), t('Resolved', 'Résolus')], title: t('Tickets per agent', 'Tickets par agent') } },
      { name: 'chtStatus', o: { type: 'doughnut', source: query(Q.byStatus), axis: F.status, values: [F.count], title: t('Tickets by status', 'Tickets par statut') } },
      { name: 'chtMonth', o: { type: 'line', source: query(Q.byMonth), axis: F.month, values: [F.count], title: t('Tickets opened per month', 'Tickets ouverts par mois'), seriesExtra: [{ marker: true }] } },
      { name: 'chtCat', o: { type: 'barClustered', source: query(Q.byCat), axis: F.cat, values: [F.count], title: t('Tickets by category', 'Tickets par catégorie') } }] });

  // --- Reports ---
  A.report({ name: N.rOpen, desc: t('Open tickets by agent (print-ready)', 'Tickets ouverts par agent (prêt à imprimer)'), source: query(Q.open), title: t('Open tickets', 'Tickets ouverts'), sub: t('Grouped by agent, oldest first', 'Regroupés par agent, les plus anciens d\'abord'), group: { field: F.agentName }, order: `${F.agentName}, ${F.opened}`, countWord: t('tickets', 'tickets'),
    cols: [[t('No.', 'N°'), F.tId, 1.2, num], [t('Subject', 'Objet'), F.subject, 6], [t('Customer', 'Client'), F.custName, 3.6], [t('Priority', 'Priorité'), F.prioName, 1.8], [t('Opened', 'Ouvert le'), F.opened, 2.2, dmy], [t('Over', 'Retard'), F.late, 1.2, { ...num, sum: true }]] });
  A.report({ name: N.rSla, desc: t('Service level per priority, with a chart', 'Délai de service par priorité, avec un graphique'), source: query(Q.byPrio), title: t('Service level', 'Délai de service'), sub: t('Tickets and breaches per priority', 'Tickets et dépassements par priorité'), order: F.rank,
    chart: { type: 'columnClustered', source: query(Q.byPrio), axis: F.prioName, values: [F.count, F.breached], names: [t('Tickets', 'Tickets'), t('Breached', 'Dépassés')], title: t('Tickets and breaches', 'Tickets et dépassements'), height: 6.2 },
    cols: [[t('Priority', 'Priorité'), F.prioName, 4], [t('Tickets', 'Tickets'), F.count, 3, { ...num, sum: true }], [t('Breached', 'Dépassés'), F.breached, 3, { ...num, sum: true }], [t('Breach rate %', 'Taux de dépassement %'), F.pct, 3.4, num]] });
  A.report({ name: N.rCust, desc: t('Tickets by customer (print-ready)', 'Tickets par client (prêt à imprimer)'), source: query(Q.detail), title: t('Tickets by customer', 'Tickets par client'), sub: t('Every ticket, grouped by customer', 'Tous les tickets, regroupés par client'), group: { field: F.custName }, order: `${F.custName}, ${F.opened}`, countWord: t('tickets', 'tickets'),
    cols: [[t('No.', 'N°'), F.tId, 1.2, num], [t('Subject', 'Objet'), F.subject, 6], [t('Agent', 'Agent'), F.agentName, 3.4], [t('Status', 'Statut'), F.status, 2.2], [t('Opened', 'Ouvert le'), F.opened, 2.2, dmy], [t('Over', 'Retard'), F.late, 1.2, { ...num, sum: true }]] });

  // --- Dashboard ---
  A.home({ name: N.dash, desc: t('Home: open tickets, SLA breaches and the tickets resolved this week', 'Accueil : tickets ouverts, dépassements de délai et tickets résolus cette semaine'), appTitle: t('helpdesk', 'support'),
    sub: `=DCount("*","${T.tick}") & " ${t('tickets', 'tickets')} · " & DCount("*","${T.cust}") & " ${t('customers', 'clients')} · " & DCount("*","${T.agent}") & " ${t('agents', 'agents')}"`,
    nav: [[t('Overview', 'Vue d\'ensemble'), 'form', N.dash], [t('Ticket', 'Ticket'), 'form', N.tick], [t('Open tickets', 'Tickets ouverts'), 'form', N.open], [t('SLA breaches', 'Dépassements'), 'form', N.late], [t('Agents', 'Agents'), 'form', N.agents], [t('Charts', 'Graphiques'), 'form', N.charts]],
    kpis: [[t('Open tickets', 'Tickets ouverts'), `=DCount("*","${Q.open}")`], [t('SLA breaches', 'Dépassements'), `=DCount("*","${Q.late}")`], [t('Resolved in 7 d', 'Résolus sous 7 j'), `=DCount("*","${T.tick}","[${F.closed}]>=Date()-7")`]],
    list: { source: Q.top, name: F.label, qty: F.late, unit: t('days late', 'j de retard'), qtyWidth: 110, orderBy: `${F.late} DESC`, caption: t('Breached tickets: days over, worst first', 'Tickets en dépassement : jours de retard, les pires d\'abord') },
    buttons: [[t('+ New ticket', '+ Nouveau ticket'), 'form', N.tick, { DataMode: 'add' }], [t('SLA breaches', 'Dépassements'), 'form', N.late]] });

  return A.finish({ startupForm: N.dash, appTitle: meta.title[lang], relationsLayout: gridLayout([T.cust, T.tick, T.agent, T.prio, T.com], 3) });
}
