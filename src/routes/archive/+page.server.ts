import type { PageServerLoad } from './$types';
import { authenticateRequest } from '$lib/auth';
import { getUserLibrary } from '$lib/server/library';

export const load: PageServerLoad = async ({ request, cookies, setHeaders, depends }) => {
  depends('app:auth');

  setHeaders({
    'Cache-Control': 'no-store, no-cache, must-revalidate',
  });

  const user = await authenticateRequest(request, cookies);

  // Signed-out visitors see the library saved in their browser (loaded client-side).
  if (!user) {
    return { user: null, watchlist: [], seenList: [], recentSeeds: [] };
  }

  const library = await getUserLibrary(user.id);

  return {
    user,
    watchlist: library.watchlist,
    seenList: library.seenList,
    recentSeeds: library.recentSeeds,
  };
};
