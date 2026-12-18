'use client';
import { useEffect, useRef, useState } from 'react';
import type { BlockType, ProjectBlock } from '../../../content/projects/types';
import type { ManagedProject } from '../../../lib/store';
import type { Locale } from '../../../lib/locale';
import { blockId, newBlock } from '../../../lib/blocks';
import type { Editor } from '../Manager';
import { move, Segmented, useSortable } from './ui';
import BlockInspector, { blockMeta, blockSummary } from './BlockInspector';

type Selection = { id: string; from: 'list' | 'preview' } | null;
const devices = { desktop: 1440, mobile: 390 } as const;

// 預覽用 iframe 載入真實詳情頁元件，字級與寬度和前台完全一致。
function Preview({ work, locale, device, selection, onSelect }: {
  work: ManagedProject; locale: Locale; device: keyof typeof devices; selection: Selection; onSelect: (id: string) => void;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [size, setSize] = useState({ width: 800, height: 600 });
  const select = useRef(onSelect);
  select.current = onSelect;

  useEffect(() => {
    const element = box.current!;
    const observer = new ResizeObserver(([entry]) => setSize({ width: entry.contentRect.width, height: entry.contentRect.height }));
    observer.observe(element);
    const listen = (event: MessageEvent) => {
      if (event.origin !== location.origin || event.source !== frame.current?.contentWindow) return;
      if (event.data?.type === 'preview-ready') setReady(true);
      if (event.data?.type === 'select' && typeof event.data.id === 'string') select.current(event.data.id);
    };
    addEventListener('message', listen);
    return () => { observer.disconnect(); removeEventListener('message', listen); };
  }, []);

  useEffect(() => {
    if (!ready) return;
    frame.current?.contentWindow?.postMessage({ type: 'preview', project: work, locale, selected: selection?.id ?? '', scroll: selection?.from === 'list' }, location.origin);
  }, [ready, work, locale, selection]);

  const width = devices[device];
  const scale = Math.min(1, size.width / width);
  return <div className="preview-box" ref={box}>
    <iframe ref={frame} src="/admin/preview" title="詳情頁預覽"
      style={{ width, height: size.height / scale, transform: `scale(${scale})` }} />
    {!ready && <div className="preview-loading">載入預覽中…</div>}
  </div>;
}

export default function LayoutTab({ editor }: { editor: Editor }) {
  const { work, update } = editor;
  const blocks = work.blocks ?? [];
  const [selection, setSelection] = useState<Selection>(blocks[1] ? { id: blocks[1].id, from: 'list' } : null);
  const [adding, setAdding] = useState(false);
  const [device, setDevice] = useState<keyof typeof devices>('desktop');
  const [locale, setLocale] = useState<Locale>('en');
  const rows = useRef<Record<string, HTMLElement | null>>({});

  const setBlocks = (mutate: (list: ProjectBlock[]) => ProjectBlock[]) => update(current => ({ ...current, blocks: mutate(current.blocks ?? []) }));
  const sortable = useSortable(blocks, next => setBlocks(() => next));
  const selectedIndex = blocks.findIndex(block => block.id === selection?.id);

  useEffect(() => {
    if (selection?.from === 'preview') rows.current[selection.id]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [selection]);

  function insert(type: BlockType) {
    const block = newBlock(type);
    setBlocks(list => {
      const at = selectedIndex >= 0 ? selectedIndex + 1 : list.length;
      return [...list.slice(0, at), block, ...list.slice(at)];
    });
    setSelection({ id: block.id, from: 'list' });
    setAdding(false);
  }

  return <div className="layout-editor">
    <div className="layout-side">
      <div className="layout-head">
        <div><h2>詳情頁模塊</h2><p className="help">由上到下就是頁面順序。拖動 ⠿ 或用 ↑↓ 排序，點選模塊編輯內容。頁首導覽與頁尾「下一個作品」固定不變。</p></div>
      </div>
      <ol className="block-list">
        {blocks.map((block, index) => {
          const meta = blockMeta[block.type];
          const open = selection?.id === block.id;
          return <li key={block.id} ref={element => { rows.current[block.id] = element; }} className={`block-row${open ? ' block-row--open' : ''}`}>
            <div className="block-row-head" {...sortable(index)} onClick={() => setSelection(open ? null : { id: block.id, from: 'list' })}>
              <span className="drag" aria-hidden="true">⠿</span>
              <span className="block-icon" aria-hidden="true">{meta.icon}</span>
              <span className="block-name"><b>{meta.label}</b><small>{blockSummary(block, editor)}</small></span>
              <span className="block-tools" onClick={event => event.stopPropagation()}>
                <button type="button" aria-label="上移" disabled={index === 0} onClick={() => setBlocks(list => move(list, index, index - 1))}>↑</button>
                <button type="button" aria-label="下移" disabled={index === blocks.length - 1} onClick={() => setBlocks(list => move(list, index, index + 1))}>↓</button>
                <button type="button" aria-label="複製" title="複製" onClick={() => {
                  const copy = { ...structuredClone(block), id: blockId() };
                  setBlocks(list => [...list.slice(0, index + 1), copy, ...list.slice(index + 1)]);
                  setSelection({ id: copy.id, from: 'list' });
                }}>⧉</button>
                <button type="button" aria-label="刪除" title="刪除" className="danger-text" onClick={() => {
                  if (!confirm(`刪除「${meta.label}」模塊？`)) return;
                  setBlocks(list => list.filter(item => item.id !== block.id));
                }}>✕</button>
              </span>
            </div>
            {open && <BlockInspector block={block} editor={editor} onChange={mutate => setBlocks(list => list.map(item => item.id === block.id ? mutate(item) : item))} />}
          </li>;
        })}
      </ol>
      {!blocks.length && <p className="help empty-hint">頁面目前沒有內容，從下面加入第一個模塊。</p>}
      {adding ? <div className="palette">
        <div className="palette-head"><b>加入模塊{selectedIndex >= 0 ? `（放在「${blockMeta[blocks[selectedIndex].type].label}」之後）` : '（放在最後）'}</b><button type="button" className="link" onClick={() => setAdding(false)}>取消</button></div>
        <div className="palette-grid">
          {(Object.keys(blockMeta) as BlockType[]).map(type => <button key={type} type="button" onClick={() => insert(type)}>
            <span className="block-icon">{blockMeta[type].icon}</span><b>{blockMeta[type].label}</b><small>{blockMeta[type].description}</small>
          </button>)}
        </div>
      </div> : <button type="button" className="add-block" onClick={() => setAdding(true)}>＋ 加入模塊</button>}
    </div>

    <div className="layout-preview">
      <div className="preview-toolbar">
        <Segmented value={device} options={[['desktop', '桌面'], ['mobile', '手機']]} onChange={setDevice} />
        <Segmented value={locale} options={[['en', 'EN'], ['zh-Hant', '中文']]} onChange={setLocale} />
        <span className="help">點預覽中的模塊可直接選取</span>
      </div>
      <Preview work={work} locale={locale} device={device} selection={selection} onSelect={id => setSelection({ id, from: 'preview' })} />
    </div>
  </div>;
}
