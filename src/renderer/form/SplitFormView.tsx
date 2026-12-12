// Split Form (Default View = Split Form): the form and a datasheet of the same records in one window, the record bar under both.
// Orientation says where the datasheet is; Split Form Size is the form part's height (or width) in twips, 0 giving it half; the splitter
// bar (Split Form Splitter Bar) moves it. Both parts follow the same current record: they are the same form's records.
import { useRef, useState, type ReactNode } from 'react';
import type { DesignDoc } from '../../shared/design/model';
import { effectiveProp } from '../../shared/design/properties';
import { twipsToPx } from '../designer/units';

export function SplitFormView({ doc, form, sheet, bar }: { doc: DesignDoc; form: ReactNode; sheet: ReactNode; bar: ReactNode }) {
  const orientation = String(effectiveProp(doc.props, 'SplitFormOrientation', 'form'));
  const row = orientation === 'datasheetLeft' || orientation === 'datasheetRight';
  const sheetFirst = orientation === 'datasheetTop' || orientation === 'datasheetLeft';
  const twips = Number(effectiveProp(doc.props, 'SplitFormSize', 'form')) || 0;
  const splitter = effectiveProp(doc.props, 'SplitFormSplitterBar', 'form') !== false;
  const [dragged, setDragged] = useState<number | null>(null);   // the form part's size in px after a drag
  const box = useRef<HTMLDivElement>(null);
  const size = dragged ?? (twips > 0 ? twipsToPx(twips) : null);
  const move = (e: React.PointerEvent) => {
    if (e.buttons !== 1 || !box.current) return;
    const r = box.current.getBoundingClientRect();
    const total = row ? r.width : r.height;
    const at = row ? e.clientX - r.left : e.clientY - r.top;
    const px = sheetFirst ? total - at : at;
    setDragged(Math.max(24, Math.min(total - 24, Math.round(px))));
  };
  const formPart = <div className="frun-split-form" style={size === null ? { flex: '1 1 50%' } : { flex: 'none', [row ? 'width' : 'height']: size }}>{form}</div>;
  const sheetPart = <div className="frun-split-sheet">{sheet}</div>;
  return (
    <div className="frun frun-split" data-testid="form-split">
      <div className={`frun-split-box ${row ? 'frun-split-row' : ''}`} ref={box}>
        {sheetFirst ? sheetPart : formPart}
        {splitter && <div className="frun-splitter" role="separator" aria-orientation={row ? 'vertical' : 'horizontal'} data-testid="form-splitter" onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)} onPointerMove={move} />}
        {sheetFirst ? formPart : sheetPart}
      </div>
      {bar}
    </div>
  );
}
