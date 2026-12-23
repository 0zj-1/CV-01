'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { useLocale } from './LocaleProvider';
import '../styles/footer-panel.css';

import documents from '../content/footer-previews.json';

const wechat = '_0zjcszwsmqs';
export const aboutPanels = ['profile', 'experience', 'cv'] as const;
export type Panel = typeof aboutPanels[number] | 'wechat' | 'portfolio';

const jobs = [
  {
    company: 'THE RISING SUN Culture & Communications Co., Ltd.',
    en: ['R&D Designer', 'Guangzhou · Jun 2024 – Jul 2026',
      'I led visual design and 3D production for commercial, cultural and public-space projects, from client pitches to print.',
      'I modelled the Zodiac Gold Red Packets in Blender and produced seven renders for KingOne’s nationwide launch through Bank of Communications.',
      'For the Yingge Dance Drama campaign, I helped select cast photos and retouched two key visuals for digital channels and venue lightboxes.',
      'I designed wayfinding graphics and 3D views for Xinyi Guild Hall. Eight signposts were installed in the park.'],
    zh: ['研發設計師', '廣州 · 2024 年 6 月 – 2026 年 7 月',
      '主導商業、文化與公共空間項目的視覺設計及 3D 製作，從客戶提案跟進至印刷。',
      '以 Blender 完成生肖黃金紅包的全部建模及 7 張渲染圖，供 KingOne 透過交通銀行在全國推出產品。',
      '參與英歌舞劇演員照片的選片，精修 2 款主視覺，用於網上宣傳和場館燈箱。',
      '為 Xinyi Guild Hall 設計導視圖形與 3D 環境效果圖，園內落地安裝了 8 座指示牌。'],
  },
  {
    company: 'China Brewing (Beijing) Cultural Development Co., Ltd.',
    en: ['Packaging Designer', 'Beijing · Jul 2022 – Mar 2024',
      'I designed premium baijiu packaging, from initial concepts and 3D renders to client presentations and physical prototypes.',
      'For Da Chong Jiu, I developed five proposals covering lettering, patterns and 3D renders of bottles and gift boxes. I prepared the print files and followed five rounds of prototyping.',
      'I designed the key visual, decorative patterns and packaging layout for a Dongjiu co-branded gift box proposal.'],
    zh: ['包裝設計師', '北京 · 2022 年 7 月 – 2024 年 3 月',
      '負責高端白酒包裝設計，從概念發想、3D 渲染到客戶簡報和實物打樣。',
      '為大重九設計 5 套提案，涵蓋標準字、圖案、酒瓶與禮盒的 3D 渲染，交付印前檔案並跟進 5 輪打樣。',
      '為董酒聯名禮盒提案設計主視覺、裝飾圖案及包裝版面。'],
  },
];

export default function FooterPanel({ panel, dismiss }: { panel: Panel; dismiss: () => void }) {
  const en = useLocale() === 'en';
  const dialog = useRef<HTMLDialogElement>(null);
  const [copy, setCopy] = useState<'idle' | 'done' | 'manual'>('idle');
  const preview = panel === 'cv' ? (en ? documents.cv : documents.cvZh)
    : panel === 'portfolio' ? documents.portfolio : null;
  const labels = en ? {portfolio:'Selected Works', profile:'Profile', experience:'Experience', cv:'CV', wechat:'WeChat'}
    : {portfolio:'精選作品', profile:'個人簡介', experience:'工作經歷', cv:'履歷', wechat:'WeChat'};
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  function close() {
    const el = dialog.current!;
    if (el.dataset.closing) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return dismiss();
    el.dataset.closing = 'true';
    el.animate([{transform:'translateX(0)'},{transform:'translateX(100%)'}],
      { duration: 300, easing:'cubic-bezier(.55,0,.85,.45)', fill:'forwards' }).onfinish = dismiss;
  }
  return <dialog className="footer-panel" ref={dialog} data-panel={panel} aria-label={labels[panel]}
    onCancel={e => { e.preventDefault(); close(); }}
    onClick={e => { if (e.target === e.currentTarget && e.clientX < e.currentTarget.getBoundingClientRect().left) close(); }}>
    <header><span>{labels[panel]}</span>
      {preview && <a href={preview.pdf} target="_blank" rel="noopener noreferrer">{en ? 'Open PDF' : '開啟 PDF'} ↗</a>}
      <button type="button" onClick={close} aria-label={en ? 'Close' : '關閉'}>×</button>
    </header>
    {panel === 'profile' && <div className="footer-profile">
      <div>{en ? <>
        <p>I’m a visual and 3D designer with four years of commercial experience across packaging, brand visuals, and environmental graphics. Trained in animation, I take projects from concept and 3D rendering through to final production.</p>
        <p>Currently pursuing an MSc in Arts Technology and Business at Lingnan University, I’m extending my practice into Unity game development and AI-driven motion workflows.</p>
      </> : <>
        <p>我是視覺與 3D 設計師，擁有四年商業設計經驗，專注包裝、品牌視覺及環境圖形設計。我出身動畫專業，從概念構思、3D 渲染到最終製作，全程參與。</p>
        <p>目前在嶺南大學修讀藝術科技與商業理學碩士，並將設計實踐延伸至 Unity 遊戲開發及 AI 輔助動態設計。</p>
      </>}</div>
      <img src="/about/portrait.png" alt={en ? 'Zijing Lin' : '林子敬'} />
      <h2>{en ? 'ABOUT ME.' : '關於我。'}</h2>
    </div>}
    {panel === 'experience' && <div className="footer-jobs">{jobs.map(job => {
      const [role, date, summary, ...points] = en ? job.en : job.zh;
      return <article key={job.company}><small>{date}</small><h2>{role}</h2>
        <strong>{job.company}</strong><p>{summary}</p><ul>{points.map(text => <li key={text}>{text}</li>)}</ul>
      </article>;
    })}</div>}
    {preview && <div className="footer-pages">
      {preview.pages.map(({src, width, height}, index) =>
        <img key={src} src={src} width={width} height={height}
          alt={`Lin Zijing — ${labels[panel]} (${index + 1}/${preview.pages.length})`}
          loading={index ? 'lazy' : 'eager'} decoding="async" />)}
    </div>}
    {panel === 'wechat' && <div className="footer-wechat">
      <img src="/about/wechat.jpg" alt={en ? 'Julian Lin’s WeChat QR code' : '林子敬的微信二維碼'} />
      <p>{wechat}</p><button onClick={async () => {
        try { await navigator.clipboard.writeText(wechat); setCopy('done'); }
        catch { setCopy('manual'); }
      }}>{en ? 'Copy WeChat ID' : '複製微信號'}</button>
      <small role="status">{copy === 'done' ? (en ? 'Copied' : '已複製') : copy === 'manual' ? (en ? 'Select the ID above to copy it.' : '請選取上方微信號複製。') : ''}</small>
    </div>}
  </dialog>;
}
