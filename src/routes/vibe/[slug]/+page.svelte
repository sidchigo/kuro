<script lang="ts">
  import type { PageData } from './$types';
  import Seo from '../../../components/Seo.svelte';
  import SeoShell from '../../../components/seo/SeoShell.svelte';
  import FilmGrid from '../../../components/seo/FilmGrid.svelte';
  import { absoluteUrl, VIBE_PAGES } from '$lib/seo/site';

  let { data }: { data: PageData } = $props();
  let vibe = $derived(data.vibe);
  let heading = $derived(vibe.name.replace(/\b\w/g, (c) => c.toUpperCase()));
  let path = $derived(`/vibe/${vibe.slug}`);
  let jsonLd = $derived({
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: `Best ${vibe.name}`,
    itemListElement: data.films.map((f, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      url: absoluteUrl(`/movies-like/${f.slug}`),
      name: f.title,
    })),
  });
</script>

<Seo
  title="Best {heading} to Watch Next | kuro."
  description="{vibe.intro} The best {vibe.name}, each with its own list of what to watch next."
  {path}
  {jsonLd}
  noindex={data.films.length < 4}
/>

<SeoShell crumbs={[{ label: 'kuro.', href: '/' }, { label: 'Vibes', href: '/vibe' }, { label: heading }]}>
  <h1 class="font-serif text-4xl sm:text-5xl leading-tight">Best {vibe.name}</h1>
  <p class="mt-3 max-w-2xl text-sm text-[#C9C6BF] leading-relaxed">{vibe.intro}</p>
  <p class="mt-4 inline-block bg-accent text-[#0A0A0B] px-3 py-2 font-serif text-xl">“{vibe.sentence}”</p>

  <div class="mt-8">
    {#if data.films.length > 0}
      <FilmGrid films={data.films} />
    {:else}
      <p class="text-sm text-[#8A8882]">Pages for this vibe are being generated. Check back soon.</p>
    {/if}
  </div>

  <h2 class="mt-10 font-mono text-[10px] uppercase tracking-widest text-[#8A8882]">Other vibes</h2>
  <ul class="mt-3 flex flex-wrap gap-2">
    {#each VIBE_PAGES.filter((v) => v.slug !== vibe.slug) as v (v.slug)}
      <li><a href="/vibe/{v.slug}" class="inline-block border border-[#262629] px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider hover:border-accent hover:text-accent">{v.name}</a></li>
    {/each}
  </ul>
</SeoShell>
