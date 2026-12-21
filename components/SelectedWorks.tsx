'use client';
import { useEffect, useRef, useState } from 'react';
import { cardCover, cardFormat, cardFormats } from '../lib/atlas';
import { imageVariant } from '../lib/image-variants';
import { mediaKind } from '../lib/media';
import { useLocale } from './LocaleProvider';
import { localizeProject } from '../lib/locale';
import Link from 'next/link';
import type { Project } from '../content/projects/types';
import { categories, projectHref, worksHref, type Category } from '../lib/categories';
import { cropTransform } from '../lib/cover-crop';

const cropStyle = (work: Project) => ({
  '--cover-normal-x': `${work.coverCrop?.normal.x ?? 50}%`, '--cover-normal-y': `${work.coverCrop?.normal.y ?? 50}%`,
  '--cover-normal-transform': cropTransform(work.coverCrop?.normal ?? { x: 50, y: 50, scale: 1 }),
  '--cover-main-hover-transform': cropTransform({
    ...(work.coverCrop?.normal ?? { x: 50, y: 50, scale: 1 }),
    scale: (work.coverCrop?.normal.scale ?? 1) * 1.08,
  }),
} as React.CSSProperties);


const mod = (n: number, size: number) => ((n % size) + size) % size;

export default function SelectedWorks({ groups = categories, works, category, navigate, initialList = false }: {
  works: Project[];
  navigate?: React.MouseEventHandler<HTMLAnchorElement>;
  category?: Category;
  groups?: typeof categories;
  initialList?: boolean;
}) {
  const en = useLocale() === 'en';
  const filters = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = filters.current;
    const active = nav?.querySelector('[aria-current]');
    if (nav && active && nav.scrollWidth > nav.clientWidth) {
      const rect = active.getBoundingClientRect();
      nav.scrollLeft += rect.left - nav.getBoundingClientRect().left + (rect.width - nav.clientWidth) / 2;
    }
  }, [category, en]);
  const stage = useRef<HTMLDivElement>(null);
  const reset = useRef(() => {});
  const dragged = useRef(false);
  const [origin, setOrigin] = useState([0, 0]);
  const [narrow, setNarrow] = useState(false);
  const smallSet = !!category && works.length <= 4;
  const [touchDrag, setTouchDrag] = useState(false);
  const [list, setList] = useState(initialList);
  const scrollPosition = useRef(0);
  const pan = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const area = stage.current;
    if (!area) return;
    const track = area.closest('section')!;
    const panel = area.parentElement!;
    const plane = area.firstElementChild as HTMLElement;
    let { x, y } = pan.current;
    let col = 0, row = 0, frame = 0;
    let w = 0, h = 0, top = 0, travel = 0, startX = 0, startY = 0;
    let targetX = 0, targetY = 0, previous = 0, scrollFrame = 0;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let scrollX = 0, scrollY = 0;
    let vx = 0, vy = 0, last = 0;
    let pointer = -1, pointerX = 0, pointerY = 0;
    const draw = () => {
      if (!w || !h) return;
      const i = Math.round((scrollX - x) / w), j = Math.round((scrollY - y) / h);
      if (i !== col || j !== row) {
        col = i; row = j;
        setOrigin([i,j]);
      }
      plane.style.transform = `translate3d(${x-scrollX}px,${y-scrollY}px,0)`;
    };
    const settle = (now: number) => {
      scrollFrame = 0;
      const dt = previous ? now - previous : 16;
      previous = now;
      const alpha = 1 - Math.exp(-dt / 105);
      scrollX += (targetX - scrollX) * alpha;
      scrollY += (targetY - scrollY) * alpha;
      if (Math.abs(targetX - scrollX) + Math.abs(targetY - scrollY) > .1) {
        scrollFrame = requestAnimationFrame(settle);
      } else {
        previous = 0;
        scrollX = targetX; scrollY = targetY;
      }
      draw();
    };
    // Native scroll steers the view. Pointer movement adds a separate, persistent offset.
    const follow = () => {
      const progress = travel > 1 && !reduced.matches ? Math.min(1, Math.max(0, (window.scrollY - top) / travel)) : 0;
      const nextX = (progress * 2.6 + startX) * w;
      const nextY = (progress * 1.25 + startY) * h;
      if (targetX === nextX && targetY === nextY) return;
      targetX = nextX; targetY = nextY;
      panel.style.setProperty('--travel', String(progress));
      if (!scrollFrame) scrollFrame = requestAnimationFrame(settle);
    };
    const measure = () => {
      const rect = track.getBoundingClientRect();
      top = window.scrollY + rect.top;
      travel = rect.height - panel.offsetHeight;
      ({width:w, height:h} = plane.getBoundingClientRect());
      // Leave the full collection's layout intact. For small categories frame
      // the first two columns (one on phones) before the canvas repeats.
      const phone = area.clientWidth <= 700;
      setNarrow(phone);
      startX = (phone ? -1 : 0) + .065;
      startY = .56;
      if (smallSet) {
        const columns = phone || works.length === 1 ? 1 : 2;
        startX = columns === 1 ? -1 : -.5;
        startY = works.length <= columns ? .03 : .53;
      }
      follow();
      cancelAnimationFrame(scrollFrame);
      scrollFrame = previous = 0;
      scrollX = targetX; scrollY = targetY;
      draw();
    };
    const glide = (now: number) => {
      const dt = Math.min(40, Math.max(0, now - last));
      last = now;
      x += vx * dt; y += vy * dt;
      vx *= Math.exp(-dt / 180); vy *= Math.exp(-dt / 180);
      draw();
      if (Math.hypot(vx, vy) > .02) frame = requestAnimationFrame(glide);
    };
    reset.current = () => {
      cancelAnimationFrame(frame);
      x = y = 0; track.scrollIntoView(); measure();
    };
    const down = (e: PointerEvent) => {
      if (!e.isPrimary || e.button !== 0) return;
      cancelAnimationFrame(frame);
      pointer = e.pointerId;
      dragged.current = false;
      pointerX = e.clientX; pointerY = e.clientY;
      last = e.timeStamp; vx = vy = 0;
    };
    const move = (e: PointerEvent) => {
      if (pointer !== e.pointerId) return;
      const dx = e.clientX - pointerX, dy = e.clientY - pointerY;
      if (!dragged.current && Math.hypot(dx,dy) < 6) return;
      if (!dragged.current && e.pointerType === 'touch' && !area.hasAttribute('data-free') && Math.abs(dy) > Math.abs(dx)) {
        pointer = -1;
        return;
      }
      if (!dragged.current && e.buttons) area.setPointerCapture(pointer);
      dragged.current = true;
      const dt = Math.max(8, e.timeStamp - last);
      vx = .5 * vx + .5 * dx / dt; vy = .5 * vy + .5 * dy / dt;
      last = e.timeStamp;
      pointerX = e.clientX; pointerY = e.clientY;
      x += dx; y += dy; draw();
    };
    const up = (e: PointerEvent) => {
      if (pointer !== e.pointerId) return;
      pointer = -1;
      if (e.type === 'pointerup' && dragged.current && e.timeStamp - last < 80 &&
          !reduced.matches) {
        last = performance.now();
        frame = requestAnimationFrame(glide);
      }
    };
    window.addEventListener('scroll', follow, { passive: true });
    const observer = new ResizeObserver(measure);
    observer.observe(track);
    observer.observe(plane);
    measure();
    area.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      pan.current = { x, y };
      cancelAnimationFrame(scrollFrame);
      observer.disconnect();
      window.removeEventListener('scroll', follow);
      cancelAnimationFrame(frame);
      area.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, [list, works.length, smallSet]);

  const empty = !works.length;
  const projects = works.map(work => localizeProject(work, en ? 'en' : 'zh-Hant'));
  return <section id="selected-works" className="atlas-track" data-index={list || empty} aria-label={en ? 'Works' : '作品'}>
    <div className="atlas">
    <header>
      <span>{en ? 'Works' : '作品'} <sup>{String(works.length).padStart(2,'0')}</sup></span>
      <nav ref={filters} className="atlas-categories" aria-label={en ? 'Filter by category' : '作品分類'}>
        <Link onClick={navigate} href={worksHref(undefined, list)} prefetch={false} aria-current={!category ? 'page' : undefined}>{en ? 'All' : '全部'}</Link>
        {groups.map(c => <Link onClick={navigate} key={c.slug} href={worksHref(c.slug, list)} prefetch={false}
          aria-current={category === c.slug ? 'page' : undefined}>{en ? c.en : c.zh}</Link>)}
      </nav>
      {!empty && <button className="atlas-toggle" onClick={e => {
        const section = e.currentTarget.closest('section')!;
        if (!list) scrollPosition.current = Math.max(0, -section.getBoundingClientRect().top);
        const url = new URL(location.href);
        if (list) url.searchParams.delete('view');
        else url.searchParams.set('view', 'index');
        history.replaceState(history.state, '', url);
        setOrigin([0,0]);
        setList(!list);
        requestAnimationFrame(() => window.scrollTo(0, window.scrollY + section.getBoundingClientRect().top + (list ? scrollPosition.current : 0)));
      }}>{list ? (en ? 'Canvas' : '畫布') : (en ? 'Index' : '目錄')}</button>}
    </header>
    {empty ? <p className="atlas-empty">{en ? 'No published works yet.' : '暫無已發布作品。'}</p> :
    list ? <nav className="atlas-index">{projects.map(p => <Link onClick={navigate} key={p.slug} href={projectHref(p.slug, category, true)}>{p.title}<small>{p.description}</small> ↗</Link>)}</nav> :
    <div className="atlas-stage" data-free={touchDrag || undefined} ref={stage} onDragStart={e => e.preventDefault()}
      onClickCapture={e => { if (dragged.current && e.detail) { e.preventDefault(); e.stopPropagation(); } }}>
      <div className="atlas-plane" data-count={smallSet ? works.length : undefined}>
        {Array.from({length:25}, (_, k) => {
          const i = origin[0] + k % 5 - 2, j = origin[1] + Math.floor(k / 5) - 2;
          const stride = category && narrow ? 1 : works.length === 2 ? 1 : works.length > 4 ? 3 : 2;
          const stagger = smallSet && !narrow && works.length === 3 ? .5 : .13;
          const index = mod(i + 1 + j * stride, works.length);
          const work = projects[index];
          const cover = cardCover(work);
          const image = cover ? imageVariant(cover) : undefined;
          const variant = cardFormat(work);
          return <Link onClick={navigate} key={i+','+j} href={projectHref(work.slug, category)} prefetch={false} draggable={false}
            tabIndex={-1} className="atlas-card" data-shape={variant}
            style={{left:(i + mod(j,2)*stagger)*100+'%',top:(j + mod(i,2)*.055)*100+'%'}}>
            <div style={variant === 'original' ? undefined : {...cropStyle(work), aspectRatio:cardFormats[variant]}}>
              {!cover ? <strong>{String(index+1).padStart(2,'0')}</strong> :
                mediaKind(cover) === 'video' ? <video muted playsInline preload="metadata" src={cover}/> :
                <img draggable={false} loading="eager" decoding="async" src={image?.card ?? cover}
                  width={image?.width} height={image?.height}
                  onError={e => {
                    if (image && e.currentTarget.getAttribute('src') === image.card) e.currentTarget.src = cover;
                  }} alt={work.coverAlt}/>}
            </div>
            <span>{work.title}</span>
          </Link>;
        })}
      </div>
    </div>}
    <footer>
      {!list && !empty && <><span className="atlas-hint">{en ? 'Scroll or drag' : '捲動或拖曳'}</span>
        <button className="atlas-touch" aria-pressed={touchDrag} onClick={() => setTouchDrag(!touchDrag)}>{touchDrag ? (en ? 'Resume scroll' : '恢復捲動') : (en ? 'Free drag' : '自由拖曳')}</button>
        <i aria-hidden="true"/>
        <button onClick={() => reset.current()}>↺ {en ? 'Reset' : '回到起點'}</button></>}
      <button onClick={e => e.currentTarget.closest('section')?.nextElementSibling?.scrollIntoView()}>{en ? 'Contact' : '聯絡'} ↓</button>
    </footer>
    </div>
  </section>;
}
