import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { portfolio, publishedProjects } from '../../../lib/db';
import { categoryFromPath, inCategory } from '../../../lib/categories';
import './project.css';
import ProjectDetail from '../../../components/ProjectDetail';

export const dynamic = 'force-dynamic';

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ from?: string; view?: string }>;
};
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const work = (await publishedProjects()).find(work => work.slug === slug);
  return { title: work ? `${work.title} — LIN ZIJING` : 'Project not found' };
}

export default async function ProjectPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { from, view } = await searchParams;
  const { works: allWorks, groups } = await portfolio();
  const work = allWorks.find(p => p.slug === slug);
  if (!work) notFound();
  const source = typeof from === 'string' ? categoryFromPath(from, groups) : undefined;
  const category = source && work.categoryOrder[source.id] !== undefined ? source : undefined;
  const works = inCategory(allWorks, category?.id);
  const next = works[(works.indexOf(work) + 1) % works.length];
  return <ProjectDetail original={work} next={next} groups={groups} category={category?.slug} list={view === 'index'} />;
}
