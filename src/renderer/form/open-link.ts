// A label's HyperlinkAddress clicked in Form view (D3). The address came from the base's author, so it is checked here and again in the
// main process (http:, https: or mailto: only), and the user is asked before each address is opened for the first time.
import { formatLink, objectLink, parseLink, safeUrl } from '../../shared/hyperlink';
import { editHyperlink } from '../shell/EditHyperlinkDialog';
import { currentShell } from '../macro/macro-shell';
import { contentBlocked } from '../shell/Banners';
import type { ControlDef } from '../../shared/design/model';
import { api } from '../bridge';
import { isTypingKey } from '../designer/pointer';
import type { ModalApi } from '../shell/Modal';

/** The addresses the user agreed to open since the app started. ponytail: asked once per address for the whole session, trusted base or not
 *  (a stricter rule than trust.ts, which governs active content); remember per base if it proves tiresome. */
const agreed = new Set<string>();

/** Opens `address` in the system browser or mail client; false when it was refused (not a web or mail address) or declined. */
export async function openHyperlink(modal: ModalApi, address: string): Promise<boolean> {
  const url = safeUrl(address);
  if (url === null) { await modal.confirm({ titleKey: 'dialog.errorTitle', messageKey: 'hyperlink.invalid', buttons: ['ok'] }); return false; }
  if (!agreed.has(url)) {
    if (await modal.confirm({ titleKey: 'ribbon.cmd.hyperlink', messageKey: 'hyperlink.open', params: { url }, buttons: ['yes', 'no'], defaultButton: 'no' }) !== 'yes') return false;
    agreed.add(url);
  }
  await api.app.openHyperlink(url);
  return true;
}

/** A label's, a command button's or an image's link (Address and Sub Address, trimmed); null: it has none. */
export function linkOf(c: ControlDef): { address: string; sub: string } | null {
  if (c.kind !== 'label' && c.kind !== 'commandButton' && c.kind !== 'image') return null;
  const s = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
  const address = s(c.props.HyperlinkAddress), sub = s(c.props.HyperlinkSubAddress);
  return address || sub ? { address, sub } : null;
}

/** Follows a control's link: opening is active content, so nothing happens (but the banner) while content is not enabled. A web or mail
 *  address goes through openHyperlink (the one check, asked once per address); an empty Address with « Form X » in the Sub Address opens
 *  that object of the base. A file address is not opened (a base's author must not start a program). */
export async function followLink(modal: ModalApi, link: { address: string; sub: string }): Promise<boolean> {
  const sh = currentShell();
  if (!sh || !sh.contentEnabled()) { contentBlocked(); return false; }
  const obj = objectLink(link.address, link.sub);
  if (obj) return (await sh.dispatch({ type: 'open', kind: obj.kind, name: obj.name, mode: obj.kind === 'table' || obj.kind === 'query' ? 'datasheet' : 'run' })) !== false;
  return openHyperlink(modal, link.sub && safeUrl(link.address) !== null && !link.address.includes('#') && /^https?:/i.test(link.address) ? `${link.address}#${link.sub}` : link.address);
}

/** Follows a Hyperlink field's value (text#address#subaddress#screentip): the same rules as a label's link, except that an object link is refused (a value held in data must not reach an object of the base; only a designer's Sub Address may). Access opens a bare « www. » address as
 *  a web page; a file or UNC address is not opened (see followLink). */
export function openLinkValue(modal: ModalApi, value: string): Promise<boolean> {
  const l = parseLink(value);
  if (objectLink(l.address, l.sub)) { void modal.confirm({ titleKey: 'dialog.errorTitle', messageKey: 'hyperlink.invalid', buttons: ['ok'] }); return Promise.resolve(false); }   // data never opens an object of the base
  return followLink(modal, { address: /^www\./i.test(l.address) ? `http://${l.address}` : l.address, sub: l.sub });
}

/** The one rule for every entry to Edit Hyperlink and Remove Hyperlink (Ctrl+K, the menus, a datasheet cell, a form box): `ro` is the form, base or
 *  sheet being read-only (or AllowEdits off, runtime rights), `disabled` / `readOnly` the control's own Enabled / Locked state. */
export type LinkState = { ro?: boolean; disabled?: boolean; readOnly?: boolean };
export const mayEditLink = (s: LinkState): boolean => !s.ro && !s.disabled && !s.readOnly;

/** Ctrl+K / Hyperlink > Edit on a bound control: the Edit Hyperlink dialog on the stored string `current`, its result given to `write` (the form's own entry). */
export async function editBoundLink(modal: ModalApi, current: string, write: (text: string) => void, state: LinkState): Promise<void> {
  if (!mayEditLink(state)) return;
  const r = await editHyperlink(modal, parseLink(current));
  if (r) { const next = formatLink(r); if (next !== current) write(next); }
}

/** The character a key press types over a displayed link, or null: not a character, or a Ctrl / Alt / Meta shortcut. AltGr (@, #, \, € on French or German keyboards) reports Ctrl+Alt and is a character. */
export function typedOverLink(e: Parameters<typeof isTypingKey>[0]): string | null {
  return isTypingKey(e) ? e.key : null;
}
