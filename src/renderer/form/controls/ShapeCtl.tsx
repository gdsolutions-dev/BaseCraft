// Trait et rectangle (un saut de page ne dessine rien) : rectangle en bordure CSS, trait en SVG, du coin haut droit au coin bas
// gauche quand Trait oblique (LineSlant) est vrai.
import { colorCss } from '../../../shared/design/colors';
import { useDocTheme } from '../../design/doc-theme';
import { LineShape } from '../../design/LineShape';
import { prop } from '../run-model';
import { tipOf, type CtlProps } from './run-ctx';

export function ShapeCtl({ c, style }: CtlProps) {
  const tc = useDocTheme();
  if (c.kind === 'pageBreak') return null;
  if (c.kind === 'rectangle') return <div className="frun-shape" style={style} data-testid={`form-ctl-${c.name}`} {...tipOf(c)} />;
  const b = String(prop(c, 'BorderStyle'));
  return <LineShape c={c} className="frun-line" style={style} testId={`form-ctl-${c.name}`} kind={b} slant={prop(c, 'LineSlant') === true}
    stroke={b === 'transparent' ? 'transparent' : colorCss(prop(c, 'BorderColor'), 'theme:text', tc)} width={Number(prop(c, 'BorderWidth')) || 0} />;
}
