'use client';
import { useState } from 'react';
import type { Project, ProjectBlock } from '../content/projects/types';
import { say } from '../lib/blocks';
import type { Locale } from '../lib/locale';
import type { BlockPreview } from './ProjectBlocks';

const stages = [
  ['03','Factory floor','廠房遭遇戰'],
  ['05','The Guard Room','值班室'],
  ['08','R-07’s Lair','R-07 的巢穴'],
];
type Props = { work: Project; locale: Locale; preview?: BlockPreview };
// Keep the art-directed defaults until an editor replaces the source image.
const artwork = {
  city: ['9745e281-1a20-4ddd-9495-3e5076c33708.png', 'city'],
  logo: ['2061e548-24e1-4b37-94ed-64311e268782.png', 'title'],
  chen: ['656c37f8-08cf-4ad1-acd7-3bc14a863af3.png', 'hero'],
};

function art(work: Project, key: keyof typeof artwork) {
  const block = work.blocks?.find(b => b.id === key);
  if (!block || (block.type !== 'media' && block.type !== 'split')) return '';
  const [source, file] = artwork[key];
  return !block.src || block.src === '/uploads/' + source ? '/mask/' + file + '.webp' : block.src;
}
export function MaskHero({work, locale, preview}: Props) {
  const zh = locale === 'zh-Hant';
  const [index, setIndex] = useState(0);
  const play = work.blocks?.find(b=>b.type==='embed');
  const title = work.blocks?.find(b=>b.type==='title');
  const [id,enName,zhName] = stages[index];
  const select = (id:string) => preview?.onSelect?.(id);
  const logo = art(work,'logo'), city = art(work,'city'), hero = art(work,'chen');
  return <>
    <section className="utm-hero">
      {city && <img className="utm-city" src={city} alt="" onClick={()=>select('city')} />}
      {hero && <img className="utm-chen" src={hero} alt="" fetchPriority="high" onClick={()=>select('chen')}/>}
      <div className="utm-brand">
        <h1 onClick={()=>select('logo')}>{logo ? <img src={logo} alt={work.title} fetchPriority="high"/> : work.title}</h1>
        <p className="utm-kicker">{zh?'像素動作遊戲　／　香港':'PIXEL ACTION   /   HONG KONG'}</p>
        {play?.url && <a className="utm-action" href={play.url} target="_blank" rel="noopener noreferrer">▶　{zh?'立即試玩':'PLAY NOW'}　↗</a>}
      </div>
      <button className="utm-scroll" onClick={e=>e.currentTarget.closest('section')?.nextElementSibling?.scrollIntoView({block:'start'})}>
        ↓　{zh?'探索關卡':'EXPLORE STAGES'}
      </button>
    </section>
    <section className="utm-world">
      <div className="utm-intro" onClick={e=>{e.stopPropagation();select('title')}}>
        <span className="utm-kicker">01　/　{zh?'世界觀':'WORLD'}</span>
        {title?.showHeadline && <h2>{work.detail.headline}</h2>}
      </div>
      <img className="utm-scene" src={'/mask/'+id+'.webp'} width="1280" height="720" loading="lazy" alt={zh?zhName:enName}/>
      <div className="utm-picker" onClick={e=>e.stopPropagation()}>
        <strong aria-live="polite">{zh?zhName:enName}</strong>
        {stages.map(([key,en,cn],i)=><button key={key} aria-label={zh?cn:en} aria-pressed={index===i} onClick={()=>setIndex(i)}>0{i+1}</button>)}
      </div>
    </section>
  </>;
}

const skills = [
  ['cannon', '變形雷射炮', 'Laser cannon'],
  ['axe', '肩撞・轉身火斧', 'Charge & axe strike'],
  ['absorb', '能量吸收', 'Energy absorption'],
];

function playPreview(video: HTMLVideoElement | null) {
  if (!video || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let paused = false, visible = false;
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= 0.3;
    if (visible && !paused) void video.play().catch(() => {});
    if (!visible && !video.paused) video.pause();
  }, { threshold: 0.3 });
  observer.observe(video);
  video.onpause = () => { if (visible) paused = true; };
  video.onplay = () => { paused = false; };
  return () => observer.disconnect();
}

function BossShowcase({ zh }: { zh: boolean }) {
  const [active, setActive] = useState(0);
  const [file, cn, en] = skills[active];
  const label = zh ? cn : en;
  return <section className="utm-boss">
    <span className="utm-kicker">02　/　{zh ? '首領戰' : 'BOSS ENCOUNTER'}</span>
    <h2>{zh ? '迎戰 R-07' : 'Face R-07'}</h2>
    <div className="utm-skills">
      <div className="utm-choices" role="group" aria-label={zh ? '技能展示' : 'Attack previews'}>
        {skills.map(([key, name, english], i) =>
          <button key={key} aria-pressed={i === active} onClick={() => setActive(i)}>
            <span>0{i+1}</span>{zh ? name : english}
          </button>)}
      </div>
      <video key={file} src={'/mask/'+file+'.mp4'} poster={'/mask/'+file+'.webp'}
        aria-label={'R-07 · '+label} muted controls playsInline loop preload="none"
        ref={playPreview} />
    </div>
  </section>;
}

export function MaskContent({block,locale,preview}:Props & {block:ProjectBlock}){
  const [started,start]=useState(false);
  const zh=locale==='zh-Hant';
  if(block.type==='split'){
    if (block.id === 'frames') return <BossShowcase zh={zh}/>;
    return <section className="utm-copy">
      <div><span className="utm-kicker">03　/　{zh ? '製作團隊' : 'CREDITS'}</span>
        <h2>{say(block.label,locale)}</h2></div>
      <p>{say(block.body,locale)}</p>
    </section>;
  }
  if(block.type==='embed' && block.url) return <section className="project-game utm-play">
    <h2>{say(block.title,locale)}</h2>
    <p>{say(block.note,locale)}</p>
    {!started && <button className="utm-action" onClick={()=>{if(!preview)start(true)}}>▶　{zh?'在此試玩':'PLAY HERE'}</button>}
    <a href={block.url} target="_blank" rel="noopener noreferrer">{zh?'在新分頁開啟':'Open in a new tab'} ↗</a>
    {started && <iframe className="project-game-frame" title={say(block.title,locale)} src={block.url} allowFullScreen style={{height:block.height}}/>}
  </section>;
  return null;
}
