import ScrollVideoPrototype from '../components/ScrollVideoPrototype';
import { portfolio } from '../lib/db';

export const dynamic = 'force-dynamic';

export default async function Home({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const { works, groups } = await portfolio();
  return <main><ScrollVideoPrototype groups={groups} works={works} initialList={(await searchParams).view === 'index'} /></main>;
}
