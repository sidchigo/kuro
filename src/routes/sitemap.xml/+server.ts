import type { RequestHandler } from './$types';
import { SITE_URL, VIBE_PAGES, WORLD_PAGES } from '$lib/seo/site';
import { getFilmsForLanguage, getFilmsForVibe, listGeneratedFilms } from '$lib/server/seoPages';

/** Pages with fewer films than this are noindexed, so they are left out of the sitemap too. */
const MIN_FILMS = 4;

function entry(path: string, lastmod?: number, priority = '0.6'): string {
  const date = lastmod ? `<lastmod>${new Date(lastmod).toISOString().slice(0, 10)}</lastmod>` : '';
  return `<url><loc>${SITE_URL}${path}</loc>${date}<priority>${priority}</priority></url>`;
}

export const GET: RequestHandler = async () => {
  const films = await listGeneratedFilms();
  const newest = films.reduce((max, f) => Math.max(max, f.generatedAt ?? 0), 0) || undefined;

  const vibeEntries = (
    await Promise.all(
      VIBE_PAGES.map(async (v) =>
        (await getFilmsForVibe(v.anchorId, MIN_FILMS)).length >= MIN_FILMS ? entry(`/vibe/${v.slug}`, newest, '0.8') : ''
      )
    )
  ).filter(Boolean);

  const worldEntries = (
    await Promise.all(
      WORLD_PAGES.map(async (w) =>
        (await getFilmsForLanguage(w.code, MIN_FILMS)).length >= MIN_FILMS ? entry(`/horror/${w.slug}`, newest, '0.8') : ''
      )
    )
  ).filter(Boolean);

  const urls = [
    entry('/', undefined, '1.0'),
    entry('/movies-like', newest, '0.9'),
    entry('/vibe', undefined, '0.8'),
    ...vibeEntries,
    ...worldEntries,
    ...films.map((f) => entry(`/movies-like/${f.slug}`, f.generatedAt ?? undefined, '0.7')),
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;

  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
  });
};
