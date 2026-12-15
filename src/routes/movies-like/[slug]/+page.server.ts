import type { PageServerLoad } from './$types';
import { error } from '@sveltejs/kit';
import { getFilmPage, getSlugsFor } from '$lib/server/seoPages';

export const load: PageServerLoad = async ({ params }) => {
  const page = await getFilmPage(params.slug);
  if (!page) throw error(404, 'We have not built a page for that film yet.');

  const matchIds = page.sections.flatMap((s) => s.matches.map((m) => m.id));
  const slugs = await getSlugsFor(matchIds);

  return { ...page, slugs };
};
