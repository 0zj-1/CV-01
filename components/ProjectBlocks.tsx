'use client';
import type { MediaFrame, Project, ProjectBlock } from '../content/projects/types';
import type { Locale } from '../lib/locale';
import { projectBlocks, say } from '../lib/blocks';
import { cropTransform } from '../lib/cover-crop';
import { mediaKind } from '../lib/media';
import PdfPages from './PdfPages';

export type BlockPreview = { selected?: string; onSelect?: (id: string) => void };

function Media({ src, frame, alt, playback, eager }: { src: string; frame: MediaFrame; alt: string; playback: 'controls' | 'loop'; eager?: boolean }) {
  const fixed = frame.aspect !== 'auto' && frame.aspect !== 'screen';
  const video = mediaKind(src) === 'video';
  const style = {
    objectPosition: `${frame.x}% ${frame.y}%`,
    // 影片不放大，避免裁掉播放控制列。
    transform: fixed && !video && frame.scale > 1 ? cropTransform(frame) : undefined,
  };
  const loop = playback === 'loop';
  return <div className={`pb-frame pb-frame--${fixed ? 'fixed' : frame.aspect}`} style={fixed ? { aspectRatio: frame.aspect } : undefined}>
    {video
      ? <video src={src} style={style} controls={!loop} autoPlay={loop} muted={loop} loop={loop} playsInline preload="metadata" aria-label={alt} />
      : <img src={src} style={style} alt={alt} loading={eager ? 'eager' : 'lazy'} />}
  </div>;
}

function Empty({ preview, children }: { preview?: BlockPreview; children: string }) {
  return preview ? <div className="pb-empty">{children}</div> : null;
}

function Block({ block, work, locale, index, preview }: { block: ProjectBlock; work: Project; locale: Locale; index: number; preview?: BlockPreview }) {
  const alt = (n?: number) => `${work.title}${n ? ` — ${n}` : ''}`;
  switch (block.type) {
    case 'title': return <header className={`project-heading project-heading--${block.size}`}>
      <h1>{work.title}</h1>
      {block.showHeadline && work.detail.headline && <p className="project-headline">{work.detail.headline}</p>}
    </header>;
    case 'text': {
      const label = say(block.label, locale), body = say(block.body, locale);
      if (!label && !body) return <Empty preview={preview}>文字模塊：尚未填寫內容</Empty>;
      return <section className={`pb-copy pb-copy--${block.layout} pb-copy--${block.size}`}>
        {label ? <h2>{label}</h2> : block.layout === 'side' ? <span /> : null}
        {body && <p>{body}</p>}
      </section>;
    }
    case 'media': {
      if (!block.src) return <Empty preview={preview}>圖片／影片：尚未選擇素材</Empty>;
      const caption = say(block.caption, locale);
      return <figure>
        <Media src={block.src} frame={block.frame} playback={block.playback} alt={caption || alt()} eager={index < 3} />
        {caption && <figcaption>{caption}</figcaption>}
      </figure>;
    }
    case 'gallery': {
      if (!block.items.length) return <Empty preview={preview}>圖片組：尚未選擇素材</Empty>;
      return <div className={`pb-grid pb-grid--${block.columns} pb-gap--${block.gap}`}>
        {block.items.map((src, i) => <Media key={`${src}-${i}`} src={src} frame={{ aspect: block.aspect, x: 50, y: 50, scale: 1 }} playback="loop" alt={alt(i + 1)} />)}
      </div>;
    }
    case 'split': {
      const label = say(block.label, locale), body = say(block.body, locale);
      return <section className={`pb-split pb-split--${block.ratio} pb-split--media-${block.mediaSide}`}>
        <div className="pb-split-media">{block.src
          ? <Media src={block.src} frame={{ aspect: 'auto', x: 50, y: 50, scale: 1 }} playback="loop" alt={label || alt()} />
          : <Empty preview={preview}>尚未選擇素材</Empty>}</div>
        <div className="pb-split-copy">{label && <h2>{label}</h2>}{body && <p>{body}</p>}</div>
      </section>;
    }
    case 'quote': {
      const text = say(block.text, locale);
      return text ? <blockquote className={`pb-quote-text pb-quote-text--${block.align}`}>{text}</blockquote> : <Empty preview={preview}>大字引言：尚未填寫內容</Empty>;
    }
    case 'pdf': return block.src ? <PdfPages src={block.src} title={work.title} /> : <Empty preview={preview}>PDF：尚未選擇文件</Empty>;
    case 'embed': {
      if (!block.url) return <Empty preview={preview}>嵌入網頁：尚未填寫網址</Empty>;
      const title = say(block.title, locale), note = say(block.note, locale);
      return <section className="project-game">
        {(title || block.url) && <div className="project-game-header">
          {title && <h2>{title}</h2>}
          <a href={block.url} target="_blank" rel="noopener noreferrer">{locale === 'en' ? 'Open in a new tab ↗' : '在新分頁開啟 ↗'}</a>
        </div>}
        {note && <p>{note}</p>}
        <iframe className="project-game-frame" style={{ height: block.height }} src={block.url} title={title || work.title} loading="lazy"
          allow={block.microphone ? 'microphone; fullscreen' : 'fullscreen'} allowFullScreen />
      </section>;
    }
    case 'spacer': return preview ? <div className="pb-spacer-mark">留白</div> : null;
  }
}

export default function ProjectBlocks({ original, work, locale, preview }: { original: Project; work: Project; locale: Locale; preview?: BlockPreview }) {
  return <div className="pb-list">
    {projectBlocks(original).map((block, index) => {
      const width = 'width' in block ? ` pb--${block.width}` : '';
      const size = block.type === 'spacer' ? ` pb-spacer--${block.size}` : '';
      return <div key={block.id} className={`pb pb-${block.type}${width}${size}`} data-block-id={block.id}
        data-selected={preview ? String(preview.selected === block.id) : undefined}
        onClick={preview ? () => preview.onSelect?.(block.id) : undefined}>
        <Block block={block} work={work} locale={locale} index={index} preview={preview} />
      </div>;
    })}
  </div>;
}
