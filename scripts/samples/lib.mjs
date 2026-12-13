// Shared helpers of the sample bases (tutorials T and templates M): seeded data, dates, visual styles, control builders,
// the standard home forms and the runner that applies the operations to a fresh file. Taken from scripts/sample-base.mjs and
// scripts/demo-*.mjs, which keep working on their own.
//
// A base generator (scripts/samples/bases/*.mjs) calls:
//   const r = rng(seed)                      r.rnd(n) r.pick(list) r.between(lo, hi) r.chance(p) r.shuffle(list)
//   dayOffset(n) / iso(t) / today()           dates follow the build day (SAMPLE_TODAY=YYYY-MM-DD pins it)
//   const k = kit(STYLES.studio)              builders that take every color, font, shape and spacing from the style
//   k.field / k.text / k.button / k.title ... controls;  k.header / k.detail / k.footer / k.formDoc ... sections
//   k.tutorialHome(...) / k.menuHome(...)     the home forms
//   auto, text, long, ... run, act, iff       table-field and macro shorthands (style independent)
//   build({ out, ops, ... })                  runs the operations on a fresh file (see build); the generator's build(lang) may also return
//                                             allowEmpty (queries that may return no row) and attachments (files for Attachment cells), see build
//   cardPng({ text, size, bg, fg })           a deterministic PNG (colored card with initials) for seeded attachments and pictures
//   forceNewPage(section, 'before' | 'after' | 'beforeAndAfter')   a page break around a report group header/footer
//   CATEGORIES                                the seven gallery categories {en, fr}; meta.category of a template must be one of them (build-all warns)
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { dashboardHome, themeOf } from './styles.mjs';
import { cardPng } from './images.mjs';
export { cardPng };

export const ROOT = path.join(import.meta.dirname, '..', '..');
export const CLI = path.join(ROOT, 'out', 'cli', 'basecraft-cli.mjs');

/** The seven gallery categories of the templates (meta.category = one of these objects, same wording). build-all warns about any other. */
export const CATEGORIES = Object.freeze({
  personalFinance: { en: 'Personal finance', fr: 'Finances personnelles' },
  homeFamily: { en: 'Home and family', fr: 'Maison et famille' },
  collections: { en: 'Collections and hobbies', fr: 'Collections et loisirs' },
  business: { en: 'Business management', fr: "Gestion d'entreprise" },
  stockProduction: { en: 'Stock and production', fr: 'Stock et production' },
  education: { en: 'Education and training', fr: 'Enseignement et formation' },
  field: { en: 'Field, science and lab', fr: 'Terrain, sciences et labo' },
});
export const isCategory = (c) => Object.values(CATEGORIES).some((x) => x.en === c?.en && x.fr === c?.fr);

/** Page break around a report group section (Access ForceNewPage): `forceNewPage(band('groupHeader', 1, controls, {}, 0), 'before')` starts every group on a new page;
 *  'after' on a groupFooter ends the page after each group. A band helper that takes a props object can pass { ForceNewPage: 'before' } directly: same result. */
export const forceNewPage = (section, when = 'before') => ({ ...section, props: { ...section.props, ForceNewPage: when } });

// --- Seeded random (same generator as demo-data.mjs) ---
export function rng(seed) {
  let s = seed;
  const rand = () => { s = (s + 0x6D2B79F5) | 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const rnd = (n) => Math.floor(rand() * n);
  const pick = (a) => a[rnd(a.length)];
  return { rand, rnd, pick, between: (lo, hi) => lo + rnd(hi - lo + 1), chance: (p) => rand() < p,
    shuffle: (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = rnd(i + 1); [b[i], b[j]] = [b[j], b[i]]; } return b; } };
}

// --- Dates: written for the build day. SAMPLE_TODAY (or DEMO_TODAY) pins it; otherwise it is the committer date of HEAD, so the same
// commit gives the same bytes on every machine with the same Node (SQLite) version (outside git: the real date). The build day is the committer date of HEAD:
// a commit made on another day builds other bytes, so build the templates to publish once, from the commit to publish. ---
export const DAY = 86400000;
let commitDay;
const headDay = () => { if (commitDay === undefined) { try { commitDay = execFileSync('git', ['log', '-1', '--format=%cs'], { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim() || null; } catch { commitDay = null; } } return commitDay; };
export const today = () => Math.floor(Date.parse(process.env.SAMPLE_TODAY || process.env.DEMO_TODAY || headDay() || new Date().toISOString().slice(0, 10)) / DAY) * DAY;
/** The timestamp written in every file: midnight UTC of the build day. */
export const stamp = () => new Date(today()).toISOString();
export const iso = (t) => new Date(t).toISOString().slice(0, 10);
export const dayOffset = (n) => iso(today() + n * DAY);

// --- Table fields and macros shorthands ---
export const auto = (name, more = {}) => ({ name, type: 'autoNumber', primaryKey: true, ...more });
export const text = (name, size = 50, more = {}) => ({ name, type: 'shortText', size, ...more });
export const long = (name, more = {}) => ({ name, type: 'number', numberSize: 'longInteger', ...more });
export const int = (name, more = {}) => ({ name, type: 'number', numberSize: 'integer', ...more });
export const dbl = (name, more = {}) => ({ name, type: 'number', numberSize: 'double', ...more });
export const money = (name, more = {}) => ({ name, type: 'currency', ...more });
export const date = (name, more = {}) => ({ name, type: 'dateTime', format: 'shortDate', ...more });
export const yes = (name, more = {}) => ({ name, type: 'yesNo', ...more });
export const memo = (name, more = {}) => ({ name, type: 'longText', ...more });
export const run = (...items) => ({ embedded: { formatVersion: '1.0', items } });
export const act = (action, args = {}) => ({ k: 'action', action, args });
export const iff = (branches, otherwise) => ({ k: 'if', branches, ...(otherwise ? { else: otherwise } : {}) });
export const table = (name) => ({ kind: 'table', name });
export const query = (name) => ({ kind: 'query', name });
export const cm = (x) => Math.round(x * 567);

// --- Visual styles: scripts/samples/styles.mjs (the ten styles of the owner's mock-up). A base picks one: kit(STYLES.nocturne). ---
export { STYLES, themeOf, builtinTheme } from './styles.mjs';

/** Builders bound to one style. Sizes are in cm; the builders convert to twips. */
export function kit(S) {
  const ctl = (kind, name, left, top, width, height, props = {}, children) => ({ kind, name, left: cm(left), top: cm(top), width: cm(width), height: cm(height), props, ...(children ? { children } : {}) });
  const label = (name, left, top, width, caption, extra = {}) => ctl('label', name, left, top, width, 0.6, { Caption: caption, FontName: S.fontBody, FontSize: S.smallSize, ForeColor: S.muted, ...extra });
  /** Small bold accent caption (a section heading inside a panel). */
  const kicker = (name, left, top, width, caption, extra = {}) => label(name, left, top, width, caption, { FontWeight: 'bold', ForeColor: S.accent, ...extra });
  // px to twips here (15 per pixel); the dashboard home draws a 680 px mock-up 1.35 times larger, so its radii use 20.25 twips per mock-up pixel (styles.mjs twOf): the same pixel looks 1.35 times bigger there
  const rad = (px) => (px >= 99 ? { CornerRadius: 700 } : px > 0 ? { CornerRadius: px * 15 } : {});   // px to twips; 99+: a pill
  const box = { FontName: S.fontBody, FontSize: S.bodySize, ForeColor: S.ink, BackColor: S.panel, BorderStyle: 'solid', BorderColor: S.panelBorder, BorderWidth: S.border, ...rad(Math.min(S.radius.card, 6)) };
  /** shadow: a control that carries it gets a hard offset shadow (a rectangle behind it, S.shadow px right and down), added by formDoc. */
  const shaded = (c, color = S.ink) => (S.shadow ? { ...c, shadow: color } : c);
  const panel = (name, left, top, width, height, extra = {}) => shaded(ctl('rectangle', name, left, top, width, height, { BackColor: S.panel, BackStyle: 'normal', BorderStyle: 'solid', BorderColor: S.panelBorder, BorderWidth: S.border, ...rad(S.radius.card), ...extra }));
  const words = (s) => s.replace(/([a-z])([A-Z])/g, '$1 $2');
  /** A bound control with its label above it (o.kind, o.name, o.props, o.height). */
  const field = (src, left, top, width, o = {}, caption = words(src)) => {
    const pre = { comboBox: 'cbo', listBox: 'lst', attachment: 'att', checkBox: 'chk' }[o.kind] ?? 'txt';
    const name = o.name ?? `${pre}${src.replace(/[^A-Za-z0-9]/g, '')}`;
    return ctl(o.kind ?? 'textBox', name, left, top + 0.6, width, o.height ?? 0.7, { ControlSource: src, ...box, ...o.props }, [label(`lbl${name}`, left, top, width, caption)]);
  };
  /** A borderless bound text (a value shown as text, not as an input). props.number: true sets the style's figure font (fontNum, as the KPI values of the dashboard home), falling back to the body font. */
  const text = (name, src, left, top, width, height, { number, ...props } = {}) => ctl('textBox', name, left, top, width, height,
    { ControlSource: src, FontName: number ? (S.fontNum ?? S.fontBody) : S.fontBody, FontSize: S.bodySize, ForeColor: S.ink, BorderStyle: 'transparent', BackStyle: 'transparent', ...props });
  const check = (src, left, top, caption) => ctl('checkBox', `chk${src}`, left, top, 0.5, 0.5, { ControlSource: src }, [label(`lblchk${src}`, left + 0.7, top - 0.02, 4.2, caption, { ForeColor: S.ink, FontSize: S.bodySize })]);
  const button = (name, left, top, width, caption, onClick, o = {}) => {
    const sec = o.secondary;
    const b = ctl('commandButton', name, left, top, width, o.height ?? 1, { Caption: caption, FontName: S.fontBody, FontSize: 10, FontWeight: S.wButton, Shape: S.radius.btn ? 'rounded' : 'rectangle', ...rad(S.radius.btn),
      ForeColor: sec ? S.onSecondary : S.onAccent, BackColor: sec ? S.secondary : S.accent, HoverColor: sec ? S.secondaryHover : S.accentHover, PressedColor: sec ? S.secondaryPressed : S.accentPressed,
      ...(S.btnBorder ? { BorderStyle: 'solid', BorderColor: S.ink, BorderWidth: S.btnBorder } : sec && S.secondaryBorder ? { BorderStyle: 'solid', BorderColor: S.secondaryEdge ?? S.panelBorder, BorderWidth: S.border } : { BorderStyle: 'transparent' }), OnClick: onClick });
    // a secondary button with no edge (Encre's link style) keeps a 1 px bottom rule so it still reads as a button on a form
    if (sec && !S.btnBorder && !S.secondaryBorder && S.secondaryRule) b.rule = S.ink;
    return shaded(b, sec ? S.ink : (S.shadowAccent ?? S.ink));
  };
  /** Page-colored title block: big title, muted subtitle. */
  const title = (caption, width, sub) => [
    ctl('label', 'lblTitle', S.gutter, 0.5, width - 2 * S.gutter, 1, { Caption: S.caseTitle(caption), FontName: S.fontHead, FontSize: S.titleSize, FontWeight: S.wTitle, ForeColor: S.ink }),
    ...(sub ? [ctl('label', 'lblSubtitle', S.gutter, 1.5, width - 2 * S.gutter, 0.6, { Caption: sub, FontName: S.fontBody, FontSize: S.bodySize, ForeColor: S.muted })] : []),
  ];
  const header = (h, controls) => ({ kind: 'formHeader', height: cm(h), props: { Visible: true, BackColor: S.page }, controls });
  const footer = (h, controls = []) => ({ kind: 'formFooter', height: cm(h), props: { Visible: true, BackColor: S.page }, controls });
  const detail = (h, controls, back = S.page) => ({ kind: 'detail', height: cm(h), props: { BackColor: back }, controls });
  /** A top-level control that carries `shadow` is preceded by its hard shadow (a rectangle named shd_<name>); `rule` is followed by a 1 px rule under it. Neither is drawn for a child control
   *  (no room outside its parent) and both keys are removed from the stored control. */
  const bare = (c) => { const { shadow, rule, ...rest } = c; return rest.children ? { ...rest, children: rest.children.map(bare) } : rest; };
  const shadowed = (controls) => controls.flatMap((c) => { const out = [bare(c)];
    if (c.shadow) out.unshift({ kind: 'rectangle', name: `shd_${c.name}`, left: c.left + S.shadow * 15, top: c.top + S.shadow * 15, width: c.width, height: c.height, props: { BackColor: c.shadow, BackStyle: 'normal', BorderStyle: 'transparent' } });
    if (c.rule) out.push({ kind: 'rectangle', name: `rul_${c.name}`, left: c.left, top: c.top + c.height - 15, width: c.width, height: 15, props: { BackColor: c.rule, BackStyle: 'normal', BorderStyle: 'transparent' } });
    return out; });
  const formDoc = (source, width, sections, props = {}) => ({ formatVersion: '1.0', recordSource: source, props: { Width: cm(width), RecordSelectors: false, Theme: themeOf(S), ...props },
    sections: sections.map((sec) => ({ ...sec, controls: shadowed(sec.controls) })) });
  /** A form for one record: title on the page, one white panel of fields, a Close button. fields = controls laid out inside the panel (cm, relative to the page).
   *  Data entry: AllowAdditions and AllowDeletions are on (the Navigation New button works); a read-only card passes props: { AllowAdditions: false }. */
  const recordForm = (name, description, { source, width, title: t, sub, height, fields, close, props = {} }) => ({ op: 'form.create', name, layout: 'doc', description, doc: formDoc(source, width, [
    header(2.5, title(t, width, sub)),
    detail(height + S.gutter, [panel('pnlMain', S.gutter, 0, width - 2 * S.gutter, height), ...fields]),
    footer(1.6, [button('btnClose', width - S.gutter - 3, 0.2, 3, close, run(act('CloseWindow')), { secondary: true })]),
  ], { AllowAdditions: true, AllowDeletions: true, ...props }) });

  /** Standard menu home: sidebar of buttons (groups of [caption, onClick]) and a content panel with the description. */
  const menuHome = ({ name, description, appTitle, sub, groups, close, note }) => {
    const W = 24, g = S.gutter; let y = 0.5; const side = [];
    for (const [heading, items] of groups) {
      side.push(kicker(`lblG${side.length}`, g + 0.4, y, 6.4, heading)); y += 0.8;
      for (const [cap, onClick] of items) { side.push(button(`btnM${side.length}`, g + 0.4, y, 6.4, cap, onClick, { secondary: true })); y += 1.3; }
      y += 0.4;
    }
    const h = Math.max(y + 0.4, 9);
    return { op: 'form.create', name, layout: 'doc', description, doc: formDoc(null, W, [
      header(2.5, title(appTitle, W, sub)),
      detail(h + 0.6, [panel('pnlSide', g, 0, 7.2, h), ...side, panel('pnlMain', g + 7.8, 0, W - 2 * g - 7.8, h),
        ctl('label', 'lblIntro', g + 8.4, 0.6, W - 2 * g - 9, 5, { Caption: description, FontName: S.fontBody, FontSize: 11, ForeColor: S.ink })]),
      footer(1.6, [label('lblNote', g, 0.4, 12, note ?? ''), button('btnQuit', W - g - 3, 0.2, 3, close, run(act('CloseDatabase')), { secondary: true })]),
    ], { NavigationButtons: false, AllowAdditions: false, AllowDeletions: false, Caption: appTitle }) };
  };

  /** Tutorial home: lesson list in a left strip, the selected lesson in the content area (record source = the Lessons table).
   *  c = { form, list, table:{name, no, title, explanation, example, exercise, solution, done}, listQuery, texts:{...}, progress } */
  const tutorialHome = (c) => {
    const W = 27, g = S.gutter, T = c.table, F = (f) => T[f], tx = c.texts;
    const sideW = 8.4, mainL = g + sideW + g, mainW = W - mainL - g, H = 14.6;
    const it = mainL + 0.6, iw = mainW - 1.2;
    return { op: 'form.create', name: c.form, layout: 'doc', description: c.description, doc: formDoc(table(T.table), W, [
      header(2.5, [...title(c.title, W - 9, c.sub), text('txtProgress', c.progress, W - g - 8, 0.8, 8, 0.7, { TextAlign: 'right', ForeColor: S.muted, FontWeight: 'bold' })]),
      detail(H + g, [
        panel('pnlSide', g, 0, sideW, H),
        kicker('lblLessons', g + 0.5, 0.5, 6, tx.lessons),
        ctl('listBox', c.list, g + 0.4, 1.3, sideW - 0.8, H - 1.8, { RowSourceType: 'tableQuery', RowSource: c.listQuery, ColumnCount: 3, ColumnWidths: `${cm(0.8)};${cm(5.9)};${cm(0.7)}`, BoundColumn: 1,
          FontName: S.fontBody, FontSize: S.bodySize, ForeColor: S.ink, BackColor: S.panel, BorderStyle: 'transparent',
          AfterUpdate: run(act('ApplyFilter', { WhereCondition: `[${T.no}]=[Forms]![${c.form}]![${c.list}]` })) }),
        panel('pnlMain', mainL, 0, mainW, H),
        text('txtLessonTag', `="${tx.lesson} " & [${T.no}]`, it, 0.5, 8, 0.6, { FontSize: S.smallSize, FontWeight: 'bold', ForeColor: S.accent }),
        text('txtTitle', T.title, it, 1.2, iw, 1, { FontName: S.fontHead, FontSize: S.titleSize, FontWeight: S.wTitle, Locked: true }),
        label('lblExplanation', it, 2.8, 8, tx.explanation),
        text('txtExplanation', T.explanation, it, 3.4, iw, 3.8, { Locked: true, TabStop: false, FontSize: 11 }),
        panel('pnlExercise', it, 7.5, iw, 3.1, { BackColor: S.tint, BorderColor: S.tint }),
        kicker('lblExercise', it + 0.4, 7.7, 8, tx.exercise),
        text('txtExercise', T.exercise, it + 0.4, 8.3, iw - 0.8, 2.1, { Locked: true, TabStop: false, FontSize: 11 }),
        label('lblObject', it, 11.0, 4, tx.object),
        text('txtObject', T.example, it, 11.5, 8, 0.7, { Locked: true, TabStop: false, FontWeight: 'bold' }),
        ctl('checkBox', 'chkDone', it + iw - 4.2, 11.7, 0.5, 0.5, { ControlSource: T.done, AfterUpdate: run(act('SaveRecord'), act('Requery', { ControlName: c.list })) },
          [label('lblDone', it + iw - 3.5, 11.64, 3.5, tx.done, { ForeColor: S.ink, FontSize: S.bodySize })]),
        button('btnExample', it, 12.8, 5, tx.openExample, c.openExample),
        button('btnSolution', it + 5.4, 12.8, 5, tx.showSolution, c.showSolution, { secondary: true }),
      ]),
      footer(1.9, [label('lblHint', g, 0.2, W - 2 * g - 4, tx.hint), ...(tx.content ? [label('lblContent', g, 0.85, W - 2 * g - 4, tx.content)] : []), button('btnClose', W - g - 3, 0.3, 3, tx.close, run(act('CloseWindow')), { secondary: true })]),
    ], { NavigationButtons: false, AllowAdditions: false, AllowDeletions: false, Caption: c.title }) };
  };

  const dash = (c) => dashboardHome(api, c);
  const api = { S, ctl, label, kicker, box, panel, field, text, check, button, title, header, footer, detail, formDoc, recordForm, menuHome, tutorialHome, dashboardHome: dash };
  return api;
}

// --- Byte-identical builds ---
/** The CLI stamps its own times and a random db_uuid. Rewrites them from the build day (db_uuid: from the file name), then repacks the pages (VACUUM), so
 *  the same commit gives the same bytes on every machine, given one Node version: the file header holds the version of SQLite that wrote it (offset 96),
 *  and the build day is the committer date of HEAD (see headDay). Build the templates to publish once, on one machine, with one Node version.
 *  `db`: the open file, `out`: its path. Fails when a time of day other than 00:00:00 is left in a bc_ text value (a timestamp format the rewrite does not know). */
export function normalizeFile(db, out) {
  const now = stamp();
  const stampRe = /\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z/g;   // every timestamp the CLI wrote, wherever it sits (columns, JSON props)
  for (const { name } of db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name GLOB 'bc_*'").all()) {
    for (const { rowid, ...row } of db.prepare(`SELECT rowid, * FROM ${name}`).all()) {
      for (const [col, v] of Object.entries(row)) {
        if (typeof v === 'string' && v.replace(stampRe, now) !== v) db.prepare(`UPDATE ${name} SET ${col} = ? WHERE rowid = ?`).run(v.replace(stampRe, now), rowid);
      }
    }
  }
  const setMeta = db.prepare('UPDATE bc_meta SET value = ? WHERE key = ?');
  setMeta.run(now, 'created_at');
  db.prepare("INSERT INTO bc_meta (key, value) VALUES ('sample_built_day', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(now.slice(0, 10));   // the app moves a copy's dates by the days since (src/main/sample-shift.ts)
  const h = createHash('sha256').update(`${path.basename(out)}|${now}`).digest('hex');
  setMeta.run(`${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`, 'db_uuid');
  db.exec('VACUUM');
  const timeOfDay = /dd:dd:dd/g;   // any time of day: only 00:00:00 (the build day itself) may remain
  for (const { name } of db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name GLOB 'bc_*'").all()) {
    for (const row of db.prepare(`SELECT * FROM ${name}`).all()) for (const [col, v] of Object.entries(row)) {
      const left = typeof v === 'string' ? (v.match(timeOfDay) ?? []).filter((x) => x !== '00:00:00') : [];
      if (left.length) throw new Error(`${path.basename(out)}: ${name}.${col} still holds a time of day (${left[0]}): normalizeFile does not know this timestamp format`);
    }
  }
}

// --- Attachments: what the application writes (src/main/db/attachments.ts putAttachmentSet/addAttachments): bc_attachments (set_id, name, type = lowercase extension, data, created), the cell holds set_id ---
function putAttachments(db, { table, keyField, key, field, files }, now) {
  const row = db.prepare(`SELECT rowid AS r, "${field}" AS s FROM "${table}" WHERE "${keyField}" = ?`).get(key);
  if (!row) throw new Error(`attachments: no row of ${table} with ${keyField} = ${key}`);
  const set = row.s !== null ? Number(row.s) : Number(db.prepare('SELECT coalesce(max(set_id), 0) + 1 AS n FROM bc_attachments').get().n);
  const add = db.prepare('INSERT INTO bc_attachments (set_id, name, type, data, created) VALUES (?, ?, ?, ?, ?)');
  for (const f of files) {
    if (!f.name || /[\\/<>:"|?*]/.test(f.name)) throw new Error(`attachments: bad file name "${f.name}"`);
    add.run(set, f.name, (/\.([^.]+)$/.exec(f.name)?.[1] ?? '').toLowerCase(), f.bytes ? Buffer.from(f.bytes) : fs.readFileSync(f.path), now);
  }
  if (row.s === null) db.prepare(`UPDATE "${table}" SET "${field}" = ? WHERE rowid = ?`).run(set, row.r);
}

// --- Runner ---
/** Builds a base: `out` (fresh file), `ops` (CLI operations, created in order), `bulk` { tables: [table.create ops], rows: { table: rows } } written straight
 *  into the file after the ops (for big tables; dates 'YYYY-MM-DD'), `directQueries` [{name, sql, description}] (crosstab and action queries, which the CLI refuses),
 *  `startup` { appTitle, startupForm }, `nav` [[groupName, ['table:X', 'form:Y']]] for a Navigation Pane category,
 *  `relationsLayout` { Table: { x, y } } positions of the table boxes of the Relationships window (px),
 *  `attachments` [{ table, keyField, key, field, files: [{ name, bytes | path }] }] files put into the Attachment cell `field` of the row where `keyField` = `key`
 *  (written as the application stores them: bc_attachments rows in one set, the cell holds the set id; bytes: a Buffer, e.g. cardPng(...); path: a file read as is). The row must exist.
 *  Not an argument of build: a generator's build(lang) also returns `allowEmpty` [queryName] (queries that may legitimately return no row, e.g. overdue or unbalanced alerts; the
 *  acceptance check still binds and runs them) and build-all passes both on. */
export function build({ out, ops, bulk, directQueries = [], startup = {}, nav, relationsLayout, attachments = [] }) {
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.rmSync(out, { force: true });
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'bc-sample-'));
  try {
    const spec = path.join(work, 'spec.json');
    fs.writeFileSync(spec, JSON.stringify(ops));
    const cli = (...a) => { try { execFileSync(process.execPath, [CLI, ...a], { stdio: 'pipe' }); } catch (e) { throw new Error(`${path.basename(out)}: ${[e.stderr, e.stdout].map((x) => x?.toString().trim()).filter(Boolean).join(String.fromCharCode(10)) || e.message}`); } };
    cli('new', out);
    cli('script', spec, out, '--quiet');
    const db = new DatabaseSync(out);
    if (bulk) {
      db.exec('PRAGMA foreign_keys = ON; BEGIN');
      for (const [tname, rows] of Object.entries(bulk.rows)) {
        const fields = bulk.tables.find((t) => t.name === tname).fields.filter((f) => f.type !== 'autoNumber');
        const st = db.prepare(`INSERT INTO "${tname}" (${fields.map((f) => `"${f.name}"`).join(', ')}) VALUES (${fields.map(() => '?').join(', ')})`);
        for (const r of rows) st.run(...fields.map((f) => { const v = r[f.name] ?? null;
          return v === null ? null : f.type === 'yesNo' ? (v ? 1 : 0) : f.type === 'dateTime' ? (v.length === 10 ? `${v} 00:00:00` : `${v}:00`) : v; }));
      }
      db.exec('COMMIT');
    }
    const now = stamp();
    for (const a of attachments) putAttachments(db, a, now);
    const addQuery = db.prepare("INSERT INTO bc_objects (kind, name, definition, description, created, modified) VALUES ('query', ?, ?, ?, ?, ?)");
    for (const q of directQueries) addQuery.run(q.name, JSON.stringify({ formatVersion: '1.0', sql: q.sql }), q.description ?? '', now, now);
    const row = db.prepare("SELECT value FROM bc_meta WHERE key = 'options'").get();
    const opts = row ? JSON.parse(row.value) : {};
    opts.startup = { ...opts.startup, ...startup };
    if (nav) {
      const known = new Set(db.prepare('SELECT kind, name FROM bc_objects').all().map((o) => `${o.kind}:${o.name}`));
      for (const t of ops.filter((o) => o.op === 'table.create')) known.add(`table:${t.name}`);
      const grouped = new Set(nav.flatMap(([, items]) => items));
      const unknown = [...grouped].filter((k) => !known.has(k));
      if (unknown.length) throw new Error(`navigation groups name missing objects: ${unknown}`);
      const loose = [...known].filter((k) => !grouped.has(k));
      if (loose.length) console.warn(`not in a navigation group: ${loose}`);
      opts.navigation = { ...opts.navigation, category: 'sample', categories: [{ id: 'sample', name: startup.appTitle ?? 'Sample', groups: nav.map(([name, items], i) => ({ id: `g${i + 1}`, name, items })) }] };
    }
    if (relationsLayout) opts.relationsLayout = { tables: relationsLayout };
    db.prepare("INSERT INTO bc_meta (key, value) VALUES ('options', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(JSON.stringify(opts));
    normalizeFile(db, out);
    db.close();
  } finally { fs.rmSync(work, { recursive: true, force: true }); }
}
