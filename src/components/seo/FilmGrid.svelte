<script lang="ts">
  interface Film {
    slug: string;
    title: string;
    year: number | null;
    posterUrl?: string;
  }

  let { films }: { films: Film[] } = $props();
</script>

<ul class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-px bg-[#262629] border border-[#262629]">
  {#each films as film (film.slug)}
    <li class="bg-[#0A0A0B]">
      <a href="/movies-like/{film.slug}" class="group flex flex-col h-full p-3 hover:bg-[#121214] transition-colors">
        {#if film.posterUrl}
          <img
            src={film.posterUrl.replace('/w500/', '/w342/')}
            alt="{film.title} poster"
            loading="lazy"
            width="342"
            height="513"
            class="w-full aspect-[2/3] object-cover border border-[#262629]"
          />
        {:else}
          <div class="w-full aspect-[2/3] border border-[#262629] bg-[#121214]"></div>
        {/if}
        <span class="mt-2 font-serif text-lg leading-tight group-hover:text-accent transition-colors">
          Movies like {film.title}
        </span>
        {#if film.year}
          <span class="font-mono text-[10px] text-[#8A8882]">{film.year}</span>
        {/if}
      </a>
    </li>
  {/each}
</ul>
