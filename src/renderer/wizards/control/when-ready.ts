// Waiting for the form's field list before a control wizard opens.
import { findControl } from '../../../shared/design/control-tree';
import type { DesignDoc } from '../../../shared/design/model';
/** Resolves when `ready()` holds (checked every 50 ms), or after `timeoutMs` anyway: a wizard never waits forever for the field list. */
export function whenReady(ready: () => boolean, timeoutMs = 5000): Promise<void> {
  return new Promise((resolve) => {
    const start = Date.now();
    const tick = (): void => { if (ready() || Date.now() - start >= timeoutMs) resolve(); else setTimeout(tick, 50); };
    tick();
  });
}

/** What the wizards know of the form: « bound » means bound and its fields are known; a bound form without fields (read late or not at all) is `fieldsUnknown`. */
export function formContext(recordSource: unknown, fieldCount: number): { bound: boolean; fieldsUnknown: boolean } {
  const bound = !!recordSource;
  return { bound: bound && fieldCount > 0, fieldsUnknown: bound && fieldCount === 0 };
}

/** The wizard still applies after the wait: the designer is open, the drawn control exists and nothing else was done since (same undo position). */
export function stillPending(drawn: { past: unknown }, now: { past: unknown; doc: DesignDoc; open: boolean }, name: string): boolean {
  return now.open && now.past === drawn.past && !!findControl(now.doc, name);
}
