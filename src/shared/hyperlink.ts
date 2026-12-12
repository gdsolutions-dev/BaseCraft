// A hyperlink typed by the base author (a label's HyperlinkAddress): only web and mail links may leave the app. Checked in the
// renderer before asking and again in the main process before opening (a received base is not trusted).
const SCHEMES = ['http:', 'https:', 'mailto:'];
const MAX_LENGTH = 2048;

/** The URL to open (normalised), or null: not http:, https: or mailto:, empty, too long, or holding a control character. */
export function safeUrl(text: unknown): string | null {
  if (typeof text !== 'string') return null;
  const s = text.trim();
  if (!s || s.length > MAX_LENGTH || /[\u0000-\u001f\u007f]/.test(s)) return null;
  let u: URL;
  try { u = new URL(s); } catch { return null; }
  if (!SCHEMES.includes(u.protocol)) return null;
  if (u.protocol !== 'mailto:' && (!u.hostname || u.username || u.password)) return null;   // no credentials in a link
  return u.href;
}

/** An object of the base a link names in its Sub Address (« Form Orders »): what Access writes when the Address is empty. */
export function objectLink(address: unknown, sub: unknown): { kind: 'form' | 'report' | 'table' | 'query'; name: string } | null {
  if (typeof address === 'string' && address.trim() !== '') return null;
  const m = typeof sub === 'string' ? /^(form|report|table|query)\s+(.+)$/i.exec(sub.trim()) : null;
  return m ? { kind: m[1]!.toLowerCase() as 'form', name: m[2]!.trim() } : null;
}

// The Hyperlink data type (Access): one string, « text#address#subaddress#screentip ». Parts may be empty. A value without the form is a
// plain address (and its own display text). The value is stored whole; only the shown text, the click and the edit dialog split it.
export interface LinkValue { text: string; address: string; sub: string; tip: string }

// A value of a Hyperlink field with a # is always in the four-part form (Access's rule), a literal # in a part is written %23; a value
// with no # is its own text and address.
const enc = (s: string) => s.replace(/%/g, '%25').replace(/#/g, '%23');
const dec = (s: string) => s.replace(/%(23|25)/gi, (_, h: string) => (h === '23' ? '#' : '%'));   // one pass: %2523 is the text %23

const ABSOLUTE = /^(https?:|mailto:)/i;

/** A web or mail address followed by a fragment (`https://a.org/page#section`), not a four-part value: the part before the first # is an
 *  absolute address and the value has exactly one #. Read as that address and its sub address. */
function fragmentForm(v: string): LinkValue | null {
  const at = v.indexOf('#');
  if (v.indexOf('#', at + 1) >= 0) return null;   // two or more # : the four-part form, whatever its parts look like
  const first = v.slice(0, at).trim();
  if (!ABSOLUTE.test(first)) return null;
  const rest = v.slice(at + 1);
  return { text: '', address: first, sub: rest.trim(), tip: '' };
}

export function parseLink(value: string): LinkValue {
  const v = value ?? '';
  if (!v.includes('#')) return { text: '', address: v.trim(), sub: '', tip: '' };
  const f = fragmentForm(v);
  if (f) return f;
  const [text, address, sub, ...tip] = v.split('#');
  return { text: dec((text ?? '').trim()), address: (address ?? '').trim(), sub: dec((sub ?? '').trim()), tip: dec(tip.join('#').trim()) };
}

/** What a cell shows: the text, else the address, else the sub address. */
export function linkText(value: string): string {
  const l = parseLink(value);
  return l.text || l.address || l.sub;
}

/** The stored string of a link. A # of the address starts the sub address (a web fragment), as Access does; a # elsewhere is written %23.
 *  A bare address (or one equal to its text) is stored plain. */
export function formatLink(l: LinkValue): string {
  let address = l.address.trim(), sub = l.sub.trim();
  const at = address.indexOf('#');
  if (at >= 0) { if (!sub) sub = address.slice(at + 1); address = address.slice(0, at); }
  const text = enc(l.text.trim()), tip = enc(l.tip.trim());
  sub = enc(sub);
  if (!address && !sub && !text && !tip) return '';
  if (!sub && !tip && address && (text === '' || text === address)) return address;
  return `${text}#${address}#${sub}${tip ? `#${tip}` : ''}`;
}

/** The value as Access's Hyperlink field stores it (export): a value in the four-part form as it is, a plain address as « address#address# ». */
export function accessLink(value: string): string {
  const v = value.trim();
  if (v === '' || v.includes('#')) return value;
  const one = v;
  return `${one}#${one}#`;
}

/** What Access stores when a user types `text` in a Hyperlink field: a web address gets http://, a mail address mailto:. */
export function typedLink(text: string): string {
  const t = text.trim();
  if (t.includes('#')) { const f = fragmentForm(t); return f ? formatLink(f) : t; }   // a web address with a fragment is stored in four parts
  if (/^www\.\S+$/i.test(t)) return `http://${t}`;
  if (/^[^\s@#:]+@[^\s@#:]+\.[^\s@#:]+$/.test(t)) return `mailto:${t}`;
  return t;
}
