import { and, asc, desc, eq, inArray, isNotNull, isNull, count } from 'drizzle-orm';
import { db, ensureDbInitialized } from '$lib/db';
import { seoFilms, type SeoFilmSelect } from '$lib/schema';
import { processDiscovery } from '$lib/discoveryService';
import { fetchSeedMovieDetails, getTmdbApiKey } from '$lib/tmdb';
import { tmdbFetch } from '$lib/tmdbFetch';
import { TMDB_BASE_URL, TMDB_GENRES, TMDB_IMAGE_BASE } from '$lib/constants';
import { embedCandidateDocuments, dotProduct, getServerVibeAnchors } from '$lib/embeddings';
import { formatMovieDocument } from '$lib/embeddingConfig';
import { slugify, VIBE_BY_ANCHOR, VIBE_PAGES, WORLD_PAGES, type VibePage } from '$lib/seo/site';
import type { HorrorMatch } from '$lib/types';
import { waitForIdle } from './activity';

/** Number of sentence sections shown on each movies-like page. */
const SECTIONS_PER_PAGE = 3;

export interface SeoMatch {
  id: number;
  title: string;
  year: number;
  originalLanguage: string;
  runtime: number;
  voteAverage: number;
  posterUrl?: string;
  director?: string;
  pitch: string;
  catchWarning: string;
  explanation?: string;
  similarity?: number;
}

export interface SeoSection {
  anchorId: string;
  sentence: string;
  angle: string;
  vibeSlug: string;
  matches: SeoMatch[];
}

export interface SeoFilmPage {
  film: SeoFilmSelect & { posterUrl?: string };
  sections: SeoSection[];
}

export interface SeoFilmSummary {
  tmdbId: number;
  slug: string;
  title: string;
  year: number | null;
  posterUrl?: string;
  originalLanguage: string | null;
  generatedAt: number | null;
}

function posterUrl(path: string | null | undefined): string | undefined {
  return path ? `${TMDB_IMAGE_BASE}${path}` : undefined;
}

function toSummary(row: SeoFilmSelect): SeoFilmSummary {
  return {
    tmdbId: row.tmdbId,
    slug: row.slug,
    title: row.title,
    year: row.year,
    posterUrl: posterUrl(row.posterPath),
    originalLanguage: row.originalLanguage,
    generatedAt: row.generatedAt,
  };
}

function toSeoMatch(m: HorrorMatch): SeoMatch {
  return {
    id: m.id,
    title: m.title,
    year: m.year,
    originalLanguage: m.originalLanguage,
    runtime: m.runtime,
    voteAverage: m.voteAverage,
    posterUrl: m.posterUrl,
    director: m.director,
    pitch: m.pitch,
    catchWarning: m.catchWarning,
    explanation: m.explanation,
    similarity: m.similarity,
  };
}

/* ------------------------------------------------------------------ */
/* Seeding the film list from TMDB                                     */
/* ------------------------------------------------------------------ */

interface DiscoverPage {
  results: Array<{
    id: number;
    title: string;
    release_date?: string;
    original_language?: string;
    poster_path?: string | null;
    overview?: string;
    vote_average?: number;
    vote_count?: number;
    genre_ids?: number[];
  }>;
}

async function insertCandidates(rows: DiscoverPage['results']): Promise<number> {
  let added = 0;
  for (const r of rows) {
    if (!r.title || !r.genre_ids?.includes(TMDB_GENRES.HORROR)) continue;
    const year = r.release_date ? parseInt(r.release_date.slice(0, 4), 10) : null;
    const base = slugify(year ? `${r.title} ${year}` : r.title) || `film-${r.id}`;
    const values = {
      tmdbId: r.id,
      title: r.title,
      year,
      originalLanguage: r.original_language ?? null,
      posterPath: r.poster_path ?? null,
      overview: r.overview ?? null,
      voteAverage: r.vote_average ?? null,
      voteCount: r.vote_count ?? null,
      createdAt: Date.now(),
    };
    for (const slug of [base, `${base}-${r.id}`]) {
      try {
        const res = await db.insert(seoFilms).values({ ...values, slug }).onConflictDoNothing();
        if (res.rowsAffected > 0) added++;
        break;
      } catch {
        // slug collision with a different film: try the id-suffixed slug
      }
    }
  }
  return added;
}

/**
 * Adds the most-voted horror films on TMDB (plus the top films per world-horror language)
 * to the seo_films table. Existing rows are left untouched.
 */
export async function seedSeoFilms(globalPages = 25, perLanguagePages = 3): Promise<{ added: number }> {
  await ensureDbInitialized();
  const apiKey = getTmdbApiKey();
  if (!apiKey) throw new Error('TMDB_API_KEY is not configured.');

  const base = `${TMDB_BASE_URL}/discover/movie?api_key=${apiKey}&with_genres=${TMDB_GENRES.HORROR}&include_adult=false&sort_by=vote_count.desc&language=en-US`;
  let added = 0;

  for (let page = 1; page <= globalPages; page++) {
    const data = await tmdbFetch<DiscoverPage>(`${base}&vote_count.gte=150&page=${page}`);
    added += await insertCandidates(data.results || []);
  }

  for (const world of WORLD_PAGES) {
    for (let page = 1; page <= perLanguagePages; page++) {
      const data = await tmdbFetch<DiscoverPage>(
        `${base}&vote_count.gte=40&with_original_language=${world.code}&page=${page}`
      );
      added += await insertCandidates(data.results || []);
    }
  }

  return { added };
}

/* ------------------------------------------------------------------ */
/* Generating a page                                                   */
/* ------------------------------------------------------------------ */

const inFlight = new Map<number, Promise<boolean>>();

/** Picks the vibe sentences that best describe the film itself. */
async function pickVibesForFilm(filmVec: Float32Array): Promise<VibePage[]> {
  const anchors = await getServerVibeAnchors();
  return [...anchors.values()]
    .map(({ anchor, vector }) => ({ anchorId: anchor.anchorId, score: dotProduct(filmVec, vector) }))
    .sort((a, b) => b.score - a.score)
    .map((a) => VIBE_BY_ANCHOR.get(a.anchorId))
    .filter((v): v is VibePage => Boolean(v))
    .slice(0, SECTIONS_PER_PAGE);
}

async function generate(tmdbId: number): Promise<boolean> {
  await waitForIdle();
  const seed = await fetchSeedMovieDetails(tmdbId);
  if (!seed) {
    await db.update(seoFilms).set({ failedAt: Date.now() }).where(eq(seoFilms.tmdbId, tmdbId));
    return false;
  }

  const [filmVec] = await embedCandidateDocuments([
    formatMovieDocument({
      id: seed.id,
      title: seed.title,
      overview: seed.overview,
      original_language: seed.originalLanguage.toLowerCase(),
      genres: (seed.genres || []).map((name) => ({ id: 0, name })),
      keywords: { keywords: seed.keywords.map((name) => ({ id: 0, name })) },
    }),
  ]);

  const vibes = await pickVibesForFilm(filmVec);
  const shown: number[] = [];
  const sections: SeoSection[] = [];

  // Each section uses a different sentence and excludes films already shown,
  // so the page shows how the sentence changes the recommendations.
  for (const vibe of vibes) {
    await waitForIdle();
    const result = await processDiscovery({
      movieId: seed.id,
      seed,
      sentence: vibe.sentence,
      preset: 'all',
      blacklist: [...shown],
    });
    if (result.matches.length === 0) continue;
    shown.push(...result.matches.map((m) => m.id));
    sections.push({
      anchorId: vibe.anchorId,
      sentence: vibe.sentence,
      angle: vibe.angle,
      vibeSlug: vibe.slug,
      matches: result.matches.map(toSeoMatch),
    });
  }

  if (sections.length === 0) {
    await db.update(seoFilms).set({ failedAt: Date.now() }).where(eq(seoFilms.tmdbId, tmdbId));
    return false;
  }

  await db
    .update(seoFilms)
    .set({
      title: seed.title,
      year: seed.year || null,
      originalLanguage: seed.originalLanguage.toLowerCase(),
      posterPath: seed.posterUrl ? seed.posterUrl.replace(TMDB_IMAGE_BASE, '') : null,
      overview: seed.overview,
      director: seed.director && seed.director !== 'Unknown' ? seed.director : null,
      voteAverage: seed.voteAverage,
      vector: JSON.stringify(Array.from(filmVec, (x) => Math.round(x * 1e5) / 1e5)),
      sections: JSON.stringify(sections),
      generatedAt: Date.now(),
      failedAt: null,
    })
    .where(eq(seoFilms.tmdbId, tmdbId));

  return true;
}

export function generateFilmPage(tmdbId: number): Promise<boolean> {
  const existing = inFlight.get(tmdbId);
  if (existing) return existing;
  const job = generate(tmdbId)
    .catch(async (err) => {
      console.warn(`[seo] Generation failed for ${tmdbId}:`, err);
      await db.update(seoFilms).set({ failedAt: Date.now() }).where(eq(seoFilms.tmdbId, tmdbId));
      return false;
    })
    .finally(() => inFlight.delete(tmdbId));
  inFlight.set(tmdbId, job);
  return job;
}

/* ------------------------------------------------------------------ */
/* Background batch generation                                         */
/* ------------------------------------------------------------------ */

export interface GenerationStatus {
  running: boolean;
  queued: number;
  done: number;
  failed: number;
  current?: string;
}

const status: GenerationStatus = { running: false, queued: 0, done: 0, failed: 0 };

export function getGenerationStatus(): GenerationStatus {
  return { ...status };
}

/** Generates up to `limit` pending pages one at a time in the background. */
export async function startBatchGeneration(limit = 50): Promise<GenerationStatus> {
  await ensureDbInitialized();
  if (status.running) return getGenerationStatus();

  const pending = await db
    .select({ tmdbId: seoFilms.tmdbId, title: seoFilms.title })
    .from(seoFilms)
    .where(and(isNull(seoFilms.generatedAt), isNull(seoFilms.failedAt)))
    .orderBy(desc(seoFilms.voteCount))
    .limit(limit);

  Object.assign(status, { running: true, queued: pending.length, done: 0, failed: 0, current: undefined });

  (async () => {
    for (const film of pending) {
      status.current = film.title;
      const ok = await generateFilmPage(film.tmdbId);
      if (ok) status.done++;
      else status.failed++;
    }
    status.running = false;
    status.current = undefined;
  })();

  return getGenerationStatus();
}

export async function getSeoCounts(): Promise<{ total: number; generated: number; failed: number }> {
  await ensureDbInitialized();
  const [total] = await db.select({ value: count() }).from(seoFilms);
  const [generated] = await db.select({ value: count() }).from(seoFilms).where(isNotNull(seoFilms.generatedAt));
  const [failed] = await db.select({ value: count() }).from(seoFilms).where(isNotNull(seoFilms.failedAt));
  return { total: total?.value ?? 0, generated: generated?.value ?? 0, failed: failed?.value ?? 0 };
}

/* ------------------------------------------------------------------ */
/* Reading pages                                                       */
/* ------------------------------------------------------------------ */

/** Returns the page for a known slug, generating it on first request. Null if the slug is unknown. */
export async function getFilmPage(slug: string): Promise<SeoFilmPage | null> {
  await ensureDbInitialized();
  let [row] = await db.select().from(seoFilms).where(eq(seoFilms.slug, slug)).limit(1);
  if (!row) return null;

  if (!row.generatedAt) {
    const ok = await generateFilmPage(row.tmdbId);
    if (!ok) return null;
    [row] = await db.select().from(seoFilms).where(eq(seoFilms.slug, slug)).limit(1);
  }

  return {
    film: { ...row, posterUrl: posterUrl(row.posterPath) },
    sections: row.sections ? (JSON.parse(row.sections) as SeoSection[]) : [],
  };
}

/** Maps TMDB ids to slugs of films that have a generated page (for internal links). */
export async function getSlugsFor(ids: number[]): Promise<Record<number, string>> {
  if (ids.length === 0) return {};
  const rows = await db
    .select({ tmdbId: seoFilms.tmdbId, slug: seoFilms.slug })
    .from(seoFilms)
    .where(and(inArray(seoFilms.tmdbId, ids), isNotNull(seoFilms.generatedAt)));
  return Object.fromEntries(rows.map((r) => [r.tmdbId, r.slug]));
}

export async function listGeneratedFilms(): Promise<SeoFilmSummary[]> {
  await ensureDbInitialized();
  const rows = await db
    .select()
    .from(seoFilms)
    .where(isNotNull(seoFilms.generatedAt))
    .orderBy(asc(seoFilms.title));
  return rows.map(toSummary);
}

/**
 * Films that have this vibe among their own top vibes (so each vibe page lists a different set),
 * ordered by how close the film's embedding sits to the vibe.
 */
export async function getFilmsForVibe(anchorId: string, limit = 24): Promise<SeoFilmSummary[]> {
  await ensureDbInitialized();
  const anchors = await getServerVibeAnchors();
  const anchor = anchors.get(anchorId);
  if (!anchor) return [];

  const rows = await db
    .select()
    .from(seoFilms)
    .where(and(isNotNull(seoFilms.generatedAt), isNotNull(seoFilms.vector)));

  const marker = `"anchorId":"${anchorId}"`;
  return rows
    .filter((row) => row.sections?.includes(marker))
    .map((row) => ({
      row,
      score: dotProduct(new Float32Array(JSON.parse(row.vector!) as number[]), anchor.vector),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ row }) => toSummary(row));
}

export async function getFilmsForLanguage(code: string, limit = 48): Promise<SeoFilmSummary[]> {
  await ensureDbInitialized();
  const rows = await db
    .select()
    .from(seoFilms)
    .where(and(isNotNull(seoFilms.generatedAt), eq(seoFilms.originalLanguage, code)))
    .orderBy(desc(seoFilms.voteCount))
    .limit(limit);
  return rows.map(toSummary);
}

export { VIBE_PAGES };
