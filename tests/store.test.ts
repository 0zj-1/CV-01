import test from 'node:test';
import assert from 'node:assert/strict';
import { createAdminCredentials, validateProject } from '../lib/store';
import { mediaType } from '../lib/media';
import { project01 } from '../content/projects/project-01';

test('project validation accepts valid content and rejects unsafe media paths', () => {
  const project = validateProject({ ...project01, published: true, placement: 'selected', order: 0 });
  assert.equal(project.slug, project01.slug);
  assert.throws(() => validateProject({ ...project, cover: '/uploads/../secret', published: true }));
});

test('admin credentials are salted and passwords are never stored', () => {
  const first = createAdminCredentials('TEST@example.com', 'a-long-test-password');
  const second = createAdminCredentials('test@example.com', 'a-long-test-password');
  assert.equal(first.email, 'test@example.com');
  assert.notEqual(first.salt, second.salt);
  assert.notEqual(first.hash, second.hash);
  assert(!JSON.stringify(first).includes('a-long-test-password'));
});

test('upload signatures accept supported media and reject HTML or SVG', () => {
  assert.equal(mediaType(Buffer.from('<svg/>')), null);
  assert.equal(mediaType(Buffer.from('<html/>')), null);
  assert.equal(mediaType(Buffer.from([137,80,78,71,13,10,26,10]))?.mime, 'image/png');
  assert.equal(mediaType(Buffer.from('%PDF-1.7\n'))?.mime, 'application/pdf');
});

test('canvas drafts can be incomplete, publishing requires a cover and usable detail', () => {
  const draft = { ...project01, cardFormat: 'portrait', published: false, order: 1, blocks: [] };
  assert.equal(validateProject(draft).cardFormat, 'portrait');
  assert.throws(() => validateProject({ ...draft, published: true }), /詳情頁/);
  const ready = { ...draft, published: true, blocks: [{ id: 'art', type: 'media', src: '/uploads/test.jpg' }] };
  assert.throws(() => validateProject(ready), /封面/);
  assert.throws(() => validateProject({ ...ready, cover: '/uploads/test.pdf' }), /圖片/);
  assert.throws(() => validateProject({ ...draft, cardFormat: 'invalid' }), /比例/);
  assert.equal(validateProject({ ...ready, cover: '/uploads/cover.jpg' }).cardFormat, 'portrait');
});

test('file types must match their library and detail slots', () => {
  const draft = { ...project01, published: false, order: 0 };
  assert.throws(() => validateProject({ ...draft, videos: ['/uploads/image.png'] }));
  assert.throws(() => validateProject({ ...draft, blocks: [{ id: 'art', type: 'pdf', src: '/uploads/test.jpg' }] }));
  assert.throws(() => validateProject({ ...draft, blocks: [{ id: 'art', type: 'gallery', items: ['/uploads/test.pdf'] }] }));
});
