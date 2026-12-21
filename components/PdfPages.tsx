'use client';

import { useLocale } from './LocaleProvider';
import { useEffect, useRef, useState } from 'react';
import manifest from '../lib/pdf-variants.json';

type Props = { src: string; title: string };
type Page = { src: string; small?: string; width: number; height: number };
const documents = new Map<string, Page[]>(Object.entries(manifest));

export default function PdfPages({ src, title }: Props) {
  const [failed, setFailed] = useState('');
  const pages = documents.get(src);
  // Keep the original renderer for new uploads and missing derivatives.
  if (!pages || failed === src) return <OriginalPdf src={src} title={title} />;
  return <section aria-label={`${title} PDF`}>
    <div className="project-pdf-pages">
      {pages.map((page, i) => <img key={page.src} src={page.src}
        srcSet={page.small ? `${page.small} 960w, ${page.src} ${page.width}w` : undefined}
        sizes={page.small ? 'auto, 100vw' : undefined}
        alt={`${title} — PDF ${i + 1}`} width={page.width} height={page.height}
        decoding="async" loading="lazy" onError={() => setFailed(src)} />)}
    </div>
  </section>;
}

function OriginalPdf({ src, title }: Props) {
  const locale = useLocale();
  const container = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'loading'|'ready'|'error'>('loading');

  useEffect(() => {
    let stopped = false;
    let task: import('pdfjs-dist').PDFDocumentLoadingTask | undefined;
    const urls: string[] = [];
    let cancelWait: (() => void) | undefined;
    function nearViewport(target: Element) {
      return new Promise<void>(resolve => {
        const finish = () => {
          observer.disconnect();
          cancelWait = undefined;
          resolve();
        };
        const observer = new IntersectionObserver(entries => {
          if (entries.some(entry => entry.isIntersecting)) finish();
        }, { root: root.closest('.portfolio-detail'), rootMargin: '800px' });
        cancelWait = finish;
        observer.observe(target);
      });
    }
    const root = container.current!;
    root.replaceChildren();
    setState('loading');

    async function render() {
      try {
        const pdfjs = await import('pdfjs-dist');
        if (stopped) return;
        pdfjs.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.mjs';
        task = pdfjs.getDocument({
          url: src,
          cMapUrl: '/pdfjs/cmaps/',
          cMapPacked: true,
          standardFontDataUrl: '/pdfjs/standard_fonts/',
          wasmUrl: '/pdfjs/wasm/',
        });
        const pdfDocument = await task.promise;
        for (let number = 1; number <= pdfDocument.numPages && !stopped; number++) {
          if (root.lastElementChild) await nearViewport(root.lastElementChild);
          if (stopped) return;
          const page = await pdfDocument.getPage(number);
          const natural = page.getViewport({ scale: 1 });
          const width = Math.min(2400, Math.max(1200, root.clientWidth * Math.min(devicePixelRatio, 2)));
          const scale = Math.min(width / natural.width, Math.sqrt(8_000_000 / (natural.width * natural.height)));
          const viewport = page.getViewport({ scale });
          const canvas = document.createElement('canvas');
          canvas.width = Math.ceil(viewport.width);
          canvas.height = Math.ceil(viewport.height);
          await page.render({ canvas, viewport }).promise;
          const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
          canvas.width = 0;
          canvas.height = 0;
          page.cleanup();
          if (stopped || !blob) return;
          const url = URL.createObjectURL(blob);
          urls.push(url);
          const image = document.createElement('img');
          image.src = url;
          image.alt = `${title} — PDF ${number}`;
          image.width = Math.ceil(viewport.width);
          image.height = Math.ceil(viewport.height);
          image.loading = 'lazy';
          root.insertAdjacentElement('beforeend', image);
        }
        if (!stopped) setState('ready');
      } catch {
        if (!stopped) setState('error');
      }
    }

    // Avoid downloading and rasterising a PDF while the opening image loads.
    void nearViewport(root).then(() => { if (!stopped) void render(); });
    return () => {
      stopped = true;
      cancelWait?.();
      void task?.destroy();
      urls.forEach(URL.revokeObjectURL);
      root.replaceChildren();
    };
  }, [src, title]);

  return <section aria-label={`${title} PDF`}>
    <div ref={container} className="project-pdf-pages" />
    {state === 'loading' && <p role="status">{locale === 'en' ? 'Loading project pages…' : '正在載入作品頁面…'}</p>}
    {state === 'error' && <p role="alert">{locale === 'en' ? 'PDF pages could not load. ' : 'PDF 頁面未能載入。'}<a href={src} target="_blank" rel="noreferrer">{locale === 'en' ? 'Open original document' : '開啟原文件'}</a></p>}
  </section>;
}
