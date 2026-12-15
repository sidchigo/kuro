import type {
  WatchlistItem,
  SeenItem,
  RecentSeedItem,
  SeedMovie,
} from '$lib/types';
import { normalizeTitle } from '$lib/textUtils';
import { computeAffinityScore } from '$lib/client/affinity';

export interface WatchlistCandidate {
  id: number;
  title: string;
  year?: number;
  originalLanguage?: string;
  runtime?: number;
  posterUrl?: string;
  voteAverage?: number;
  pitch?: string;
  catchWarning?: string;
  director?: string;
  similarity?: number;
  explanation?: string;
}

export interface SeenCandidate {
  id: number;
  title: string;
  year?: number;
  director?: string;
  originalLanguage?: string;
  posterUrl?: string;
}

export interface InitialLibraryState {
  watchlist: WatchlistItem[];
  seenList: SeenItem[];
  recentSeeds: RecentSeedItem[];
}

/** localStorage key for the signed-out library (watchlist, seen list, recent searches). */
export const GUEST_LIBRARY_KEY = 'kuro_guest_library';

function readGuestLibrary(): InitialLibraryState | null {
  try {
    const raw = localStorage.getItem(GUEST_LIBRARY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return {
      watchlist: Array.isArray(parsed.watchlist) ? parsed.watchlist : [],
      seenList: Array.isArray(parsed.seenList) ? parsed.seenList : [],
      recentSeeds: Array.isArray(parsed.recentSeeds) ? parsed.recentSeeds : [],
    };
  } catch {
    return null;
  }
}

/** True when this browser holds a signed-out library with at least one item. */
export function hasGuestLibrary(): boolean {
  const data = readGuestLibrary();
  return Boolean(data && (data.watchlist.length || data.seenList.length || data.recentSeeds.length));
}

const jsonPost = (url: string, body: unknown, method = 'POST') =>
  fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

/**
 * Copies the signed-out library into the signed-in account (all endpoints upsert, so
 * repeating it is harmless), then clears it from this browser.
 */
export async function importGuestLibrary(): Promise<number> {
  const data = readGuestLibrary();
  if (!data) return 0;
  let imported = 0;
  // Skip watchlist films the account has already marked as seen.
  // Same rule as the store: a film matches by id or by normalized title.
  let accountSeen: SeenItem[] = [];
  try {
    const res = await fetch('/api/user/library');
    if (res.ok) accountSeen = (await res.json()).seenList || [];
  } catch {
    // import everything if the account library can't be read
  }
  const seenIds = new Set(accountSeen.map((s) => s.id));
  const seenTitles = new Set(accountSeen.map((s) => normalizeTitle(s.title)));
  const alreadySeen = (w: WatchlistItem) => seenIds.has(w.id) || seenTitles.has(normalizeTitle(w.title));
  // Watchlist first: saving a seen film removes it from the server watchlist.
  for (const item of data.watchlist.filter((w) => !alreadySeen(w))) {
    if ((await jsonPost('/api/user/watchlist', item).catch(() => null))?.ok) imported++;
  }
  for (const item of data.seenList) {
    if ((await jsonPost('/api/user/seen', item).catch(() => null))?.ok) imported++;
  }
  // Oldest first so the newest search ends up most recent.
  for (const item of [...data.recentSeeds].reverse()) {
    if ((await jsonPost('/api/user/recent-seeds', item).catch(() => null))?.ok) imported++;
  }
  try {
    localStorage.removeItem(GUEST_LIBRARY_KEY);
  } catch {
    // ignore
  }
  return imported;
}

export function createLibraryStore(initial: InitialLibraryState) {
  let watchlist = $state<WatchlistItem[]>(initial.watchlist);
  let seenList = $state<SeenItem[]>(initial.seenList);
  let recentSeeds = $state<RecentSeedItem[]>(initial.recentSeeds);
  /** Signed out: changes are saved to localStorage instead of the API. */
  let guest = $state(false);

  function saveGuest(): void {
    if (!guest) return;
    try {
      localStorage.setItem(
        GUEST_LIBRARY_KEY,
        JSON.stringify({ watchlist, seenList, recentSeeds })
      );
    } catch {
      // Storage full or unavailable: keep in memory only
    }
  }

  /** Sends a change to the account API, or saves locally when signed out. */
  function persist(url: string, init?: RequestInit): void {
    if (guest) {
      saveGuest();
      return;
    }
    fetch(url, init).catch(() => {});
  }

  /** Switches to signed-out mode and loads this browser's saved library. */
  function useGuest(): void {
    guest = true;
    const data = readGuestLibrary();
    watchlist = data?.watchlist ?? [];
    seenList = data?.seenList ?? [];
    recentSeeds = data?.recentSeeds ?? [];
  }

  const sortedWatchlist = $derived.by(() =>
    [...watchlist].sort((a, b) => {
      const scoreA = computeAffinityScore(a, seenList);
      const scoreB = computeAffinityScore(b, seenList);
      return scoreB - scoreA;
    })
  );

  function matchesMovie(
    a: { id: number; title: string },
    b: { id: number; title: string }
  ): boolean {
    return a.id === b.id || normalizeTitle(a.title) === normalizeTitle(b.title);
  }

  async function load(): Promise<void> {
    guest = false;
    try {
      const res = await fetch('/api/user/library');
      if (res.ok) {
        const data = await res.json();
        watchlist = data.watchlist || [];
        seenList = data.seenList || [];
        recentSeeds = data.recentSeeds || [];
      }
    } catch {
      // Network error loading user library
    }
  }

  function reset(): void {
    watchlist = [];
    seenList = [];
    recentSeeds = [];
  }

  function sync(initial: InitialLibraryState): void {
    watchlist = initial.watchlist;
    seenList = initial.seenList;
    recentSeeds = initial.recentSeeds;
  }

  function removeFromWatchlist(id: number): void {
    watchlist = watchlist.filter((w) => w.id !== id);
    persist(`/api/user/watchlist?id=${id}`, { method: 'DELETE' });
  }

  function toggleWatchlist(movie: WatchlistCandidate): void {
    const exists = watchlist.some((w) => matchesMovie(w, movie));
    if (exists) {
      removeFromWatchlist(movie.id);
      return;
    }

    const newItem: WatchlistItem = {
      id: movie.id,
      title: movie.title,
      year: movie.year,
      originalLanguage: movie.originalLanguage,
      runtime: movie.runtime,
      posterUrl: movie.posterUrl,
      voteAverage: movie.voteAverage,
      pitch: movie.pitch,
      catchWarning: movie.catchWarning,
      director: movie.director,
      similarity: movie.similarity,
      explanation: movie.explanation,
      addedAt: Date.now(),
    };

    watchlist = [newItem, ...watchlist];
    persist('/api/user/watchlist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newItem),
    });
  }

  function undoSeen(id: number): void {
    seenList = seenList.filter((s) => s.id !== id);
    persist(`/api/user/seen?id=${id}`, { method: 'DELETE' });
  }

  function addSeen(movie: SeenCandidate): void {
    const newItem: SeenItem = {
      id: movie.id,
      title: movie.title,
      year: movie.year,
      director: movie.director,
      originalLanguage: movie.originalLanguage,
      posterUrl: movie.posterUrl,
    };

    if (!seenList.some((s) => matchesMovie(s, movie))) {
      seenList = [...seenList, newItem];
    }

    watchlist = watchlist.filter((w) => !matchesMovie(w, movie));

    persist('/api/user/seen', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newItem),
    });
  }

  /**
   * Toggles seen status. Returns true if the movie was added to seen, false if undone.
   */
  function toggleSeen(movie: SeenCandidate): boolean {
    const matched = seenList.find((s) => matchesMovie(s, movie));
    if (matched) {
      undoSeen(matched.id);
      return false;
    }
    addSeen(movie);
    return true;
  }

  function rateSeen(id: number, rating: number): void {
    let newRating: number | undefined;
    seenList = seenList.map((item) => {
      if (item.id === id) {
        newRating = item.rating === rating ? undefined : rating;
        return { ...item, rating: newRating };
      }
      return item;
    });

    persist('/api/user/seen', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ movieId: id, rating: newRating }),
    });
  }

  function clearSeen(): void {
    seenList = [];
    persist('/api/user/seen?all=true', { method: 'DELETE' });
  }

  function addRecentSeed(movie: SeedMovie, sentenceText: string): void {
    const nextItem: RecentSeedItem = {
      id: movie.id,
      title: movie.title,
      year: movie.year,
      originalLanguage: movie.originalLanguage,
      posterUrl: movie.posterUrl,
      director: movie.director,
      sentence: sentenceText.trim() || undefined,
    };

    recentSeeds = [
      nextItem,
      ...recentSeeds.filter((s) => s.id !== movie.id),
    ].slice(0, 5);

    persist('/api/user/recent-seeds', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(nextItem),
    });
  }

  function isInWatchlist(movie: { id: number; title: string } | null): boolean {
    if (!movie) return false;
    return watchlist.some((w) => matchesMovie(w, movie));
  }

  function isSeen(movie: { id: number; title: string } | null): boolean {
    if (!movie) return false;
    return seenList.some((s) => matchesMovie(s, movie));
  }

  return {
    get watchlist() {
      return watchlist;
    },
    get seenList() {
      return seenList;
    },
    get recentSeeds() {
      return recentSeeds;
    },
    get sortedWatchlist() {
      return sortedWatchlist;
    },
    get isGuest() {
      return guest;
    },
    useGuest,
    load,
    reset,
    sync,
    toggleWatchlist,
    removeFromWatchlist,
    toggleSeen,
    undoSeen,
    rateSeen,
    clearSeen,
    addRecentSeed,
    isInWatchlist,
    isSeen,
  };
}
