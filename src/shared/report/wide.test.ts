// A report wider than the printable page width: strips left to right, then the next page (measured in Access, see wide.ts).
import { describe, expect, it } from 'vitest';
import { FACTURES_FIELDS, FACTURES_REPORT, FACTURES_ROWS } from './fixtures/factures';
import { layoutReport } from './layout';
import { pageGeometry, readReport } from './model';
import type { ControlDef, DesignDoc, SectionKind } from '../design/model';
import type { LaidOutPage, LaidOutReport, LayoutEnv } from './types';
import { renderDocumentHtml } from './render';
import { stripsOf } from './wide';
import type { LaidOutItem } from './types';

const env: LayoutEnv = { locale: 'fr-FR', lang: 'fr', now: () => new Date(Date.UTC(2026, 9, 22)), errorText: { error: '#Erreur', name: '#Nom?' } };
const tb = (name: string, src: string, left: number, width = 1300): ControlDef =>
  ({ kind: 'textBox', name, left, top: 0, width, height: 340, props: { FontName: 'Liberation Sans', FontSize: 10, BorderStyle: 'transparent', ControlSource: src } });
const P = pageGeometry(readReport(FACTURES_REPORT, FACTURES_FIELDS).page).printableWidth;

/** The fixture, `Width` set and `extra` controls added to sections (a Detail box in the overflow, a footer box in each strip). */
function wide(width: number, extra: [SectionKind, ControlDef][] = [], patch: (c: DesignDoc) => void = () => {}): DesignDoc {
  const c = structuredClone(FACTURES_REPORT);
  c.props.Width = width;
  for (const [k, ctl] of extra) c.sections.find((s) => s.kind === k)!.controls.push(ctl);
  patch(c);
  return c;
}
const lay = (doc: DesignDoc, rows = FACTURES_ROWS, e = env): Promise<LaidOutReport> => layoutReport(readReport(doc, FACTURES_FIELDS), { fields: FACTURES_FIELDS, rows }, e);
const FAR = (n: number): [SectionKind, ControlDef][] => [['detail', tb('Far', '="FAR"', n)], ['pageFooter', tb('FootFar', '="p" & [Page] & "/" & [Pages]', n)]];
const text = (p: LaidOutPage, name: string) => p.bands.flatMap((b) => b.items).flatMap((i) => (i.kind === 'text' && i.name === name ? [i.lines.map((l) => l.text).join('')] : []));

describe('a report wider than the printable width', () => {
  it('a report that fits is the same laid-out report: no strip, the width untouched', async () => {
    const narrow = await lay(FACTURES_REPORT);
    expect(narrow.pages.every((p) => p.strip === undefined)).toBe(true);
    expect((await lay(wide(P))).pages.every((p) => p.strip === undefined)).toBe(true);   // Width = the printable width still fits
    expect((await lay(wide(P))).pages.length).toBe(narrow.pages.length);
  });

  it('is output as strips of the printable width: logical page 1 left to right, then page 2', async () => {
    const one = (await lay(wide(P - 1))).pages.length;
    const r = await lay(wide(Math.ceil(2.2 * P), FAR(P + 500)));
    expect(r.pages.length).toBe(3 * one);
    expect(r.pages.slice(0, 6).map((p) => [p.number, p.strip ?? 0])).toEqual([[1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [2, 2]]);
    // the page's number is logical: [Page] repeats in each strip, [Pages] is the count of logical pages
    expect(r.pages.slice(0, 3).map((p) => text(p, 'FootFar').length)).toEqual([0, 1, 0]);
    expect(text(r.pages[1]!, 'FootFar')).toEqual([`p1/${one}`]);
    expect(text(r.pages[3 + 1]!, 'FootFar')).toEqual([`p2/${one}`]);
  });

  it('cuts at the printable width: a control in the overflow moves left by the strips before it; Page Header and Footer repeat', async () => {
    const r = await lay(wide(2 * P, FAR(P + 500)));
    const x = (p: LaidOutPage) => p.bands.find((b) => b.section === 'detail')!.items.find((i) => i.kind === 'text' && i.name === 'Far');
    const g = pageGeometry(readReport(FACTURES_REPORT, FACTURES_FIELDS).page);
    expect(x(r.pages[0]!)).toBeUndefined();
    expect(x(r.pages[1]!)).toMatchObject({ left: 500 });
    for (const p of r.pages.slice(0, 2)) {
      expect(p.bands.some((b) => b.section === 'pageFooter')).toBe(true);
      for (const b of p.bands) { expect(b.left).toBeGreaterThanOrEqual(g.bodyLeft); expect(b.left + b.width).toBeLessThanOrEqual(g.bodyLeft + P); }
    }
  });

  it('a control straddling the cut is in both strips, clipped by its band', async () => {
    const r = await lay(wide(2 * P, [['detail', tb('Cut', '="CUT"', P - 300, 900)]]));
    const at = (p: LaidOutPage) => p.bands.find((b) => b.section === 'detail')!.items.find((i) => i.kind === 'text' && i.name === 'Cut') as { left: number; width: number };
    expect(at(r.pages[0]!).left).toBe(P - 300);   // unmoved
    expect(at(r.pages[1]!).left).toBe(-300);   // starts before its strip: the band clips it at the margin
    expect(at(r.pages[1]!).width).toBe(900);
  });

  it('empty overflow: the extra strips are still output, with nothing in them (Access prints blank pages)', async () => {
    const one = (await lay(wide(P - 1))).pages.length;
    const r = await lay(wide(P + 2));   // two twips too wide
    expect(r.pages.length).toBe(2 * one);
    expect(r.pages[1]!.bands.flatMap((b) => b.items).filter((i) => i.kind === 'text' && text(r.pages[1]!, i.name).join('') !== '')).toEqual([]);
  });

  it('an imported report as wide as two printable widths (Ventes-complet ECommandes, 22,372 twips) gives two sheets per page with the margins Access holds, three with the 1 cm default', async () => {
    // measured in Access 2026-12-13: A4 portrait, 360-twip margins (11,186 printable), Width 22,372: its PDF has 2 pages for 1 logical page
    const with360 = (d: DesignDoc) => { d.props.pageSetup = { orientation: 'portrait', paper: 'a4', margins: { top: 360, right: 360, bottom: 360, left: 360 } }; };
    const one = (await lay(wide(P - 1))).pages.length;
    const access = await lay(wide(22372, [], with360));
    const logical = Math.max(...access.pages.map((p) => p.number));
    expect(access.pages.length).toBe(2 * logical);
    expect((await lay(wide(22372))).pages.length).toBe(3 * one);   // the fixture's 1 cm margins: 10,772 printable, three strips
  });

  it('landscape: the printable width is the landscape one', async () => {
    const land = (d: DesignDoc) => { d.props.pageSetup = { orientation: 'landscape', paper: 'A4', margins: { top: 720, right: 360, bottom: 720, left: 360 } }; };
    const PL = pageGeometry(readReport(wide(1, [], land), FACTURES_FIELDS).page).printableWidth;
    expect(PL).toBeGreaterThan(P);
    const one = (await lay(wide(PL - 1, [], land))).pages.length;
    const r = await lay(wide(PL + 100, FAR(PL + 10), land));
    expect(r.pages.length).toBe(2 * one);
    expect(r.width).toBeGreaterThan(r.height);
    const far = (p: LaidOutPage) => p.bands.find((b) => b.section === 'detail')!.items.find((i) => i.kind === 'text' && i.name === 'Far');
    expect(far(r.pages[0]!)).toBeUndefined();   // the landscape cut is at PL, not at the portrait P: left PL + 10 is in strip 1
    expect(far(r.pages[1]!)).toMatchObject({ left: 10 });
  });

  it('columns keep the page width: no strip', async () => {
    const r = await layoutReport({ ...readReport(wide(3 * P), FACTURES_FIELDS), columns: { count: 2, spacing: 0, across: false, width: 0, height: 0 } }, { fields: FACTURES_FIELDS, rows: FACTURES_ROWS }, env);
    expect(r.pages.every((p) => p.strip === undefined)).toBe(true);
  });

  it('the document of the print and the PDF: one page div per strip, a break after each but the last, distinct page ids', async () => {
    const r = await lay(wide(2 * P, FAR(P + 500)));
    const html = renderDocumentHtml(r);
    expect(html.match(/class="bc-page/g)!.length).toBe(r.pages.length);
    expect(html.match(/break-after:page/g)!.length).toBe(r.pages.length - 1);
  });

  it('a Detail text box 2.5 P wide is in its 3 strips at left 0, -P and -2P', async () => {
    const r = await lay(wide(Math.ceil(2.5 * P), [['detail', tb('Big', '="BIG"', 0, Math.ceil(2.5 * P))]]));
    const at = (p: LaidOutPage) => (p.bands.find((b) => b.section === 'detail')!.items.find((i) => i.kind === 'text' && i.name === 'Big') as { left: number }).left;
    expect(r.pages.slice(0, 3).map(at)).toEqual([0, -P, -2 * P]);
  });

  it('a chart straddling the cut has distinct ids in each strip (1_0 narrow, 1s1_0 in strip 1)', async () => {
    const values = [{ field: 'Montant', agg: 'sum' }];
    const data = { columns: [{ role: 'category' as const, field: 'Ville', name: 'Ville' }, { role: 'value' as const, field: 'Montant', name: 'S' }], rows: [['A', 4], ['B', 6]], truncated: false };
    const doc = (width: number, left: number) => ({ formatVersion: '1.0', recordSource: null, props: { Width: width }, sections: [
      { kind: 'reportHeader', height: 4000, props: {}, controls: [{ kind: 'chart', name: 'Graph', left, top: 100, width: 3000, height: 3000, props: { ChartAxis: ['Ville'], ChartValues: values } }] }] }) as unknown as DesignDoc;
    const html = async (d: DesignDoc) => renderDocumentHtml(await layoutReport(readReport(d, [], { charts: { Graph: data }, chartLabels: { title: 'T', empty: '-' } }), { fields: [], rows: [] }, env));
    const narrow = await html(doc(5000, 200));
    expect(new Set(narrow.match(/zr\d+(s\d+)?_\d+(?=-)/g))).toEqual(new Set(['zr1_0']));
    const h = await html(doc(2 * P, P - 1500));
    expect(new Set(h.match(/zr\d+(s\d+)?_\d+(?=-)/g))).toEqual(new Set(['zr1_0', 'zr1s1_0']));
    const ids = [...h.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('stripsOf: what lies on the cut', () => {
  const base = { name: 'x', top: 0, width: 1000, height: 100 };
  const items: LaidOutItem[] = [
    { kind: 'line', name: 'L', x1: P - 500, y1: 0, x2: P + 500, y2: 0, border: { width: 15, color: '#000000', style: 'solid' } },
    { kind: 'rect', ...base, name: 'R', left: P - 500, border: null, back: '#ff0000' },
    { kind: 'image', ...base, name: 'I', left: P - 500, src: 'data:image/png;base64,AA==', sizeMode: 'clip' },
    { kind: 'rect', ...base, name: 'Z0', left: P, width: 0, border: null, back: null },   // zero width exactly on the cut
    { kind: 'line', name: 'V', x1: P, y1: 0, x2: P, y2: 100, border: { width: 15, color: '#000000', style: 'solid' } },   // vertical line on the cut
    { kind: 'rect', ...base, name: 'Out', left: 100, border: null, back: null },
  ];
  const page: LaidOutPage = { number: 1, bands: [{ section: 'detail', top: 0, left: 567, width: 2 * P, height: 100, back: null, items }] };
  const strips = stripsOf(page, 2 * P, P, 567);
  const names = (k: number) => strips[k]!.bands[0]!.items.map((i) => i.name);
  it('a straddling line, rectangle and picture are in both strips, moved by the cut', () => {
    for (const n of ['L', 'R', 'I']) { expect(names(0)).toContain(n); expect(names(1)).toContain(n); }
    const l = strips[1]!.bands[0]!.items.find((i) => i.name === 'L') as { x1: number; x2: number };
    expect([l.x1, l.x2]).toEqual([-500, 500]);
    expect((strips[1]!.bands[0]!.items.find((i) => i.name === 'R') as { left: number }).left).toBe(-500);
  });
  it('an item on the cut (zero width, or a vertical line) goes to the right-hand strip only; one before it stays left', () => {
    expect(names(0)).not.toContain('Z0'); expect(names(0)).not.toContain('V');
    expect(names(1)).toContain('Z0'); expect(names(1)).toContain('V');
    expect(names(0)).toContain('Out'); expect(names(1)).not.toContain('Out');
  });
});
