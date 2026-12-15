<script lang="ts">
  import type { PageData } from './$types';
  import Seo from '../../../components/Seo.svelte';
  import SeoShell from '../../../components/seo/SeoShell.svelte';
  import { absoluteUrl, appLink } from '$lib/seo/site';
  import { getLanguageDisplayName } from '$lib/constants';

  let { data }: { data: PageData } = $props();

  let film = $derived(data.film);
  let path = $derived(`/movies-like/${film.slug}`);
  let yearSuffix = $derived(film.year ? ` (${film.year})` : '');
  let firstTitles = $derived(
    data.sections
      .flatMap((s) => s.matches)
      .slice(0, 3)
      .map((m) => m.title)
  );
  let title = $derived(`Movies Like ${film.title}${yearSuffix}: Horror Picks by What Stayed With You | kuro.`);
  let description = $derived(
    `Loved ${film.title}? Pick what stayed with you — ${data.sections
      .map((s) => s.angle)
      .join(', ')} — and get matching horror movies like ${firstTitles.join(', ')}.`.slice(0, 300)
  );

  function language(code: string | null | undefined): string {
    if (!code || code.toLowerCase() === 'en') return '';
    return getLanguageDisplayName(code.toLowerCase()) || code.toUpperCase();
  }

  let jsonLd = $derived([
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'kuro.', item: absoluteUrl('/') },
        { '@type': 'ListItem', position: 2, name: 'Movies like…', item: absoluteUrl('/movies-like') },
        { '@type': 'ListItem', position: 3, name: `Movies like ${film.title}`, item: absoluteUrl(path) },
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: `Horror movies like ${film.title}`,
      itemListElement: data.sections
        .flatMap((s) => s.matches)
        .map((m, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          item: {
            '@type': 'Movie',
            name: m.title,
            ...(m.year ? { dateCreated: String(m.year) } : {}),
            ...(m.director ? { director: { '@type': 'Person', name: m.director } } : {}),
            ...(m.posterUrl ? { image: m.posterUrl } : {}),
            ...(data.slugs[m.id] ? { url: absoluteUrl(`/movies-like/${data.slugs[m.id]}`) } : {}),
          },
        })),
    },
  ]);
</script>

<Seo {title} {description} {path} image={film.posterUrl} type="article" {jsonLd} />

<SeoShell crumbs={[{ label: 'kuro.', href: '/' }, { label: 'Movies like…', href: '/movies-like' }, { label: film.title }]}>
  <article>
    <header class="grid grid-cols-[96px_1fr] sm:grid-cols-[140px_1fr] gap-5 border-b border-[#262629] pb-8">
      {#if film.posterUrl}
        <img
          src={film.posterUrl.replace('/w500/', '/w342/')}
          alt="{film.title} poster"
          width="342"
          height="513"
          class="w-full aspect-[2/3] object-cover border border-[#262629]"
        />
      {/if}
      <div>
        <p class="font-mono text-[10px] uppercase tracking-widest text-accent">01 / Starting film</p>
        <h1 class="mt-2 font-serif text-4xl sm:text-5xl leading-[1.05]">
          Movies like {film.title}{#if film.year}{' '}<span class="text-[#8A8882]">({film.year})</span>{/if}
        </h1>
        <p class="mt-2 font-mono text-[10px] uppercase tracking-wider text-[#8A8882]">
          {[film.director ? `Dir. ${film.director}` : '', language(film.originalLanguage)].filter(Boolean).join(' · ')}
        </p>
        <p class="mt-4 max-w-2xl text-sm text-[#C9C6BF] leading-relaxed">
          “Like {film.title}” means something different depending on what got under your skin. Pick the sentence
          closest to yours — each one leads to different films. Or write your own and kuro will match it exactly.
        </p>
      </div>
    </header>

    {#each data.sections as section, i (section.anchorId)}
      <section class="border-b border-[#262629] py-8">
        <p class="font-mono text-[10px] uppercase tracking-widest text-[#8A8882]">
          0{i + 2} / If what stayed with you was {section.angle}
        </p>
        <h2 class="mt-3 font-serif text-2xl sm:text-3xl leading-snug bg-accent text-[#0A0A0B] px-4 py-3">
          “{section.sentence}”
        </h2>

        <ol class="mt-px divide-y divide-[#262629] border border-[#262629]">
          {#each section.matches as m (m.id)}
            <li class="grid grid-cols-[64px_1fr] sm:grid-cols-[80px_1fr] gap-4 p-4">
              {#if m.posterUrl}
                <img
                  src={m.posterUrl.replace('/w500/', '/w185/')}
                  alt="{m.title} poster"
                  loading="lazy"
                  width="185"
                  height="278"
                  class="w-full aspect-[2/3] object-cover border border-[#262629]"
                />
              {:else}
                <div class="w-full aspect-[2/3] border border-[#262629] bg-[#121214]"></div>
              {/if}
              <div class="min-w-0">
                <h3 class="font-serif text-2xl leading-tight">
                  {#if data.slugs[m.id]}
                    <a href="/movies-like/{data.slugs[m.id]}" class="hover:text-accent transition-colors">{m.title}</a>
                  {:else}
                    {m.title}
                  {/if}
                  {#if m.year}<span class="text-[#8A8882] text-lg"> {m.year}</span>{/if}
                </h3>
                <p class="mt-1 font-mono text-[10px] uppercase tracking-wider text-[#8A8882]">
                  {[m.director ? `Dir. ${m.director}` : '', language(m.originalLanguage), m.runtime ? `${m.runtime} min` : '', m.voteAverage ? `★ ${m.voteAverage}` : '']
                    .filter(Boolean)
                    .join(' · ')}
                </p>
                {#if m.explanation}
                  <p class="mt-2 font-mono text-[10px] uppercase tracking-wider text-accent">Why: {m.explanation}</p>
                {/if}
                <p class="mt-2 text-sm text-[#C9C6BF] leading-relaxed">{m.pitch}</p>
                <p class="mt-2 text-xs text-[#8A8882]"><span class="font-mono uppercase text-[10px]">Catch:</span> {m.catchWarning}</p>
                {#if data.slugs[m.id]}
                  <a href="/movies-like/{data.slugs[m.id]}" class="mt-2 inline-block font-mono text-[10px] uppercase tracking-wider text-[#8A8882] hover:text-accent">
                    [Movies like {m.title} →]
                  </a>
                {/if}
              </div>
            </li>
          {/each}
        </ol>

        <div class="mt-3 flex flex-wrap gap-4 font-mono text-[10px] uppercase tracking-wider">
          <a href={appLink(film.tmdbId, section.sentence, true)} class="text-[#F2EFE9] hover:text-accent">[Open in kuro →]</a>
          <a href="/vibe/{section.vibeSlug}" class="text-[#8A8882] hover:text-accent">[More like this vibe →]</a>
        </div>
      </section>
    {/each}

    <section class="py-10">
      <p class="font-mono text-[10px] uppercase tracking-widest text-[#8A8882]">None of these?</p>
      <h2 class="mt-2 font-serif text-3xl">Say what stayed with you after {film.title}.</h2>
      <p class="mt-2 text-sm text-[#C9C6BF] max-w-xl">
        One sentence, 140 characters. kuro finds three horror films that match that exact feeling, and skips the ones
        you've already seen.
      </p>
      <a
        href={appLink(film.tmdbId)}
        class="mt-5 inline-block border border-[#F2EFE9] bg-[#F2EFE9] text-[#0A0A0B] px-5 py-3 font-mono text-xs uppercase tracking-wider hover:bg-accent hover:border-accent"
      >
        Write your own sentence →
      </a>
    </section>
  </article>
</SeoShell>
