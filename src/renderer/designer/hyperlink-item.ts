// Insert Hyperlink (D3, form and report designers): the Edit Hyperlink dialog (text to display and address) and the label that carries both.
// ponytail: not Access's tree of existing objects; a link is a label with a HyperlinkAddress.
import { editHyperlink } from '../shell/EditHyperlinkDialog';
import type { ModalApi } from '../shell/Modal';

/** The address (normalised, http:, https: or mailto:) and the text to display (the address when left empty); null when cancelled. */
export async function askHyperlink(modal: ModalApi): Promise<{ address: string; text: string } | null> {
  const l = await editHyperlink(modal, { text: '', address: 'https://', sub: '', tip: '' }, { titleKey: 'ribbon.cmd.hyperlink', webOnly: true });
  return l ? { address: l.address, text: l.text.trim() || l.address } : null;
}
