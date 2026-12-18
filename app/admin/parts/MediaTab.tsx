'use client';
import { useState } from 'react';
import type { ManagedProject } from '../../../lib/store';
import { selectCover } from '../../../lib/atlas';
import { blockMedia, withoutMedia, newBlock } from '../../../lib/blocks';
import { defaultCoverCrop, type Editor } from '../Manager';
import { acceptTypes, Thumb, useSortable } from './ui';

type ListKey = 'images' | 'videos' | 'documents';
const sections: [ListKey, string, string][] = [
  ['images', '圖片', '尚無封面時會先選用第一張圖片。可另選封面。'],
  ['videos', '影片', '加入詳情頁後，可在排版中設定播放方式。'],
  ['documents', 'PDF 文件', '加入詳情頁後，每頁會依序顯示。'],
];

function MediaList({ editor, listKey, used }: { editor: Editor; listKey: ListKey; used: Set<string> }) {
  const { work, update } = editor;
  const items = (listKey === 'documents' ? work.documents : work[listKey]) ?? [];
  const sortable = useSortable(items, next => update(current => ({ ...current, [listKey]: next })));
  function remove(src: string) {
    const inUse = used.has(src) || work.cover === src;
    if (inUse && !confirm('這個素材正用於封面或詳情頁。移除後，相關位置會變成空白。確定移除？')) return;
    update(current => ({
      ...current,
      [listKey]: ((listKey === 'documents' ? current.documents : current[listKey]) ?? []).filter(item => item !== src),
      cover: current.cover === src ? '' : current.cover,
      featuredMedia: current.featuredMedia === src ? '' : current.featuredMedia,
      morePreviewMedia: current.morePreviewMedia === src ? '' : current.morePreviewMedia,
      coverCrop: current.cover === src ? structuredClone(defaultCoverCrop) : current.coverCrop,
      blocks: withoutMedia(current.blocks ?? [], src),
    } as ManagedProject));
  }
  if (!items.length) return <p className="help empty-hint">還沒有素材。</p>;
  return <div className="media-grid">
    {items.map((src, index) => <article key={src} className="media-card" {...sortable(index)}>
      <div className="media-card-thumb"><Thumb src={src} /><span className="media-index">{index + 1}</span></div>
      <div className="media-badges">
        {work.cover === src && <span className="badge badge--cover">畫布封面</span>}
        {used.has(src) && <span className="badge badge--used">詳情頁使用中</span>}
      </div>
      <div className="media-actions">
        {listKey === 'images' && work.cover !== src && <button type="button" onClick={() => update(current => selectCover(current, src))}>設為封面</button>}
        {!used.has(src) && <button type="button" onClick={() => update(current => {
          const blocks = [...(current.blocks ?? [])];
          const empty = blocks.findIndex(block => block.type === 'media' && !block.src);
          if (listKey !== 'documents' && empty >= 0) {
            const block = blocks[empty];
            if (block.type === 'media') blocks[empty] = { ...block, src };
          } else {
            const block = newBlock(listKey === 'documents' ? 'pdf' : 'media');
            if (block.type === 'pdf' || block.type === 'media') blocks.push({ ...block, src });
          }
          return { ...current, blocks };
        })}>加入詳情</button>}
        <a href={src} target="_blank" rel="noreferrer">開啟</a>
        <button type="button" className="danger-text" onClick={() => remove(src)}>移除</button>
      </div>
    </article>)}
  </div>;
}

export default function MediaTab({ editor }: { editor: Editor }) {
  const [hover, setHover] = useState(false);
  const used = new Set((editor.work.blocks ?? []).flatMap(blockMedia));
  const pick = (files: FileList | null) => { if (files?.length) void editor.upload(Array.from(files)); };
  return <div className="panel-stack">
    <label className={`dropzone${hover ? ' dropzone--hover' : ''}${editor.busy ? ' dropzone--busy' : ''}`}
      onDragOver={event => { if (event.dataTransfer.types.includes('Files')) { event.preventDefault(); setHover(true); } }}
      onDragLeave={() => setHover(false)}
      onDrop={event => { if (!event.dataTransfer.files.length) return; event.preventDefault(); setHover(false); pick(event.dataTransfer.files); }}>
      <input type="file" multiple disabled={editor.busy} accept={Object.values(acceptTypes).join(',')} onChange={event => { pick(event.target.files); event.target.value = ''; }} />
      <strong>把檔案拖到這裡，或點擊選擇</strong>
      <span>可一次選多個。圖片 JPG／PNG／GIF／WebP、影片 MP4、PDF，單檔最多 100 MB。上傳後自動分類。儲存作品後才會套用。</span>
    </label>
    <button type="button" onClick={() => editor.setTab('cover')}>下一步，設定畫布卡片 →</button>
    {!editor.work.id && <p className="help">新作品會用第一張圖片或影片填入空白首圖。其他素材可按「加入詳情」，再到詳情頁排版調整順序。</p>}
    {sections.map(([key, title, help]) => {
      const count = ((key === 'documents' ? editor.work.documents : editor.work[key]) ?? []).length;
      return <section key={key} className="card">
        <h2>{title}<small>{count}</small></h2>
        <p className="help">{help}</p>
        <MediaList editor={editor} listKey={key} used={used} />
      </section>;
    })}
    <p className="help">從素材庫移除只會取消引用，雲端上的檔案會保留。</p>
  </div>;
}
