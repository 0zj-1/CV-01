import { categories, type Group } from './categories';

const reserved = new Set('admin api works uploads lab assets fonts hero images opening pdfjs projects video motion graph-design'.split(' '));

export async function getCategories(db: D1Database): Promise<Group[]> {
  const { results } = await db.prepare("SELECT value FROM settings WHERE key='categories'").all<{ value: string }>();
  return results.length ? JSON.parse(results[0].value) : categories;
}

export async function saveCategories(db: D1Database, previous: unknown, rows: unknown) {
  const current = await getCategories(db);
  const stale = '分類已被修改，請重新整理後再試';
  if (JSON.stringify(previous) !== JSON.stringify(current)) throw Error(stale);
  if (!Array.isArray(rows)) throw Error('分類資料格式錯誤');
  const remaining = new Set(current.map(c => c.id));
  const used = new Set<string>();
  const groups = rows.map((row): Group => {
    if (typeof row?.id !== 'string' || (row.id && !remaining.delete(row.id))) throw Error('分類識別碼錯誤');
    const zh = typeof row.zh === 'string' ? row.zh.trim() : '';
    const en = typeof row.en === 'string' ? row.en.trim() : '';
    const slug = typeof row.slug === 'string' ? row.slug.trim().toLowerCase() : '';
    if (!zh || !en || zh.length > 60 || en.length > 60) throw Error('請填寫中英文名稱，各限 60 字');
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 80) throw Error(zh + ' 的網址格式不正確');
    if (reserved.has(slug) || used.has(slug)) throw Error('/' + slug + ' 已使用或為保留網址');
    used.add(slug);
    return { id: row.id || crypto.randomUUID(), slug, en, zh };
  });
  // Compare and write in one statement. Keep project JSON intact, including legacy rows.
  const result = await db.prepare(`INSERT INTO settings(key,value)
    SELECT 'categories', ? WHERE COALESCE((SELECT value FROM settings WHERE key='categories'), ?) = ?
    ON CONFLICT(key) DO UPDATE SET value=excluded.value`)
    .bind(JSON.stringify(groups), JSON.stringify(categories), JSON.stringify(current)).run();
  if (!result.meta.changes) throw Error(stale);
  return groups;
}
