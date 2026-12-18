import { getCategories, saveCategories } from '../lib/category-store';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { categoryFromPath, inCategory, initialCategoryOrder, projectHref, worksHref } from '../lib/categories';
import { listProjects, reorderProjects, saveProject, validateProject, type Store } from '../lib/store';
import { readFileSync } from 'node:fs';
import { project01 } from '../content/projects/project-01';
import SelectedWorks from '../components/SelectedWorks';
import ProjectDetail from '../components/ProjectDetail';

const work = { ...project01, slug: '0', published: true, order: 0, categoryOrder: { brand: 0, '3d': 1 } };
const other = { ...work, id: 2, slug: 'other', categoryOrder: { '3d': 0, brand: 1 } };

test('category paths are canonical, including the spaced example and motion alias', () => {
  for (const path of ['Graphic Design', 'Graph%20Design', 'graph-design', 'graphic-design']) {
    assert.equal(categoryFromPath(path)?.slug, 'graphic');
  }
  assert.equal(categoryFromPath('interaction')?.slug, 'code');
  assert.equal(categoryFromPath('code')?.id, 'interaction');
  assert.equal(categoryFromPath('graphic')?.id, 'graphic-design');
  assert.deepEqual(initialCategoryOrder('creative'), { 'graphic-design': 0, interaction: 2, brand: 2 });
  assert.equal(categoryFromPath('BRAND')?.slug, 'brand');
  assert.equal(categoryFromPath('motion')?.slug, '3d');
  assert.equal(categoryFromPath('admin'), undefined);
  assert.equal(categoryFromPath('constructor'), undefined);
  assert.equal(worksHref('brand'), '/brand');
  assert.equal(worksHref(undefined, true), '/?view=index#selected-works');
  assert.equal(projectHref('o'), '/works/o');
  assert.equal(projectHref('o', 'interaction', true), '/works/o?from=interaction&view=index');
});

test('multi-select accepts rank zero, allows clearing every choice, and rejects invalid ranks', () => {
  assert.deepEqual(validateProject(work).categoryOrder, work.categoryOrder);
  assert.deepEqual(validateProject({ ...work, categoryOrder: {} }).categoryOrder, {});
  for (const categoryOrder of [[], null, 'brand', {unknown: 0}, {brand: -1}, {brand: 0.5}, {brand: '1'}]) {
    assert.throws(() => validateProject({ ...work, categoryOrder }), /分類/);
  }
});

test('independent category rankings do not reorder or duplicate the full collection', () => {
  const projects = [project01, work, other];
  assert.deepEqual(inCategory(projects, 'brand'), [work, other]);
  assert.deepEqual(inCategory(projects, '3d'), [other, work]);
  assert.deepEqual(inCategory(projects, 'interaction'), []);
  assert.deepEqual(inCategory(projects), [project01, work, other]);
  assert.deepEqual(initialCategoryOrder('0'), {brand: 0, '3d': 2});
  assert.deepEqual(initialCategoryOrder('unknown'), {});
});

test('canvas, index, and detail navigation preserve the active category', () => {
  const canvas = renderToStaticMarkup(createElement(SelectedWorks, { works: [work, other], category: '3d' }));
  assert.match(canvas, /aria-current="page"[^>]*>3D/);
  assert.match(canvas, /href="\/works\/0\?from=3d"/);
  const list = renderToStaticMarkup(createElement(SelectedWorks, { works: [other, work], category: '3d', initialList: true }));
  assert.match(list, /href="\/brand\?view=index"/);
  assert.ok(list.indexOf('/works/other?from=3d') < list.indexOf('/works/0?from=3d'));
  const detail = renderToStaticMarkup(createElement(ProjectDetail, { original: other, next: work, category: '3d', list: true }));
  assert.match(detail, /href="\/3d\?view=index#selected-works"/);
  assert.match(detail, /href="\/works\/0\?from=3d&amp;view=index"/);
});

test('empty and single-work categories keep navigation without dead ends or self-links', () => {
  const empty = renderToStaticMarkup(createElement(SelectedWorks, { works: [], category: 'brand' }));
  assert.match(empty, /No published works yet/);
  assert.match(empty, /href="\/#selected-works"/);
  assert.doesNotMatch(empty, /atlas-plane/);
  const detail = renderToStaticMarkup(createElement(ProjectDetail, { original: work, next: work, category: 'brand' }));
  assert.doesNotMatch(detail, /Next project/);
  assert.match(detail, /href="\/brand#selected-works"/);
});

test('D1 JSON edits keep independent ranks, including legacy rows and unsaved content', {
  skip: Number(process.versions.node.split('.')[0]) < 22,
}, async t => {
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  db.exec(readFileSync(new URL('../migrations/0001_initial.sql', import.meta.url), 'utf8'));
  const insert = db.prepare('INSERT INTO projects(id,slug,body) VALUES(?,?,?)');
  for (const [id, slug] of ['0', 'dongjiu', 'o'].entries()) {
    insert.run(id + 1, slug, JSON.stringify({ ...project01, slug, order: id, published: id < 2 }));
  }
  // Exercise the actual SQL with an in-memory adapter for D1's statement API.
  const store = {
    prepare(sql: string) {
      const stmt = db.prepare(sql);
      return {
        all: () => ({ results: stmt.all() }),
        bind: (...args: (string | number)[]) => ({ run: () => ({ meta: stmt.run(...args) }) }),
      };
    },
    batch: (statements: { run(): unknown }[]) => statements.map(s => s.run()),
  } as unknown as Store;
  const ids = (projects: typeof project01[]) => projects.map(p => p.id);
  const [first] = await listProjects(store);
  const swap = [{ id: 2, order: 0 }, { id: 1, order: 1 }];
  await assert.rejects(reorderProjects(store, swap, 'unknown'));
  await assert.rejects(reorderProjects(store, [swap[0], swap[0]], 'brand'));
  await assert.rejects(reorderProjects(store, [swap[0], {id: 3, order: 1}], 'brand'));
  await reorderProjects(store, swap, 'brand');
  await reorderProjects(store, [{ id: 1, order: 0 }, { id: 2, order: 1 }], '3d');
  await saveProject(store, { ...first, title: 'Edited', categoryOrder: { ...first.categoryOrder, interaction: 0 } });
  const projects = await listProjects(store);
  assert.deepEqual(ids(projects), [1, 2, 3]);
  assert.deepEqual(ids(inCategory(projects, 'brand')), [2, 1]);
  assert.deepEqual(ids(inCategory(projects, '3d')), [1, 2]);
  assert.deepEqual(ids(inCategory(projects, 'interaction')), [3, 1]);
  assert.deepEqual(ids(inCategory(await listProjects(store, true), 'interaction')), [1]);
  await reorderProjects(store, swap);
  assert.deepEqual(ids(inCategory(await listProjects(store), '3d')), [1, 2]);
  await saveProject(store, { ...projects[0], categoryOrder: {} });
  const cleared = await listProjects(store);
  assert.deepEqual(ids(cleared), [2, 1, 3]);
  assert.deepEqual(cleared[1].categoryOrder, {});
  assert.equal(cleared[1].title, 'Edited');

  const defaults = await getCategories(store);
  const extra = { id: '', slug: 'packaging', en: 'Packaging', zh: '包裝' };
  for (const slug of ['admin', 'BRAND', 'a/b', 'motion', '']) {
    await assert.rejects(saveCategories(store, defaults, [...defaults, { ...extra, slug }]));
  }
  const custom = await saveCategories(store, defaults, [extra, { ...defaults[0], slug: 'identity' }]);
  await assert.rejects(saveCategories(store, defaults, defaults), /重新整理/);
  assert.deepEqual(await getCategories(store), custom);
  assert.equal(categoryFromPath('identity', custom)?.id, 'brand');
  assert.equal(categoryFromPath('brand', custom), undefined);
  assert.deepEqual(ids(inCategory(await listProjects(store), 'brand')), [2]);
  const id = custom[0].id;
  await saveProject(store, { ...cleared[1], categoryOrder: { [id]: 0 } });
  await saveProject(store, { ...(await listProjects(store))[0], categoryOrder: { brand: 0, [id]: 0 } });
  await reorderProjects(store, swap, id);
  assert.deepEqual(ids(inCategory(await listProjects(store), id)), [2, 1]);
  await saveCategories(store, custom, []);
  assert.ok((await listProjects(store)).every(p => !Object.keys(p.categoryOrder).length));
  const fresh = await saveCategories(store, [], [extra]);
  assert.notEqual(fresh[0].id, id);
  assert.deepEqual(inCategory(await listProjects(store), fresh[0].id), []);
  assert.deepEqual(ids(await listProjects(store)), [2, 1, 3]);
});
