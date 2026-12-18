'use client';
import { cardFormat, cardFormats, selectCover } from '../../../lib/atlas';
import type { CoverCrop } from '../../../content/projects/types';
import type { Editor } from '../Manager';
import { defaultCoverCrop } from '../Manager';
import { BiField, FramePreview, MediaPicker, Segmented } from './ui';
import { readCopy, writeCopy } from './copy';

export default function CoverTab({ editor }: { editor: Editor }) {
  const { work, update } = editor;
  const crop = work.coverCrop ?? defaultCoverCrop;
  const format = cardFormat(work);
  const setCrop = (patch: Partial<CoverCrop['normal']>) => update(current => {
    const value = current.coverCrop ?? defaultCoverCrop;
    return { ...current, coverCrop: { ...value, normal: { ...value.normal, ...patch } } };
  });
  return <div className="panel-stack">
    <section className="card">
      <h2>選擇封面圖</h2>
      <p className="help">從素材庫點選一張圖片作為畫布封面，或直接上傳。</p>
      <MediaPicker library={work.images} accept={['image']} selected={work.cover ? [work.cover] : []}
        onPick={src => update(current => selectCover(current, src))}
        onUpload={editor.upload} />
      {work.cover && !work.images.includes(work.cover) && <p className="help">目前封面：{work.cover}</p>}
    </section>

    {work.cover && <section className="card">
      <h2>畫布構圖</h2>
      <Segmented label="卡片比例" value={format} options={[['original','原圖比例'],['landscape', '橫幅 3:2'],['portrait','直幅 4:5'],['square','方形 1:1']]}
        onChange={cardFormat => update(current => ({ ...current, cardFormat }))} />
      {format === 'original' && <p className="help">完整顯示原圖，寬高不限。長圖或全景圖會等比例縮小，想突出局部可切換至其他比例。</p>}
      <div className="frame-single" style={{maxWidth:format === 'portrait' ? 300 : 460}}>
        {format === 'original'
          ? <img className="frame-original" src={work.cover} alt={work.coverAlt} />
          : <FramePreview src={work.cover} aspect={cardFormats[format]} value={crop.normal} onChange={setCrop} />}
        <p>{work.title}</p>
      </div>
      {format !== 'original' && <div><button type="button" className="ghost" onClick={() => update(current => ({ ...current, coverCrop: structuredClone(defaultCoverCrop) }))}>重設構圖</button></div>}
    </section>}

    <section className="card">
      <h2>封面圖片描述</h2>
      <BiField label="替代文字" hint="給螢幕閱讀器與圖片載入失敗時使用" value={readCopy(work, 'coverAlt')} onChange={value => update(current => writeCopy(current, 'coverAlt', value))} />
    </section>
    <button type="button" onClick={() => editor.setTab('layout')}>下一步，編排詳情頁 →</button>
  </div>;
}
