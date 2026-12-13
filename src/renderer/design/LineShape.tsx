// A Line control, drawn the same in Form view, form Design view and report Design view. Access: a box whose line runs from its
// top-left to its bottom-right corner ("\"), bottom-left to top-right with Line Slant ("/"); horizontal when Height is 0, vertical
// when Width is 0. A zero-size box is a CSS border (an SVG of height 0 draws nothing); a diagonal is an SVG filling the box.
import type { CSSProperties } from 'react';
import type { ControlDef } from '../../shared/design/model';

/** The printed patterns (report render.ts): dashes 4 widths long with 2 gaps, dots one width with one gap. */
const dashOf = (kind: string, w: number): string | undefined => (kind === 'dashed' ? `${4 * w} ${2 * w}` : kind === 'dotted' ? `${w} ${w}` : undefined);

export function LineShape({ c, stroke, width, kind, slant, className, style, testId }: {
  c: ControlDef; stroke: string; width: number; kind: string; slant: boolean; className: string; style?: CSSProperties; testId?: string;
}) {
  const w = Math.max(1, width);
  if (c.height === 0 || c.width === 0) {
    const edge = `${w}px ${kind === 'dashed' || kind === 'dotted' ? kind : 'solid'} ${stroke}`;
    return <div className={className} style={{ ...style, ...(c.height === 0 ? { borderTop: edge } : { borderLeft: edge }) }} aria-hidden data-testid={testId} />;
  }
  const [y1, y2] = slant ? [1, 0] : [0, 1];
  return (
    <svg className={className} style={{ width: '100%', height: '100%', ...style }} viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden data-testid={testId}>
      <line x1={0} y1={y1} x2={1} y2={y2} stroke={stroke} strokeWidth={w} strokeDasharray={dashOf(kind, w)} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
// ponytail: a zero-size line keeps the browser's CSS dashed / dotted pattern (its dash lengths are not the printed 4w/2w); only diagonals match print exactly.
