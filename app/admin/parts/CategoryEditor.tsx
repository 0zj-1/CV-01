import { useRef, useState } from 'react';
import type { Group } from '../../../lib/categories';
import { move } from './ui';

export default function CategoryEditor({ groups, disabled, save }: {
  groups: Group[]; disabled: boolean; save: (rows: Group[]) => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [rows, setRows] = useState<Group[]>([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const changed = groups.filter(c => !rows.some(r => r.id === c.id && r.slug === c.slug));
  async function submit() {
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      await save(rows);
      dialog.current?.close();
    } catch (e) {
      setError(e instanceof Error ? e.message : '儲存失敗');
    } finally { setSaving(false); }
  }
  return <>
    <button type="button" className="block" disabled={disabled} onClick={() => {
      setRows(groups); setError(''); dialog.current?.showModal();
    }}>管理分類</button>
    <dialog className="group-editor" ref={dialog} aria-labelledby="groups-heading"
      onCancel={e => { if (saving) e.preventDefault(); }}
      onKeyDown={e => {
        if ((e.ctrlKey || e.metaKey) && e.key === 's') {
          e.preventDefault(); e.stopPropagation(); e.currentTarget.querySelector('form')?.requestSubmit();
        }
      }}>
      <form onSubmit={e => { e.preventDefault(); void submit(); }}>
        <h2 id="groups-heading">管理分類</h2>
        <p className="help">用 ↑ ↓ 調整前台順序。「全部」固定在最前。網址後綴可用英文、數字和連字號，例如 graphic-design。</p>
        <fieldset disabled={saving}>
          {rows.map((row, i) => {
            const name = row.zh || '第 ' + (i + 1) + ' 個分類';
            return <div className="group-row" key={row.id || i}>
              {(['zh', 'en', 'slug'] as const).map(field =>
                <label key={field}>{{ zh: '中文名稱', en: '英文名稱', slug: '網址後綴 /' }[field]}
                  <input required maxLength={field === 'slug' ? 80 : 60} value={row[field]}
                    pattern={field === 'slug' ? '[a-zA-Z0-9]+(-[a-zA-Z0-9]+)*' : undefined}
                    onChange={e => setRows(rows.map((r, j) => j === i ? { ...r, [field]: e.target.value } : r))}/>
                </label>)}
              <div>
                <button type="button" aria-label={name + ' 上移'} disabled={!i} onClick={() => setRows(move(rows,i,i-1))}>↑</button>
                <button type="button" aria-label={name + ' 下移'} disabled={i === rows.length-1} onClick={() => setRows(move(rows,i,i+1))}>↓</button>
                <button type="button" className="danger" aria-label={'刪除' + name} onClick={() => {
                  if (!row.id || confirm('刪除「' + name + '」？儲存後將解除此分類的作品關聯和排序，作品本身會保留。'))
                    setRows(rows.filter((_,j) => j !== i));
                }}>刪除</button>
              </div>
            </div>;
          })}
          <button type="button" onClick={() => {
            setRows([...rows, { id: '', en: '', zh: '', slug: '' }]);
            requestAnimationFrame(() => dialog.current?.querySelector<HTMLInputElement>('.group-row:last-of-type input')?.focus());
          }}>＋ 新增分類</button>
        </fieldset>
        <footer>
          {!!changed.length && <p>儲存後請更新已分享的連結，受影響的網址為 {changed.map(c => '/' + c.slug).join('、')}</p>}
          {error && <p role="alert">{error}</p>}
          <button type="button" disabled={saving} onClick={() => dialog.current?.close()}>取消</button>
          <button className="primary" disabled={saving}>{saving ? '儲存中…' : '儲存分類'}</button>
        </footer>
      </form>
    </dialog>
  </>;
}
