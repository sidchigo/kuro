<script lang="ts">
  import { inferenceStore, type InferenceMode } from '$lib/stores/inference.svelte';
  import { scheduleIdleWarmup } from '$lib/embeddingClient';

  const OPTIONS: { id: InferenceMode; label: string; title: string }[] = [
    { id: 'server', label: 'SERVER', title: 'Rank on the kuro server (fast, no download)' },
    { id: 'device', label: 'ON-DEVICE', title: 'Download the model once and rank in your browser' },
  ];

  function select(id: InferenceMode) {
    if (inferenceStore.mode === id) return;
    inferenceStore.setMode(id);
    if (id === 'device') scheduleIdleWarmup();
  }
</script>

<div class="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider">
  <span class="text-[#8A8882]">ENGINE</span>
  <div class="flex border border-[#262629]" role="radiogroup" aria-label="Where recommendations are computed">
    {#each OPTIONS as opt (opt.id)}
      <button
        type="button"
        role="radio"
        aria-checked={inferenceStore.mode === opt.id}
        title={opt.title}
        onclick={() => select(opt.id)}
        class="px-1.5 py-0.5 transition-colors {inferenceStore.mode === opt.id
          ? 'bg-[#F2EFE9] text-[#0A0A0B]'
          : 'text-[#8A8882] hover:text-[#F2EFE9]'}"
      >
        {opt.label}
      </button>
    {/each}
  </div>
</div>
