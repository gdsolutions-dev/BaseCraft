import { describe, expect, it } from 'vitest';
import { EMBEDDED_FONTS, FONT_FILES, FONT_WEIGHTS, VARIABLE_FONTS, fontWeightName, fontWeightOf, isBoldWeight, isEmbeddedFont, clearLocalFaces, cssFamily, fontFaceCss, fontFile, genericOf, hasLocalFont, isFontName, isThemeFontRef, localMetrics, registerLocalFace, reportFontFamily, resolveFont, resolveThemeFont } from './fonts';
import { BUILTIN_THEMES, DEFAULT_THEME } from './design/theme';
import { PROPERTY_CATALOG } from './design/properties';

describe('theme fonts', () => {
  const t = BUILTIN_THEMES[1]!;
  it('references', () => {
    expect(isThemeFontRef('(Body)')).toBe(true);
    expect(isThemeFontRef('(Headings)')).toBe(true);
    expect(isThemeFontRef('(body)')).toBe(false);
    expect(resolveThemeFont('(Headings)', t)).toBe(t.fonts.major);
    expect(resolveThemeFont('(Body)', t)).toBe(t.fonts.minor);
    expect(resolveThemeFont('Carlito', t)).toBe('Carlito');
    expect(PROPERTY_CATALOG.find((p) => p.name === 'FontName')!.default).toBe('(Body)');
  });
  it('resolveFont maps references through the default theme when none is given', () => {
    expect(resolveFont('(Body)')).toEqual({ family: DEFAULT_THEME.fonts.minor, portable: true });
    expect(resolveFont('(Headings)', BUILTIN_THEMES[3]!)).toEqual({ family: BUILTIN_THEMES[3]!.fonts.major, portable: true });
  });
});

describe('embedded font files (A5)', () => {
  it('every embedded family has its four files', () => {
    expect(Object.keys(FONT_FILES).sort()).toEqual(EMBEDDED_FONTS.map((f) => f.family).filter((f) => !VARIABLE_FONTS[f]).sort());
    expect(FONT_FILES['Liberation Sans']).toEqual({ regular: 'LiberationSans-Regular.ttf', bold: 'LiberationSans-Bold.ttf',
      italic: 'LiberationSans-Italic.ttf', boldItalic: 'LiberationSans-BoldItalic.ttf' });
  });

  it('cssFamily prefixes the family', () => expect(cssFamily('Carlito')).toBe('BC Carlito'));

  it('fontFile picks the style', () => {
    expect(fontFile('Caladea', false, true)).toBe('Caladea-Italic.ttf');
    expect(fontFile('Liberation Mono', true, true)).toBe('LiberationMono-BoldItalic.ttf');
  });

  it('fontFile follows the Office aliases and ignores case', () => {
    expect(fontFile('Calibri', true, false)).toBe('Carlito-Bold.ttf');
    expect(fontFile('Times New Roman', false, false)).toBe('LiberationSerif-Regular.ttf');
    expect(fontFile('courier new', false, false)).toBe('LiberationMono-Regular.ttf');
    expect(fontFile('arial', false, true)).toBe('LiberationSans-Italic.ttf');
    expect(fontFile('carlito', false, false)).toBe('Carlito-Regular.ttf');
  });

  it('fontFaceCss declares an aliased face under its embedded family', () => {
    const css = fontFaceCss([{ family: 'Cambria', bold: false, italic: false }], 'f/');
    expect(css).toContain('font-family:"BC Caladea"');
    expect(css).toContain('url("f/Caladea-Regular.ttf")');
  });

  it('fontFile falls back to Liberation Sans', () => {
    expect(fontFile('Comic Sans MS', false, false)).toBe('LiberationSans-Regular.ttf');
    expect(fontFile('constructor', true, false)).toBe('LiberationSans-Bold.ttf');
  });

  it('fontFaceCss declares only the requested faces', () => {
    const css = fontFaceCss([{ family: 'Carlito', bold: true, italic: false }], 'fonts/');
    expect(css).toContain('font-family:"BC Carlito"');
    expect(css).toContain('url("fonts/Carlito-Bold.ttf")');
    expect(css).toContain('font-weight:700');
    expect(css).not.toContain('Carlito-Regular');
  });

  it('fontFaceCss declares a face once, with its style', () => {
    const face = { family: 'Inter', bold: false, italic: true };
    const css = fontFaceCss([face, face], 'x/');
    expect(css.match(/@font-face/g)).toHaveLength(1);
    expect(css).toContain('font-style:italic');
    expect(css).toContain('font-weight:400');
  });

  it('fontFaceCss maps a non-embedded family to Liberation Sans', () => {
    const css = fontFaceCss([{ family: 'Comic Sans MS', bold: false, italic: false }], 'fonts/');
    expect(css).toContain('font-family:"BC Liberation Sans"');
    expect(css).toContain('url("fonts/LiberationSans-Regular.ttf")');
    expect(css).not.toContain('Comic');
  });

  it('fontFaceCss quotes and escapes the base URL (spaces, parentheses, quotes)', () => {
    const css = fontFaceCss([{ family: 'Carlito', bold: false, italic: false }], 'file:///C:/Mes polices (2)/');
    expect(css).toContain('src:url("file:///C:/Mes polices (2)/Carlito-Regular.ttf") format("truetype")');
    const hostile = fontFaceCss([{ family: 'Carlito', bold: false, italic: false }], 'a") ;}*{color:red} x("\\\n/');
    expect(hostile).toContain('src:url("a\\22 ) ;}*{color:red} x(\\22 \\5c \\a /Carlito-Regular.ttf")');
    expect(hostile.match(/@font-face/g)).toHaveLength(1);
  });
});

describe('installed fonts (batch 25)', () => {
  const m = { upm: 1000, ascender: 900, descender: -250, lineGap: 0, underlinePos: -100, underlineThickness: 50, runs: [[65, [500, 700]]] } as never;
  it('a font the computer lacks stands for the bundled family of its generic kind', () => {
    expect(fontFile('Georgia', false, false)).toBe('LiberationSerif-Regular.ttf');
    expect(fontFile('Consolas', true, false)).toBe('LiberationMono-Bold.ttf');
    expect(fontFile('Noto Sans Mono', false, false)).toBe('LiberationMono-Regular.ttf');
    expect(fontFile('Segoe UI', false, true)).toBe('LiberationSans-Italic.ttf');
    expect(genericOf('Comic Sans MS')).toBe('sans-serif');
    expect(genericOf('Garamond')).toBe('serif');
  });
  it('an installed font reports its metrics and draws as itself, then as its bundled stand-in', () => {
    expect(reportFontFamily('Segoe UI')).toBe('"BC Liberation Sans"');
    registerLocalFace('Segoe UI', 'regular', m);
    try {
      expect(hasLocalFont('segoe ui')).toBe(true);
      expect(localMetrics('Segoe UI', true, false)).toBe(m); // no bold face: the regular one measures
      expect(reportFontFamily('Segoe UI')).toBe('"Segoe UI","BC Liberation Sans"');
    } finally { clearLocalFaces(); }
    expect(hasLocalFont('Segoe UI')).toBe(false);
  });
  it('an embedded font or an Office alias never uses an installed face', () => {
    registerLocalFace('Arial', 'regular', m); registerLocalFace('Carlito', 'regular', m);
    expect(hasLocalFont('Arial')).toBe(false);
    expect(localMetrics('Carlito', false, false)).toBeUndefined();
    expect(reportFontFamily('Arial')).toBe('"BC Liberation Sans"');
  });
});

describe('isFontName', () => {
  it('accepts real family names and refuses what could break a CSS family or a stored value', () => {
    for (const ok of ['Segoe UI', 'Source Sans 3', 'MS Gothic (日本語)', "Bahnschrift SemiLight"]) expect(isFontName(ok)).toBe(true);
    for (const bad of ['', '  ', 'a"b', 'a\b', 'a;b', 'a<b', 'a{b', 'ab', 'x'.repeat(256), 3, null]) expect(isFontName(bad)).toBe(false);
  });
});

describe('variable bundled fonts', () => {
  const NEW = ['Geist', 'JetBrains Mono', 'Space Grotesk', 'Archivo Black', 'Source Serif 4', 'Nunito', 'Manrope', 'Public Sans', 'IBM Plex Sans', 'Instrument Serif'];
  it('are bundled and portable', () => {
    for (const f of NEW) { expect(isEmbeddedFont(f)).toBe(true); expect(resolveFont(f).portable).toBe(true); expect(resolveFont(f.toLowerCase()).family).toBe(f); }
    expect(genericOf('JetBrains Mono')).toBe('monospace');
  });
  it('one @font-face covers every weight, and the italic file declares italic', () => {
    expect(fontFaceCss([{ family: 'Geist', bold: true, italic: false }, { family: 'Geist', bold: false, italic: false }], 'fonts/'))
      .toBe('@font-face{font-family:"BC Geist";src:url("fonts/Geist.ttf") format("truetype");font-weight:100 900;font-style:normal}');
    expect(fontFaceCss([{ family: 'Source Serif 4', bold: false, italic: true }], 'f/')).toContain('url("f/SourceSerif4-Italic.ttf") format("truetype");font-weight:100 900;font-style:italic');
    expect(fontFaceCss([{ family: 'Nunito', bold: false, italic: true }], 'f/')).toContain('url("f/Nunito.ttf")');   // no italic file: the browser slants it
  });
  it('are measured at the next measured weight up from the one drawn', () => {
    expect(fontFile('Geist', false, false, 800)).toBe('Geist-800.ttf');
    expect(fontFile('Geist', false, false, 900)).toBe('Geist-900.ttf');
    expect(fontFile('Geist', false, false, 500)).toBe('Geist-500.ttf');
    expect(fontFile('Geist', false, false, 100)).toBe('Geist-300.ttf');
    expect(fontFile('Archivo Black', false, false, 800)).toBe('ArchivoBlack-Regular-700.ttf');
    expect(fontFile('Archivo Black', false, false)).toBe('ArchivoBlack-Regular-400.ttf');
  });
  it('are measured with their 400 and 700 instances', () => {
    expect(fontFile('Geist', false, false)).toBe('Geist-400.ttf');
    expect(fontFile('Geist', true, true)).toBe('Geist-Italic-700.ttf');
    expect(fontFile('Nunito', true, true)).toBe('Nunito-700.ttf');
  });
});

describe('font weights', () => {
  it('names are read whatever their case, spaces or hyphens', () => {
    for (const n of ['Bold', 'BOLD', ' bold ']) expect(fontWeightOf(n)).toBe(700);
    for (const n of ['semibold', 'Semi-Bold', 'semi bold', 'SEMI_BOLD']) expect(fontWeightOf(n)).toBe(600);
    for (const n of ['extra bold', 'ExtraBold', 'extra-bold']) expect(fontWeightOf(n)).toBe(800);
    expect(fontWeightOf('Heavy')).toBe(900);
  });
  it('nine names, 100 to 900', () => {
    expect(FONT_WEIGHTS.map(fontWeightOf)).toEqual([100, 200, 300, 400, 500, 600, 700, 800, 900]);
    expect(FONT_WEIGHTS.map((n) => fontWeightName(fontWeightOf(n)))).toEqual([...FONT_WEIGHTS]);
  });
  it('reads what older bases hold: normal, bold, numbers', () => {
    expect([fontWeightOf('normal'), fontWeightOf('bold'), fontWeightOf(300), fontWeightOf('800'), fontWeightOf(undefined), fontWeightOf('x'), fontWeightOf(1000), fontWeightOf(349)]).toEqual([400, 700, 300, 800, 400, 400, 900, 300]);
    expect([isBoldWeight('semi-bold'), isBoldWeight('medium'), isBoldWeight('bold'), isBoldWeight('normal')]).toEqual([true, false, true, false]);
  });
});
