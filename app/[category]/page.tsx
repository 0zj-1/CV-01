import { notFound, redirect } from 'next/navigation';
import { getCategories } from '../../lib/category-store';
import { database, portfolio } from '../../lib/db';
import { categoryFromPath, inCategory, worksHref } from '../../lib/categories';
import SelectedWorks from '../../components/SelectedWorks';
import EndingSection from '../../components/EndingSection';

export const dynamic = 'force-dynamic';

type Props = {
  params: Promise<{ category: string }>;
  searchParams: Promise<{ view?: string }>;
};

export async function generateMetadata({ params }: Props) {
  const category = categoryFromPath((await params).category, await getCategories(await database()));
  return { title: category ? category.en + ' — LIN ZIJING' : 'Category not found' };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const segment = (await params).category;
  const { works: all, groups } = await portfolio();
  const category = categoryFromPath(segment, groups);
  if (!category) notFound();
  const list = (await searchParams).view === 'index';
  if (category.slug !== segment) redirect(worksHref(category.slug, list));
  const works = inCategory(all, category.id);
  return <main className="portfolio-page category-page">
    <SelectedWorks groups={groups} key={category.slug} works={works} category={category.slug} initialList={list} />
    <EndingSection />
  </main>;
}
