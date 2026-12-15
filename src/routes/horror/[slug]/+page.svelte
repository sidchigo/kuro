<script lang="ts">
  import type { PageData } from './$types';
  import Seo from '../../../components/Seo.svelte';
  import SeoShell from '../../../components/seo/SeoShell.svelte';
  import FilmGrid from '../../../components/seo/FilmGrid.svelte';
  import { absoluteUrl, WORLD_PAGES } from '$lib/seo/site';

  let { data }: { data: PageData } = $props();
  let world = $derived(data.world);
  let path = $derived(`/horror/${world.slug}`);
  let jsonLd = $derived({
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: `Best ${world.adjective} horror movies`,
    itemListElement: data.films.map((f, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      url: absoluteUrl(`/movies-like/${f.slug}`),
      name: f.title,
    })),
  });
</script>

<Seo
  title="Best {world.adjective} Horror Movies — and What to Watch Next | kuro."
  description="{world.intro} The best {world.adjective} horror movies, each with recommendations for what to watch next."
  {path}
  {jsonLd}
  noindex={data.films.length < 4}
/>

<SeoShell crumbs={[{ label: 'kuro.', href: '/' }, { label: 'Movies like…', href: '/movies-like' }, { label: `${world.adjective} horror` }]}>
  <h1 class="font-serif text-4xl sm:text-5xl leading-tight">Best {world.adjective} horror movies</h1>
  <p class="mt-3 max-w-2xl text-sm text-[#C9C6BF] leading-relaxed">{world.intro}</p>

  <div class="mt-8">
    {#if data.films.length > 0}
      <FilmGrid films={data.films} />
    {:else}
      <p class="text-sm text-[#8A8882]">Pages are being generated. Check back soon.</p>
    {/if}
  </div>

  <h2 class="mt-10 font-mono text-[10px] uppercase tracking-widest text-[#8A8882]">More world horror</h2>
  <ul class="mt-3 flex flex-wrap gap-2">
    {#each WORLD_PAGES.filter((w) => w.slug !== world.slug) as w (w.slug)}
      <li><a href="/horror/{w.slug}" class="inline-block border border-[#262629] px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider hover:border-accent hover:text-accent">{w.adjective} horror</a></li>
    {/each}
  </ul>
</SeoShell>
