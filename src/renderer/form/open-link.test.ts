import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ModalApi } from '../shell/Modal';

const open = vi.fn(async () => {});
const shell = { contentEnabled: vi.fn(() => true), dispatch: vi.fn(async () => true) };
const blocked = vi.fn();
vi.mock('../macro/macro-shell', () => ({ currentShell: () => shell }));
vi.mock('../shell/Banners', () => ({ contentBlocked: () => blocked() }));
const dialog = vi.fn(async () => ({ text: 'T', address: 'https://a.b', sub: '', tip: '' }));
vi.mock('../shell/EditHyperlinkDialog', () => ({ editHyperlink: () => dialog() }));
vi.mock('../bridge', () => ({ api: { app: { openHyperlink: (u: string) => open(u) } } }));

const { openHyperlink, followLink, linkOf, openLinkValue, typedOverLink, mayEditLink, editBoundLink } = await import('./open-link');
const modal = (answer: 'yes' | 'no') => ({ confirm: vi.fn(async () => answer) }) as unknown as ModalApi & { confirm: ReturnType<typeof vi.fn> };

describe('openHyperlink', () => {
  beforeEach(() => open.mockClear());
  it('asks the first time, then opens the same address without asking again', async () => {
    const m = modal('yes');
    expect(await openHyperlink(m, 'https://example.com/a')).toBe(true);
    expect(await openHyperlink(m, ' https://example.com/a ')).toBe(true);
    expect(m.confirm).toHaveBeenCalledTimes(1);
    expect(m.confirm).toHaveBeenCalledWith(expect.objectContaining({ messageKey: 'hyperlink.open', params: { url: 'https://example.com/a' } }));
    expect(open).toHaveBeenCalledTimes(2);
    expect(open).toHaveBeenCalledWith('https://example.com/a');
  });
  it('opens nothing when the user declines', async () => {
    expect(await openHyperlink(modal('no'), 'https://example.com/declined')).toBe(false);
    expect(open).not.toHaveBeenCalled();
  });
  it('never asks, never opens, a file: address or any other scheme', async () => {
    const m = modal('yes');
    for (const bad of ['file:///C:/Windows/notepad.exe', 'javascript:alert(1)', 'ms-msdt:/id x', 'notepad.exe']) expect(await openHyperlink(m, bad), bad).toBe(false);
    expect(open).not.toHaveBeenCalled();
    expect(m.confirm).toHaveBeenCalledTimes(4);   // the refusal message only
    expect(m.confirm).not.toHaveBeenCalledWith(expect.objectContaining({ messageKey: 'hyperlink.open' }));
  });
});

describe('openLinkValue (the value of a Hyperlink field)', () => {
  beforeEach(() => { open.mockClear(); shell.contentEnabled.mockReturnValue(true); blocked.mockClear(); });
  it('opens the address of the four parts, after the confirmation', async () => {
    const m = modal('yes');
    expect(await openLinkValue(m, 'Home#https://example.com/v#top#tip')).toBe(true);
    expect(open).toHaveBeenCalledWith('https://example.com/v#top');
    expect(await openLinkValue(m, 'Mail#mailto:a@b.org#')).toBe(true);
    expect(await openLinkValue(m, 'www.example.org/x')).toBe(true);
    expect(open).toHaveBeenLastCalledWith('http://www.example.org/x');
  });
  it('does nothing while content is not enabled; a file or UNC address is refused, never opened', async () => {
    shell.contentEnabled.mockReturnValue(false);
    expect(await openLinkValue(modal('yes'), 'https://example.com/z')).toBe(false);
    expect(blocked).toHaveBeenCalled();
    shell.contentEnabled.mockReturnValue(true);
    for (const v of ['#C:\Windows\notepad.exe#', 'x#\\srv\s\a.docx#', 'a.pdf', 'Doc#file:///C:/a.pdf#']) expect(await openLinkValue(modal('yes'), v), v).toBe(false);
    expect(open).not.toHaveBeenCalled();
    expect(await openLinkValue(modal('yes'), '')).toBe(false);
  });
});

describe('an object link held in data', () => {
  beforeEach(() => { open.mockClear(); shell.dispatch.mockClear(); shell.contentEnabled.mockReturnValue(true); });
  it('never opens an object of the base, whatever it names', async () => {
    for (const v of ['##Table X', '##Query Q', '#x#Form F', '#   #Report R', 'T#  #form F#tip']) {
      const m = modal('yes');
      expect(await openLinkValue(m, v), v).toBe(false);
      expect(m.confirm, v).toHaveBeenCalledWith(expect.objectContaining({ messageKey: 'hyperlink.invalid' }));
    }
    expect(shell.dispatch).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
  });
  it('a label\'s Sub Address, set by the designer, still opens its form', async () => {
    expect(await followLink(modal('yes'), { address: '', sub: 'Form F' })).toBe(true);
    expect(shell.dispatch).toHaveBeenCalledWith({ type: 'open', kind: 'form', name: 'F', mode: 'run' });
  });
  it('a web address with a fragment opens with the fragment', async () => {
    expect(await openLinkValue(modal('yes'), 'https://a.org/page#section')).toBe(true);
    expect(open).toHaveBeenLastCalledWith('https://a.org/page#section');
  });
});

describe('followLink', () => {
  beforeEach(() => { open.mockClear(); shell.dispatch.mockClear(); shell.contentEnabled.mockReturnValue(true); blocked.mockClear(); });
  it('does nothing while content is not enabled', async () => {
    shell.contentEnabled.mockReturnValue(false);
    expect(await followLink(modal('yes'), { address: 'https://example.com/x', sub: '' })).toBe(false);
    expect(await followLink(modal('yes'), { address: '', sub: 'Form Orders' })).toBe(false);
    expect(open).not.toHaveBeenCalled();
    expect(shell.dispatch).not.toHaveBeenCalled();
    expect(blocked).toHaveBeenCalledTimes(2);
  });
  it('opens an object of the base named by the Sub Address, a web address through the one check', async () => {
    expect(await followLink(modal('yes'), { address: '', sub: 'Report Sales' })).toBe(true);
    expect(shell.dispatch).toHaveBeenCalledWith({ type: 'open', kind: 'report', name: 'Sales', mode: 'run' });
    expect(await followLink(modal('yes'), { address: 'file:///C:/x.exe', sub: '' })).toBe(false);
    expect(open).not.toHaveBeenCalled();
  });
  it('a label, a command button and an image have a link, a text box has none', () => {
    const c = (kind: string, props: Record<string, unknown>) => ({ kind, name: 'c', props }) as never;
    expect(linkOf(c('commandButton', { HyperlinkAddress: ' mailto:a@b.fr ' }))).toEqual({ address: 'mailto:a@b.fr', sub: '' });
    expect(linkOf(c('image', { HyperlinkSubAddress: 'Form A' }))).toEqual({ address: '', sub: 'Form A' });
    expect(linkOf(c('textBox', { HyperlinkAddress: 'https://x.fr' }))).toBeNull();
  });
});

describe('typedOverLink (a key typed over a displayed link)', () => {
  const key = (k: string, o: Partial<{ ctrlKey: boolean; altKey: boolean; metaKey: boolean; altGr: boolean }> = {}) =>
    typedOverLink({ key: k, ctrlKey: !!o.ctrlKey, altKey: !!o.altKey, metaKey: !!o.metaKey, getModifierState: (m) => m === 'AltGraph' && !!o.altGr });
  it('a character replaces the link, with or without AltGr (which reports Ctrl+Alt)', () => {
    expect(key('a')).toBe('a');
    for (const k of ['@', '#', '\\', '€', '{', '[']) expect(key(k, { ctrlKey: true, altKey: true, altGr: true }), k).toBe(k);
  });
  it('a real Ctrl or Alt shortcut, and a named key, do not', () => {
    expect(key('v', { ctrlKey: true })).toBeNull();
    expect(key('x', { altKey: true })).toBeNull();
    expect(key('a', { ctrlKey: true, altKey: true })).toBeNull();
    expect(key('Enter')).toBeNull();
  });
});

describe('mayEditLink / editBoundLink', () => {
  it('an entry to Edit Hyperlink needs a form, base and control that are not read-only, locked or disabled', () => {
    expect(mayEditLink({})).toBe(true);
    expect(mayEditLink({ ro: true })).toBe(false);
    expect(mayEditLink({ disabled: true })).toBe(false);
    expect(mayEditLink({ readOnly: true })).toBe(false);
  });
  it('a locked control never opens the dialog nor writes; an editable one writes', async () => {
    const write = vi.fn();
    dialog.mockClear();
    await editBoundLink(modal('yes'), '', write, { readOnly: true });
    expect(dialog).not.toHaveBeenCalled();
    expect(write).not.toHaveBeenCalled();
    await editBoundLink(modal('yes'), '', write, {});
    expect(write).toHaveBeenCalledTimes(1);
  });
});
