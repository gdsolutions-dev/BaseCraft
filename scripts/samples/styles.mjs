// The ten visual styles of the sample bases (owner's mock-up docs/superpowers/specs/2026-12-12-ten-styles.html) and the dashboard home that shows them.
//   STYLES.<id>       every look decision of a style: colors, fonts, weights, radii (px), borders, hard shadow, and `home` (the dashboard layout, mock-up pixels)
//   themeOf(S)        the built-in theme of the same name (read from src/shared/design/theme.ts, so the two never drift); a form stores it in props.Theme
//   dashboardHome(k, c)  the wine-cellar style home: sidebar, three KPI tiles, a list, two buttons. k = kit(STYLES.x). Used through k.dashboardHome(c).
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.join(import.meta.dirname, '..', '..');
const SLOTS = ['lt1', 'dk1', 'lt2', 'dk2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6', 'hlink', 'folHlink'];
let themeSrc;
/** The built-in theme `name` (Studio, Nocturne, Brut, Papier, Dragée, Console, Grille, Bento, Guichet, Encre) as a document theme object. */
export function builtinTheme(name) {
  themeSrc ??= fs.readFileSync(path.join(ROOT, 'src', 'shared', 'design', 'theme.ts'), 'utf8');
  const m = new RegExp(`mk\\('${name}',\\s*'([^']+)',\\s*'([^']+)',\\s*'([^']+)'(?:,\\s*'([^']+)')?\\)`).exec(themeSrc);
  if (!m) throw new Error(`built-in theme ${name} not found in theme.ts`);
  const pal = (s) => Object.fromEntries(s.split(' ').map((c, i) => [SLOTS[i], c]));
  return { name, colors: { name, light: pal(m[1]), dark: m[4] ? pal(m[4]) : deriveDark(pal(m[1])) }, fonts: { name, major: m[2], minor: m[3] } };
}
// The dark palette of a theme that gives none: a port of deriveDark, tint and shade in src/shared/design/theme.ts (same arithmetic, so the bytes match what the app derives)
function toHsl(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (d === 0) return [0, 0, l];
  const sat = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  const h = mx === r ? ((g - b) / d + (g < b ? 6 : 0)) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, sat, l];
}
function fromHsl(h, sat, l) {
  const q = l < 0.5 ? l * (1 + sat) : l + sat - l * sat, p = 2 * l - q;
  const ch = (t) => { const u = t < 0 ? t + 1 : t > 1 ? t - 1 : t; return u < 1 / 6 ? p + (q - p) * 6 * u : u < 1 / 2 ? q : u < 2 / 3 ? p + (q - p) * (2 / 3 - u) * 6 : p; };
  return '#' + [ch(h + 1 / 3), ch(h), ch(h - 1 / 3)].map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('');
}
const tint = (hex, t) => { const [h, sat, l] = toHsl(hex); return fromHsl(h, sat, l + (1 - l) * t); };
const shade = (hex, t) => { const [h, sat, l] = toHsl(hex); return fromHsl(h, sat, l * (1 - t)); };
function deriveDark(l) {
  return { lt1: l.dk1, dk1: l.lt1, lt2: tint(l.dk1, 0.08), dk2: shade(l.lt2, 0.1), ...Object.fromEntries(['accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6', 'hlink', 'folHlink'].map((k) => [k, tint(l[k], 0.25)])) };
}
export const themeOf = (S) => builtinTheme(S.themeName);

const base = { titleSize: 20, bodySize: 10, smallSize: 9, gutter: 0.6, shape: 'rounded', border: 1, shadow: 0, wTitle: 'bold', wButton: 'bold', btnBorder: null, secondaryBorder: true,
  radius: { card: 0, btn: 0, tile: 0 }, caseTitle: (s) => s, caseText: (s) => s, fontNum: null, fontAlt: null };

// home: the dashboard, in mock-up pixels (window 680 x 460). side = the left strip, nav = its items, tiles = the KPI tiles, list = the bottle list, btns = the two buttons.
export const STYLES = {
  studio: { ...base, name: 'studio', themeName: 'Studio', home: 'sidebar',
    page: '#f6f7f9', panel: '#ffffff', panelBorder: '#e4e7ec', ink: '#101828', muted: '#667085', tint: '#eef2ff',
    accent: '#4f46e5', accentHover: '#4338ca', accentPressed: '#3730a3', onAccent: '#ffffff',
    secondary: '#ffffff', secondaryHover: '#f2f4f7', secondaryPressed: '#e4e7ec', onSecondary: '#344054', secondaryEdge: '#d9dce3',
    fontHead: 'Geist', fontBody: 'Geist', wTitle: 'semi-bold', radius: { card: 8, btn: 999, tile: 8 },
    layout: { kind: 'std', side: { fill: '#ffffff', edge: '#e6e8ee', ew: 1 }, nav: { x: 14, w: 162, h: 34, pitch: 36, top: 22, pad: 10, fg: '#14161f', activeFill: '#eef0ff', activeFg: '#4338ca', activeW: 'semi-bold', radius: 6 },
      cx: 218, cr: 28, top: 26, titleSize: 26, titleW: 'semi-bold', tiles: 'card', tileValW: 'bold', tileValSize: 23, tileBorder: '#e6e8ee', list: 'card', listBorder: '#e6e8ee', rowSep: '#eef0f3', btnPad: 16 } },
  nocturne: { ...base, name: 'nocturne', themeName: 'Nocturne', home: 'sidebar',
    page: '#0c0f17', panel: '#131826', panelBorder: '#1e2433', ink: '#e8ebf2', muted: '#9aa3b5', tint: '#11302c',
    accent: '#2dd4bf', accentHover: '#5eead4', accentPressed: '#14b8a6', onAccent: '#06201c',
    secondary: '#0c0f17', secondaryHover: '#131826', secondaryPressed: '#1e2433', onSecondary: '#e8ebf2', secondaryEdge: '#2a3145',
    fontHead: 'Geist', fontBody: 'Geist', fontNum: 'JetBrains Mono', wTitle: 'semi-bold', radius: { card: 0, btn: 6, tile: 0 },
    layout: { kind: 'std', side: { fill: '#111520', edge: '#1e2433', ew: 1 }, nav: { x: 14, w: 162, h: 34, pitch: 36, top: 22, pad: 10, fg: '#9aa3b5', activeFill: '#11302c', activeFg: '#3ddbc3', activeW: 'medium', radius: 0 },
      cx: 218, cr: 28, top: 26, titleSize: 26, titleW: 'semi-bold', tiles: 'card', tileValW: 'bold', tileValSize: 21, tileValColor: '#3ddbc3', tileBorder: '#1e2433', list: 'card', listBorder: '#1e2433', rowSep: '#1e2433', qtyColor: '#b6e86a', qtyFont: 'JetBrains Mono', btnPad: 16 } },
  brut: { ...base, name: 'brut', themeName: 'Brut', home: 'sidebar',
    page: '#fff5dc', panel: '#ffffff', panelBorder: '#111111', border: 3, shadow: 4, ink: '#111111', muted: '#4a4a4a', tint: '#ffd23f',
    accent: '#111111', accentHover: '#2b2b2b', accentPressed: '#000000', onAccent: '#ffffff',
    secondary: '#ffffff', secondaryHover: '#fff0b8', secondaryPressed: '#ffd23f', onSecondary: '#111111', secondaryEdge: '#111111', btnBorder: 3, shadowAccent: '#ff6b9d',
    fontHead: 'Archivo Black', fontBody: 'Space Grotesk', fontNum: 'Archivo Black', wTitle: 'normal', wButton: 'bold', radius: { card: 0, btn: 0, tile: 0 }, caseTitle: (s) => s.toUpperCase(),
    layout: { kind: 'std', side: { fill: '#ffd23f', edge: '#111111', ew: 3 }, nav: { x: 14, w: 162, h: 34, pitch: 36, top: 22, pad: 10, fg: '#111111', weight: 'bold', activeFill: '#111111', activeFg: '#ffd23f', activeW: 'bold', radius: 0 },
      cx: 218, cr: 28, top: 24, titleSize: 27, titleW: 'normal', subW: 'bold', tiles: 'aplat', tileColors: ['#ff6b9d', '#4dabf7', '#69db7c'], tileGap: 16, tileValW: 'normal', tileValSize: 20, tileBorder: '#111111', tileWidth: 3,
      list: 'card', listBorder: '#111111', rowSep: '#111111', rowW: 3, rowH: 36, btnPad: 14, btnFont: 'Space Grotesk', charW: 7.3 } },
  papier: { ...base, name: 'papier', themeName: 'Papier', home: 'sidebar',
    page: '#faf6f0', panel: '#faf6f0', panelBorder: '#e2d6c8', ink: '#2a211c', muted: '#6b5d52', tint: '#f1e8de',
    accent: '#b4532a', accentHover: '#9a4423', accentPressed: '#7f361b', onAccent: '#ffffff',
    secondary: '#faf6f0', secondaryHover: '#f1e8de', secondaryPressed: '#e2d6c8', onSecondary: '#a04722', secondaryEdge: '#b4532a',
    fontHead: 'Source Serif 4', fontBody: 'Source Serif 4', fontAlt: 'Geist', wTitle: 'bold', wButton: 'semi-bold', radius: { card: 0, btn: 0, tile: 0 },
    layout: { kind: 'std', side: { fill: '#f1e8de', edge: '#e2d6c8', ew: 1 }, nav: { x: 16, w: 158, h: 34, pitch: 36, top: 22, pad: 10, fg: '#2a211c', activeFill: null, activeFg: '#b4532a', activeW: 'normal', bar: 3, indent: 3, radius: 0 },
      cx: 218, cr: 28, top: 24, titleSize: 30, titleW: 'bold', subItalic: true, bodyPx: 15, tiles: 'rule', tileRule: '#2a211c', tileCapAlt: true, tileValW: 'bold', tileValSize: 25, tileGap: 16, list: 'rules', listBorder: '#e2d6c8', rowSep: '#e2d6c8', qtyAlt: true, btnPad: 16, btnFont: 'Geist' } },
  dragee: { ...base, name: 'dragee', themeName: 'Dragée', home: 'sidebar',
    page: '#fbf7fd', panel: '#ffffff', panelBorder: '#ffffff', ink: '#33294a', muted: '#6d6485', tint: '#f6f1fb',
    accent: '#7c5cdb', accentHover: '#6a49c7', accentPressed: '#5a3cb0', onAccent: '#ffffff',
    secondary: '#ece5fa', secondaryHover: '#e1d7f5', secondaryPressed: '#d4c7ee', onSecondary: '#55399f', secondaryEdge: null,
    fontHead: 'Nunito', fontBody: 'Nunito', wTitle: 'extra-bold', radius: { card: 24, btn: 999, tile: 18 }, secondaryBorder: false,
    layout: { kind: 'card', side: { fill: null }, nav: { x: 16, w: 162, h: 34, pitch: 38, top: 22, pad: 14, fg: '#33294a', activeFill: '#7c5cdb', activeFg: '#ffffff', activeW: 'bold', radius: 999 },
      card: { x: 190, y: 12, r: 12, b: 12, radius: 24 }, cx: 212, cr: 34, top: 30, titleSize: 26, titleW: 'extra-bold', tiles: 'pastel', tileColors: ['#ffe3ec', '#dff3e6', '#fff0cf'], tileRadius: 18, tileValW: 'extra-bold', tileValSize: 23,
      list: 'rows', rowFill: '#f6f1fb', rowRadius: 14, rowH: 32, rowGap: 6, qtyW: 'bold', btnPad: 18 } },
  console: { ...base, name: 'console', themeName: 'Console', home: 'sidebar',
    page: '#101210', panel: '#101210', panelBorder: '#39403a', ink: '#d6dbd2', muted: '#98a295', tint: '#181b18',
    accent: '#f5b942', accentHover: '#ffd06b', accentPressed: '#d99a25', onAccent: '#101210',
    secondary: '#101210', secondaryHover: '#181b18', secondaryPressed: '#222622', onSecondary: '#d6dbd2', secondaryEdge: '#98a295',
    fontHead: 'JetBrains Mono', fontBody: 'JetBrains Mono', fontNum: 'JetBrains Mono', wTitle: 'bold', radius: { card: 0, btn: 0, tile: 0 }, caseText: (s) => s.toLowerCase(), caseTitle: (s) => s.toLowerCase().replace(/ /g, '_'),
    layout: { kind: 'std', side: { fill: null, edge: '#39403a', ew: 1, dashed: true }, nav: { x: 14, w: 168, h: 31, pitch: 31, top: 22, pad: 6, fg: '#98a295', activeFill: null, activeFg: '#f5b942', activeW: 'normal', prefix: '> ', plain: '  ', radius: 0 },
      cx: 218, cr: 28, top: 26, titleSize: 22, titleW: 'bold', titleColor: '#f5b942', bodyPx: 13, tiles: 'dashed', tileValW: 'bold', tileValSize: 20, tileBorder: '#39403a', capSize: 11, list: 'rulesDashed', listBorder: '#39403a', rowSep: '#39403a', qtyColor: '#f5b942', qtyFmt: 'times', btnPad: 12, charW: 8.2, btnPrefix: '[+] ' } },
  grille: { ...base, name: 'grille', themeName: 'Grille', home: 'sidebar',
    page: '#ffffff', panel: '#ffffff', panelBorder: '#000000', ink: '#000000', muted: '#555555', tint: '#f2f2f2',
    accent: '#e10600', accentHover: '#c20500', accentPressed: '#a00400', onAccent: '#ffffff',
    secondary: '#000000', secondaryHover: '#2b2b2b', secondaryPressed: '#444444', onSecondary: '#ffffff', secondaryEdge: null,
    fontHead: 'Liberation Sans', fontBody: 'Liberation Sans', wTitle: 'bold', secondaryBorder: false, radius: { card: 0, btn: 0, tile: 0 },
    layout: { kind: 'std', side: { fill: null, edge: '#000000', ew: 1 }, nav: { x: 18, w: 156, h: 32, pitch: 32, top: 26, pad: 0, fg: '#000000', weight: 'bold', activeFill: null, activeFg: '#e10600', activeW: 'bold', radius: 0 },
      cx: 218, cr: 28, top: 22, titleSize: 38, titleW: 'bold', tiles: 'grid', tileValW: 'bold', tileValSize: 26, subInk: true, tileValColors: ['#e10600'], tileRule: '#000000', tileRuleW: 4, tileBorder: '#000000', list: 'rules', listBorder: '#000000', rowSep: '#000000', rowH: 34, qtyW: 'bold', qtyFmt: 'bare', btnPad: 14 } },
  bento: { ...base, name: 'bento', themeName: 'Bento', home: 'sidebar',
    page: '#ecebe6', panel: '#ffffff', panelBorder: '#ffffff', ink: '#1b1c19', muted: '#62645c', tint: '#f3f2ee',
    accent: '#1f4d3a', accentHover: '#173b2c', accentPressed: '#102a20', onAccent: '#ffffff',
    secondary: '#ffffff', secondaryHover: '#f3f2ee', secondaryPressed: '#e6e5df', onSecondary: '#1b1c19', secondaryEdge: null,
    fontHead: 'Manrope', fontBody: 'Manrope', wTitle: 'extra-bold', secondaryBorder: false, radius: { card: 20, btn: 14, tile: 20 },
    layout: { kind: 'bento', side: { card: { x: 12, y: 12, w: 168, h: 436, radius: 20 } }, nav: { x: 22, w: 148, h: 34, pitch: 36, top: 26, pad: 12, fg: '#1b1c19', activeFill: '#1b1c19', activeFg: '#ffffff', activeW: 'bold', radius: 12 },
      titleSize: 25, titleW: 'extra-bold', tileValW: 'extra-bold', tileValSize: 26, list: 'rules', rowSep: '#ecebe6', qtyW: 'bold', btnPad: 18 } },
  guichet: { ...base, name: 'guichet', themeName: 'Guichet', home: 'sidebar',
    page: '#ffffff', panel: '#f4f6fb', panelBorder: '#d5d9e2', ink: '#161616', muted: '#4a4f5a', tint: '#e3e9f8',
    accent: '#1a3fa8', accentHover: '#15338a', accentPressed: '#102870', onAccent: '#ffffff',
    secondary: '#ffffff', secondaryHover: '#e3e9f8', secondaryPressed: '#c9d4f0', onSecondary: '#1a3fa8', secondaryEdge: '#1a3fa8',
    fontHead: 'Public Sans', fontBody: 'Public Sans', wTitle: 'bold', wButton: 'semi-bold', radius: { card: 0, btn: 0, tile: 0 },
    layout: { kind: 'std', side: { fill: '#f4f6fb' }, nav: { x: 0, w: 190, h: 36, pitch: 36, top: 22, pad: 22, fg: '#161616', activeFill: '#e3e9f8', activeFg: '#1a3fa8', activeW: 'bold', bar: 4, activePad: 18, radius: 0 },
      cx: 218, cr: 28, top: 24, titleSize: 25, titleW: 'bold', titleRule: '#d5d9e2', tiles: 'bar', tileFill: '#f4f6fb', tileBar: '#1a3fa8', tileValW: 'bold', tileValSize: 22, list: 'zebra', listBorder: '#d5d9e2', zebra: '#f4f6fb', rowH: 33, btnPad: 16 } },
  encre: { ...base, name: 'encre', themeName: 'Encre', home: 'sidebar',
    page: '#fdfdfb', panel: '#fdfdfb', panelBorder: '#deded8', ink: '#161614', muted: '#6a6a64', tint: '#f3f3ee',
    accent: '#161614', accentHover: '#3a3a36', accentPressed: '#000000', onAccent: '#ffffff',
    secondary: '#fdfdfb', secondaryHover: '#f3f3ee', secondaryPressed: '#deded8', onSecondary: '#161614', secondaryEdge: null, secondaryRule: true,
    fontHead: 'Instrument Serif', fontBody: 'IBM Plex Sans', wTitle: 'normal', wButton: 'medium', secondaryBorder: false, radius: { card: 0, btn: 2, tile: 0 },
    layout: { kind: 'std', side: { fill: null }, nav: { x: 20, w: 150, h: 32, pitch: 32, top: 28, pad: 0, fg: '#6a6a64', activeFg: '#161614', activeW: 'medium', dot: true, indent: 14, radius: 0 },
      cx: 202, cr: 32, top: 24, titleSize: 36, titleW: 'normal', tiles: 'plain', tileValW: 'light', tileValSize: 30, tileGap: 20, list: 'rules', listBorder: '#161614', rowSep: '#deded8', qtyColor: '#6a6a64', btnPad: 16, linkButton: true } },
};

// Semantic colors, faithful to each style: k.alert / k.warn / k.ok = { fore, back, bold?, underline? } for conditional formatting (overdue, low stock, paid...).
// `alert` = something to act on, `warn` = watch it, `ok` = fine. A style that has no color language (Encre) says it with weight and underline.
const SEMANTIC = {
  studio: { alert: { fore: '#b42318', back: '#fef3f2' }, warn: { fore: '#b54708', back: '#fffaeb' }, ok: { fore: '#027a48', back: '#ecfdf3' } },
  nocturne: { alert: { fore: '#ff7b7b', back: '#3a1a22' }, warn: { fore: '#fbbf24', back: '#34290f' }, ok: { fore: '#3ddbc3', back: '#11302c' } },
  brut: { alert: { fore: '#111111', back: '#ff6b9d', bold: true }, warn: { fore: '#111111', back: '#ffd23f', bold: true }, ok: { fore: '#111111', back: '#69db7c', bold: true } },
  papier: { alert: { fore: '#9a3412', back: '#f6dccb' }, warn: { fore: '#8a5a14', back: '#f3e3bd' }, ok: { fore: '#4d6b3a', back: '#e4ebd8' } },
  dragee: { alert: { fore: '#c2255c', back: '#ffe3ec' }, warn: { fore: '#a8650a', back: '#fff0cf' }, ok: { fore: '#2b8a57', back: '#dff3e6' } },
  console: { alert: { fore: '#f5b942', back: '#2a2210', bold: true }, warn: { fore: '#c9a64a', back: '#181b18' }, ok: { fore: '#8fd18a', back: '#101810' } },
  grille: { alert: { fore: '#ffffff', back: '#e10600', bold: true }, warn: { fore: '#000000', back: '#f2f2f2', bold: true }, ok: { fore: '#0a7a2f', back: '#ffffff' } },
  bento: { alert: { fore: '#a4262c', back: '#fbe9e7' }, warn: { fore: '#8a6100', back: '#fbf1d3' }, ok: { fore: '#1f4d3a', back: '#e1efe7' } },
  guichet: { alert: { fore: '#b3261e', back: '#fde7e7' }, warn: { fore: '#8a5300', back: '#fff1d6' }, ok: { fore: '#1a6b3a', back: '#e3f3e8' } },
  encre: { alert: { fore: '#161614', back: '#fdfdfb', bold: true, underline: true }, warn: { fore: '#161614', back: '#f3f3ee', underline: true }, ok: { fore: '#6a6a64', back: '#fdfdfb' } },
};
for (const [id, v] of Object.entries(SEMANTIC)) Object.assign(STYLES[id], v);
// the width of the title of the dashboard home per character, in em (a wide face needs more room); default 0.58
Object.assign(STYLES.brut.layout, { titleFactor: 0.8 });
Object.assign(STYLES.encre.layout, { titleFactor: 0.45 });
Object.assign(STYLES.console.layout, { titleFactor: 0.62, qtyScale: 1.3 });

// --- The dashboard home ---------------------------------------------------------------------------------------------------------------------------
const SC = 1.35;                                   // the mock-up is 680 px wide; the form is drawn 1.35 times larger
const cmOf = (px) => +(px * SC / 37.795).toFixed(3);   // mock-up pixels to cm
const twOf = (px) => Math.round(px * SC * 15);         // mock-up pixels to twips
const fitPx = (str, w, size, f = 0.58, min = 8) => Math.max(min, Math.min(size, Math.floor(w / (Math.max(1, [...str].length) * f))));   // the largest font size (px) at which `str` fits in `w` px, never above `size`
const ptOf = (px) => Math.max(6, Math.round(px * SC * 0.75));   // a mock-up font size in px to points

/** The theme-bound version of a style: its fonts become the theme fonts ((Headings), (Body)) and its main colors the theme slots (page lt1, panel lt2, ink dk1, muted dk2, accent accent1...),
 *  so applying another theme (Themes on the Form Design tab) changes the fonts and the palette of the home. Colors that are no role of the style (rules, tints of a row) stay fixed. */
function themedStyle(S) {
  const ref = {};
  for (const [hex, slot] of [[S.panelBorder, 'theme:lt2@-10'], [S.tint, 'theme:accent1@+90'], [S.accentPressed, 'theme:accent1@-25'], [S.accentHover, 'theme:accent1@-10'], [S.onSecondary, 'theme:dk1'], [S.secondary, 'theme:lt1'], [S.onAccent, 'theme:lt1'],
    [S.accent, 'theme:accent1'], [S.muted, 'theme:dk2'], [S.ink, 'theme:dk1'], [S.panel, 'theme:lt2'], [S.page, 'theme:lt1']]) if (hex) ref[hex] = slot;   // later wins: page, panel and ink beat the rest
  const walk = (v, key) => typeof v === 'string' ? (key === 'fontHead' ? '(Headings)' : key === 'fontBody' || (key === 'btnFont' && v === S.fontBody) ? '(Body)' : ref[v] ?? v)
    : Array.isArray(v) ? v.map((x) => walk(x, key)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k2, x]) => [k2, walk(x, k2)])) : v;
  return walk(S);
}

/** A wine-cellar style home: sidebar, three KPI tiles, a list, two buttons (the owner's mock-up). Returns an ARRAY of form.create ops (the list's companion form `<name>List`, then the home): spread it, `...k.dashboardHome(c)`.
 *  c = {
 *    name, description (required: the form's description), appTitle, props (optional: more form properties, they override the defaults),
 *    sub        an EXPRESSION under the title, e.g. '="Twelve months · " & DSum("Orders","Kpi") & " orders"',
 *    nav        [[caption, onClick]]  the sidebar items; the first one is the current page, the others carry their onClick (a macro-action JSON, e.g. run(act('OpenForm', {...}))),
 *    kpis       [[caption, expression]] x 3,
 *    list       { source, name, qty, unit, qtyWidth, rows, orderBy, caption }: source = a query name (a string) or { kind: 'table' | 'query', name }; name and qty = the fields of the source; unit = text after the quantity
 *               (shown by every style; without it Console shows ×n and Grille n); qtyFormat = a Format() pattern applied to the quantity (e.g. '#,##0.00'), default none; qtyWidth in mock-up px (default 60); rows = rows shown (default 3; giving it also turns the vertical scroll bar on, for a source with more
 *               records); orderBy = 'Field' or 'Field DESC' (the form's OrderBy, applied on load); caption = a heading above the list,
 *    buttons    [[caption, onClick]] x 2 (the first is the primary one),
 *    close      [caption, onClick] (optional: a Close button bottom right),
 *    themed     true: fonts and main colors follow the theme (see themedStyle), so Themes changes the look; default false: the fixed colors and fonts of the style }.
 *  Sizes are the mock-up's pixels (window 680 x 460) drawn 1.35 times larger. */
export function dashboardHome(k, c) {
  const S = c.themed ? themedStyle(k.S) : k.S, L = S.layout, W0 = 680, H0 = 460, B = L.bodyPx ?? 14;   // B: the body font size of the mock-up, in px
  const tx = (s) => S.caseText(s);
  const out = [];
  // k.ctl takes cm (converted to twips); the mock-up pixels are scaled to cm here
  const C = (kind, name, x, y, w, h, props = {}, children) => k.ctl(kind, name, cmOf(x), cmOf(y), cmOf(w), cmOf(h), props, children);
  const font = (face, size, weight, color, extra = {}) => ({ FontName: face, FontSize: ptOf(size), ...(weight && weight !== 'normal' ? { FontWeight: weight } : {}), ForeColor: color, ...extra });
  const flat = { BorderStyle: 'transparent', BackStyle: 'transparent' };
  const rect = (name, x, y, w, h, fill, o = {}) => C('rectangle', name, x, y, w, h, { BackColor: fill ?? S.page, BackStyle: fill ? 'normal' : 'transparent',
    ...(o.border ? { BorderStyle: o.dashed ? 'dashed' : 'solid', BorderColor: o.border, BorderWidth: o.bw ?? 1 } : { BorderStyle: 'transparent' }), ...(o.radius ? { CornerRadius: twOf(o.radius) } : {}) });
  // A rule is a thin filled rectangle (a line control is unreliable when it is as thin as that); a dashed one is a label's bottom/right gridline.
  const rule = (name, x, y, w, color, bw = 1, dashed = false) => dashed
    ? C('label', name, x, y, w, bw, { Caption: '', ...flat, GridlineStyleBottom: 'dashed', GridlineWidthBottom: bw, GridlineColor: color })
    : rect(name, x, y, w, bw, color);
  const vrule = (name, x, y, h, color, bw = 1, dashed = false) => dashed
    ? C('label', name, x, y, bw, h, { Caption: '', ...flat, GridlineStyleRight: 'dashed', GridlineWidthRight: bw, GridlineColor: color })
    : rect(name, x, y, bw, h, color);
  /** A hard offset shadow: a rectangle behind, 4 px right and down. */
  const shadow = (name, x, y, w, h, color = S.ink) => rect(name, x + S.shadow, y + S.shadow, w, h, color);
  /** A text label; lineH: the height reserved for the line. */
  const lab = (name, x, y, w, h, caption, props = {}) => C('label', name, x, y, w, h, { Caption: caption, ...flat, ...props });
  const val = (name, x, y, w, h, src, props = {}) => C('textBox', name, x, y, w, h, { ControlSource: src, ...flat, Locked: true, TabStop: false, ...props });
  const btnProps = (primary, o = {}) => ({ FontName: L.btnFont ?? S.fontBody, FontSize: ptOf(B), FontWeight: S.wButton, ForeColor: primary ? S.onAccent : S.onSecondary, BackColor: primary ? S.accent : S.secondary,
    HoverColor: primary ? S.accentHover : S.secondaryHover, PressedColor: primary ? S.accentPressed : S.secondaryPressed,
    ...(S.radius.btn ? { CornerRadius: S.radius.btn >= 99 ? 700 : twOf(S.radius.btn) } : { Shape: 'rectangle' }),
    ...(S.btnBorder ? { BorderStyle: 'solid', BorderColor: S.ink, BorderWidth: S.btnBorder } : !primary && S.secondaryEdge ? { BorderStyle: 'solid', BorderColor: S.secondaryEdge, BorderWidth: 1 } : { BorderStyle: 'transparent' }), ...o });

  // ---- sidebar ----
  const N = L.nav;
  const navItems = (x0, y0) => c.nav.map(([cap, onClick], i) => {
    const on = i === 0, y = y0 + i * N.pitch, active = on && (N.activeFill || N.activeFg !== N.fg || N.dot);
    const text = (N.prefix ? (on ? N.prefix : N.plain) : '') + tx(cap), pad = (on && N.activePad !== undefined ? N.activePad : N.pad) + (N.indent && !on ? N.indent : 0) + (N.bar && on ? 0 : 0) + (N.dot ? (on ? 14 : N.indent) : 0);
    const lineH = 14 * 1.3;
    const items = [];
    if (N.dot && on) items.push(rect('dotNav', x0 + N.x + 1, y + (N.h - 6) / 2, 6, 6, L.nav.activeFg, { radius: 3 }));
    items.push(lab(`navItem${i}`, x0 + N.x, y, N.w, N.h, text, { ...font(S.fontBody, B, on ? N.activeW : (N.weight ?? 'normal'), on ? N.activeFg : N.fg),
      ...(on && N.activeFill ? { BackStyle: 'normal', BackColor: N.activeFill } : {}), ...(N.radius && on ? { CornerRadius: N.radius >= 99 ? 700 : twOf(N.radius) } : {}),
      ...(N.bar && on ? { GridlineStyleLeft: 'solid', GridlineWidthLeft: N.bar, GridlineColor: N.activeFg } : {}),
      LeftMargin: twOf(N.dot ? (on ? 14 : N.indent) : pad), TopMargin: twOf((N.h - lineH) / 2 - 3), ...(onClick && !on ? { OnClick: onClick } : {}) }));
    return items;
  }).flat();

  // ---- the three KPI values, a text box each (a bound expression) ----
  const valueFace = S.fontNum ?? S.fontBody;
  // a caption that would not fit its tile (up to ~24 characters are expected) is set smaller instead of being clipped
  const tileCaption = (name, x, y, w, caption, o = {}) => { const str = o.upper ? caption.toUpperCase() : tx(caption);
    return lab(name, x, y, w, 16, str, font(o.face ?? S.fontBody, fitPx(str, w, o.size ?? L.capSize ?? 12, o.upper ? 0.7 : 0.6), o.weight ?? 'normal', o.color ?? S.muted)); };

  const SUBH = 44;   // the subtitle's box: two lines of the body font, so a long subtitle wraps instead of being clipped
  const listOps = [];
  if (L.kind === 'bento') return bento();
  return standard();

  /** The list is a continuous subform (a companion form `<name>List`): row height, separators, a colored right-aligned quantity and Dragée's rounded rows all come from its detail section. */
  function rowH() { return L.rowH ?? 37; }
  function srcRef(src) { return typeof src === 'string' ? { kind: 'query', name: src } : src; }
  function rowsOf() { return c.list.rows ?? 3; }
  /** The color the list sits on (the page, a card or a tile). */
  function underColor() { return L.list === 'card' || L.kind === 'card' || L.kind === 'bento' ? S.panel : S.page; }
  function listForm(w, rh = rowH()) {
    const L0 = c.list, sb = L0.rows !== undefined ? 16 : 0;   // sb: the vertical scroll bar's width, taken from the form so the quantity is not under it
    w -= sb;
    const gap = L.rowGap ?? 0, lineH = 14 * 1.3, ty = (rh - lineH) / 2 - 1, qw = Math.round((L0.qtyWidth ?? (L0.unit ? 60 + 7 * (L0.unit.length + 1) : 60)) * (L.qtyScale ?? 1));   // qtyScale: a monospace face is wider than the proportional ones the widths were sized for
    const q = L0.qtyFormat ? `Format([${L0.qty}], "${L0.qtyFormat}")` : `[${L0.qty}]`;
    const unit = L0.unit ? ` ${L0.unit.replace(/"/g, '""')}` : '';   // a unit is shown in every style (Console and Grille drop their ×n and bare n for it)
    const qtyExpr = unit ? `=${q} & "${unit}"` : L.qtyFmt === 'times' ? `="×" & ${q}` : `=${q}`;
    const inset = L.list === 'rows' ? 16 : L.list === 'card' || L.list === 'zebra' ? 14 : L.list === 'rulesDashed' ? 0 : 0;
    const ctl = [];
    if (L.list === 'rows') ctl.push(rect('boxRow', 0, 0, w, rh, L.rowFill, { radius: L.rowRadius }));
    ctl.push(C('textBox', 'txtRowName', inset, ty, w - qw - 2 * inset - 10, 22, { ControlSource: L0.name, ...flat, ...font(S.fontBody, B, 'normal', S.ink) }),
      C('textBox', 'txtRowQty', w - qw - inset, ty, qw, 22, { ControlSource: qtyExpr, ...flat, TextAlign: 'right',
        ...font(L.qtyAlt ? S.fontAlt : (L.qtyFont ?? S.fontBody), L.qtyAlt ? 13 : B, L.qtyW ?? (L.qtyBold ? 'bold' : 'normal'), L.qtyColor ?? S.ink) }));
    if (L.list !== 'rows' && L.list !== 'zebra') ctl.push(rule('linRowSep', 0, rh - 1, w, L.rowSep, L.rowW ?? 1, L.list === 'rulesDashed'));
    const det = { kind: 'detail', height: Math.round(cmOf(rh + gap) * 567), props: { BackColor: underColor(), ...(L.list === 'zebra' ? { AlternateBackColor: L.zebra } : {}) }, controls: ctl };
    return { op: 'form.create', name: `${c.name}List`, layout: 'doc', description: c.description, doc: k.formDoc(srcRef(L0.source), cmOf(w), [det],
      { DefaultView: 'continuous', NavigationButtons: false, AllowAdditions: false, AllowDeletions: false, AllowEdits: false, DividingLines: false, ScrollBars: L0.rows !== undefined ? 'vertical' : 'neither', RecordSelectors: false,
        ...(L0.orderBy ? { OrderBy: L0.orderBy, OrderByOnLoad: true } : {}) }) };
  }
  function listFrame(x, y, w) {
    const rows = rowsOf(), rh = rowH(), gap = L.rowGap ?? 0, parts = [], under = underColor();
    const sub = (sx, sy, sw, sh, o = {}) => C('subform', 'subBottles', sx, sy, sw, sh, { SourceObject: `${c.name}List`, ...(o.border ? { BorderStyle: o.dashed ? 'dashed' : 'solid', BorderColor: o.border, BorderWidth: o.bw ?? 1, ...(o.radius ? { CornerRadius: twOf(o.radius) } : {}) } : { BorderStyle: 'solid', BorderColor: under, BorderWidth: 1 }), BackStyle: 'normal', BackColor: under });
    let h = rows * (rh + gap) - gap;
    const bw = L.rowW ?? 1;
    if (L.list === 'card') { h = rows * rh + 2 * bw; if (S.shadow) parts.push(shadow('shdList', x, y, w, h)); parts.push(sub(x, y, w, h, { border: L.listBorder, bw, radius: S.radius.card })); }
    else if (L.list === 'zebra') { h += 2; parts.push(sub(x, y, w, h, { border: L.listBorder })); }
    else { if (L.list !== 'rows') parts.push(rule('linListTop', x, y, w, L.listBorder, 1, L.list === 'rulesDashed')); parts.push(sub(x, y + (L.list === 'rows' ? 0 : 1), w, h)); }
    listOps.push(listForm(w - (L.list === 'card' ? 2 * bw : L.list === 'zebra' ? 2 : 0)));
    return { parts, h };
  }

  function buttons(x, y, h = 38) {
    const parts = []; let bx = x;
    const wOf = (cap) => Math.round(cap.length * (L.charW ?? 6.9) + 2 * L.btnPad);
    c.buttons.forEach(([cap, onClick], i) => {
      const text = (i === 0 && L.btnPrefix ? L.btnPrefix + tx(cap).replace(/^\+ /, '') : tx(cap)), w = wOf(text), primary = i === 0;
      if (L.linkButton && !primary) {
        parts.push(lab(`btnLink${i}`, bx + 4, y + 9, Math.round(text.length * (L.charW ?? 6.9)) + 6, 22, text, { ...font(S.fontBody, B, S.wButton, S.ink), OnClick: onClick, GridlineStyleBottom: 'solid', GridlineWidthBottom: 1, GridlineColor: S.ink }));
      } else {
        if (S.shadow) parts.push(shadow(`shdBtn${i}`, bx, y, w, h, primary ? S.shadowAccent : S.ink));
        parts.push(C('commandButton', `btnHome${i}`, bx, y, w, h, { Caption: text, ...btnProps(primary), OnClick: onClick }));
      }
      bx += w + (S.shadow ? 18 : L.linkButton ? 26 : 12);
    });
    return parts;
  }

  function standard() {
    // sidebar and page
    if (L.side.fill) out.push(rect('pnlSide', 0, 0, 190, H0, L.side.fill));
    if (L.kind === 'card') out.push(rect('pnlCard', L.card.x, L.card.y, W0 - L.card.x - L.card.r, H0 - L.card.y - L.card.b, S.panel, { radius: L.card.radius }));
    if (L.side.edge) out.push(vrule('linSideEdge', 190 - L.side.ew, 0, H0, L.side.edge, L.side.ew, L.side.dashed));
    out.push(...navItems(0, N.top));
    const cx = L.cx, cw = W0 - cx - L.cr;
    let y = L.top;
    // title and subtitle
    const tsz = L.titleSize, tH = Math.round(tsz * 1.3);
    out.push(lab('lblHomeTitle', cx, y, cw, tH, S.caseTitle(c.appTitle), font(S.fontHead, fitPx(S.caseTitle(c.appTitle), cw, tsz, L.titleFactor ?? 0.58, 14), L.titleW, L.titleColor ?? S.ink)));
    y += tH + 2;
    out.push(val('txtHomeSub', cx, y, cw, SUBH, c.sub, font(S.fontBody, B, 'normal', S.muted, { ...(L.subW ? { FontWeight: L.subW } : {}), ...(L.subItalic ? { FontItalic: true } : {}), ...(L.subW || L.subInk ? { ForeColor: S.ink } : {}) })));
    y += SUBH + 4;
    if (L.titleRule) { y += 4; out.push(rule('linTitle', cx, y, cw, L.titleRule)); y += 14; } else y += 14;
    // KPI tiles
    const n = 3, gap = L.tileGap ?? 12, tw = (cw - (n - 1) * gap) / n;
    const kind = L.tiles, th = { card: 74, aplat: 66, rule: 64, bar: 60, dashed: 66, grid: 64, plain: 60, pastel: 62 }[kind];
    c.kpis.forEach(([cap, expr], i) => {
      const x = cx + i * (tw + gap), vc = (L.tileValColors?.[i]) ?? L.tileValColor ?? S.ink;
      const value = (vy, props = {}) => val(`txtKpi${i}`, x + 12, vy, tw - 20, Math.round(L.tileValSize * 1.3), expr, font(valueFace, L.tileValSize, L.tileValW, vc, props));
      if (kind === 'card' || kind === 'dashed' || kind === 'aplat' || kind === 'pastel') {
        if (kind === 'aplat') out.push(shadow(`shdKpi${i}`, x, y, tw, th));
        out.push(rect(`pnlKpi${i}`, x, y, tw, th, kind === 'aplat' ? L.tileColors[i] : kind === 'pastel' ? L.tileColors[i] : kind === 'dashed' ? null : S.panel,
          { border: kind === 'pastel' ? null : L.tileBorder, bw: L.tileWidth ?? 1, dashed: kind === 'dashed', radius: kind === 'pastel' ? L.tileRadius : S.radius.tile }));
        out.push(tileCaption(`lblKpi${i}`, x + 12, y + 9, tw - 20, cap, { color: kind === 'aplat' || kind === 'pastel' ? S.ink : S.muted }), value(y + 28));
      } else if (kind === 'rule') {
        out.push(rule(`linKpi${i}`, x, y, tw, L.tileRule, 2), tileCaption(`lblKpi${i}`, x, y + 10, tw, cap, { upper: true, face: S.fontAlt, size: 10, weight: 'medium' }),
          val(`txtKpi${i}`, x, y + 28, tw, Math.round(L.tileValSize * 1.3), expr, font(valueFace, L.tileValSize, L.tileValW, vc)));
      } else if (kind === 'bar') {
        out.push(rect(`pnlKpi${i}`, x, y, tw, th, L.tileFill), rect(`barKpi${i}`, x, y + th - 3, tw, 3, L.tileBar), tileCaption(`lblKpi${i}`, x + 12, y + 8, tw - 20, cap, { color: S.muted }), value(y + 26));
      } else if (kind === 'grid') {
        const x2 = cx + i * (cw / n) + (i ? 10 : 0), w2 = cw / n - (i ? 10 : 10);
        if (i === 0) out.push(rule('linKpiTop', cx, y, cw, L.tileRule, L.tileRuleW));
        if (i) out.push(vrule(`vlnKpi${i}`, cx + i * (cw / n), y + 4, th - 6, L.tileBorder, 1));
        out.push(tileCaption(`lblKpi${i}`, x2, y + 12, w2, cap, { color: S.ink }), val(`txtKpi${i}`, x2, y + 28, w2, Math.round(L.tileValSize * 1.3), expr, font(valueFace, L.tileValSize, L.tileValW, vc)));
      } else if (kind === 'plain') {
        out.push(val(`txtKpi${i}`, x, y, tw, Math.round(L.tileValSize * 1.3), expr, font(valueFace, L.tileValSize, L.tileValW, vc)), tileCaption(`lblKpi${i}`, x, y + 38, tw, cap));
      }
    });
    y += th + 18;
    // list
    if (c.list.caption) { out.push(lab('lblListCaption', cx, y, cw, 18, S.caseText(c.list.caption), font(S.fontBody, L.capSize ?? 12, 'bold', S.muted))); y += 22; }
    const lf = listFrame(cx, y, cw); out.push(...lf.parts); y += lf.h + 18;
    out.push(...buttons(cx, y));
    if (c.close) out.push(...closeButton(W0 - 28 - 70, H0 - 52));
    return finish();
  }

  function closeButton(x, y) { return [C('commandButton', 'btnQuit', x, y, 70, 32, { Caption: tx(c.close[0]), ...btnProps(false, { FontSize: ptOf(12) }), OnClick: c.close[1] })]; }

  function bento() {
    const sd = L.side.card, x0 = 190 + 12, gapB = 10, cwB = W0 - x0 - 12, colW = (cwB - 2 * gapB) / 3;
    out.push(rect('pnlSide', sd.x, sd.y, sd.w, sd.h, S.panel, { radius: sd.radius }));
    out.push(...navItems(0, N.top));
    const tile = (name, x, y, w, h, fill = S.panel) => rect(name, x, y, w, h, fill, { radius: 20 });
    const y1 = 12, h1 = 96, y2 = y1 + h1 + gapB, h2 = 80;
    out.push(tile('pnlTitle', x0, y1, colW * 2 + gapB, h1), lab('lblHomeTitle', x0 + 18, y1 + 12, colW * 2 - 20, 34, S.caseTitle(c.appTitle), font(S.fontHead, fitPx(S.caseTitle(c.appTitle), colW * 2 - 20, 25, 0.6, 14), 'extra-bold', S.ink)),
      val('txtHomeSub', x0 + 18, y1 + 46, colW * 2 - 20, SUBH, c.sub, font(S.fontBody, 14, 'normal', S.muted)));
    const kp = (i, x, y, w, h, fill, fg, cg) => [tile(`pnlKpi${i}`, x, y, w, h, fill), tileCaption(`lblKpi${i}`, x + 16, y + 12, w - 24, c.kpis[i][0], { color: cg }),
      val(`txtKpi${i}`, x + 16, y + 30, w - 24, 34, c.kpis[i][1], font(S.fontBody, 26, 'extra-bold', fg))];
    out.push(...kp(0, x0 + 2 * (colW + gapB), y1, colW, h1, S.accent, S.onAccent, S.onAccent));
    out.push(...kp(1, x0, y2, colW * 2 + gapB, h2, S.panel, S.ink, S.muted), ...kp(2, x0 + 2 * (colW + gapB), y2, colW, h2, S.panel, S.ink, S.muted));
    const rh = 40, rows = rowsOf(), capH = c.list.caption ? 22 : 0, y3 = y2 + h2 + gapB, h3 = rows * rh + 36 + capH;   // content centered: the same margin above the caption as below the rows
    out.push(tile('pnlList', x0, y3, cwB, h3));
    const ly = y3 + (h3 - rows * rh - capH) / 2 + capH, lw = cwB - 36;
    if (capH) out.push(lab('lblListCaption', x0 + 18, ly - capH, lw, 18, S.caseText(c.list.caption), font(S.fontBody, L.capSize ?? 12, 'bold', S.muted)));
    listOps.push(listForm(lw, rh));
    out.push(C('subform', 'subBottles', x0 + 18, ly, lw, rows * rh, { SourceObject: `${c.name}List`, BorderStyle: 'transparent', BackStyle: 'transparent' }));
    const y4 = y3 + h3 + gapB; let bx = x0 + 2;
    c.buttons.forEach(([cap, onClick], i) => { const w = Math.round(cap.length * (L.charW ?? 6.9) + 2 * L.btnPad); out.push(C('commandButton', `btnHome${i}`, bx, y4, w, 40, { Caption: cap, ...btnProps(i === 0), OnClick: onClick })); bx += w + 10; });
    if (c.close) out.push(...closeButton(W0 - 12 - 76, y4 + 4));
    return finish();
  }

  function finish() {
    return [...listOps, { op: 'form.create', name: c.name, layout: 'doc', description: c.description,
      doc: k.formDoc(null, cmOf(W0), [{ kind: 'detail', height: cm1(H0), props: { BackColor: S.page }, controls: out }],
        { NavigationButtons: false, AllowAdditions: false, AllowDeletions: false, Caption: c.appTitle, ...(c.props ?? {}) }) }];
  }
  function cm1(px) { return Math.round(cmOf(px) * 567); }
}
