<script lang="ts">
  import type { PageData } from './$types';
  import Seo from '../../components/Seo.svelte';
  import SeoShell from '../../components/seo/SeoShell.svelte';
  import FilmGrid from '../../components/seo/FilmGrid.svelte';
  import { VIBE_PAGES, WORLD_PAGES } from '$lib/seo/site';

  let { data }: { data: PageData } = $props();
</script>

<Seo
  title="Movies Like Your Favorite Horror Film — Recommendations by Feeling | kuro."
  description="Find horror movies like Hereditary, The Witch, Incantation and hundreds more — grouped by what actually stayed with you: the grief, the ritual, the creature, the dread."
  path="/movies-like"
/>

<SeoShell crumbs={[{ label: 'kuro.', href: '/' }, { label: 'Movies like…' }]}>
  <h1 class="font-serif text-4xl sm:text-5xl leading-tight">Horror movies like the one you just watched</h1>
  <p class="mt-3 max-w-2xl text-sm text-[#C9C6BF] leading-relaxed">
    Every film here has its own page of recommendations, split by what stayed with you. Pick a film, or start
    from a feeling.
  </p>

  <h2 class="mt-10 font-mono text-[10px] uppercase tracking-widest text-[#8A8882]">By vibe</h2>
  <ul class="mt-3 flex flex-wrap gap-2">
    {#each VIBE_PAGES as v (v.slug)}
      <li><a href="/vibe/{v.slug}" class="inline-block border border-[#262629] px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider hover:border-accent hover:text-accent">{v.name}</a></li>
    {/each}
  </ul>

  <h2 class="mt-8 font-mono text-[10px] uppercase tracking-widest text-[#8A8882]">World horror</h2>
  <ul class="mt-3 flex flex-wrap gap-2">
    {#each WORLD_PAGES as w (w.slug)}
      <li><a href="/horror/{w.slug}" class="inline-block border border-[#262629] px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider hover:border-accent hover:text-accent">{w.adjective} horror</a></li>
    {/each}
  </ul>

  <h2 class="mt-10 mb-3 font-mono text-[10px] uppercase tracking-widest text-[#8A8882]">By film ({data.films.length})</h2>
  {#if data.films.length > 0}
    <FilmGrid films={data.films} />
  {:else}
    <p class="text-sm text-[#8A8882]">Pages are being generated. Check back soon.</p>
  {/if}
</SeoShell>
