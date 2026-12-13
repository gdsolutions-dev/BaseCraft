// A report wider than the printable page width (Access): each laid-out page is output as strips of exactly the printable
// width, left to right, before the next page. Every strip is a full page (margins, Page Header and Footer repeat), the strips of
// a page keep its number ([Page] and [Pages] count logical pages); a strip with nothing in it is still output (measured).
import type { LaidOutBand, LaidOutItem, LaidOutPage } from './types';

/** The strips of `page`, left to right: the page itself when the report fits `printable` (twips, from `bodyLeft`). Bands and
 *  items are in twips from the page's left; a band part is clipped to the printable area, its items move left with it. */
export function stripsOf(page: LaidOutPage, width: number, printable: number, bodyLeft: number): LaidOutPage[] {
  if (width <= printable) return [page];
  return Array.from({ length: Math.ceil(width / printable) }, (_, k) => {
    const bands: LaidOutBand[] = [];
    for (const b of page.bands) {
      const left = b.left - k * printable, from = Math.max(left, bodyLeft), to = Math.min(left + b.width, bodyLeft + printable);
      if (to <= from && !(b.width === 0 && left >= bodyLeft && left <= bodyLeft + printable)) continue;
      const cut = from - left;   // what the clip removes at the band's left
      bands.push({ ...b, left: from, width: Math.max(0, to - from), items: b.items.flatMap((i) => moveItem(i, cut, to - from)) });
    }
    return { number: page.number, ...(k ? { strip: k } : {}), bands };
  });
}

/** `i` moved `cut` left. It belongs to the strip [0, w) that holds its left edge, and to every later strip it overlaps; a
 *  zero-width item exactly on a cut goes to the right-hand strip only (a control straddling the cut is in both). */
function moveItem(i: LaidOutItem, cut: number, w: number): LaidOutItem[] {
  const keep = (l: number, r: number) => l < w && (l >= 0 || r > 0);
  if (i.kind === 'line') {
    const x1 = i.x1 - cut, x2 = i.x2 - cut;
    return keep(Math.min(x1, x2), Math.max(x1, x2)) ? [{ ...i, x1, x2 }] : [];
  }
  const pad = i.kind === 'chart' ? undefined : i.grid?.padding;
  const left = i.left - cut;
  return keep(left - (pad?.left ?? 0), left + i.width + (pad?.right ?? 0)) ? [{ ...i, left }] : [];
}
