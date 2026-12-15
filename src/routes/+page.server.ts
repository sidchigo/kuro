import type { PageServerLoad } from './$types';
import type { Preset } from '$lib/types';
import { authenticateRequest } from '$lib/auth';
import { getUserLibrary } from '$lib/server/library';

const BASE_RESPONSE = {
  user: null,
  watchlist: [],
  seenList: [],
  recentSeeds: [],
  authError: null,
  initialSeedId: null,
  initialSentence: null,
  initialPreset: 'all' as Preset,
  autoRun: false,
};

export const load: PageServerLoad = async ({ request, cookies, url, setHeaders, depends }) => {
  depends('app:auth');

  setHeaders({
    'Cache-Control': 'no-store, no-cache, must-revalidate',
  });

  const authError = url.searchParams.get('auth_error') || null;
  const seedParam = url.searchParams.get('seed');
  const initialSeedId = seedParam && !isNaN(Number(seedParam)) ? Number(seedParam) : null;
  const initialSentence = url.searchParams.get('sentence')?.slice(0, 140) || null;
  const presetParam = url.searchParams.get('preset');
  const initialPreset: Preset =
    presetParam === 'cult' || presetParam === 'foreign' ? presetParam : 'all';
  const autoRun = url.searchParams.get('run') === '1' && initialSeedId !== null;
  const shared = { initialSeedId, initialSentence, initialPreset, autoRun };

  try {
    const user = await authenticateRequest(request, cookies);
    if (!user) {
      return {
        ...BASE_RESPONSE,
        authError,
        ...shared,
      };
    }

    const library = await getUserLibrary(user.id);
    return {
      user,
      watchlist: library.watchlist,
      seenList: library.seenList,
      recentSeeds: library.recentSeeds,
      authError,
      ...shared,
    };
  } catch (err) {
    console.warn('[+page.server.ts] Initial session/library load failed:', err);
    return {
      ...BASE_RESPONSE,
      authError,
      ...shared,
    };
  }
};
