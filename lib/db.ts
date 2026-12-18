import { env } from 'cloudflare:workers';
import { allWorks } from '../content/works';
import { listProjects, seedProjects } from './store';

import { getCategories } from './category-store';
export async function portfolio(publicOnly = true) {
  const db = await database();
  const groups = await getCategories(db);
  return { groups, works: await listProjects(db, publicOnly, groups) };
}

let ready: Promise<void> | undefined;

export async function database() {
  ready ??= seedProjects(env.DB, allWorks);
  await ready;
  return env.DB;
}

export async function publishedProjects() {
  return listProjects(await database(), true);
}
