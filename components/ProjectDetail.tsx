'use client';
import Link from 'next/link';
import type { Project } from '../content/projects/types';
import { localizeProject, type Locale } from '../lib/locale';
import { useLocale } from './LocaleProvider';
import { categories, projectHref, worksHref, type Category } from '../lib/categories';
import { projectPageCopy } from '../content/project-page';
import { chineseProjectPage } from '../content/localized-copy';
import ProjectBlocks, { type BlockPreview } from './ProjectBlocks';

// 詳情頁：頂部導覽與底部「下一個作品」固定，中間內容由後台的排版模塊決定。
export default function ProjectDetail({ groups = categories, original, next: originalNext, locale: forcedLocale, preview, category, list, navigate }: {
  original: Project;
  next: Project;
  navigate?: React.MouseEventHandler<HTMLAnchorElement>;
  category?: Category;
  groups?: typeof categories;
  list?: boolean;
  locale?: Locale;
  preview?: BlockPreview;
}) {
  const contextLocale = useLocale();
  const locale = forcedLocale ?? contextLocale;
  const work = localizeProject(original, locale);
  const next = localizeProject(originalNext, locale);
  const copy = locale === 'en' ? projectPageCopy : chineseProjectPage;
  const group = groups.find(c => c.slug === category);
  const back = <a onClick={navigate} href={worksHref(category, list) + (category ? '#selected-works' : '')}>{group ? '← ' + (locale === 'en' ? group.en : group.zh) : copy.back}</a>;
  return <main className={`project-page${work.slug === "under-the-mask" ? " utm" : ""}${preview ? ' is-preview' : ''}`}
    onClickCapture={preview ? event => { if ((event.target as Element).closest('a')) event.preventDefault(); } : undefined}>
    <nav className="project-nav" aria-label={locale === 'en' ? 'Project navigation' : '作品導覽'}>{back}<span>{[work.detail.category, work.detail.year].filter(Boolean).join(' / ')}</span></nav>
    <ProjectBlocks original={original} work={work} locale={locale} preview={preview} />
    <footer className="project-footer">{back}
      {(preview || work.slug !== next.slug) && <Link onClick={navigate} href={projectHref(next.slug, category, list)}>{copy.next}<span>{next.title}</span></Link>}
    </footer>
  </main>;
}
