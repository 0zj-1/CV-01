import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import type { CoverCrop, Project, ProjectTranslation } from '../content/projects/types';
import { hasDetail, validateBlocks } from './blocks';
import { getCategories } from './category-store';
import { categories, initialCategoryOrder, inCategory, isCategory, type CategoryOrder } from './categories';
import { isMediaPath, mediaKind, type MediaKind } from './media';

export type ManagedProject = Project & { published: boolean; placement: 'selected' | 'more'; order: number; categoryOrder: CategoryOrder };
export type Store = D1Database;

const defaultCoverCrop: CoverCrop = {
  normal: { x: 50, y: 50, scale: 1 },
  hover: { x: 50, y: 50, scale: 1.08 },
};
const toHex = (bytes: Uint8Array) => Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
const fromHex = (hex: string) => Uint8Array.from(hex.match(/.{2}/g) ?? [], byte => Number.parseInt(byte, 16));

export async function seedProjects(db: Store, projects: Project[]) {
  if (await db.prepare("SELECT value FROM settings WHERE key='seeded'").first()) return;
  const insert = db.prepare('INSERT INTO projects(id,slug,body) VALUES(?,?,?)');
  await db.batch([
    ...projects.map((project, index) => insert.bind(project.id, project.slug, JSON.stringify({
      ...project, published: true, placement: index < 2 ? 'selected' : 'more', order: index,
    }))),
    db.prepare("INSERT INTO settings(key,value) VALUES('seeded','1')"),
  ]);
}

export async function listProjects(db: Store, publicOnly = false, definitions?: typeof categories): Promise<ManagedProject[]> {
  const groups = definitions ?? await getCategories(db);
  const { results } = await db.prepare('SELECT id,body FROM projects').all<{id:number;body:string}>();
  return results.map(row => {
    const project = JSON.parse(row.body) as ManagedProject;
    project.id = row.id;
    project.categoryOrder ??= initialCategoryOrder(project.slug);
    for (const id of Object.keys(project.categoryOrder)) {
      if (!isCategory(id, groups)) delete project.categoryOrder[id];
    }
    return project;
  })
    .filter(project => !publicOnly || project.published)
    .sort((a, b) => a.order - b.order || a.id - b.id);
}

const text = (value: unknown, max: number, required = false) => {
  if (typeof value !== 'string' || value.length > max || (required && !value.trim())) throw new Error('文字欄位缺少內容或過長');
  return value.trim();
};

function media(value: unknown): string {
  const result = text(value, 500);
  if (result && !isMediaPath(result)) throw new Error('素材路徑不正確');
  return result;
}

function cropState(value: unknown, fallback: CoverCrop['normal']) {
  const state = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const number = (input: unknown, defaultValue: number, min: number, max: number) =>
    typeof input === 'number' && Number.isFinite(input) && input >= min && input <= max ? input : defaultValue;
  return {
    x: number(state.x, fallback.x, 0, 100),
    y: number(state.y, fallback.y, 0, 100),
    scale: number(state.scale, fallback.scale, 1, 2),
  };
}

function validateTranslations(value: unknown): Project['translations'] {
  if (value === undefined) return undefined;
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('翻譯資料不正確');
  const chinese = (value as Record<string, unknown>)['zh-Hant'];
  if (chinese === undefined) return {};
  if (!chinese || typeof chinese !== 'object' || Array.isArray(chinese)) throw new Error('中文翻譯資料不正確');
  const input = chinese as Record<string, unknown>;
  const result: ProjectTranslation = {};
  for (const [key, max] of Object.entries({ title: 160, description: 1000, coverAlt: 300, placeholderLabel: 100 })) {
    if (input[key] !== undefined) Object.assign(result, { [key]: text(input[key], max) });
  }
  if (input.detail !== undefined) {
    if (!input.detail || typeof input.detail !== 'object' || Array.isArray(input.detail)) throw new Error('中文詳情不正確');
    const detail = input.detail as Record<string, unknown>;
    result.detail = {};
    for (const [key, max] of Object.entries({ category: 100, headline: 300, introduction: 10000, approach: 10000 })) {
      if (detail[key] !== undefined) Object.assign(result.detail, { [key]: text(detail[key], max) });
    }
  }
  return { 'zh-Hant': result };
}

function validateCategoryOrder(value: unknown, groups: typeof categories): CategoryOrder {
  if (value === undefined) return {};
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('作品分類格式不正確');
  const result: CategoryOrder = {};
  for (const [id, rank] of Object.entries(value)) {
    if (!isCategory(id, groups) || !Number.isSafeInteger(rank) || rank < 0) throw Error('作品分類或排序不正確');
    result[id] = rank;
  }
  return result;
}

export function validateProject(value: unknown, groups = categories): ManagedProject {
  if (!value || typeof value !== 'object') throw new Error('作品資料不正確');
  const project = value as Record<string, unknown>;
  const slug = text(project.slug, 80, true);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new Error('網址只可使用小寫英文、數字及連字號');
  const format = project.cardFormat;
  if (format !== undefined && format !== 'original' && format !== 'landscape' && format !== 'portrait' && format !== 'square') throw Error('請選擇有效的畫布比例');
  if (typeof project.published !== 'boolean' || !Number.isInteger(project.order) || Number(project.order) < 0 || Number(project.order) > 10000) throw new Error('發布狀態或排序不正確');
  if (!project.detail || typeof project.detail !== 'object') throw new Error('缺少詳情');

  const detail = project.detail as Record<string, unknown>;
  const crop = (project.coverCrop && typeof project.coverCrop === 'object' ? project.coverCrop : {}) as Record<string, unknown>;
  const coverCrop: CoverCrop = {
    normal: cropState(crop.normal, defaultCoverCrop.normal),
    hover: cropState(crop.hover, defaultCoverCrop.hover),
  };
  const array = (entry: unknown, kind: MediaKind) => {
    if (!Array.isArray(entry) || entry.length > 50) throw new Error('最多 50 個素材');
    const files = entry.map(media).filter(Boolean);
    if (files.some(src => mediaKind(src) !== kind)) throw Error('素材類型與分類不符');
    return files;
  };

  const blocks = validateBlocks(project.blocks);
  if (project.published && blocks && !hasDetail(blocks)) throw Error('詳情頁缺少內容');
  const images = array(project.images, 'image');
  const cover = media(project.cover);
  if (cover && mediaKind(cover) !== 'image') throw Error('畫布封面必須是圖片');
  if (project.published && !cover && (format || !images.length)) throw Error('請先選擇畫布封面再發布');
  return {
    id: Number.isInteger(project.id) && Number(project.id) > 0 ? Number(project.id) : 0,
    slug,
    translations: validateTranslations(project.translations),
    title: text(project.title, 160, true),
    description: text(project.description, 1000),
    cover, cardFormat: format,
    coverAlt: text(project.coverAlt, 300),
    pdf: media(project.pdf ?? ''),
    coverCrop,
    featuredMedia: media(project.featuredMedia ?? ''),
    morePreviewMedia: media(project.morePreviewMedia ?? ''),
    images,
    videos: array(project.videos, 'video'),
    documents: array(project.documents ?? [], 'pdf'),
    blocks,
    placeholderNumber: text(project.placeholderNumber, 20),
    placeholderLabel: text(project.placeholderLabel, 100),
    detail: {
      category: text(detail.category, 100),
      year: text(detail.year, 20),
      headline: text(detail.headline, 300),
      introduction: text(detail.introduction, 10000),
      approach: text(detail.approach, 10000),
    },
    placement: project.placement === 'selected' ? 'selected' : 'more',
    published: project.published,
    order: Number(project.order),
    categoryOrder: validateCategoryOrder(project.categoryOrder, groups),
  };
}

export async function saveProject(db: Store, value: unknown) {
  const groups = await getCategories(db);
  const project = validateProject(value, groups);
  // A content edit only changes membership. Keep existing ranks, including
  // reorders made since the editor opened, and append newly selected items.
  const projects = await listProjects(db, false, groups);
  const previous = projects.find(p => p.id === project.id);
  if (previous) {
    project.order = previous.order;
    if (!Object.hasOwn(value as object, 'categoryOrder')) project.categoryOrder = previous.categoryOrder;
  }
  for (const { id } of groups) {
    if (project.categoryOrder[id] === undefined) continue;
    project.categoryOrder[id] = previous?.categoryOrder[id] ??
      (Math.max(-1, ...projects.map(p => p.categoryOrder[id] ?? -1)) + 1);
  }
  if (project.id) {
    const result = await db.prepare('UPDATE projects SET slug=?,body=? WHERE id=?').bind(project.slug, JSON.stringify(project), project.id).run();
    if (!result.meta.changes) throw new Error('找不到作品');
  } else {
    const result = await db.prepare('INSERT INTO projects(slug,body) VALUES(?,?)').bind(project.slug, JSON.stringify(project)).run();
    project.id = Number(result.meta.last_row_id);
  }
  return project;
}

// 只更新排序，不觸碰作品其他內容，避免覆蓋正在編輯的資料。
export async function reorderProjects(db: Store, value: unknown, category?: unknown) {
  if (!Array.isArray(value) || value.length > 500) throw new Error('排序資料不正確');
  const items = value.map(item => {
    const { id, order } = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    if (!Number.isInteger(id) || Number(id) <= 0 || !Number.isInteger(order) || Number(order) < 0 || Number(order) > 10000) throw new Error('排序資料不正確');
    return { id: Number(id), order: Number(order) };
  });
  if (category !== undefined) {
    const groups = await getCategories(db);
    if (!isCategory(category, groups)) throw Error('找不到作品分類');
    const members = inCategory(await listProjects(db, false, groups), category);
    const ranks = new Map(items.map(item => [item.id, item.order]));
    if (items.length !== members.length || members.some(p => !ranks.has(p.id)) ||
        new Set(ranks.values()).size !== items.length) throw Error('分類順序不完整，請重新載入');
    // Materialise legacy defaults once, then only change the requested rank.
    const update = db.prepare("UPDATE projects SET body=json_set(json_insert(body,'$.categoryOrder',json(?)),?,?) WHERE id=?");
    if (members.length) await db.batch(members.map(p => update.bind(
      JSON.stringify(p.categoryOrder), '$.categoryOrder."' + category + '"', ranks.get(p.id), p.id,
    )));
    return;
  }
  if (items.length) await db.batch(items.map(item => db.prepare("UPDATE projects SET body=json_set(body,'$.order',?) WHERE id=?").bind(item.order, item.id)));
}

export function createAdminCredentials(email: string, password: string) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 12 || password.length > 256) throw new Error('請輸入有效電郵，密碼需 12–256 個字元');
  const salt = toHex(randomBytes(16));
  return { email: email.toLowerCase(), salt, hash: toHex(scryptSync(password, salt, 64)) };
}

export async function verifyAdmin(db: Store, email: string, password: string) {
  const row = await db.prepare('SELECT email,salt,hash FROM admin WHERE id=1').first<{email:string;salt:string;hash:string}>();
  const hash = scryptSync(password, row?.salt || 'dummy-salt', 64);
  return !!row && timingSafeEqual(hash, fromHex(row.hash)) && email.toLowerCase() === row.email;
}

const digest = (value: string) => toHex(createHash('sha256').update(value).digest());

export async function newSession(db: Store) {
  const token = toHex(randomBytes(32));
  await db.batch([
    db.prepare('DELETE FROM sessions WHERE expires < ?').bind(Date.now()),
    db.prepare('INSERT INTO sessions(token,expires) VALUES(?,?)').bind(digest(token), Date.now() + 8 * 3600_000),
  ]);
  return token;
}

export async function validSession(db: Store, token = '') {
  return !!await db.prepare('SELECT token FROM sessions WHERE token=? AND expires>?').bind(digest(token), Date.now()).first();
}

export async function revokeSession(db: Store, token: string) {
  await db.prepare('DELETE FROM sessions WHERE token=?').bind(digest(token)).run();
}
