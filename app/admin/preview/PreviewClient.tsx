'use client';
import { useEffect, useState } from 'react';
import type { Project } from '../../../content/projects/types';
import type { Locale } from '../../../lib/locale';
import ProjectDetail from '../../../components/ProjectDetail';

type State = { project: Project; locale: Locale; selected: string; scroll: boolean };

export default function PreviewClient() {
  const [state, setState] = useState<State | null>(null);

  useEffect(() => {
    const listen = (event: MessageEvent) => {
      if (event.origin !== location.origin || event.source !== window.parent || event.data?.type !== 'preview') return;
      setState(event.data as State);
    };
    addEventListener('message', listen);
    window.parent.postMessage({ type: 'preview-ready' }, location.origin);
    return () => removeEventListener('message', listen);
  }, []);

  useEffect(() => {
    if (!state) return;
    document.documentElement.lang = state.locale;
    if (state.scroll && state.selected) document.querySelector(`[data-block-id="${CSS.escape(state.selected)}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [state?.locale, state?.selected, state?.scroll]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!state) return null;
  return <ProjectDetail original={state.project} next={state.project} locale={state.locale}
    preview={{ selected: state.selected, onSelect: id => window.parent.postMessage({ type: 'select', id }, location.origin) }} />;
}
