import { describe, expect, it } from 'vitest';
import type { GalleryTemplate } from '../../shared/api';
import { categoriesOf, filterTemplates } from './template-filter';

const t = (id: string, category: string, title: string, description = '', tags: string[] = []): GalleryTemplate => ({ id, series: 'tutorial', order: 1, icon: '', category, title, description, tags, download: false, size: 1 });
const all = [t('a', 'Tutoriels', 'Requêtes avancées', 'Union et sous-requêtes', ['sql']), t('b', 'Finances', 'Budget du foyer', 'Suivi mensuel', ['épargne']), t('c', 'Finances', 'Prêts', 'Amortissement')];

describe('gallery filter', () => {
  it('ignores case and accents in title, description and tags', () => {
    expect(filterTemplates(all, null, 'REQUETES').map((x) => x.id)).toEqual(['a']);
    expect(filterTemplates(all, null, 'epargne').map((x) => x.id)).toEqual(['b']);
    expect(filterTemplates(all, null, 'amortissement').map((x) => x.id)).toEqual(['c']);
  });
  it('needs every word, and combines with a category', () => {
    expect(filterTemplates(all, null, 'budget mensuel').map((x) => x.id)).toEqual(['b']);
    expect(filterTemplates(all, null, 'budget union')).toEqual([]);
    expect(filterTemplates(all, 'Finances', '').map((x) => x.id)).toEqual(['b', 'c']);
    expect(filterTemplates(all, 'Tutoriels', 'budget')).toEqual([]);
  });
  it('lists categories in order of first appearance', () => { expect(categoriesOf(all)).toEqual(['Tutoriels', 'Finances']); });
});
