// Étiquette : un texte ; attachée à un contrôle, un <label for> qui le désigne (un clic sur celle d'une case d'option la choisit).
import type { MouseEvent } from 'react';
import { useModal } from '../../shell/Modal';
import { Caption } from '../Caption';
import { followLink, linkOf } from '../open-link';
import { labelWraps, linkAddress, LINK_LOOK, prop } from '../run-model';
import { clickEvents, tipOf, type CtlProps } from './run-ctx';

export function LabelCtl({ c, x, style, forId }: CtlProps & { forId?: string }) {
  const text = String(prop(c, 'Caption') ?? '');
  const modal = useModal();
  const wrap = labelWraps(c) ? 'frun-label frun-wrap' : 'frun-label';
  const link = linkOf(c), address = linkAddress(c);
  const ev = clickEvents(c, x);   // its On Click and On Dbl Click (Access: a label has both, a sidebar of labels is a menu)
  // a hyperlink label (D3): drawn as a link; a click (or Enter, Space) asks before opening the address in the browser
  if (address) {
    const go = () => { if (link) void followLink(modal, link); };
    return <div className={`${wrap} frun-link`} role="link" tabIndex={0} style={{ ...style, ...LINK_LOOK, cursor: 'pointer' }} data-testid={`form-ctl-${c.name}`} {...tipOf(c)}
      onClick={(e) => { ev.onClick(e); go(); }} onDoubleClick={ev.onDoubleClick} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }}><Caption text={text} /></div>;
  }
  if (!forId) return <div className={wrap} style={style} data-testid={`form-ctl-${c.name}`} {...ev} {...tipOf(c)}><Caption text={text} /></div>;
  // a <label> only activates real inputs: an option of a group is a role="radio" element, a list box a role="listbox" one
  const click = (e: MouseEvent) => {
    ev.onClick(e);
    const el = document.getElementById(forId);
    const role = el?.getAttribute('role');
    if (role === 'radio') { e.preventDefault(); el!.click(); } else if (role === 'listbox') { e.preventDefault(); el!.focus(); }
  };
  return <label className={wrap} style={style} htmlFor={forId} id={`${forId}-label`} data-testid={`form-ctl-${c.name}`} onClick={click} onDoubleClick={ev.onDoubleClick} {...tipOf(c)}><Caption text={text} /></label>;
}
