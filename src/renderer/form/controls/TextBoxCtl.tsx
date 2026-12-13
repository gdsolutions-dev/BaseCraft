// Zone de texte : <input>, ou <textarea> au-delà de deux lignes, sur un champ Texte long ou quand Entrée y fait une nouvelle ligne (Enter Key Behavior). Liée : texte affiché, ou modifiable
// pendant la saisie ; calculée : son résultat (#Erreur, #Nom?) ; liée à un champ inconnu : #Nom?.
import { CalendarDays } from 'lucide-react';
import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKey } from 'react';
import { entryCaret } from '../../datasheet/edit-keys';
import { currentSettings } from '../../settings-store';
import { typedValue } from '../calc';
import { checkMasked, maskFills, renderMask } from '../../../shared/expr/input-mask';
import { controlMask, controlTexts, isRichBox, isUnbound, maskedStart } from '../control-values';
import { datePickerSetting, isTimeFormat, pickedText, pickerDay, showsDatePicker } from '../date-picker';
import { controlEnabled, prop } from '../run-model';
import { RichTextCtl } from './RichTextCtl';
import { ctlAttrs, fieldOf, unboundText, type CtlProps } from './run-ctx';
import { useMaskedInput } from './use-masked-input';
import { useDataBar } from '../data-bar';
import { useModal } from '../../shell/Modal';
import { linkText } from '../../../shared/hyperlink';
import { editBoundLink, openLinkValue, typedOverLink } from '../open-link';
import { LINK_LOOK } from '../run-model';

/** A box on a Rich Text field is the rich editor (the choice is the field's, so it never changes under a mounted box). */
export function TextBoxCtl(p: CtlProps) {
  const b = fieldOf(p.c, p.x);
  return b && isRichBox(p.c, b.f) ? <RichTextCtl {...p} /> : <PlainTextBoxCtl {...p} />;
}

function PlainTextBoxCtl({ c, x, style: ownStyle }: CtlProps) {
  const src = prop(c, 'ControlSource');
  const b = fieldOf(c, x);
  const unbound = isUnbound(c);
  const focused = x.focused === c.name;
  const el = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const date = useRef<HTMLInputElement>(null);
  const clicked = useRef(false);   // the focus came from a click: the caret stays where it landed
  const modal = useModal();
  const [editingLink, setEditingLink] = useState(false);   // a Hyperlink box shows its display text as a link until F2, a typed key or a double click makes it an editor of the stored string
  const link = !!b && !unbound && b.f.type === 'hyperlink' && !(typeof src === 'string' && src.startsWith('='));
  const stored = link && b ? String(b.pending ?? b.stored ?? '') : '';
  let value = '';
  if (unbound) {
    value = unboundText(c, x);
  } else if (x.snap.status !== 'ready') {
    value = '';   // the source is still being read: never a flash of #Name?
  } else if (typeof src === 'string' && src.startsWith('=')) {
    const r = x.results[c.name];
    value = !r ? '' : r.ok ? r.text : x.t(`form.calc.${r.code}`);
  } else if (b) {
    const texts = controlTexts(c, b.f, b.stored, b.pending, { ...x.display, invalid: x.errors[c.name] !== undefined });
    value = focused ? texts.edit : texts.display;
  } else if (src) {
    value = x.t('form.calc.name');
  }
  // Entered by the keyboard (Tab, Enter, an arrow) or moved to: after the display -> edit swap, the selection of Behavior
  // entering field (O2 R5: the whole text, its start or its end); a click, or the focus given back, keeps the caret where it was
  useLayoutEffect(() => {
    const e = el.current;
    if (focused && !clicked.current && !x.givenBack(c.name) && e && e === document.activeElement) e.setSelectionRange(...entryCaret(e.value.length, currentSettings().enterFieldBehavior));
    clicked.current = false;
  }, [focused]);
  const { disabled, readOnly } = controlEnabled(c, x.snap, b?.f ?? null);
  useLayoutEffect(() => { if (!focused) setEditingLink(false); }, [focused]);
  const linkShown = link && !editingLink && x.snap.status === 'ready' && value !== '';
  if (linkShown) value = linkText(stored);
  // data bars (Compare to other records): over the box's own look
  const bar = useDataBar(c, x, !unbound && b ? b.f.name : null, !unbound && b && typeof b.stored === 'number' ? b.stored : null, focused);
  const style: CSSProperties | undefined = linkShown && !bar ? { ...ownStyle, ...LINK_LOOK, cursor: 'pointer' } : bar ? { ...ownStyle, ...(ownStyle?.background !== undefined ? { background: undefined, backgroundColor: String(ownStyle.background) } : {}), ...bar.style, ...(bar.hideText ? { color: 'transparent' } : {}) } : ownStyle;
  // Input Mask: while the box is edited it shows the mask (literals, placeholders) and types slot by slot
  const maskText = prop(c, 'InputMask'), maskType = b?.f.type;
  const mask = useMemo(() => controlMask(c, b?.f ?? null), [maskText, maskType]);
  // decided when the box is entered (and again once an entry is undone): a stored value the mask would cut is edited without it
  const unfit = useRef(false);
  let start: string | null = value;
  if (!focused) unfit.current = false;
  else if (mask && b && !(b.pending !== undefined && (unfit.current || renderMask(mask, maskFills(mask, value)) === value))) {
    // the stored value, or a text something else than the masked typing put in the box (the date picker, a macro)
    start = maskedStart(mask, b.f, value, x.display.locale);
    unfit.current = start === null;
  }
  const masking = focused && !disabled && !readOnly && x.snap.status === 'ready' && !unfit.current ? mask : null;
  if (masking) value = renderMask(masking, maskFills(masking, start ?? value));
  /** Auto Tab: the focus goes on to the next control once the Input Mask is filled, or the field's size reached (Access). */
  const autoTab = (text: string, full: boolean) => {
    if (!full || prop(c, 'AutoTab') !== true || !el.current) return;
    const key = { key: 'Tab', keyCode: 9, shiftKey: false, ctrlKey: false, altKey: false, metaKey: false, defaultPrevented: false, target: el.current, preventDefault: () => {}, nativeEvent: { isComposing: false } };
    queueMicrotask(() => x.events(c).onKeyDown(key as never));
  };
  useMaskedInput(el, masking, value, (text) => { if (b) { x.edit(b.f, text); x.input(c); autoTab(text, !!masking && checkMasked(masking.storeLiterals ? masking : { ...masking, storeLiterals: true }, text).ok); } });
  const lines = (Number(prop(c, 'FontSize')) || 10) * 20 * 1.2;   // a line of text, in twips
  const attrs = ctlAttrs(c, x);
  const props = {
    ...attrs, ref: el, className: 'frun-text', style, value, disabled, readOnly: readOnly || linkShown,   // a displayed link takes no paste, cut or IME text of its own: they act on the stored string below
    onMouseDown: (e: { target: EventTarget | null }) => { clicked.current = true; attrs.onMouseDown?.(e); },
    ...(link ? {
      onClick: (e?: { detail: number }) => { attrs.onClick?.(e); if (linkShown && (e?.detail ?? 1) === 1) void openLinkValue(modal, stored); },
      onDoubleClick: () => setEditingLink(true),
      // what a paste replaces or a cut empties is the whole link (as a typed key does); the editor, after F2, holds the stored string
      onPaste: (e: { preventDefault(): void; clipboardData: DataTransfer }) => {
        if (!linkShown || !b || disabled || readOnly) return;
        e.preventDefault(); setEditingLink(true); x.edit(b.f, e.clipboardData.getData('text')); x.input(c);
      },
      onCut: (e: { preventDefault(): void; clipboardData: DataTransfer }) => {
        if (!linkShown || !b || disabled || readOnly) return;
        e.preventDefault(); e.clipboardData.setData('text/plain', value); x.edit(b.f, ''); x.input(c);
      },
      onKeyDown: (e: ReactKey) => {
        if (e.ctrlKey && !e.shiftKey && !e.altKey && !e.metaKey && e.key.toLowerCase() === 'k' && b) { e.preventDefault(); void editBoundLink(modal, stored, (t) => { x.edit(b.f, t); x.input(c); }, { disabled, readOnly }); return; }
        if (linkShown && b && !disabled && !readOnly) {   // the box shows the display text: what is typed replaces the stored string, F2 edits it
          if (e.key === 'F2') { e.preventDefault(); setEditingLink(true); return; }
          const typed = typedOverLink(e);
          if (typed !== null) { e.preventDefault(); setEditingLink(true); x.edit(b.f, typed); x.input(c); return; }
          if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); x.edit(b.f, ''); x.input(c); return; }
        }
        attrs.onKeyDown?.(e);
      },
    } : {}),
    onChange: (e: { target: { value: string } }) => {
      if (readOnly || masking) return;   // a masked box is written by useMaskedInput alone
      if (unbound) x.editUnbound(c, typedValue(e.target.value, x.display.locale), e.target.value);
      else if (b) x.edit(b.f, e.target.value);
      x.input(c);
      autoTab(e.target.value, !!b && b.f.type === 'shortText' && [...e.target.value].length >= (b.f.props.size ?? 255));
    },
  };
  const calendar = !!b && !unbound && showsDatePicker({ format: (typeof c.props.Format === 'string' && c.props.Format) || b.f.props.format, type: b.f.type, setting: datePickerSetting(c.props.ShowDatePicker, b.f.props), disabled: !!disabled, readOnly: !!readOnly, other: !!x.other, focused });
  if (b && !unbound && b.f.type === 'dateTime' && datePickerSetting(c.props.ShowDatePicker, b.f.props) !== 'never' && !isTimeFormat((typeof c.props.Format === 'string' && c.props.Format) || b.f.props.format)) {   // always wrapped, so the input is never remounted when the button appears
    const loc = x.display.locale;
    const id = `form-ctl-${c.name}`;
    return (
      <div className="frun-combo" style={style}>
        <input {...props} style={undefined} />
        {calendar && <>
          <button type="button" className="frun-combo-toggle" tabIndex={-1} data-testid={`${id}-calendar`} aria-label={x.t('app.showCalendar')}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              const d = date.current;
              if (!d) return;
              d.value = pickerDay(value, loc);
              try { d.showPicker(); } catch { /* not allowed without a user gesture */ }
            }}>
            <CalendarDays className="ic-sm" aria-hidden />
          </button>
          <input ref={date} type="date" className="frun-date-hidden" tabIndex={-1} aria-hidden data-testid={`${id}-date`}
            onChange={(e) => {
              if (!e.target.value) return;
              const stored = pickedText(e.target.value, value, loc);   // the text as entered: the form the box shows once saved
              x.update(c, () => x.edit(b.f, controlTexts(c, b.f, stored.length === 10 ? `${stored} 00:00:00` : stored, undefined, x.display).edit));
              el.current?.focus({ preventScroll: true });
            }} />
        </>}
      </div>
    );
  }
  return !mask && (c.height > 2 * lines || b?.f.type === 'longText' || prop(c, 'EnterKeyBehavior') === 'newLine') ? <textarea {...props} /> : <input {...props} />;
}
