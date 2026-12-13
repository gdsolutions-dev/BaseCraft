// File › New and Home: a blank base, the tutorials, then the templates of catalog.json (some downloaded on demand), with category chips and a search box.
import {
  Banknote, Bike, Binoculars, BookOpen, Boxes, Briefcase, Building2, CalendarDays, Calculator, Car, ChefHat, Coins, Compass, Contact, CreditCard, Database, Dumbbell, Download, Factory, FileSpreadsheet, FilePlus2,
  FileText, FlaskConical, Flower2, Film, Gauge, GitMerge, GraduationCap, Handshake, Headset, HeartPulse, Home, KanbanSquare, Landmark, Layers, LayoutPanelTop, Leaf, Library, LifeBuoy, Map as MapIcon, MapPin, Megaphone, Microscope, Music,
  Network, Package, Palette, PiggyBank, Plane, Receipt, School, Search, ShoppingBag, ShoppingCart, Sprout, Stamp, Store, Table2, Target, Thermometer, Ticket, Timer, TrendingUp, Truck, Users, Utensils, Wallet, Warehouse, Wine, Wrench,
  CloudSun, Bird, Guitar, Repeat, Ruler, TestTube, X, FileBarChart, MousePointerClick, FileCode, ChartColumn, Share2, type LucideIcon,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { GalleryTemplate } from '../../shared/api';
import { api } from '../bridge';
import { bcErrorCode, useErrorDialog } from './Modal';
import { categoriesOf, filterTemplates } from './template-filter';

/** The lucide icons the catalog may name (an explicit map: the whole set is not bundled). Unknown name: Database. */
export const GALLERY_ICONS: Record<string, LucideIcon> = {
  Banknote, Guitar, Repeat, Ruler, TestTube, FileBarChart, MousePointerClick, FileCode, ChartColumn, Share2, Bike, Binoculars, BookOpen, Boxes, Briefcase, Building2, CalendarDays, Calculator, Car, ChefHat, CloudSun, Bird, Coins, Compass, Contact, CreditCard, Database, Dumbbell, Factory, FileSpreadsheet, FileText, FlaskConical, Flower2, Film,
  Gauge, GitMerge, GraduationCap, Handshake, Headset, HeartPulse, Home, KanbanSquare, Landmark, Layers, LayoutPanelTop, Leaf, Library, LifeBuoy, Map: MapIcon, MapPin, Megaphone, Microscope, Music, Network, Package, Palette, PiggyBank, Plane,
  Receipt, School, Search, ShoppingBag, ShoppingCart, Sprout, Stamp, Store, Table2, Target, Thermometer, Ticket, Timer, TrendingUp, Truck, Users, Utensils, Wallet, Warehouse, Wine, Wrench,
};

const HOME_COUNT = 5;

function Tile(p: { tpl: GalleryTemplate; busy: { id: string; received: number } | null; locked: boolean; onPick(tpl: GalleryTemplate): void; onCancel(): void }) {
  const { t } = useTranslation();
  const { tpl, busy } = p;
  const Icon = GALLERY_ICONS[tpl.icon] ?? Database;
  const mine = busy?.id === tpl.id;
  const pct = mine ? Math.min(100, Math.round((busy.received / tpl.size) * 100)) : 0;
  return (
    <button type="button" className={`bs-tile bs-gtile${mine ? ' is-busy' : ''}`} data-testid={`bs-template-${tpl.id}`} title={tpl.description || tpl.title} disabled={p.locked && !mine} aria-busy={mine}
      onClick={() => (mine ? p.onCancel() : p.onPick(tpl))}>
      <span className="bs-tile-art">
        <Icon className="ic-xl" aria-hidden />
        {tpl.download && !mine && <span className="bs-tile-badge" data-testid={`bs-download-${tpl.id}`} title={t('backstage.gallery.download')}><Download className="ic" aria-hidden /></span>}
        {mine && <span className="bs-tile-progress" data-testid={`bs-progress-${tpl.id}`} aria-hidden><span style={{ width: `${pct}%` }} /></span>}
      </span>
      <span className="bs-tile-name">{tpl.title}</span>
      <span className="bs-tile-desc">{mine ? t('backstage.gallery.clickToCancel', { percent: pct }) : tpl.description}</span>
    </button>
  );
}

/** The gallery. `compact` (Home): the blank base, the first entries and a link to File › New. A runtime window (.basecraftr) creates none. */
export function TemplateGallery(p: { compact?: boolean; onNew(): void; onTemplate(id: string): void; onMore?(): void }) {
  const { t } = useTranslation();
  const showError = useErrorDialog();
  const [all, setAll] = useState<GalleryTemplate[]>([]);
  const [category, setCategory] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState<{ id: string; received: number } | null>(null);
  useEffect(() => { void api.app.templates().then(setAll, () => setAll([])); }, []);
  useEffect(() => api.app.onTemplateProgress((e) => setBusy((b) => (b && b.id === e.id ? { id: e.id, received: e.received } : b))), []);
  const shown = useMemo(() => filterTemplates(all, category, query), [all, category, query]);
  const categories = useMemo(() => categoriesOf(all), [all]);
  const pick = (tpl: GalleryTemplate) => {
    if (!tpl.download) { p.onTemplate(tpl.id); return; }
    setBusy({ id: tpl.id, received: 0 });
    void api.app.downloadTemplate(tpl.id).then(() => { setAll((a) => a.map((x) => (x.id === tpl.id ? { ...x, download: false } : x))); setBusy(null); p.onTemplate(tpl.id); },
      (e: unknown) => { setBusy(null); if (bcErrorCode(e) !== 'templateCancelled') void showError(e); });
  };
  const tile = (x: GalleryTemplate) => <Tile key={x.id} tpl={x} busy={busy} locked={busy !== null} onPick={pick} onCancel={() => void api.app.cancelTemplateDownload()} />;
  const blank = (
    <button type="button" className="bs-tile bs-gtile" data-testid="bs-new-blank" onClick={p.onNew}>
      <span className="bs-tile-art"><FilePlus2 className="ic-xl" aria-hidden /></span><span className="bs-tile-name">{t('backstage.blankDatabase')}</span>
      <span className="bs-tile-desc">{t('backstage.gallery.blankHint')}</span>
    </button>
  );
  if (p.compact) {
    return (
      <div className="bs-tiles bs-gallery" data-testid="bs-tiles">
        {blank}{all.slice(0, HOME_COUNT).map(tile)}
        {all.length > HOME_COUNT && <button type="button" className="bs-tile bs-gtile" data-testid="bs-more-templates" onClick={p.onMore}><span className="bs-tile-art"><Layers className="ic-xl" aria-hidden /></span><span className="bs-tile-name">{t('backstage.gallery.more')}</span></button>}
      </div>
    );
  }
  const tutorials = shown.filter((x) => x.series === 'tutorial'), templates = shown.filter((x) => x.series === 'template');
  return (
    <div className="bs-gallery" data-testid="bs-tiles">
      <div className="bs-gallery-bar">
        <label className="bs-search"><Search className="ic" aria-hidden />
          <input type="text" data-testid="bs-template-search" value={query} placeholder={t('backstage.gallery.search')} aria-label={t('backstage.gallery.search')} onChange={(e) => setQuery(e.target.value)} />
          {query && <button type="button" className="iconbtn" aria-label={t('backstage.gallery.clear')} onClick={() => setQuery('')}><X className="ic" aria-hidden /></button>}
        </label>
        {categories.length > 1 && (
          <div className="bs-chips" role="group" aria-label={t('backstage.gallery.categories')}>
            {[null, ...categories].map((c) => (
              <button type="button" key={c ?? '*'} className={`bs-chip${category === c ? ' is-active' : ''}`} aria-pressed={category === c} data-testid={`bs-chip-${c ?? 'all'}`} onClick={() => setCategory(c)}>{c ?? t('backstage.gallery.all')}</button>
            ))}
          </div>
        )}
      </div>
      <div className="bs-tiles">{blank}</div>
      {tutorials.length > 0 && <><h2 className="bs-ghead" data-testid="bs-group-tutorials">{t('backstage.gallery.tutorials')}</h2><div className="bs-tiles">{tutorials.map(tile)}</div></>}
      {templates.length > 0 && <><h2 className="bs-ghead" data-testid="bs-group-templates">{t('backstage.gallery.templates')}</h2><div className="bs-tiles">{templates.map(tile)}</div></>}
      {shown.length === 0 && all.length > 0 && <p className="muted" data-testid="bs-gallery-empty">{t('backstage.gallery.noResult')}</p>}
    </div>
  );
}
