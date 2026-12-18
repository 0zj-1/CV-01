import type { Project } from '../content/projects/types';

export type Group = { id: string; slug: string; en: string; zh: string };
export const categories: Group[] = [
  { id: 'brand', slug: 'brand', en: 'Brand', zh: '品牌設計' },
  { id: 'graphic-design', slug: 'graphic', en: 'Graphic', zh: '平面設計' },
  { id: '3d', slug: '3d', en: '3D & CGI', zh: '三維視覺' },
  { id: 'interaction', slug: 'code', en: 'Creative Coding', zh: '創意編程' },
];

export type Category = string;
// Presence means membership. Zero is the first position, not an unchecked box.
export type CategoryOrder = Partial<Record<Category, number>>;

export function isCategory(value: unknown, groups = categories): value is Category {
  return groups.some(category => category.id === value);
}

export function categoryFromPath(segment: string, groups = categories) {
  // vinext may pass an encoded space through to the dynamic segment.
  const slug = segment.replaceAll('%20', ' ').trim().toLowerCase().replace(/\s+/g, '-');
  const legacyId = slug === 'motion' ? '3d' :
    slug === 'graph-design' || slug === 'graphic-design' ? 'graphic-design' :
    slug === 'interaction' ? 'interaction' : undefined;
  return groups.find(c => c.slug === slug) ?? groups.find(c => c.id === legacyId);
}

// First-read defaults for the published portfolio and original demo projects.
// Once saved, even an empty selection takes precedence over these defaults.
const initialSlugs: Record<Category, string[]> = {
  brand: ['0', 'project-02', 'creative', 'dongjiu', 'project-01'],
  '3d': ['ktea-3d-ai-visualisation', 'dongjiu', '0', 'nightmare-dealer', 'project-03', 'project-04'],
  'graphic-design': ['creative', 'project-02', 'dongjiu', 'project-05'],
  interaction: ['o', 'under-the-mask', 'creative', 'project-06'],
};

export function initialCategoryOrder(slug: string): CategoryOrder {
  const order: CategoryOrder = {};
  for (const category of categories) {
    const index = initialSlugs[category.id].indexOf(slug);
    if (index >= 0) order[category.id] = index;
  }
  return order;
}

export function inCategory<T extends Project>(projects: T[], category?: Category) {
  if (!category) return projects;
  return projects.filter(p => p.categoryOrder?.[category] !== undefined)
    .sort((a, b) => a.categoryOrder![category]! - b.categoryOrder![category]! || a.id - b.id);
}

export function worksHref(category?: Category, list = false) {
  const query = list ? '?view=index' : '';
  return category ? '/' + category + query : '/' + query + '#selected-works';
}

export function projectHref(slug: string, category?: Category, list = false) {
  const query = new URLSearchParams();
  if (category) query.set('from', category);
  if (list) query.set('view', 'index');
  return '/works/' + slug + (query.size ? '?' + query : '');
}
