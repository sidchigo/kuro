<script lang="ts">
  import type { Snippet } from 'svelte';
  import { TMDB_ATTRIBUTION } from '$lib/seo/site';

  interface Crumb {
    label: string;
    href?: string;
  }

  let { crumbs = [], children }: { crumbs?: Crumb[]; children: Snippet } = $props();
</script>

<div class="min-h-screen bg-[#0A0A0B] text-[#F2EFE9] flex flex-col">
  <header class="border-b border-[#262629] px-4 sm:px-8 py-4 flex items-center justify-between gap-4">
    <a href="/" class="font-serif text-3xl leading-none tracking-tight">kuro<span class="text-accent">.</span></a>
    <nav class="flex items-center gap-4 font-mono text-[10px] uppercase tracking-wider text-[#8A8882]">
      <a href="/movies-like" class="hover:text-accent transition-colors">[MOVIES LIKE…]</a>
      <a href="/vibe" class="hover:text-accent transition-colors">[VIBES]</a>
      <a href="/" class="text-[#F2EFE9] hover:text-accent transition-colors">[FIND YOURS →]</a>
    </nav>
  </header>

  {#if crumbs.length > 0}
    <nav aria-label="Breadcrumb" class="px-4 sm:px-8 pt-4 font-mono text-[10px] uppercase tracking-wider text-[#8A8882]">
      {#each crumbs as crumb, i}
        {#if i > 0}<span class="mx-1.5 text-[#262629]">/</span>{/if}
        {#if crumb.href}
          <a href={crumb.href} class="hover:text-accent transition-colors">{crumb.label}</a>
        {:else}
          <span class="text-[#F2EFE9]">{crumb.label}</span>
        {/if}
      {/each}
    </nav>
  {/if}

  <main class="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-8 py-8">
    {@render children()}
  </main>

  <footer class="border-t border-[#262629] px-4 sm:px-8 py-6 font-mono text-[10px] uppercase tracking-wider text-[#8A8882] flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
    <span>One film. One sentence. Three nightmares.</span>
    <span class="normal-case tracking-normal">{TMDB_ATTRIBUTION}</span>
  </footer>
</div>
