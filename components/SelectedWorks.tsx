'use client';
import { useEffect, useRef, useState } from 'react';
import { cardCover, cardFormat, cardFormats } from '../lib/atlas';
import { cardProjection } from '../lib/atlas-warp';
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
    let dragFrame = 0, warpFrame = 0, warpTime = 0;
    let horizontal = 0, vertical = 0, halfWidth = 0, halfHeight = 0;
    const flatten = () => {
      cancelAnimationFrame(warpFrame);
      warpFrame = warpTime = horizontal = vertical = 0;
      for (const card of plane.children) (card as HTMLElement).style.transform = '';
    };
    const warp = (now: number) => {
      const dt = warpTime ? Math.min(64, now - warpTime) : 16;
      warpTime = now;
      const moving = pointer !== -1 && dragged.current && now - last < 55;
      const speed = moving ? Math.hypot(vx, vy) : 0;
      const strength = Math.tanh(speed / 2.1);
      const share = speed ? vx * vx / (speed * speed) : 0;
      const mix = 1 - Math.exp(-dt / (moving ? 43 : 92));
      horizontal += (strength * share - horizontal) * mix;
      vertical += (strength * (1 - share) - vertical) * mix;
      if (reduced.matches || !halfWidth || !halfHeight || (!moving && horizontal + vertical < .002)) {
        flatten();
        return;
      }
      // Percent offsets stay in grid space. Avoid reading transformed bounds
      // or forcing layout while cards are recycled at the viewport edges.
      for (const element of plane.children) {
        const style = (element as HTMLElement).style;
        const cx = x - scrollX + parseFloat(style.left) * w / 100;
        const cy = y - scrollY + parseFloat(style.top) * h / 100;
        style.transform = cardProjection(cx, cy, halfWidth, halfHeight, horizontal, vertical);
      }
      warpFrame = requestAnimationFrame(warp);
    };
    const renderDrag = (now: number) => {
      dragFrame = 0;
      draw();
      if (!warpFrame && !reduced.matches) warp(now);
    };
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
      area.toggleAttribute('data-pinned', window.scrollY >= top - 1 && window.scrollY <= top + travel + 1);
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
      // Measure the grid before the drag perspective is applied.
      halfWidth = area.clientWidth / 2; halfHeight = area.clientHeight / 2;
      const rectPlane = plane.getBoundingClientRect();
      w = rectPlane.width; h = rectPlane.height;
      // Leave the full collection's layout intact. For small categories frame
      // the first two columns (one on phones) before the canvas repeats.
      const phone = area.clientWidth <= 700;
      setNarrow(phone);
      startX = -1;
      startY = 0;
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
      const decay = Math.exp(-dt / 135);
      x += vx * 135 * (1 - decay); y += vy * 135 * (1 - decay);
      vx *= decay; vy *= decay;
      draw();
      if (Math.hypot(vx, vy) > .02) frame = requestAnimationFrame(glide);
    };
    reset.current = () => {
      cancelAnimationFrame(frame);
      flatten();
      x = y = 0; track.scrollIntoView({behavior:'instant'}); measure();
    };
    // Losing focus or pointer capture can leave a gesture without a pointerup.
    // Always allow the next primary press to start a fresh interaction.
    const cancelGesture = () => {
      if (pointer === -1) return;
      pointer = -1;
      // A cancelled press must never activate the link on release.
      dragged.current = true;
      cancelAnimationFrame(dragFrame);
      dragFrame = 0;
      draw();
    };
    const lostCapture = (e: PointerEvent) => {
      if (e.target === area && pointer === e.pointerId) cancelGesture();
    };
    const down = (e: PointerEvent) => {
      if (!e.isPrimary || e.button !== 0) return;
      if (pointer !== -1) cancelGesture();
      cancelAnimationFrame(frame);
      pointer = e.pointerId;
      dragged.current = false;
      pointerX = e.clientX; pointerY = e.clientY;
      last = e.timeStamp; vx = vy = 0;
    };
    // Before dragging, pointerX/Y and last still identify the original press.
    // A deliberate hold needs less movement than a quick mouse click.
    const moved = (e: PointerEvent) => {
      const threshold = e.pointerType === 'touch' ? 14 : (e.timeStamp - last >= 200 ? 2 : 4);
      return Math.hypot(e.clientX - pointerX, e.clientY - pointerY) >= threshold;
    };
    const move = (e: PointerEvent) => {
      if (pointer !== e.pointerId) return;
      if (!(e.buttons & 1)) return cancelGesture();
      const dx = e.clientX - pointerX, dy = e.clientY - pointerY;
      if (!dragged.current && !moved(e)) return;
      if (!dragged.current && e.pointerType === 'touch' && !area.hasAttribute('data-free') &&
          !(area.hasAttribute('data-pinned') && (e.target as Element).closest('.atlas-card')) && Math.abs(dy) > Math.abs(dx)) {
        pointer = -1;
        return;
      }
      if (!dragged.current) area.setPointerCapture(pointer);
      dragged.current = true;
      const dt = Math.max(8, e.timeStamp - last);
      vx = .5 * vx + .5 * dx / dt; vy = .5 * vy + .5 * dy / dt;
      last = e.timeStamp;
      pointerX = e.clientX; pointerY = e.clientY;
      x += dx; y += dy;
      if (!dragFrame) dragFrame = requestAnimationFrame(renderDrag);
    };
    const up = (e: PointerEvent) => {
      if (pointer !== e.pointerId) return;
      if (e.type === 'pointercancel') return cancelGesture();
      pointer = -1;
      // A fast flick can end before its last pointermove is dispatched.
      if (!dragged.current) {
        dragged.current = moved(e);
        return;
      }
      cancelAnimationFrame(dragFrame);
      dragFrame = 0;
      draw();
      if (e.timeStamp - last < 80 && !reduced.matches) {
        // Bound the coast even after a fast flick or coalesced pointer event.
        const factor = Math.max(1, Math.hypot(vx, vy) / 1.65);
        vx /= factor; vy /= factor;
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
    area.addEventListener('lostpointercapture', lostCapture);
    window.addEventListener('blur', cancelGesture);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      pan.current = { x, y };
      cancelAnimationFrame(dragFrame);
      flatten();
      cancelAnimationFrame(scrollFrame);
      observer.disconnect();
      window.removeEventListener('scroll', follow);
      cancelAnimationFrame(frame);
      area.removeEventListener('pointerdown', down);
      area.removeEventListener('lostpointercapture', lostCapture);
      window.removeEventListener('blur', cancelGesture);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, [list, works.length, smallSet]);

  const columns = narrow || smallSet ? 5 : 7;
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
        {Array.from({length:columns * 5}, (_, k) => {
          const i = origin[0] + k % columns - Math.floor(columns / 2), j = origin[1] + Math.floor(k / columns) - 2;
          const stride = category && narrow ? 1 : works.length === 2 ? 1 : works.length > 4 ? 3 : 2;
          const stagger = smallSet && !narrow && works.length === 3 ? .5 : .13;
          const dx = smallSet ? mod(j,2)*stagger : [0, .09, -.07, .04][mod(j,4)];
          const dy = smallSet ? mod(i,2)*.055 : [0, -.105, .075, -.045][mod(i+1,4)];
          const index = mod(i + 1 + j * stride, works.length);
          const work = projects[index];
          const cover = cardCover(work);
          const image = cover ? imageVariant(cover) : undefined;
          const variant = cardFormat(work);
          return <a onClick={navigate} key={i+','+j} href={projectHref(work.slug, category)} draggable={false}
            tabIndex={-1} className="atlas-card" data-shape={variant}
            style={{left:(i + dx)*100+'%',top:(j + dy)*100+'%'}}>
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
          </a>;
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
