import Portfolio from '../components/Portfolio';
import { portfolio } from '../lib/db';

export const dynamic = 'force-dynamic';

export default async function Home({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const { works, groups } = await portfolio();
  return <Portfolio groups={groups} works={works} initialList={(await searchParams).view === 'index'} />;
}
