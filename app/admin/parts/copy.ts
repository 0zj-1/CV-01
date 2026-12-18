import type { Bilingual } from '../../../content/projects/types';
import type { ManagedProject } from '../../../lib/store';
import { chineseProjectCopy } from '../../../lib/locale';

type TopKey = 'title' | 'description' | 'coverAlt';
type DetailKey = 'category' | 'headline';

export function readCopy(work: ManagedProject, key: TopKey | DetailKey): Bilingual {
  const zh = chineseProjectCopy(work);
  if (key === 'category' || key === 'headline') return { en: work.detail[key], zh: zh.detail?.[key] ?? '' };
  return { en: work[key], zh: zh[key] ?? '' };
}

// 寫入時把目前看到的中文全部固定下來，改英文不會讓自動配對的中文消失。
export function writeCopy(work: ManagedProject, key: TopKey | DetailKey, value: Bilingual): ManagedProject {
  const zh = chineseProjectCopy(work);
  if (key === 'category' || key === 'headline') return {
    ...work, detail: { ...work.detail, [key]: value.en },
    translations: { 'zh-Hant': { ...zh, detail: { ...zh.detail, [key]: value.zh } } },
  };
  return { ...work, [key]: value.en, translations: { 'zh-Hant': { ...zh, [key]: value.zh } } };
}

export const slugify = (value: string) =>
  value.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
