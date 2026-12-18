import type { Project } from '../content/projects/types';

export const cardFormats = { original: 'auto', landscape: '3/2', portrait: '4/5', square: '1/1' };
export type CardFormat = keyof typeof cardFormats;

export function cardFormat(work: Project): CardFormat {
  if (work.cardFormat) return work.cardFormat;
  // Keep legacy crops for edited covers and the square game thumbnail.
  const crop = work.coverCrop?.normal;
  if (crop && (crop.scale !== 1 || crop.x !== 50 || crop.y !== 50)) return 'landscape';
  if ('placement' in work && work.placement === 'more' && !work.videos.length) return 'square';
  return 'original';
}

export function selectCover<T extends Project>(work: T, src: string): T {
  if (work.cover === src) return work;
  return { ...work, cover: src, cardFormat: 'original', coverCrop: undefined };
}

export function cardCover(work: Project) {
  return work.cover || work.images[0] || work.featuredMedia || work.videos[0];
}
