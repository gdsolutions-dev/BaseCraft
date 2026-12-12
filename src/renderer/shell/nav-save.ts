// Saving the Navigation Pane options of a shared base: one save at a time, each sent with the options last confirmed by the base (the main
// process merges the difference into what the file holds). The base advances only when a save succeeded, so a failed one is sent again with the next.
import { mergeNavOptions, type NavOptions } from '../../shared/nav-view';

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function createNavSaver(d: { save(mine: NavOptions, base: NavOptions): Promise<NavOptions>; get(): NavOptions; set(o: NavOptions): void; error(e: unknown): void }) {
  let confirmed: NavOptions | null = null, busy = false, generation = 0, lastError = '';
  const flush = (): void => {
    if (busy || confirmed === null) return;   // before the first load nothing is sent: the load replaces what was changed meanwhile
    const sent = d.get(), base = confirmed, mine = generation;
    if (same(sent, base)) return;
    busy = true;
    d.save(sent, base).then((merged) => {
      if (mine !== generation) return false;   // another base was opened meanwhile: this result is not its
      confirmed = merged;
      lastError = '';
      const now = d.get();
      d.set(same(now, sent) ? merged : mergeNavOptions(sent, now, merged));   // what was changed meanwhile goes on top of what the base holds
      return true;
    }, (e) => {   // the same refusal at each later change is told once
      if (mine === generation && String(e) !== lastError) d.error(e); if (mine === generation) lastError = String(e); return false; }).then((ok) => { if (mine !== generation) return; busy = false; if (ok) flush(); });
  };
  return {
    /** The options as read from the base (the same base read again, or the first read of a new one). */
    load(o: NavOptions) { confirmed = o; d.set(o); },
    /** A read of the base's options (`fallback`: used when it fails, none: kept as they are); the read of a base left meanwhile is dropped. */
    read(p: Promise<NavOptions>, fallback?: NavOptions) {
      const mine = generation;
      const live = () => mine === generation;
      return p.then((o) => { if (live()) this.load(o); }, () => { if (live() && fallback) this.load(fallback); });
    },
    /** The base changed or closed: a save in flight is forgotten, nothing is sent before the next load. */
    reset() { generation++; busy = false; confirmed = null; },
    flush,
  };
}
