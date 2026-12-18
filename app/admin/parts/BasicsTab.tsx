'use client';
import type { Editor } from '../Manager';
import { BiField, Field } from './ui';
import { readCopy, slugify, writeCopy } from './copy';


export default function BasicsTab({ editor, onDelete }: { editor: Editor; onDelete: () => void }) {
  const { work, update } = editor;
  return <div className="panel-stack">
    <section className="card">
      <h2>作品名稱與網址</h2>
      <BiField label="作品名稱" hint="畫布與詳情頁共用，請填寫英文名稱" value={readCopy(work, 'title')} onChange={value => update(current => {
        const next = writeCopy(current, 'title', value);
        // 新作品的網址跟隨英文名稱，手動改過就不再自動更新。
        if (!current.id && (!current.slug || current.slug === slugify(current.title))) next.slug = slugify(value.en);
        return next;
      })} />
      <div className="row">
        <Field label="網址名稱" hint={`網址會是 /works/${work.slug || '…'}；只用小寫英文、數字、連字號`}>
          <input value={work.slug} onChange={event => update(current => ({ ...current, slug: event.target.value.toLowerCase().replace(/\s+/g, '-') }))} />
        </Field>
        <Field label="年份"><input value={work.detail.year} onChange={event => update(current => ({ ...current, detail: { ...current.detail, year: event.target.value } }))} /></Field>
      </div>
      {work.id > 0 && <p className="help">修改已發布作品的網址後，舊網址會失效。</p>}
    </section>

    <section className="card">
      <h2 id="category-label">作品分類<small>可多選</small></h2>
      <div className="category-options" role="group" aria-labelledby="category-label">
        {editor.groups.map(({id, slug, zh}) => <label key={id}>
          <input type="checkbox" checked={work.categoryOrder[id] !== undefined}
            onChange={event => {
              const checked = event.target.checked;
              update(current => {
                const categoryOrder = { ...current.categoryOrder };
                if (checked) categoryOrder[id] = 0;
                else delete categoryOrder[id];
                return { ...current, categoryOrder };
              });
            }} />
          <span>{zh}<small>/{slug}</small></span>
        </label>)}
      </div>
      <p className="help">已發布作品都會出現在「全部作品」。儲存後，新加入的分類會把這件作品排在最後，可在左側切換清單調整。</p>
    </section>

    <section className="card">
      <h2>作品目錄</h2>
      <BiField label="簡介" hint="在畫布切換到目錄時顯示" value={readCopy(work, 'description')} onChange={value => update(current => writeCopy(current, 'description', value))} />
      <p className="help">畫布、目錄和「下一個作品」共用左側的排序。</p>
    </section>

    <section className="card">
      <h2>詳情頁開頭</h2>
      <BiField label="類型說明" hint="只顯示在詳情頁頂部，不影響畫布分類" value={readCopy(work, 'category')} onChange={value => update(current => writeCopy(current, 'category', value))} />
      <BiField label="標語" hint="大標題下方的一句話；可在排版的「標題」模塊隱藏" multiline rows={2} value={readCopy(work, 'headline')} onChange={value => update(current => writeCopy(current, 'headline', value))} />
      <p className="help">作品介紹、設計方法等段落，請到「④ 詳情頁排版」用文字模塊編輯。</p>
      <button type="button" className="ghost" onClick={() => editor.setTab('media')}>下一步，上傳素材 →</button>
    </section>

    <section className="card card--danger">
      <h2>刪除作品</h2>
      <p className="help">刪除後作品資料無法復原；已上傳的素材檔案會保留在雲端。</p>
      <button type="button" className="danger" disabled={editor.busy} onClick={onDelete}>{work.id ? '刪除這個作品' : '放棄這個新作品'}</button>
    </section>
  </div>;
}
