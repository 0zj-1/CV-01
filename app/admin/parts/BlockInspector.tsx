'use client';
import type { BlockAspect, BlockType, BlockWidth, ProjectBlock } from '../../../content/projects/types';
import type { Editor } from '../Manager';
import { BiField, Field, FramePreview, MediaPicker, Segmented, Thumb, useSortable } from './ui';

export const blockMeta: Record<BlockType, { label: string; icon: string; description: string }> = {
  title: { label: '標題', icon: 'T', description: '作品名稱與標語' },
  text: { label: '文字段落', icon: '¶', description: '小標題＋內文，例如作品介紹' },
  media: { label: '圖片／影片', icon: '▣', description: '單張大圖或一段影片' },
  gallery: { label: '圖片組', icon: '▦', description: '多張圖片排成網格' },
  split: { label: '圖文並排', icon: '◧', description: '左圖右文或左文右圖' },
  quote: { label: '大字引言', icon: '❝', description: '一句放大的重點文字' },
  pdf: { label: 'PDF 文件', icon: '⎙', description: '把 PDF 每一頁依序展示' },
  embed: { label: '嵌入網頁', icon: '⧉', description: '嵌入遊戲、互動原型等網頁' },
  spacer: { label: '留白', icon: '↕', description: '在模塊之間加入空間' },
};

const widthOptions: [BlockWidth, string][] = [['bleed', '滿版出血'], ['full', '全寬'], ['wide', '較寬'], ['narrow', '窄']];
const aspectOptions: [BlockAspect, string][] = [
  ['auto', '原始比例'], ['screen', '最高一屏'], ['21/9', '21:9'], ['16/9', '16:9'], ['5/3', '5:3'], ['3/2', '3:2'],
  ['4/3', '4:3'], ['1/1', '1:1'], ['4/5', '4:5'], ['3/4', '3:4'],
];
const library = (editor: Editor) => [...editor.work.images, ...editor.work.videos, ...(editor.work.documents ?? [])];

export function blockSummary(block: ProjectBlock, editor: Editor): React.ReactNode {
  const clip = (value: string) => value.length > 28 ? `${value.slice(0, 28)}…` : value;
  switch (block.type) {
    case 'title': return editor.work.title || '（作品名稱）';
    case 'text': return clip(block.label.en || block.label.zh || block.body.en || block.body.zh) || '（未填寫）';
    case 'quote': return clip(block.text.en || block.text.zh) || '（未填寫）';
    case 'media': case 'split': return block.src ? <Thumb src={block.src} className="row-thumb" /> : '（未選素材）';
    case 'gallery': return block.items.length ? <span className="row-thumbs">{block.items.slice(0, 4).map(src => <Thumb key={src} src={src} className="row-thumb" />)}{block.items.length > 4 && `+${block.items.length - 4}`}</span> : '（未選素材）';
    case 'pdf': return block.src ? 'PDF 已選擇' : '（未選文件）';
    case 'embed': return block.url ? clip(block.url.replace(/^https:\/\//, '')) : '（未填網址）';
    case 'spacer': return { small: '小', medium: '中', large: '大' }[block.size];
  }
}

function GalleryOrder({ items, onChange }: { items: string[]; onChange: (items: string[]) => void }) {
  const sortable = useSortable(items, onChange);
  return <div className="chip-row">{items.map((src, index) => <span key={src} className="chip" {...sortable(index)} title="拖動調整順序">
    <Thumb src={src} /><b>{index + 1}</b>
    <button type="button" aria-label="從圖片組移除" onClick={() => onChange(items.filter(item => item !== src))}>×</button>
  </span>)}</div>;
}

export default function BlockInspector({ block, editor, onChange }: {
  block: ProjectBlock; editor: Editor; onChange: (mutate: (block: ProjectBlock) => ProjectBlock) => void;
}) {
  // 用函式更新，連續上傳多個檔案時不會互相覆蓋。
  const set = <T extends ProjectBlock>(patch: Partial<T> | ((block: T) => Partial<T>)) =>
    onChange(current => ({ ...current, ...(typeof patch === 'function' ? patch(current as T) : patch) }) as ProjectBlock);

  type MediaBlock = Extract<ProjectBlock, { type: 'media' }>;
  switch (block.type) {
    case 'title': return <div className="inspector">
      <Segmented label="標題大小" value={block.size} options={[['large', '大'], ['medium', '中']]} onChange={size => set({ size })} />
      <label className="check"><input type="checkbox" checked={block.showHeadline} onChange={event => set({ showHeadline: event.target.checked })} />顯示標語</label>
      <p className="help">標題與標語的文字在「① 基本資料」修改。<button type="button" className="link" onClick={() => editor.setTab('basics')}>前往 →</button></p>
    </div>;

    case 'text': return <div className="inspector">
      <BiField label="小標題" hint="例如 Overview／作品介紹，可留空" value={block.label} onChange={label => set({ label })} />
      <BiField label="內文" hint="按 Enter 換行，前台會保留段落" multiline rows={6} value={block.body} onChange={body => set({ body })} />
      <Segmented label="版式" value={block.layout} options={[['side', '左標題・右內文'], ['stack', '上下排列'], ['center', '置中']]} onChange={layout => set({ layout })} />
      <Segmented label="字級" value={block.size} options={[['large', '大字'], ['small', '小字']]} onChange={size => set({ size })} />
    </div>;

    case 'media': return <div className="inspector">
      <div className="field"><span className="field-label">素材</span>
        <MediaPicker library={library(editor)} accept={['image', 'video']} selected={block.src ? [block.src] : []} onUpload={editor.upload}
          onPick={src => set({ src })} /></div>
      <Segmented label="寬度" value={block.width} options={widthOptions} onChange={width => set({ width })} />
      <Field label="畫面比例"><select value={block.frame.aspect} onChange={event => set<MediaBlock>(current => ({ frame: { ...current.frame, aspect: event.target.value as BlockAspect } }))}>
        {aspectOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></Field>
      {block.src && block.frame.aspect !== 'auto' && <FramePreview src={block.src} aspect={block.frame.aspect === 'screen' ? '16 / 9' : block.frame.aspect.replace('/', ' / ')}
        value={block.frame} onChange={patch => set<MediaBlock>(current => ({ frame: { ...current.frame, ...patch } }))} />}
      {block.src.endsWith('.mp4') && <Segmented label="影片播放" value={block.playback} options={[['controls', '顯示播放控制'], ['loop', '自動靜音循環']]} onChange={playback => set({ playback })} />}
      <BiField label="圖說" hint="顯示在下方，可留空" value={block.caption} onChange={caption => set({ caption })} />
    </div>;

    case 'gallery': return <div className="inspector">
      <div className="field"><span className="field-label">素材<small>點選加入或取消；數字是排列順序</small></span>
        <MediaPicker multiple library={library(editor)} accept={['image', 'video']} selected={block.items} onUpload={editor.upload}
          onPick={src => set<Extract<ProjectBlock, { type: 'gallery' }>>(current => ({ items: current.items.includes(src) ? current.items.filter(item => item !== src) : [...current.items, src] }))} /></div>
      {block.items.length > 1 && <div className="field"><span className="field-label">排列順序<small>拖動調整</small></span>
        <GalleryOrder items={block.items} onChange={items => set({ items })} /></div>}
      <Segmented label="每行張數" value={block.columns} options={[[1, '1'], [2, '2'], [3, '3'], [4, '4']]} onChange={columns => set({ columns })} />
      <Segmented label="間距" value={block.gap} options={[['none', '無'], ['small', '小'], ['medium', '中'], ['large', '大']]} onChange={gap => set({ gap })} />
      <Field label="統一比例"><select value={block.aspect} onChange={event => set({ aspect: event.target.value as BlockAspect })}>
        {aspectOptions.filter(([value]) => value !== 'screen').map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></Field>
      <Segmented label="寬度" value={block.width} options={widthOptions} onChange={width => set({ width })} />
      <p className="help">手機上 2 欄會變 1 欄，3–4 欄會變 2 欄。</p>
    </div>;

    case 'split': return <div className="inspector">
      <div className="field"><span className="field-label">素材</span>
        <MediaPicker library={library(editor)} accept={['image', 'video']} selected={block.src ? [block.src] : []} onUpload={editor.upload} onPick={src => set({ src })} /></div>
      <Segmented label="素材位置" value={block.mediaSide} options={[['left', '素材在左'], ['right', '素材在右']]} onChange={mediaSide => set({ mediaSide })} />
      <Segmented label="比例" value={block.ratio} options={[['half', '各一半'], ['media', '素材較大'], ['text', '文字較大']]} onChange={ratio => set({ ratio })} />
      <BiField label="小標題" value={block.label} onChange={label => set({ label })} />
      <BiField label="內文" multiline rows={5} value={block.body} onChange={body => set({ body })} />
    </div>;

    case 'quote': return <div className="inspector">
      <BiField label="引言文字" multiline rows={3} value={block.text} onChange={text => set({ text })} />
      <Segmented label="對齊" value={block.align} options={[['left', '靠左'], ['center', '置中']]} onChange={align => set({ align })} />
    </div>;

    case 'pdf': return <div className="inspector">
      <div className="field"><span className="field-label">PDF 文件</span>
        <MediaPicker library={library(editor)} accept={['pdf']} selected={block.src ? [block.src] : []} onUpload={editor.upload} onPick={src => set({ src })} /></div>
      <Segmented label="寬度" value={block.width} options={widthOptions} onChange={width => set({ width })} />
    </div>;

    case 'embed': return <div className="inspector">
      <Field label="網址" hint="需要 https:// 開頭"><input type="url" placeholder="https://" value={block.url} onChange={event => set({ url: event.target.value.trim() })} /></Field>
      <BiField label="標題" value={block.title} onChange={title => set({ title })} />
      <BiField label="說明" multiline rows={2} value={block.note} onChange={note => set({ note })} />
      <Field label={`高度：${block.height}px`}><input type="range" min={320} max={1400} step={20} value={block.height} onChange={event => set({ height: Number(event.target.value) })} /></Field>
      <label className="check"><input type="checkbox" checked={block.microphone} onChange={event => set({ microphone: event.target.checked })} />允許嵌入的網頁使用麥克風</label>
      <p className="help">預覽中嵌入網頁不可點擊，以便選取模塊。</p>
    </div>;

    case 'spacer': return <div className="inspector">
      <Segmented label="留白大小" value={block.size} options={[['small', '小'], ['medium', '中'], ['large', '大']]} onChange={size => set({ size })} />
    </div>;
  }
}
