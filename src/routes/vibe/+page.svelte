<script lang="ts">
  import Seo from '../../components/Seo.svelte';
  import SeoShell from '../../components/seo/SeoShell.svelte';
  import { VIBE_PAGES } from '$lib/seo/site';
</script>

<Seo
  title="Horror Movies by Vibe — Folk, Slow-Burn, Possession, Body Horror & More | kuro."
  description="Browse horror movies by the feeling they leave you with: folk horror, slow-burn dread, possession, body horror, found footage, cosmic horror and more."
  path="/vibe"
/>

<SeoShell crumbs={[{ label: 'kuro.', href: '/' }, { label: 'Vibes' }]}>
  <h1 class="font-serif text-4xl sm:text-5xl leading-tight">Horror movies by vibe</h1>
  <p class="mt-3 max-w-2xl text-sm text-[#C9C6BF]">Start from a feeling instead of a film.</p>
  <ul class="mt-8 grid sm:grid-cols-2 gap-px bg-[#262629] border border-[#262629]">
    {#each VIBE_PAGES as v (v.slug)}
      <li class="bg-[#0A0A0B]">
        <a href="/vibe/{v.slug}" class="block p-5 h-full hover:bg-[#121214] group">
          <span class="font-serif text-2xl capitalize group-hover:text-accent">{v.name}</span>
          <span class="mt-1 block text-sm text-[#8A8882]">{v.intro}</span>
        </a>
      </li>
    {/each}
  </ul>
</SeoShell>
