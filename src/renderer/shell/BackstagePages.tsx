// File tab pages Access has: Home (new strip + recent), New (tiles), Open (Recent / Browse), Print. Backstage.tsx lays the menu out and picks the page.
import { Database, Eye, FilePlus2, FolderClosed, FolderOpen, History, Pin, PinOff, Printer, Search, X, Zap } from 'lucide-react';
import { useEffect, useMemo, useState, type MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { weekStartOf } from '../../shared/nav-view';
import { api } from '../bridge';
import { useErrorDialog } from './Modal';
import { folderList, groupRecent } from './open-groups';
import type { Settings } from './Backstage';

export const splitPath = (p: string) => {
  const i = Math.max(p.lastIndexOf('/'), p.lastIndexOf('\\'));
  return { name: p.slice(i + 1), dir: p.slice(0, i) };
};

/** The tiles of File › New: a blank base, then the sample bases the app ships. A runtime window (.basecraftr) creates none. */
function NewTiles(p: { onNew(): void; onTemplate(path: string): void }) {
  const { t } = useTranslation();
  const [tpl, setTpl] = useState<{ name: string; path: string }[]>([]);
  useEffect(() => { void api.app.templates().then(setTpl, () => setTpl([])); }, []);
  return (
    <div className="bs-tiles" data-testid="bs-tiles">
      <button type="button" className="bs-tile" data-testid="bs-new-blank" onClick={p.onNew}>
        <span className="bs-tile-art"><FilePlus2 className="ic-xl" aria-hidden /></span><span className="bs-tile-name">{t('backstage.blankDatabase')}</span>
      </button>
      {tpl.map((x) => (
        <button type="button" key={x.path} className="bs-tile" data-testid={`bs-template-${x.name}`} title={x.path} onClick={() => p.onTemplate(x.path)}>
          <span className="bs-tile-art"><Database className="ic-xl" aria-hidden /></span><span className="bs-tile-name">{x.name}</span>
        </button>
      ))}
    </div>
  );
}

export function NewPage(p: { onNew(): void; onTemplate(path: string): void }) {
  const { t } = useTranslation();
  return <section className="bs-panel bs-wide" data-testid="new-page"><h1>{t('backstage.new')}</h1><NewTiles {...p} /></section>;
}

export function HomePage(p: { runtime: boolean; settings: Settings | null; onNew(): void; onTemplate(path: string): void; onOpen(path?: string, shift?: boolean): void; onView(v: 'open'): void }) {
  const { t } = useTranslation();
  const showError = useErrorDialog();
  const recent = p.settings?.recentFiles ?? [];
  return (
    <section className="bs-panel bs-wide" data-testid="home-page">
      {!p.runtime && <><h1>{t('backstage.new')}</h1><NewTiles onNew={p.onNew} onTemplate={p.onTemplate} /></>}
      <h1 className="bs-subhead">{t('backstage.recent')}</h1>
      {recent.length && p.settings?.recentCount ? (
        <ul className="bs-recent">
          {recent.slice(0, p.settings.recentCount).map((f, i) => {
            const { name, dir } = splitPath(f);
            return (
              <li key={f} className="bs-recent-row">
                <button data-testid={`bs-recent-${i}`} className="bs-recent-item" title={f} onClick={(e) => p.onOpen(f, e.shiftKey)}>
                  <Database className="ic" aria-hidden />
                  <span className="bs-recent-text"><span className="bs-recent-name">{name}</span><span className="muted">{dir}</span></span>
                </button>
                {/* shell-05 (Access's « Remove from list »): a file that is gone stays in the list otherwise */}
                <button type="button" className="iconbtn bs-recent-remove" data-testid={`bs-remove-recent-${i}`} title={t('backstage.removeRecent')} aria-label={t('backstage.removeRecentOf', { name })}
                  onClick={() => { void removeRecent(p.settings!, f).catch((e: unknown) => void showError(e)); }}>
                  <X className="ic" aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>
      ) : <p className="muted">{t('backstage.noRecent')}</p>}
      <p><button type="button" className="btn" data-testid="bs-more-databases" onClick={() => p.onView('open')}>{t('backstage.moreDatabases')}</button></p>
    </section>
  );
}

/** Remove from list: the file leaves the recent list and its pin with it. */
const removeRecent = async (s: Settings, f: string) => {
  await api.app.setSetting('recentFiles', s.recentFiles.filter((x) => x !== f));
  if (s.pinnedFiles.includes(f)) await api.app.setSetting('pinnedFiles', s.pinnedFiles.filter((x) => x !== f));
};

export function OpenPage(p: { settings: Settings | null; onOpen(path?: string, shift?: boolean): void }) {
  const { t, i18n } = useTranslation();
  const showError = useErrorDialog();
  const [tab, setTab] = useState<'files' | 'folders'>('files');
  const [query, setQuery] = useState('');
  const recent = p.settings?.recentFiles ?? [], pinned = p.settings?.pinnedFiles ?? [];
  const [times, setTimes] = useState<Record<string, number | null>>({});
  const key = recent.join('\n');
  useEffect(() => {
    let live = true;
    if (recent.length) void api.app.fileTimes(recent).then((r) => { if (live) setTimes(Object.fromEntries(recent.map((f, i) => [f, r[i] ?? null]))); }, () => undefined);
    return () => { live = false; };
  }, [key]);  // eslint-disable-line react-hooks/exhaustive-deps
  const region = p.settings?.region ?? i18n.language;
  const when = (ms: number) => new Intl.DateTimeFormat(region, { dateStyle: 'medium', timeStyle: 'short' }).format(ms);
  const q = query.trim().toLowerCase();
  const shown = recent.filter((f) => !q || (tab === 'files' ? splitPath(f).name : f).toLowerCase().includes(q));
  const groups = useMemo(() => groupRecent(shown.map((path) => ({ path, mtime: times[path] ?? null })), pinned, new Date(), weekStartOf(region)), [shown.join('\n'), pinned.join('\n'), times, region]);  // eslint-disable-line react-hooks/exhaustive-deps
  const setSetting = (k: 'pinnedFiles', v: string[]) => api.app.setSetting(k, v).catch((e: unknown) => void showError(e));
  return (
    <section className="bs-panel bs-wide bs-openpage" data-testid="open-page">
      <h1>{t('backstage.open')}</h1>
      <div className="bs-openbody">
        <nav className="bs-opencats">
          <button type="button" className="bs-item is-active" data-testid="bs-open-recent" aria-current="true"><History className="ic" aria-hidden />{t('backstage.openPage.recent')}</button>
          <button type="button" className="bs-item" data-testid="bs-open-browse" onClick={(e: MouseEvent) => p.onOpen(undefined, e.shiftKey)}><FolderOpen className="ic" aria-hidden />{t('backstage.openPage.browse')}</button>
        </nav>
        <div className="bs-openlist">
          <label className="bs-search"><Search className="ic" aria-hidden />
            <input type="text" data-testid="bs-open-search" value={query} placeholder={t('backstage.openPage.search')} aria-label={t('backstage.openPage.search')} onChange={(e) => setQuery(e.target.value)} />
          </label>
          <div className="bs-tabs" role="tablist">
            {(['files', 'folders'] as const).map((k) => (
              <button type="button" key={k} role="tab" aria-selected={tab === k} className={`bs-tab${tab === k ? ' is-active' : ''}`} data-testid={`bs-open-tab-${k}`} onClick={() => setTab(k)}>{t(`backstage.openPage.${k}`)}</button>
            ))}
          </div>
          {!shown.length ? <p className="muted">{t(recent.length ? 'backstage.openPage.none' : 'backstage.noRecent')}</p> : tab === 'folders' ? (
            <ul className="bs-recent" data-testid="bs-open-folders">
              {folderList(shown).map((d) => (
                <li key={d} className="bs-recent-row">
                  <button type="button" className="bs-recent-item" data-testid="bs-open-folder" title={d} onClick={(e) => p.onOpen(undefined, e.shiftKey)}>
                    <FolderClosed className="ic" aria-hidden /><span className="bs-recent-text"><span className="bs-recent-name">{splitPath(d).name || d}</span><span className="muted">{d}</span></span>
                  </button>
                </li>
              ))}
            </ul>
          ) : groups.map((g) => (
            <div key={g.id} data-testid={`bs-open-group-${g.id}`}>
              <h2 className="bs-group">{t(`backstage.openPage.${g.id}`)}</h2>
              <ul className="bs-recent">
                {g.files.map(({ path: f, mtime }) => {
                  const { name, dir } = splitPath(f), i = recent.indexOf(f), isPinned = pinned.includes(f);
                  return (
                    <li key={f} className="bs-recent-row">
                      <button data-testid={`bs-open-recent-${i}`} className="bs-recent-item" title={f} onClick={(e) => p.onOpen(f, e.shiftKey)}>
                        <Database className="ic" aria-hidden />
                        <span className="bs-recent-text"><span className="bs-recent-name">{name}</span><span className="muted">{dir}</span></span>
                        {mtime !== null && <span className="bs-date muted">{when(mtime)}</span>}
                      </button>
                      <button type="button" className="iconbtn bs-recent-remove" data-testid={`bs-pin-${i}`} aria-pressed={isPinned} title={t(isPinned ? 'backstage.openPage.unpin' : 'backstage.openPage.pin')} aria-label={t(isPinned ? 'backstage.openPage.unpin' : 'backstage.openPage.pin') + ' ' + name}
                        onClick={() => setSetting('pinnedFiles', isPinned ? pinned.filter((x) => x !== f) : [...pinned, f])}>
                        {isPinned ? <PinOff className="ic" aria-hidden /> : <Pin className="ic" aria-hidden />}
                      </button>
                      <button type="button" className="iconbtn bs-recent-remove" data-testid={`bs-remove-recent-${i}`} title={t('backstage.removeRecent')} aria-label={t('backstage.removeRecentOf', { name })}
                        onClick={() => { void removeRecent(p.settings!, f).catch((e: unknown) => void showError(e)); }}>
                        <X className="ic" aria-hidden />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export type PrintCommand = 'quick' | 'print' | 'preview';
/** File › Print: the three commands of Access's page, for the active report or form (`kind`; null: none to print). */
export function PrintPage(p: { kind: 'report' | 'form' | null; onPrint(c: PrintCommand): void }) {
  const { t } = useTranslation();
  const cmds: { id: PrintCommand; Icon: typeof Printer; off: boolean }[] = [
    { id: 'quick', Icon: Zap, off: !p.kind }, { id: 'print', Icon: Printer, off: !p.kind },
    { id: 'preview', Icon: Eye, off: p.kind !== 'report' },   // a form has no print preview here
  ];
  return (
    <section className="bs-panel" data-testid="print-page">
      <h1>{t('backstage.print')}</h1>
      <div className="bs-printcmds">
        {cmds.map(({ id, Icon, off }) => (
          <button type="button" key={id} className="bs-printcmd" data-testid={`bs-print-${id}`} disabled={off} onClick={() => p.onPrint(id)}>
            <Icon className="ic-xl" aria-hidden /><span className="bs-printcmd-text"><span className="bs-printcmd-title">{t(`backstage.printPage.${id}`)}</span><span className="muted">{t(`backstage.printPage.${id}Desc`)}</span></span>
          </button>
        ))}
      </div>
      {!p.kind && <p className="muted">{t('backstage.printPage.noDoc')}</p>}
    </section>
  );
}
