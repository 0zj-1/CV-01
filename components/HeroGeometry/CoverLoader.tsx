import { useEffect, useState } from 'react';
import styles from './cover-loader.module.css';

function jump(event: React.PointerEvent<HTMLSpanElement>) {
  if (event.pointerType !== 'mouse' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  // Animate the glyph only. Its hit area stays still during a quick sweep.
  const glyph = event.currentTarget.firstElementChild!;
  glyph.getAnimations().forEach(animation => animation.cancel());
  glyph.animate([
    { transform: 'translateY(0)', easing: 'ease-out' },
    { transform: 'translateY(-.38em)', offset: .38, easing: 'ease-in' },
    { transform: 'translateY(0)', offset: .73, easing: 'ease-out' },
    { transform: 'translateY(-.055em)', offset: .86, easing: 'ease-in' },
    { transform: 'translateY(0)' },
  ], 390);
}

export default function CoverLoader({ stage }: { stage: 'initial' | 'ready' | 'rendered' }) {
  const [visible, setVisible] = useState(true);
  const [decoded, setDecoded] = useState(0);
  const [videoReady, setVideoReady] = useState(false);
  const complete = stage === 'rendered' && decoded === 1 && videoReady;
  const progress = (stage === 'initial' ? 0.05 : stage === 'ready' ? 0.2 : 0.5)
    + decoded * 0.3 + (videoReady ? 0.2 : 0);

  useEffect(() => {
    if (!visible) return;
    const video = document.querySelector<HTMLVideoElement>('.background-video');
    const ready = () => setVideoReady(true);
    if (!video || video.readyState >= 2) ready();
    video?.addEventListener('loadeddata', ready);
    const images = new Map<string, HTMLImageElement>();
    document.querySelectorAll<HTMLImageElement>('.atlas-card img').forEach(img => images.set(img.src, img));
    let stopped = false;
    let count = 0;
    if (!images.size) setDecoded(1);
    for (const img of images.values()) {
      img.decode().then(() => {
        if (!stopped) setDecoded(++count / images.size);
      }).catch(() => { /* Let the bounded timeout release a failed image. */ });
    }
    return () => {
      stopped = true;
      video?.removeEventListener('loadeddata', ready);
    };
  }, [visible]);
  useEffect(() => {
    if (!visible) return;
    const dismiss = () => setVisible(false);
    const skip = () => {
      if (window.scrollY > 0 || location.hash === '#selected-works') dismiss();
    };
    skip();
    window.addEventListener('scroll', skip, { passive: true });
    const timeout = window.setTimeout(dismiss, complete ? 450 : 12000);
    return () => {
      window.removeEventListener('scroll', skip);
      clearTimeout(timeout);
    };
  }, [visible, complete]);

  if (!visible) return null;
  return <div className={styles.veil} data-cover-loader={complete ? 'rendered' : 'loading'} role="status" aria-label="Loading">
    <div aria-hidden="true">
      <div className={styles.word}>
        {Array.from('LOADING', letter =>
          <span key={letter} onPointerEnter={jump}><span>{letter}</span></span>)}
      </div>
      <div className={styles.track}><div style={{ transform: `scaleX(${progress})` }} /></div>
    </div>
  </div>;
}
