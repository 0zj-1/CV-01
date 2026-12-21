import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import SelectedWorks from '../components/SelectedWorks';
import { project01 } from '../content/projects/project-01';
import { cardFormat, selectCover } from '../lib/atlas';
import { validateProject } from '../lib/store';

test('changing a cover uses its natural size and clears the old crop', () => {
  const before = validateProject({ ...project01, cover: '/uploads/old.png', cardFormat:'portrait', published:false, order:0 });
  assert.equal(selectCover(before, before.cover), before);
  const work = validateProject(selectCover(before, '/uploads/panorama.png'));
  assert.equal(cardFormat(work), 'original');
  const html = renderToStaticMarkup(React.createElement(SelectedWorks, { works:[work] }));
  assert.match(html, /data-shape="original"/);
  assert.doesNotMatch(html, /aspect-ratio|--cover-normal-transform/);
});

test('selected works show the edited cover instead of the detail page featured media', () => {
  const html = renderToStaticMarkup(React.createElement(SelectedWorks, { works: [{
    ...project01,
    cover: '/uploads/edited-cover.png',
    featuredMedia: '/uploads/detail-video.mp4',
    videos: ['/uploads/detail-video.mp4'],
    coverCrop: { normal: { x: 20, y: 75, scale: 1.5 }, hover: { x: 20, y: 75, scale: 1.62 } },
  }] }));
  assert.match(html, /src="\/uploads\/edited-cover.png"/);
  assert.doesNotMatch(html, /src="\/uploads\/detail-video.mp4"/);
  assert.match(html, /--cover-normal-transform:translate\(15%, -12.5%\) scale\(1.5\)/);
});

test('published canvas uses small eager covers while unknown uploads keep their source', async () => {
  const { default: variants } = await import('../lib/image-variants.json');
  for (const [cover, entry] of Object.entries(variants)) {
    const html = renderToStaticMarkup(React.createElement(SelectedWorks, { works: [{ ...project01, cover }] }));
    assert.ok(html.includes('src="' + entry.card + '"'));
    assert.ok(!html.includes('src="' + cover + '"'));
    assert.ok(html.includes('loading="eager"'));
    if ('tiles' in entry && entry.tiles) {
      assert.equal(entry.tiles.reduce((sum, tile) => sum + tile.height, 0), entry.height);
    }
  }
});
