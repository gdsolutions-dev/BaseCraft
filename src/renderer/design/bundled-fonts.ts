// The variable bundled fonts (fonts.ts VARIABLE_FONTS) under their « BC … » names, declared once for every form and designer: a form names
// such a font as typed (« Geist »), and the file is only fetched when a control draws with it.
import { VARIABLE_FONTS, fontFaceCss } from '../../shared/fonts';

export function declareVariableFonts(): void {
  if (typeof document === 'undefined') return;
  const el = document.createElement('style');
  el.textContent = fontFaceCss(Object.keys(VARIABLE_FONTS).flatMap((family) => [false, true].map((italic) => ({ family, bold: false, italic }))), 'fonts/');
  document.head.append(el);
}
