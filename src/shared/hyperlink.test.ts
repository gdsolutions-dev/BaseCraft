import { describe, expect, it } from 'vitest';
import { safeUrl, parseLink, formatLink, typedLink, linkText } from './hyperlink';

describe('safeUrl', () => {
  it('accepts http, https and mailto links', () => {
    expect(safeUrl('https://example.com/a?b=1')).toBe('https://example.com/a?b=1');
    expect(safeUrl('  HTTP://Example.com  ')).toBe('http://example.com/');
    expect(safeUrl('mailto:ana@example.com')).toBe('mailto:ana@example.com');
  });
  it('refuses every other scheme, and what is not a URL', () => {
    for (const bad of ['file:///C:/Windows/system32/calc.exe', 'javascript:alert(1)', 'data:text/html,x', 'ftp://example.com', 'smb://host/share', 'ms-msdt:/id x',
      'C:\\Windows\\notepad.exe', '\\\\host\\share', 'www.example.com', 'example.com', '', '   ', 'https://', 'https://user:pw@example.com', 'https://a.com/\nx',
      'https://a.com/' + 'x'.repeat(2100)]) expect(safeUrl(bad), bad).toBeNull();
    for (const bad of [null, undefined, 3, {}, ['https://a.com']]) expect(safeUrl(bad)).toBeNull();
  });
});

describe('objectLink', () => {
  it('an empty Address with « Form X » in the Sub Address names an object of the base', async () => {
    const { objectLink } = await import('./hyperlink');
    expect(objectLink('', 'Form Orders')).toEqual({ kind: 'form', name: 'Orders' });
    expect(objectLink(undefined, ' query  Late orders ')).toEqual({ kind: 'query', name: 'Late orders' });
    expect(objectLink('https://x.fr', 'Form Orders')).toBeNull();
    expect(objectLink('', 'Macro Go')).toBeNull();
  });
});

describe('parseLink / formatLink / linkText (Access\'s text#address#subaddress#screentip)', async () => {
  const { parseLink, formatLink, linkText, typedLink, accessLink } = await import('./hyperlink');
  const L = (text: string, address: string, sub = '', tip = '') => ({ text, address, sub, tip });
  it.each([
    ['https://example.com', L('', 'https://example.com')],
    ['#C:\\docs\\Classeur1.xlsx#', L('', 'C:\\docs\\Classeur1.xlsx')],
    ['Site#https://example.org/p?a=1#sub1#tip1', L('Site', 'https://example.org/p?a=1', 'sub1', 'tip1')],
    ['https://x.org#https://x.org#', L('https://x.org', 'https://x.org')],
    ['Chapter##Form Clients', L('Chapter', '', 'Form Clients')],
    ['Home#intranet#', L('Home', 'intranet')],
    ['Doc#docs\readme#', L('Doc', 'docs\readme')],
    ['Doc#..\a#Sheet1#a%23b', L('Doc', '..\a', 'Sheet1', 'a#b')],
    ['C%23 book#https://a.org#', L('C# book', 'https://a.org')],
    ['', L('', '')],
    ['##', L('', '')],
    ['Mail#mailto:ana@example.com#', L('Mail', 'mailto:ana@example.com')],
    ['Share#\\\\srv\\share\\a.docx#', L('Share', '\\\\srv\\share\\a.docx')],
    ['Rel#..\\docs\\a.pdf#', L('Rel', '..\\docs\\a.pdf')],
    ['Rel#a.pdf##tip', L('Rel', 'a.pdf', '', 'tip')],
    ['Home#www.example.com#', L('Home', 'www.example.com')],
    ['  https://a.org  ', L('', 'https://a.org')],
  ])('parses %j', (v, want) => expect(parseLink(v)).toEqual(want));

  it('shows the text, else the address, else the sub address', () => {
    expect(linkText('Site#https://a.org#')).toBe('Site');
    expect(linkText('#https://a.org#')).toBe('https://a.org');
    expect(linkText('##Form Clients')).toBe('Form Clients');
    expect(linkText('plain')).toBe('plain');
    expect(linkText('')).toBe('');
  });

  it('formats: a bare address stays a plain value, anything else takes the four parts', () => {
    expect(formatLink(L('', 'https://a.org'))).toBe('https://a.org');
    expect(formatLink(L('https://a.org', 'https://a.org'))).toBe('https://a.org');
    expect(formatLink(L('Site', 'https://a.org'))).toBe('Site#https://a.org#');
    expect(formatLink(L('Site', 'https://a.org', 's', 't'))).toBe('Site#https://a.org#s#t');
    expect(formatLink(L('', 'a.pdf', '', 'tip'))).toBe('#a.pdf##tip');
    expect(formatLink(L('', '', 'Form X'))).toBe('##Form X');
    expect(formatLink(L('', ''))).toBe('');
    expect(formatLink(L('C# book', 'https://a.org'))).toBe('C%23 book#https://a.org#');          // a # in a part is written %23
  });
  it('splits a # of the address into the sub address, as Access does', () => {
    expect(formatLink(L('P', 'https://a.org/p#top'))).toBe('P#https://a.org/p#top');
  });
  it('round-trips', () => {
    for (const v of ['https://a.org', 'Site#https://a.org#', 'Site#https://a.org#s#t', '#a.pdf##tip', '##Form X', 'x#\\\\srv\\a.docx#']) expect(formatLink(parseLink(v))).toBe(v);
    const long = 'https://a.org/' + 'x'.repeat(5000);
    expect(parseLink(`T#${long}#`).address).toBe(long);
  });
  it('export to Access: the four parts as they are, a plain address doubled', () => {
    expect(accessLink('Site#https://a.org#s#t')).toBe('Site#https://a.org#s#t');
    expect(accessLink('https://a.org')).toBe('https://a.org#https://a.org#');
    expect(accessLink('Home#intranet#')).toBe('Home#intranet#');
    expect(accessLink('')).toBe('');
  });
  it('typed text: Access adds http:// to a web address and mailto: to a mail address', () => {
    expect(typedLink('www.example.com')).toBe('http://www.example.com');
    expect(typedLink('ana@example.com')).toBe('mailto:ana@example.com');
    expect(typedLink('https://a.org')).toBe('https://a.org');
    expect(typedLink('hello')).toBe('hello');
    expect(typedLink('Site#www.a.org#')).toBe('Site#www.a.org#');
  });
});

describe('a web address with a fragment', () => {
  it('is read as the address and its sub address, not as text and address', () => {
    expect(parseLink('https://a.org/page#section')).toMatchObject({ text: '', address: 'https://a.org/page', sub: 'section' });
    expect(parseLink('https://a.org/#/route/x')).toMatchObject({ address: 'https://a.org/', sub: '/route/x' });
    expect(linkText('https://a.org/page#section')).toBe('https://a.org/page');
  });
  it('a well-formed four-part value is still four-part', () => {
    expect(parseLink('https://a.org#https://b.org/x#top#tip')).toMatchObject({ text: 'https://a.org', address: 'https://b.org/x', sub: 'top', tip: 'tip' });
    expect(parseLink('Home#intranet#')).toMatchObject({ text: 'Home', address: 'intranet' });
  });
  it('a value with two or more # is four-part, whatever its second part looks like', () => {
    expect(parseLink('https://a.org#docs/page.htm#')).toMatchObject({ text: 'https://a.org', address: 'docs/page.htm' });
    expect(parseLink('https://a.org#ftp://x#')).toMatchObject({ text: 'https://a.org', address: 'ftp://x' });
    expect(parseLink('https://a.org#section')).toMatchObject({ text: '', address: 'https://a.org', sub: 'section' });
  });
  it('typed, it is stored in four parts with the fragment in the sub address, and reads back the same', () => {
    const stored = typedLink('https://a.org/page#section');
    expect(stored).toBe('#https://a.org/page#section');
    expect(parseLink(stored)).toMatchObject({ address: 'https://a.org/page', sub: 'section' });
    expect(formatLink(parseLink(stored))).toBe(stored);
    expect(formatLink(parseLink('https://a.org/page#section'))).toBe(stored);
  });
});

describe('a literal % or %23 in a part', () => {
  it('round trips', () => {
    for (const text of ['a%23b', '100%', '%25', 'x%2523']) {
      const l = { text, address: 'https://a.org', sub: `s${text}`, tip: `t${text}` };
      expect(parseLink(formatLink(l))).toEqual(l);
    }
    expect(formatLink({ text: 'a%23b', address: 'x.org', sub: '', tip: '' })).toBe('a%2523b#x.org#');
  });
});
