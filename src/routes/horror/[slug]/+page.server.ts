import type { PageServerLoad } from './$types';
import { error } from '@sveltejs/kit';
import { WORLD_BY_SLUG } from '$lib/seo/site';
import { getFilmsForLanguage } from '$lib/server/seoPages';

export const load: PageServerLoad = async ({ params }) => {
  const world = WORLD_BY_SLUG.get(params.slug);
  if (!world) throw error(404, 'Unknown region.');
  return { world, films: await getFilmsForLanguage(world.code) };
};
