/** E6b: the marks the print CSS (form.css) reads: html.bc-print-record and the form's data-print-record. Set while `print` runs, removed
 *  in a finally whatever happens; one print at a time (a second call is refused, the first's marks untouched). */
export type Marked = Pick<Element, 'classList' | 'setAttribute' | 'removeAttribute'>;

let printing = false;

export async function withPrintMarks(el: Marked | null, print: () => Promise<unknown>, html: Marked = document.documentElement, mark = ''): Promise<void> {
  if (!el) throw new Error('bc:actionNotRun');
  if (printing) throw new Error('bc:commandUnavailable');
  printing = true;
  html.classList.add('bc-print-record');
  el.setAttribute('data-print-record', mark);
  try { await print(); } finally {
    el.removeAttribute('data-print-record');
    html.classList.remove('bc-print-record');
    printing = false;
  }
}

/** The form's data-print-record value for `print` (every record); '' is the current record only (printSelection). */
export const PRINT_ALL = 'all';

// ponytail: the print-only block holds one rendered detail per record, all in the DOM at once, and the rows are read by the renderer: past this many
// records `print` is refused. Upgrade path: paged rendering (render and print a page of records at a time, one print job).
export const MAX_PRINT_RECORDS = 5000;

/** The indexes of the records `print` renders, in the form's order (the new-record row is never one); refused past the ceiling. */
export function printAllRows(total: number, max = MAX_PRINT_RECORDS, refusal = 'commandUnavailable'): number[] {
  if (total > max) throw new Error(refusal === 'commandUnavailable' ? 'bc:commandUnavailable' : `bc:${refusal}||${max}`);
  return Array.from({ length: total }, (_, i) => i);
}

/** A datasheet prints a plain table per block of columns: far lighter than a rendered detail per record, so its ceiling is higher (measured: 20,000 rows x 10 columns is 17 s and 0.46 GB of renderer memory, 50,000 is 39 s and 0.8 GB; the real print job is not measured, so the lower). */
export const MAX_SHEET_RECORDS = 20000;

/** The printable width of a datasheet page (px): A4 portrait less the margins. ponytail: fixed, a landscape page or other margins still use it (a
 *  narrower block than the page, never a wider one); upgrade path: read the print job's page setup. */
export const SHEET_PAGE_WIDTH = 700;

/** Datasheet print: the column indexes of each block of columns that fits a page width, in order (Access prints the left block for every row, then the
 *  next); a column wider than the page is a block of its own. */
export function sheetBlocks(widths: readonly number[], page = SHEET_PAGE_WIDTH): number[][] {
  const out: number[][] = [];
  let used = 0;
  widths.forEach((w, i) => {
    if (!out.length || used + w > page) { out.push([]); used = 0; }
    out[out.length - 1]!.push(i);
    used += w;
  });
  return out;
}
