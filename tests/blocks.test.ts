import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultBlocks, newBlock, say, validateBlocks, withoutMedia } from '../lib/blocks';
import { validateProject } from '../lib/store';
import { project03 } from '../content/projects/project-03';
import type { BlockType } from '../content/projects/types';

test('existing projects without blocks get the original fixed layout', () => {
  const blocks = defaultBlocks(project03);
  assert.deepEqual(blocks.map(block => block.type), ['title', 'media', 'text', 'text', 'gallery']);
  const hero = blocks[1];
  assert.equal(hero.type === 'media' && hero.src, project03.videos[0]);
  const gallery = blocks.at(-1)!;
  assert.deepEqual(gallery.type === 'gallery' && gallery.items, project03.images);
  const overview = blocks[2];
  assert.equal(overview.type === 'text' && overview.body.en, project03.detail.introduction);
  assert.ok(overview.type === 'text' && overview.body.zh.length > 0, 'known Chinese copy carries over');
});

test('every block type survives validation unchanged', () => {
  const types: BlockType[] = ['title', 'text', 'media', 'gallery', 'split', 'quote', 'pdf', 'embed', 'spacer'];
  const blocks = types.map(type => newBlock(type, `b-${type}`));
  assert.deepEqual(validateBlocks(blocks), blocks);
  assert.equal(validateBlocks(undefined), undefined);
});

test('block validation rejects unsafe media, non-https embeds and duplicate ids', () => {
  assert.throws(() => validateBlocks([{ ...newBlock('media', 'a'), src: '/uploads/../secret.png' }]));
  assert.throws(() => validateBlocks([{ ...newBlock('embed', 'a'), url: 'javascript:alert(1)' }]));
  assert.throws(() => validateBlocks([{ ...newBlock('embed', 'a'), url: 'http://example.com' }]));
  assert.throws(() => validateBlocks([newBlock('quote', 'a'), newBlock('quote', 'a')]));
  assert.throws(() => validateBlocks([{ id: 'x', type: 'script' }]));
});

test('projects keep their blocks and documents through validation', () => {
  const blocks = defaultBlocks(project03);
  const project = validateProject({ ...project03, blocks, documents: ['/uploads/0b7f3c1e-1111-4a3b-9c2d-123456789abc.pdf'], published: true, placement: 'more', order: 1 });
  assert.deepEqual(project.blocks, blocks);
  assert.equal(project.documents?.length, 1);
});

test('text falls back to the other language and removed media is cleared from blocks', () => {
  assert.equal(say({ en: 'Hello', zh: '' }, 'zh-Hant'), 'Hello');
  assert.equal(say({ en: 'Hello', zh: '你好' }, 'zh-Hant'), '你好');
  assert.equal(say({ en: '', zh: '你好' }, 'en'), '你好');
  const src = project03.images[0];
  const blocks = withoutMedia(defaultBlocks(project03), src);
  assert.ok(!JSON.stringify(blocks).includes(src));
});
