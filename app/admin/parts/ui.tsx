'use client';
import { useRef, useState, type ReactNode } from 'react';
import type { Bilingual, CoverCrop } from '../../../content/projects/types';
import { cropTransform } from '../../../lib/cover-crop';
import { mediaKind, type MediaKind } from '../../../lib/media';

export const acceptTypes: Record<MediaKind, string> = {
  image: 'image/jpeg,image/png,image/gif,image/webp',
  video: 'video/mp4',
  pdf: 'application/pdf,.pdf',
};
export const kindLabel: Record<MediaKind, string> = { image: '圖片', video: '影片', pdf: 'PDF' };

export function move<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length || from === to) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

// 原生拖拉排序；回傳每個項目要掛上的屬性。
export function useSortable<T>(items: T[], onChange: (next: T[]) => void) {
  const from = useRef<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  return (index: number) => ({
    draggable: true,
    onDragStart: (event: React.DragEvent) => { from.current = index; event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', String(index)); },
    onDragOver: (event: React.DragEvent) => { if (from.current === null) return; event.preventDefault(); setOver(index); },
    onDragLeave: () => setOver(current => current === index ? null : current),
    onDrop: (event: React.DragEvent) => {
      if (from.current === null) return;
      event.preventDefault(); event.stopPropagation();
      onChange(move(items, from.current, index));
      from.current = null; setOver(null);
    },
    onDragEnd: () => { from.current = null; setOver(null); },
    'data-drag-over': over === index ? 'true' : undefined,
  });
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return <label className="field"><span className="field-label">{label}{hint && <small>{hint}</small>}</span>{children}</label>;
}

export function BiField({ label, hint, value, onChange, multiline, rows = 4 }: {
  label: string; hint?: string; value: Bilingual; onChange: (value: Bilingual) => void; multiline?: boolean; rows?: number;
}) {
  const input = (lang: 'en' | 'zh') => multiline
    ? <textarea rows={rows} value={value[lang]} placeholder={lang === 'zh' && value.en ? '留空會顯示英文' : ''} onChange={event => onChange({ ...value, [lang]: event.target.value })} />
    : <input value={value[lang]} placeholder={lang === 'zh' && value.en ? '留空會顯示英文' : ''} onChange={event => onChange({ ...value, [lang]: event.target.value })} />;
  return <div className="field bi-field">
    <span className="field-label">{label}{hint && <small>{hint}</small>}</span>
    <div className="bi-columns">
      <label><span className="lang">EN</span>{input('en')}</label>
      <label><span className="lang">中文</span>{input('zh')}{!value.zh.trim() && value.en.trim() && <em className="fallback-note">未填，前台顯示英文</em>}</label>
    </div>
  </div>;
}

export function Segmented<T extends string | number>({ label, value, options, onChange }: {
  label?: string; value: T; options: [T, string][]; onChange: (value: T) => void;
}) {
  return <div className="field">
    {label && <span className="field-label">{label}</span>}
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map(([option, text]) => <button key={String(option)} type="button" role="radio" aria-checked={value === option} onClick={() => onChange(option)}>{text}</button>)}
    </div>
  </div>;
}

export function Thumb({ src, className = '' }: { src: string; className?: string }) {
  const kind = mediaKind(src);
  if (kind === 'pdf') return <div className={`thumb thumb--pdf ${className}`}><span>PDF</span></div>;
  if (kind === 'video') return <video className={`thumb ${className}`} src={`${src}#t=0.5`} muted playsInline preload="metadata" />;
  return <img className={`thumb ${className}`} src={src} alt="" loading="lazy" draggable={false} />;
}

// 拖動調整構圖位置，滑桿調整縮放；預覽框比例與前台一致。
export function FramePreview({ src, label, aspect, value, onChange, tall }: {
  src: string; label?: string; aspect: string; value: CoverCrop['normal']; onChange: (patch: Partial<CoverCrop['normal']>) => void; tall?: boolean;
}) {
  const drag = useRef<{ x: number; y: number; startX: number; startY: number } | null>(null);
  const video = mediaKind(src) === 'video';
  function moveTo(event: React.PointerEvent<HTMLDivElement>) {
    const current = drag.current;
    if (!current) return;
    const rect = event.currentTarget.getBoundingClientRect();
    onChange({
      x: Math.round(Math.max(0, Math.min(100, current.x - (event.clientX - current.startX) / rect.width * 100)) * 10) / 10,
      y: Math.round(Math.max(0, Math.min(100, current.y - (event.clientY - current.startY) / rect.height * 100)) * 10) / 10,
    });
  }
  const style = { objectPosition: `${value.x}% ${value.y}%`, transform: video ? undefined : cropTransform(value) };
  return <div className="frame-editor">
    {label && <strong>{label}</strong>}
    <div className={`frame-box${tall ? ' frame-box--tall' : ''}`} style={tall ? undefined : { aspectRatio: aspect }}
      onPointerDown={event => { drag.current = { x: value.x, y: value.y, startX: event.clientX, startY: event.clientY }; event.currentTarget.setPointerCapture(event.pointerId); }}
      onPointerMove={moveTo} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
      {video ? <video src={src} style={style} muted playsInline preload="metadata" /> : <img src={src} alt="" draggable={false} style={style} />}
    </div>
    {!video && <label className="frame-scale">縮放<input type="range" min="1" max="2" step="0.01" value={value.scale} onChange={event => onChange({ scale: Number(event.target.value) })} /><output>{value.scale.toFixed(2)}×</output></label>}
    <small className="help">拖動畫面調整位置{video ? '' : '，滑桿調整放大'}</small>
  </div>;
}

// 從素材庫挑選；也可以直接上傳新檔案。
export function MediaPicker({ library, accept, selected, onPick, onUpload, multiple }: {
  library: string[]; accept: MediaKind[]; selected: string[]; onPick: (src: string) => void;
  onUpload: (files: File[], accept?: MediaKind[]) => Promise<string[]>; multiple?: boolean;
}) {
  const items = library.filter(src => accept.includes(mediaKind(src)));
  return <div className="picker">
    <div className="picker-grid">
      {items.map(src => {
        const position = selected.indexOf(src);
        return <button key={src} type="button" className="picker-item" aria-pressed={position >= 0} onClick={() => onPick(src)} title={src}>
          <Thumb src={src} />
          {position >= 0 && <span className="picker-badge">{multiple ? position + 1 : '✓'}</span>}
        </button>;
      })}
      <label className="picker-item picker-upload">
        <span>＋<br />上傳</span>
        <input type="file" multiple={multiple} accept={accept.map(kind => acceptTypes[kind]).join(',')} onChange={async event => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = '';
          for (const src of await onUpload(files, accept)) if (accept.includes(mediaKind(src))) onPick(src);
        }} />
      </label>
    </div>
    {!items.length && <small className="help">素材庫還沒有{accept.map(kind => kindLabel[kind]).join('或')}，可以直接上傳。</small>}
  </div>;
}
