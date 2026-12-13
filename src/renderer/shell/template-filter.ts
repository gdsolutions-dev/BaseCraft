// File › New: which gallery entries a category chip and a search text keep.
import type { GalleryTemplate } from '../../shared/api';

/** Lower case without accents: « Requêtes » and « requetes » match. */
export const fold = (s: string): string => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** The entries of `category` (null: all) whose title, tags or description contain every word of `query`. */
export function filterTemplates(all: GalleryTemplate[], category: string | null, query: string): GalleryTemplate[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  return all.filter((t) => {
    if (category !== null && t.category !== category) return false;
    const hay = fold(`${t.title} ${t.tags.join(' ')} ${t.description}`);
    return words.every((w) => hay.includes(w));
  });
}

/** The categories in order of first appearance. */
export const categoriesOf = (all: GalleryTemplate[]): string[] => [...new Set(all.map((t) => t.category).filter(Boolean))];
