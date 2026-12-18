// 每個作品共用的欄位。素材網址以 /projects/ 開頭，不寫 public/。
export type Project = {
  categoryOrder?: import('../../lib/categories').CategoryOrder;
  translations?: { 'zh-Hant'?: ProjectTranslation };
  id: number;
  slug: string; // 網址名稱，例如 project-01
  detail: {
    category: string;
    year: string;
    headline: string;
    introduction: string;
    approach: string;
  };
  title: string;
  description: string;
  cover: string;
  cardFormat?: import('../../lib/atlas').CardFormat;
  coverAlt: string;
  pdf?: string; // 作品頁會把 PDF 每一頁直接繪製在原內容下方
  coverCrop?: CoverCrop;
  featuredMedia?: string; // 詳情頁首屏素材；留空時優先使用第一個影片
  morePreviewMedia?: string; // 舊資料相容欄位，不再由 More Works 使用
  images: string[];
  videos: string[];
  placeholderNumber: string;
  placeholderLabel: string;
  documents?: string[]; // 素材庫中的 PDF；pdf 欄位保留作舊資料相容
  blocks?: ProjectBlock[]; // 詳情頁排版；未設定時依舊欄位自動生成
};

// 中英文並存的文字；中文留空時顯示英文。
export type Bilingual = { en: string; zh: string };

export const blockAspects = ['auto', 'screen', '21/9', '16/9', '5/3', '3/2', '4/3', '1/1', '4/5', '3/4'] as const;
export type BlockAspect = typeof blockAspects[number];
export type MediaFrame = { aspect: BlockAspect; x: number; y: number; scale: number };
export type BlockWidth = 'bleed' | 'full' | 'wide' | 'narrow';

export type ProjectBlock =
  | { id: string; type: 'title'; size: 'large' | 'medium'; showHeadline: boolean }
  | { id: string; type: 'text'; label: Bilingual; body: Bilingual; layout: 'side' | 'stack' | 'center'; size: 'large' | 'small' }
  | { id: string; type: 'media'; src: string; width: BlockWidth; frame: MediaFrame; playback: 'controls' | 'loop'; caption: Bilingual }
  | { id: string; type: 'gallery'; items: string[]; width: BlockWidth; columns: 1 | 2 | 3 | 4; gap: 'none' | 'small' | 'medium' | 'large'; aspect: BlockAspect }
  | { id: string; type: 'split'; src: string; mediaSide: 'left' | 'right'; ratio: 'half' | 'media' | 'text'; label: Bilingual; body: Bilingual }
  | { id: string; type: 'quote'; text: Bilingual; align: 'left' | 'center' }
  | { id: string; type: 'pdf'; src: string; width: BlockWidth }
  | { id: string; type: 'embed'; url: string; title: Bilingual; note: Bilingual; height: number; microphone: boolean }
  | { id: string; type: 'spacer'; size: 'small' | 'medium' | 'large' };
export type BlockType = ProjectBlock['type'];

export type CoverCrop = {
  normal: { x: number; y: number; scale: number };
  hover: { x: number; y: number; scale: number };
};

export type ProjectTranslation = Partial<Pick<Project, 'title' | 'description' | 'coverAlt' | 'placeholderLabel'>> & {
  detail?: Partial<Pick<Project['detail'], 'category' | 'headline' | 'introduction' | 'approach'>>;
};
