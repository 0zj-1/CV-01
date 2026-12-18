'use client';

import { useEffect, useRef, useState } from 'react';
import type { CoverCrop } from '../../content/projects/types';
import type { ManagedProject } from '../../lib/store';
import { defaultBlocks, hasDetail, newBlock } from '../../lib/blocks';
import { MAX_UPLOAD, mediaKind, mediaType, type MediaKind } from '../../lib/media';
import { cardFormat, selectCover } from '../../lib/atlas';
import CategoryEditor from './parts/CategoryEditor';
import { type Group, inCategory, isCategory, worksHref, type Category } from '../../lib/categories';
import { Thumb, move } from './parts/ui';
import BasicsTab from './parts/BasicsTab';
import MediaTab from './parts/MediaTab';
import CoverTab from './parts/CoverTab';
import LayoutTab from './parts/LayoutTab';

export const defaultCoverCrop: CoverCrop = { normal: { x: 50, y: 50, scale: 1 }, hover: { x: 50, y: 50, scale: 1.08 } };

const emptyProject = (order: number, category?: Category): ManagedProject => ({
  categoryOrder: category ? { [category]: 0 } : {},
  id: 0, cardFormat: 'original', slug: '', title: '', description: '', cover: '', coverAlt: '', pdf: '',
  coverCrop: structuredClone(defaultCoverCrop), featuredMedia: '', morePreviewMedia: '', images: [], videos: [], documents: [],
  placeholderNumber: '', placeholderLabel: 'PROJECT IMAGE PLACEHOLDER',
  detail: { category: '', year: String(new Date().getFullYear()), headline: '', introduction: '', approach: '' },
  blocks: [
    newBlock('title', 'title'),
    newBlock('media', 'hero'),
  ],
  published: false, placement: 'more', order,
});

// 進入編輯前補齊素材庫與排版資料，舊作品自動轉成模塊。
function prepare(project: ManagedProject): ManagedProject {
  const work = structuredClone(project);
  work.documents = work.documents ?? [];
  if (work.pdf && !work.documents.includes(work.pdf)) work.documents = [work.pdf, ...work.documents];
  work.blocks = work.blocks ?? defaultBlocks(work);
  work.cardFormat = cardFormat(work);
  if (!project.cardFormat) work.cover ||= work.images[0] || '';
  if (work.cover && work.images.length < 50 && !work.images.includes(work.cover)) work.images = [work.cover, ...work.images];
  work.coverCrop = work.coverCrop ?? structuredClone(defaultCoverCrop);
  return work;
}

export type Tab = 'basics' | 'media' | 'cover' | 'layout';
const tabs: [Tab, string, string][] = [
  ['basics', '基本資料', '名稱、網址與目錄'],
  ['media', '素材庫', '上傳圖片、影片、PDF'],
  ['cover', '畫布卡片', '比例、裁切與預覽'],
  ['layout', '詳情頁排版', '編輯與預覽'],
];

export type Editor = {
  groups: Group[];
  work: ManagedProject;
  update: (mutate: (work: ManagedProject) => ManagedProject) => void;
  upload: (files: File[], accept?: MediaKind[]) => Promise<string[]>;
  busy: boolean;
  setTab: (tab: Tab) => void;
};

async function api<T>(url: string, options: RequestInit) {
  const response = await fetch(url, options);
  if (response.status === 413) throw Error('檔案太大，請壓縮後重試');
  const data = await response.json() as T & { error?: string };
  if (!response.ok) throw Error(data.error || '操作失敗');
  return data;
}

export default function Manager({ initial, initialGroups }: { initial: ManagedProject[]; initialGroups: Group[] }) {
  const [groups, setGroups] = useState(initialGroups);
  const [projects, setProjects] = useState(initial);
  const [category, setCategory] = useState<Category>();
  const active = groups.find(c => c.id === category);
  const ordered = inCategory(projects, category);
  const [work, setWork] = useState<ManagedProject>(() => prepare(initial[0] || emptyProject(0)));
  const workRef = useRef(work);
  const [tab, selectTab] = useState<Tab>('basics');
  const setTab = (next: Tab) => {
    selectTab(next);
    document.querySelector('.admin-main')?.scrollIntoView({ block: 'start' });
  };
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState<{ text: string; tone: 'info' | 'ok' | 'error' } | null>(null);
  const dirtyRef = useRef(false);

  const replace = (next: ManagedProject) => { workRef.current = next; setWork(next); };
  const markDirty = (value: boolean) => { dirtyRef.current = value; setDirty(value); };
  const update: Editor['update'] = mutate => { replace(mutate(workRef.current)); markDirty(true); };
  const notify = (text: string, tone: 'info' | 'ok' | 'error' = 'info') => setMessage({ text, tone });

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => { if (dirtyRef.current) event.preventDefault(); };
    const shortcut = (event: KeyboardEvent) => { if ((event.metaKey || event.ctrlKey) && event.key === 's') { event.preventDefault(); void save(); } };
    addEventListener('beforeunload', warn); addEventListener('keydown', shortcut);
    return () => { removeEventListener('beforeunload', warn); removeEventListener('keydown', shortcut); };
  });

  function choose(project: ManagedProject) {
    if (dirtyRef.current && !confirm('目前作品有未儲存的修改，確定放棄？')) return;
    replace(prepare(project)); markDirty(false); setMessage(null);
    if (!project.id) setTab('basics');
  }

  function missing(current: ManagedProject) {
    if (!current.title.trim()) return '請先在「基本資料」填寫作品名稱';
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(current.slug)) return '網址名稱只可使用小寫英文、數字及連字號';
    if (current.published && !current.cover) return '請先選擇畫布封面再發布';
    if (current.published && !hasDetail(current.blocks)) return '請在詳情頁加入圖片、影片、PDF 或文字再發布';
    return '';
  }

  async function save() {
    if (busy || (!dirtyRef.current && workRef.current.id)) return false;
    const current = workRef.current;
    const problem = missing(current);
    if (problem) { notify(problem, 'error'); setTab(problem.includes('封面') ? 'cover' : problem.includes('詳情頁') ? 'layout' : 'basics'); return false; }
    setBusy(true);
    try {
      const body = { ...current, pdf: current.documents?.[0] ?? '' };
      const data = await api<{ project: ManagedProject; projects: ManagedProject[] }>('/api/admin/projects', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      setProjects(data.projects);
      // 儲存期間若有新修改，保留這些修改，只更新編號。
      if (workRef.current === current) { replace(prepare(data.project)); markDirty(false); }
      else replace({ ...workRef.current, id: data.project.id });
      notify(current.published ? '已更新畫布與詳情頁。' : '已儲存草稿，作品未公開。', 'ok');
      return true;
    } catch (error) { notify(error instanceof Error ? error.message : '儲存失敗', 'error'); return false; }
    finally { setBusy(false); }
  }

  const upload: Editor['upload'] = async (files, accept) => {
    if (busy || !files.length) return [];
    setBusy(true);
    const added: string[] = [];
    const failures: string[] = [];
    try {
      for (const [index, file] of files.entries()) {
        notify(`上傳中 ${index + 1} / ${files.length} · ${file.name}`);
        try {
          if (!file.size || file.size > MAX_UPLOAD) throw Error('空檔案或超過 100 MB');
          const type = mediaType(new Uint8Array(await file.slice(0, 16).arrayBuffer()));
          if (!type) throw Error('不支援此格式');
          const kind = mediaKind('.' + type.extension);
          if (accept && !accept.includes(kind)) throw Error('此位置不支援這種素材');
          const key = kind === 'video' ? 'videos' : kind === 'pdf' ? 'documents' : 'images';
          if ((workRef.current[key]?.length ?? 0) >= 50) throw Error('此類素材已達 50 個');
          const { url } = await api<{ url: string }>('/api/admin/upload', { method: 'PUT', body: file, headers: { 'Content-Type': 'application/octet-stream' } });
          added.push(url);
          update(current => ({
            ...(!current.cover && kind === 'image' ? selectCover(current, url) : current),
            [key]: [...(current[key] ?? []), url],
            blocks: !current.id && !accept && kind !== 'pdf'
              ? current.blocks?.map(block => block.id === 'hero' && block.type === 'media' && !block.src ? { ...block, src: url } : block)
              : current.blocks,
          }));
        } catch (error) {
          failures.push(file.name + ' · ' + (error instanceof Error ? error.message : '上傳失敗'));
        }
      }
      const summary = added.length ? `已加入 ${added.length} 個素材，請儲存作品以套用。` : '';
      notify(summary + failures.join('、'), failures.length ? 'error' : 'ok');
      return added;
    } finally { setBusy(false); }
  };

  async function reorder(next: ManagedProject[]) {
    setBusy(true);
    const order = next.map((project, index) => ({ id: project.id, order: index }));
    try {
      const data = await api<{ projects: ManagedProject[] }>('/api/admin/projects', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ order, category }) });
      setProjects(data.projects);
      const current = workRef.current;
      const saved = data.projects.find(project => project.id === current.id);
      if (saved && !category) replace({ ...current, order: saved.order });
      if (saved && category && current.categoryOrder[category] !== undefined) {
        replace({ ...current, categoryOrder: { ...current.categoryOrder, [category]: saved.categoryOrder[category] } });
      }
      notify(category ? '已更新 /' + active?.slug + ' 的排序' : '已更新全部作品排序', 'ok');
    } catch (error) { notify(error instanceof Error ? error.message : '排序失敗', 'error'); }
    finally { setBusy(false); }
  }

  async function remove() {
    const current = workRef.current;
    if (!current.id) { choose(projects[0] ? projects[0] : emptyProject(0)); return; }
    if (!confirm(`確定刪除「${current.title}」？作品資料會刪除，已上傳的素材檔案會保留。`)) return;
    setBusy(true);
    try {
      const result = await api<{ projects: ManagedProject[] }>('/api/admin/projects', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: current.id }) });
      setProjects(result.projects); replace(prepare(result.projects[0] || emptyProject(0))); markDirty(false); notify('已刪除作品', 'ok');
    } catch (error) { notify(error instanceof Error ? error.message : '刪除失敗', 'error'); }
    finally { setBusy(false); }
  }

  const saved = projects.find(project => project.id === work.id);
  const saveLabel = work.published ? (saved?.published ? '儲存並更新' : '發布作品') : (saved?.published ? '下架並儲存' : '儲存草稿');
  async function saveGroups(rows: Group[]) {
    const { groups: next } = await api<{ groups: Group[] }>('/api/admin/categories', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ previous: groups, groups: rows }),
    });
    const prune = (project: ManagedProject) => ({
      ...project, categoryOrder: Object.fromEntries(Object.entries(project.categoryOrder).filter(([id]) => isCategory(id, next))),
    });
    setGroups(next);
    setProjects(list => list.map(prune));
    replace(prune(workRef.current));
    if (!isCategory(category, next)) setCategory(undefined);
    notify('分類已儲存', 'ok');
  }

  const editor: Editor = { groups, work, update, upload, busy, setTab };

  return <main className="admin">
    <header className="admin-top">
      <strong>作品管理</strong>
      <div className="admin-actions">
        <a href={worksHref(active?.slug)} target="_blank" rel="noreferrer">查看{category ? ' /' + active?.slug : '畫布'} ↗</a>
        <button type="button" className="ghost" disabled={busy} onClick={async () => {
          if (dirtyRef.current && !confirm('放棄尚未儲存的修改並登出？')) return;
          try { await api('/api/admin/logout', { method: 'POST' }); location.assign('/admin/login'); } catch (error) { notify(String(error), 'error'); }
        }}>登出</button>
      </div>
    </header>

    <div className="admin-body">
      <aside className="admin-sidebar">
        <button type="button" className="primary block" disabled={busy} onClick={() => { choose(emptyProject((projects.at(-1)?.order ?? -1) + 1, category)); }}>＋ 新增作品</button>
        {!work.id && <div className="project-item" aria-current="true"><span className="thumb-box" /><span><b>{work.title || '未命名作品'}</b><small>尚未儲存</small></span></div>}
        <section className="project-group">
          <h3>畫布順序<small>{ordered.filter(p => p.published).length} 件已發布</small></h3>
          <select aria-label="選擇排序分類" value={category ?? ''} disabled={busy}
            onChange={event => setCategory(isCategory(event.target.value, groups) ? event.target.value : undefined)}>
            <option value="">全部作品</option>
            {groups.map(c => <option key={c.id} value={c.id}>{c.zh}　/{c.slug}</option>)}
          </select>
          <CategoryEditor groups={groups} disabled={busy} save={saveGroups} />
          {!ordered.length && <p className="help">尚無作品。請在「基本資料」勾選分類並儲存。</p>}
          {ordered.map((project, position) => {
              const step = (offset: number) => void reorder(move(ordered, position, position + offset));
              const thumb = project.cover || project.images[0];
              return <div key={project.id} className="project-item" aria-current={project.id === work.id}>
                <button type="button" className="project-pick" disabled={busy} onClick={() => choose(project)}>
                  <span className="thumb-box">{thumb && <Thumb src={thumb} />}</span>
                  <span><b>{project.id === work.id ? work.title || '未命名作品' : project.title}</b>
                    <small className={project.published ? 'status-live' : 'status-draft'}>{project.published ? '已發布' : '草稿'}</small></span>
                </button>
                <span className="project-order">
                  <button type="button" aria-label={project.title + ' 往前'} disabled={busy || position === 0} onClick={() => step(-1)}>↑</button>
                  <button type="button" aria-label={project.title + ' 往後'} disabled={busy || position === ordered.length - 1} onClick={() => step(1)}>↓</button>
                </span>
              </div>;
            })}
        </section>
        <p className="help">↑↓ 只調整目前清單，立即生效。草稿不會出現在畫布上。</p>
      </aside>

      <section className="admin-main">
        <div className="editor-bar">
          <div className="editor-title">
            <h1>{work.title || '未命名作品'}</h1>
            <span className={dirty ? 'save-state save-state--dirty' : 'save-state'}>{dirty ? '● 有未儲存的修改' : work.id ? '已儲存' : '尚未儲存'}</span>
          </div>
          <div className="admin-actions">
            <label className="switch">
              <input type="checkbox" disabled={busy} checked={work.published} onChange={event => update(current => ({ ...current, published: event.target.checked }))} />
              <span>公開顯示</span>
            </label>
            {saved?.published && <a className="button ghost" href={`/works/${saved.slug}`} target="_blank" rel="noreferrer">查看線上版本 ↗</a>}
            <button type="button" className="primary" disabled={busy || (!dirty && work.id > 0)} onClick={() => void save()}>{busy ? '處理中…' : saveLabel}</button>
          </div>
        </div>
        <nav className="tabs" role="tablist">
          {tabs.map(([key, label, sub], index) => <button key={key} type="button" role="tab" disabled={busy} aria-selected={tab === key} onClick={() => setTab(key)}>
            <span className="tab-index">{index + 1}</span><span><b>{label}</b><small>{sub}</small></span>
          </button>)}
        </nav>
        {message && <p className={`notice notice--${message.tone}`} role="status">{message.text}<button type="button" aria-label="關閉" onClick={() => setMessage(null)}>×</button></p>}
        <div className="tab-panel" inert={busy} key={work.id}>
          {tab === 'basics' && <BasicsTab editor={editor} onDelete={remove} />}
          {tab === 'media' && <MediaTab editor={editor} />}
          {tab === 'cover' && <CoverTab editor={editor} />}
          {tab === 'layout' && <LayoutTab editor={editor} />}
        </div>
      </section>
    </div>
  </main>;
}
