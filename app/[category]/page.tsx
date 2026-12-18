import { notFound, redirect } from 'next/navigation';
import { getCategories } from '../../lib/category-store';
import { database, portfolio } from '../../lib/db';
import { categoryFromPath, worksHref } from '../../lib/categories';
import Portfolio from '../../components/Portfolio';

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
  return <Portfolio groups={groups} works={all} category={category.slug} initialList={list} />;
}
