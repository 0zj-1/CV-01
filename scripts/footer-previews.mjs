// After replacing a PDF in public/about, run node scripts/footer-previews.mjs
// with Poppler's pdftoppm on PATH. Keep the originals for the Open PDF links.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';

const files = { cv: 'Lin_Zijing_CV_EN.pdf', cvZh: 'Lin_Zijing_CV_CN.pdf', portfolio: 'LINZIJING_PORTFOLIO_EN.pdf' };
const output = 'public/about/pages';
mkdirSync(output, { recursive: true });
const docs = {};
for (const [name, file] of Object.entries(files)) {
  const temp = mkdtempSync(join(tmpdir(), 'footer-previews-'));
  try {
    const pdf = '/about/' + file;
    const pages = [];
    execFileSync('pdftoppm', ['-scale-to', name !== 'portfolio' ? '2800' : '2160', '-png', 'public' + pdf, join(temp, name)]);
    const images = readdirSync(temp).filter(f => f.endsWith('.png')).sort((a,b) => a.localeCompare(b, 'en', { numeric:true }));
    if (!images.length) throw new Error('No pages in ' + file);
    for (const image of images) {
      const src = '/about/pages/' + image.replace(/\.png$/, '.webp');
      const {width,height} = await sharp(join(temp,image)).webp({ quality:name !== 'portfolio' ? 95 : 88, smartSubsample:true }).toFile('public' + src);
      pages.push({src,width,height});
    }
    docs[name] = {pdf,pages};
    console.log(file, pages.length);
  } finally {
    rmSync(temp, {recursive:true, force:true});
  }
}
writeFileSync('content/footer-previews.json', JSON.stringify(docs, null, 2) + '\n');
