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
  useEffect(() => {
    if (!visible) return;
    const dismiss = () => setVisible(false);
    const skip = () => {
      if (window.scrollY > 0 || location.hash === '#selected-works') dismiss();
    };
    skip();
    window.addEventListener('scroll', skip, { passive: true });
    const timeout = window.setTimeout(dismiss, stage === 'rendered' ? 450 : Math.max(0, 8000 - performance.now()));
    return () => {
      window.removeEventListener('scroll', skip);
      clearTimeout(timeout);
    };
  }, [visible, stage]);

  if (!visible) return null;
  return <div className={styles.veil} data-cover-loader={stage} role="status" aria-label="Loading">
    <div aria-hidden="true">
      <div className={styles.word}>
        {Array.from('LOADING', letter =>
          <span key={letter} onPointerEnter={jump}><span>{letter}</span></span>)}
      </div>
      <div className={styles.track}><div /></div>
    </div>
  </div>;
}
