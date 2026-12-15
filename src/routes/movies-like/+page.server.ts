import type { PageServerLoad } from './$types';
import { listGeneratedFilms } from '$lib/server/seoPages';

export const load: PageServerLoad = async () => {
  return { films: await listGeneratedFilms() };
};
