'use client';

import { useLayoutEffect, useRef, useState, type MouseEvent } from 'react';
import type { Project } from '../content/projects/types';
import { site } from '../content/site';
import { inCategory, type Group } from '../lib/categories';
import ScrollVideoPrototype from './ScrollVideoPrototype';
import ProjectDetail from './ProjectDetail';
import '../app/works/[slug]/project.css';

type View = { category?: string; list: boolean; project?: string; depth: number };

export default function Portfolio({ works, groups, category, initialList }: {
  works: Project[]; groups: Group[]; category?: string; initialList: boolean;
}) {
  const [view, setView] = useState<View>({ category, list: initialList, depth: 0 });
  const group = groups.find(c => c.slug === view.category);
  const selection = inCategory(works, group?.id);
  const current = selection.find(p => p.slug === view.project);
  const detail = useRef<HTMLDivElement>(null);
  const returnY = useRef(0);
  const opener = useRef<HTMLElement | null>(null);

  useLayoutEffect(() => {
    // Only handle history entries belonging to this mounted portfolio.
    const id = crypto.randomUUID();
    // Use fresh state so the router treats these as shallow history entries.
    history.replaceState({ portfolioId: id, depth: 0 }, '');
    const restore = (event: PopStateEvent) => {
      if (event.state?.portfolioId !== id) return;
      event.stopImmediatePropagation();
      const url = new URL(location.href);
      const project = url.pathname.startsWith('/works/') ? url.pathname.slice(7) : undefined;
      setView({
        category: (project ? url.searchParams.get('from') : url.pathname.slice(1)) || undefined,
        list: url.searchParams.get('view') === 'index', project, depth: event.state.depth,
      });
    };
    window.addEventListener('popstate', restore, true);
    if (location.hash === '#selected-works') document.getElementById('selected-works')?.scrollIntoView();
    return () => window.removeEventListener('popstate', restore, true);
  }, []);

  useLayoutEffect(() => {
    const title = current?.title ?? group?.en;
    document.title = title ? title + ' — LIN ZIJING' : site.title;
    if (detail.current) {
      detail.current.scrollTop = 0;
      detail.current.focus({ preventScroll: true });
    } else if (opener.current) {
      // A mobile history traversal can restore scroll to zero while the
      // fixed detail panel is being removed. Reapply the saved canvas offset.
      const top = returnY.current;
      window.scrollTo(0, top);
      opener.current.focus({ preventScroll: true });
      opener.current = null;
      const frame = requestAnimationFrame(() => window.scrollTo(0, top));
      return () => cancelAnimationFrame(frame);
    }
  }, [current, group]);

  function navigate(event: MouseEvent<HTMLAnchorElement>) {
    if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.currentTarget;
    const url = new URL(link.href);
    const project = url.pathname.startsWith('/works/') ? url.pathname.slice(7) : undefined;
    event.preventDefault();
    if (current && !project) {
      history.go(-view.depth);
      return;
    }
    const category = (project ? url.searchParams.get('from') : url.pathname.slice(1)) || undefined;
    if (!project && category === view.category) return;
    if (project && !current) {
      returnY.current = window.scrollY;
      opener.current = link;
    }
    const list = url.searchParams.get('view') === 'index';
    const depth = project ? view.depth + 1 : 0;
    url.hash = '';
    history.pushState({ portfolioId: history.state.portfolioId, depth }, '', url);
    setView({ category, project, list, depth });
  }

  return <>
    <main inert={!!current}>
      <ScrollVideoPrototype groups={groups} works={selection} category={group?.slug}
        initialList={view.list} navigate={navigate} />
    </main>
    {current && <div ref={detail} className="portfolio-detail" tabIndex={-1}
      onKeyDown={e => { if (e.key === 'Escape' && !e.defaultPrevented) history.go(-view.depth); }}>
      <ProjectDetail key={current.slug} original={current} next={selection[(selection.indexOf(current)+1)%selection.length]}
        groups={groups} category={group?.slug} list={view.list} navigate={navigate} />
    </div>}
  </>;
}
