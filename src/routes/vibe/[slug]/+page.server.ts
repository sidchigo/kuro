import type { PageServerLoad } from './$types';
import { error } from '@sveltejs/kit';
import { VIBE_BY_SLUG } from '$lib/seo/site';
import { getFilmsForVibe } from '$lib/server/seoPages';

export const load: PageServerLoad = async ({ params }) => {
  const vibe = VIBE_BY_SLUG.get(params.slug);
  if (!vibe) throw error(404, 'Unknown vibe.');
  return { vibe, films: await getFilmsForVibe(vibe.anchorId) };
};
