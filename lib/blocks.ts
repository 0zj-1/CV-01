import { blockAspects, type Bilingual, type BlockAspect, type BlockType, type BlockWidth, type MediaFrame, type Project, type ProjectBlock } from '../content/projects/types';
import { chineseProjectCopy, type Locale } from './locale';
import { isMediaPath, mediaKind } from './media';

export const bi = (en = '', zh = ''): Bilingual => ({ en, zh });
const frame = (aspect: BlockAspect = 'auto', x = 50, y = 50, scale = 1): MediaFrame => ({ aspect, x, y, scale });

// 依語言取文字；所選語言留空時改用另一種語言。
export function say(value: Bilingual | undefined, locale: Locale) {
  if (!value) return '';
  const first = locale === 'zh-Hant' ? value.zh : value.en;
  const second = locale === 'zh-Hant' ? value.en : value.zh;
  return first.trim() ? first : second;
}

export const blockId = () => Math.random().toString(36).slice(2, 10);

export function newBlock(type: BlockType, id = blockId()): ProjectBlock {
  switch (type) {
    case 'title': return { id, type, size: 'large', showHeadline: true };
    case 'text': return { id, type, label: bi(), body: bi(), layout: 'side', size: 'large' };
    case 'media': return { id, type, src: '', width: 'full', frame: frame(), playback: 'controls', caption: bi() };
    case 'gallery': return { id, type, items: [], width: 'full', columns: 2, gap: 'medium', aspect: 'auto' };
    case 'split': return { id, type, src: '', mediaSide: 'left', ratio: 'half', label: bi(), body: bi() };
    case 'quote': return { id, type, text: bi(), align: 'left' };
    case 'pdf': return { id, type, src: '', width: 'full' };
    case 'embed': return { id, type, url: '', title: bi(), note: bi(), height: 720, microphone: false };
    case 'spacer': return { id, type, size: 'medium' };
  }
}

// 舊作品沒有排版資料時，按原本的固定版面生成模塊，前台外觀保持不變。
export function defaultBlocks(project: Project): ProjectBlock[] {
  const zh = chineseProjectCopy(project);
  const available = [project.cover, ...project.images, ...project.videos];
  const featured = project.featuredMedia && available.includes(project.featuredMedia) ? project.featuredMedia : '';
  const hero = featured || project.videos[0] || project.cover || project.images[0] || '';
  const blocks: ProjectBlock[] = [newBlock('title', 'title')];
  if (hero) blocks.push({
    ...newBlock('media', 'hero') as Extract<ProjectBlock, { type: 'media' }>, src: hero,
    frame: project.id === 2 ? frame('5/3', 50, 73.25, 1.14) : frame('screen'),
  });
  const text = (id: string, label: Bilingual, en: string, chinese = '') => {
    if (en.trim() || chinese.trim()) blocks.push({ ...newBlock('text', id) as Extract<ProjectBlock, { type: 'text' }>, label, body: bi(en, chinese) });
  };
  text('overview', bi('Overview', '作品介紹'), project.detail.introduction, zh.detail?.introduction);
  text('approach', bi('Approach', '設計方法'), project.detail.approach, zh.detail?.approach);
  project.videos.filter(src => src !== hero).forEach((src, index) => blocks.push({
    ...newBlock('media', `video-${index + 1}`) as Extract<ProjectBlock, { type: 'media' }>, src, frame: frame('screen'),
  }));
  const images = project.images.filter(src => src !== hero);
  if (images.length) blocks.push({ ...newBlock('gallery', 'gallery') as Extract<ProjectBlock, { type: 'gallery' }>, items: images, columns: project.id === 2 ? 1 : 2 });
  if (project.pdf) blocks.push({ ...newBlock('pdf', 'pdf') as Extract<ProjectBlock, { type: 'pdf' }>, src: project.pdf });
  if (project.title.trim().toLowerCase() === 'barely a horse') blocks.push({
    id: 'game', type: 'embed', url: 'https://barely-a-horse.0zjcszwsmqs.workers.dev/', height: 860, microphone: true,
    title: bi('Play Barely a Horse', '遊玩 Barely a Horse'),
    note: bi('Draw your horse and race with your voice. Allow microphone access when prompted to use voice controls.', '畫出你的馬，用聲音參加比賽。使用聲控時，請按提示允許麥克風存取。'),
  });
  return blocks;
}

export const projectBlocks = (project: Project) => project.blocks ?? defaultBlocks(project);

// 列出模塊引用的素材，方便後台提示「已用於詳情頁」。
export function blockMedia(block: ProjectBlock): string[] {
  if (block.type === 'media' || block.type === 'split' || block.type === 'pdf') return block.src ? [block.src] : [];
  if (block.type === 'gallery') return block.items;
  return [];
}

export function hasDetail(blocks: ProjectBlock[] = []) {
  return blocks.some(block => {
    if (blockMedia(block).length) return true;
    if (block.type === 'text' || block.type === 'split') return !!say(block.body, 'en').trim();
    if (block.type === 'quote') return !!say(block.text, 'en').trim();
    return block.type === 'embed' && !!block.url;
  });
}

export function withoutMedia(blocks: ProjectBlock[], src: string): ProjectBlock[] {
  return blocks.map(block => {
    if ((block.type === 'media' || block.type === 'split' || block.type === 'pdf') && block.src === src) return { ...block, src: '' };
    if (block.type === 'gallery' && block.items.includes(src)) return { ...block, items: block.items.filter(item => item !== src) };
    return block;
  });
}

/* ---------- 伺服器驗證 ---------- */

type Fields = Record<string, unknown>;
const fail = (message: string): never => { throw new Error(message); };
const record = (value: unknown, message: string): Fields =>
  value && typeof value === 'object' && !Array.isArray(value) ? value as Fields : fail(message);
const string = (value: unknown, max: number) =>
  typeof value === 'string' && value.length <= max ? value.trim() : fail('詳情頁文字缺少內容或過長');
const pick = <T extends string | number>(value: unknown, options: readonly T[], fallback: T): T =>
  options.includes(value as T) ? value as T : fallback;
const number = (value: unknown, fallback: number, min: number, max: number) =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
const bilingual = (value: unknown, max: number): Bilingual => {
  const input = value === undefined ? {} : record(value, '詳情頁文字不正確');
  return { en: string(input.en ?? '', max), zh: string(input.zh ?? '', max) };
};
const media = (value: unknown, pdf = false) => {
  const src = string(value ?? '', 500);
  if (src && (!isMediaPath(src) || (mediaKind(src) === 'pdf') !== pdf)) fail('詳情頁素材格式或路徑不正確');
  return src;
};
const widths: readonly BlockWidth[] = ['bleed', 'full', 'wide', 'narrow'];

export function validateBlocks(value: unknown): ProjectBlock[] | undefined {
  if (value === undefined || value === null) return undefined;
  if (!Array.isArray(value) || value.length > 80) fail('詳情頁最多 80 個模塊');
  const seen = new Set<string>();
  return (value as unknown[]).map(raw => {
    const input = record(raw, '詳情頁模塊不正確');
    const id = string(input.id, 40);
    if (!/^[\w-]+$/.test(id) || seen.has(id)) fail('詳情頁模塊編號不正確');
    seen.add(id);
    switch (input.type) {
      case 'title': return { id, type: 'title', size: pick(input.size, ['large', 'medium'] as const, 'large'), showHeadline: input.showHeadline !== false };
      case 'text': return {
        id, type: 'text', label: bilingual(input.label, 200), body: bilingual(input.body, 10000),
        layout: pick(input.layout, ['side', 'stack', 'center'] as const, 'side'), size: pick(input.size, ['large', 'small'] as const, 'large'),
      };
      case 'media': {
        const f = input.frame === undefined ? {} : record(input.frame, '構圖資料不正確');
        return {
          id, type: 'media', src: media(input.src), width: pick(input.width, widths, 'full'),
          frame: { aspect: pick(f.aspect, blockAspects, 'auto'), x: number(f.x, 50, 0, 100), y: number(f.y, 50, 0, 100), scale: number(f.scale, 1, 1, 2) },
          playback: pick(input.playback, ['controls', 'loop'] as const, 'controls'), caption: bilingual(input.caption, 500),
        };
      }
      case 'gallery': {
        if (!Array.isArray(input.items) || input.items.length > 50) fail('圖片組最多 50 個素材');
        return {
          id, type: 'gallery', items: (input.items as unknown[]).map(src => media(src)).filter(Boolean), width: pick(input.width, widths, 'full'),
          columns: pick(input.columns, [1, 2, 3, 4] as const, 2), gap: pick(input.gap, ['none', 'small', 'medium', 'large'] as const, 'medium'),
          aspect: pick(input.aspect, blockAspects, 'auto'),
        };
      }
      case 'split': return {
        id, type: 'split', src: media(input.src), mediaSide: pick(input.mediaSide, ['left', 'right'] as const, 'left'),
        ratio: pick(input.ratio, ['half', 'media', 'text'] as const, 'half'), label: bilingual(input.label, 200), body: bilingual(input.body, 10000),
      };
      case 'quote': return { id, type: 'quote', text: bilingual(input.text, 1000), align: pick(input.align, ['left', 'center'] as const, 'left') };
      case 'pdf': return { id, type: 'pdf', src: media(input.src, true), width: pick(input.width, widths, 'full') };
      case 'embed': {
        const url = string(input.url ?? '', 500);
        if (url) {
          let parsed: URL | undefined;
          try { parsed = new URL(url); } catch { /* handled below */ }
          if (parsed?.protocol !== 'https:') fail('嵌入網頁只接受 https:// 開頭的網址');
        }
        return {
          id, type: 'embed', url, title: bilingual(input.title, 200), note: bilingual(input.note, 1000),
          height: Math.round(number(input.height, 720, 320, 1400)), microphone: input.microphone === true,
        };
      }
      case 'spacer': return { id, type: 'spacer', size: pick(input.size, ['small', 'medium', 'large'] as const, 'medium') };
      default: return fail('不支援的詳情頁模塊');
    }
  });
}
