<script lang="ts">
  import { onMount } from "svelte";
  import { invalidate, invalidateAll, replaceState } from "$app/navigation";
  import type {
    Preset,
    SeedMovie,
    SeenItem,
    RecentSeedItem,
    WatchlistItem,
    User,
  } from "$lib/types";
  import { scheduleIdleWarmup } from "$lib/embeddingClient";
  import { inferenceStore } from "$lib/stores/inference.svelte";
  import { DEFAULT_SEED, DEFAULT_SENTENCE } from "$lib/client/defaults";
  import {
    runDiscovery,
    fetchSeedById,
    type DiscoveryResult,
  } from "$lib/client/discoveryClient";
  import {
    createLibraryStore,
    hasGuestLibrary,
    importGuestLibrary,
    type WatchlistCandidate,
    type SeenCandidate,
  } from "$lib/stores/library.svelte";
  import { normalizeTitle } from "$lib/textUtils";
  import LeftColumn from "./LeftColumn.svelte";
  import TopBar from "./TopBar.svelte";
  import SeedFilmSection from "./SeedFilmSection.svelte";
  import SentenceCanvas from "./SentenceCanvas.svelte";
  import PresetTrigger from "./PresetTrigger.svelte";
  import ResultsStack from "./ResultsStack.svelte";
  import RightColumn from "./RightColumn.svelte";
  import AccentSwitcher from "./AccentSwitcher.svelte";
  import InferenceSwitcher from "./InferenceSwitcher.svelte";
  import AuthModal from "./AuthModal.svelte";

  interface Props {
    initialUser: User | null;
    initialWatchlist: WatchlistItem[];
    initialSeenList: SeenItem[];
    initialRecentSeeds: RecentSeedItem[];
    authError?: string | null;
    initialSeedId?: number | null;
    initialSentence?: string | null;
    initialPreset?: Preset;
    autoRun?: boolean;
  }

  let {
    initialUser,
    initialWatchlist,
    initialSeenList,
    initialRecentSeeds,
    authError = null,
    initialSeedId = null,
    initialSentence = null,
    initialPreset = "all",
    autoRun = false,
  }: Props = $props();

  // Auth & RBAC State (hydrated from +page.server.ts)
  // svelte-ignore state_referenced_locally
  let currentUser = $state<User | null>(initialUser);
  // svelte-ignore state_referenced_locally
  let isAuthModalOpen = $state(Boolean(authError));
  let isLoggingOut = $state(false);

  $effect(() => {
    if (isLoggingOut) return;
    currentUser = initialUser;
    // Signed-out visitors keep their library in this browser (loaded on mount).
    if (!initialUser) return;
    library.sync({
      watchlist: initialWatchlist,
      seenList: initialSeenList,
      recentSeeds: initialRecentSeeds,
    });
  });

  /** Signed in: move any library saved while signed out into the account, then load it. */
  async function loadAccountLibrary() {
    if (hasGuestLibrary()) await importGuestLibrary();
    await library.load();
  }

  // Archive Lists Store
  // svelte-ignore state_referenced_locally
  const library = createLibraryStore({
    watchlist: initialWatchlist,
    seenList: initialSeenList,
    recentSeeds: initialRecentSeeds,
  });

  // Core Discovery State (zero cold start)
  let selectedSeed = $state<SeedMovie | null>(DEFAULT_SEED);
  // svelte-ignore state_referenced_locally
  let sentence = $state(initialSentence || DEFAULT_SENTENCE);
  // svelte-ignore state_referenced_locally
  let preset = $state<Preset>(initialPreset);
  let shareLabel = $state("[SHARE THESE 3 ↗]");
  let isDiscovering = $state(false);
  let discoveryResults = $state<DiscoveryResult | null>(null);

  let sentenceCanvasRef: SentenceCanvas | undefined = $state();
  let resultsStackRef: ResultsStack | undefined = $state();

  let isSeedInWatchlist = $derived(library.isInWatchlist(selectedSeed));
  let isSeedSeen = $derived(library.isSeen(selectedSeed));

  onMount(async () => {
    inferenceStore.init();
    if (inferenceStore.onDevice) scheduleIdleWarmup();
    if (currentUser) {
      if (hasGuestLibrary()) await loadAccountLibrary();
    } else {
      library.useGuest();
    }

    // Authoritative session verification on mount:
    // Query /api/auth/me to guarantee the active session matches server state,
    // protecting against stale SSR snapshots or client-side router caching.
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        const serverUser: User | null = data.user || null;
        if (
          (!currentUser && serverUser) ||
          (currentUser && !serverUser) ||
          currentUser?.id !== serverUser?.id ||
          currentUser?.role !== serverUser?.role
        ) {
          currentUser = serverUser;
          if (currentUser) {
            await loadAccountLibrary();
          } else {
            library.useGuest();
          }
        }
      }
    } catch {
      // Unauthenticated or offline
    }

    // Clean transient query parameters from URL bar if present
    if (typeof window !== "undefined" && window.location.search) {
      const url = new URL(window.location.href);
      if (url.searchParams.has("auth_success") || url.searchParams.has("logout")) {
        url.searchParams.delete("auth_success");
        url.searchParams.delete("logout");
        const cleanPath =
          url.pathname +
          (url.searchParams.toString() ? `?${url.searchParams.toString()}` : "") +
          url.hash;
        replaceState(cleanPath, {});
      }
    }

    // Hydrate seed movie from URL query param if restored from Archive
    if (initialSeedId) {
      await selectSeedMovie(initialSeedId);
      if (autoRun) handleDiscover();
    }
  });

  async function handleAuthSuccess(user: User) {
    currentUser = user;
    await loadAccountLibrary();
  }

  async function handleLogout() {
    isLoggingOut = true;
    currentUser = null;
    library.reset();

    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Ignore network errors on logout
    }

    try {
      await invalidate("app:auth");
      await invalidateAll();
    } catch {
      // Ignore invalidation errors
    } finally {
      isLoggingOut = false;
      if (typeof window !== "undefined") {
        if (window.location.pathname === "/") {
          window.location.reload();
        } else {
          window.location.href = "/";
        }
      }
    }
  }

  async function selectSeedMovie(
    movieId: number,
    fallbackInfo?: Partial<SeedMovie>,
  ) {
    if (fallbackInfo?.title && fallbackInfo.posterUrl) {
      selectedSeed = fallbackInfo as SeedMovie;
    }

    const hydrated = await fetchSeedById(movieId, fallbackInfo);
    selectedSeed = hydrated;
    library.addRecentSeed(hydrated, sentence);
  }

  async function handleDiscover() {
    if (!selectedSeed || isDiscovering) return;

    library.addRecentSeed(selectedSeed, sentence);

    isDiscovering = true;
    discoveryResults = null;

    try {
      const result = await runDiscovery({
        seed: selectedSeed,
        sentence,
        preset,
        seenList: library.seenList,
        onDevice: inferenceStore.onDevice,
      });
      discoveryResults = result;

      if (result.matches.length > 0) {
        replaceState(buildShareUrl(), {});
      }

      if (result.matches.length > 0) {
        setTimeout(() => {
          resultsStackRef?.scrollIntoView();
        }, 100);
      }
    } finally {
      isDiscovering = false;
    }
  }

  function buildShareUrl(): string {
    if (!selectedSeed) return "/";
    const params = new URLSearchParams({ seed: String(selectedSeed.id) });
    if (sentence.trim()) params.set("sentence", sentence.trim());
    if (preset !== "all") params.set("preset", preset);
    params.set("run", "1");
    return `/?${params.toString()}`;
  }

  async function handleShare() {
    const url = `${window.location.origin}${buildShareUrl()}`;
    const title = selectedSeed
      ? `3 horror movies like ${selectedSeed.title} — kuro.`
      : "kuro. horror recommendations";
    try {
      if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
        await navigator.share({ title, text: sentence.trim() || title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      shareLabel = "[LINK COPIED ✓]";
    } catch {
      // Fallback for browsers without async clipboard permission
      const input = document.createElement("textarea");
      input.value = url;
      document.body.appendChild(input);
      input.select();
      const copied = document.execCommand("copy");
      input.remove();
      shareLabel = copied ? "[LINK COPIED ✓]" : "[COPY FAILED]";
    }
    setTimeout(() => (shareLabel = "[SHARE THESE 3 ↗]"), 2000);
  }

  function handleToggleWatchlist(movie: WatchlistCandidate) {
    library.toggleWatchlist(movie);
  }

  function handleToggleSeen(movie: SeenCandidate) {
    const addedToSeen = library.toggleSeen(movie);
    if (addedToSeen && discoveryResults) {
      discoveryResults = {
        ...discoveryResults,
        matches: discoveryResults.matches.filter(
          (m) =>
            m.id !== movie.id &&
            normalizeTitle(m.title) !== normalizeTitle(movie.title),
        ),
      };
    }
  }

  function handleLoadRecentSeed(recent: RecentSeedItem) {
    selectSeedMovie(recent.id, recent);
    if (recent.sentence) {
      sentence = recent.sentence;
      setTimeout(() => {
        sentenceCanvasRef?.adjustHeight();
      }, 20);
    }
  }
</script>

<div class="w-full min-h-screen bg-[#0A0A0B] text-[#F2EFE9]">
  <!-- 3-Column Responsive Grid -->
  <div class="lg:grid lg:grid-cols-[1fr_430px_1fr] min-h-screen">
    <!-- 1. LEFT COLUMN: Oversized Branding & Dynamic Poster Stage -->
    <LeftColumn
      {selectedSeed}
      onSelectSeed={selectSeedMovie}
      onToggleWatchlist={handleToggleWatchlist}
      onMarkSeen={handleToggleSeen}
      isInWatchlist={isSeedInWatchlist}
      isSeen={isSeedSeen}
    />

    <!-- 2. CENTER COLUMN: Core 430px Interactive Strip -->
    <main
      class="w-full max-w-[430px] mx-auto min-h-screen border-x border-[#262629] flex flex-col bg-[#0A0A0B]"
    >
      <TopBar
        {currentUser}
        onOpenAuth={() => (isAuthModalOpen = true)}
        onLogout={handleLogout}
      />

      <!-- Block 01 / SEED FILM -->
      <SeedFilmSection
        {selectedSeed}
        onSelectSeed={selectSeedMovie}
        onClearSeed={() => (selectedSeed = null)}
        onToggleWatchlist={handleToggleWatchlist}
        onMarkSeen={handleToggleSeen}
        isInWatchlist={isSeedInWatchlist}
        isSeen={isSeedSeen}
      />

      <!-- Block 02 / THE SENTENCE CANVAS -->
      <SentenceCanvas
        bind:this={sentenceCanvasRef}
        {sentence}
        onSentenceChange={(val) => (sentence = val)}
      />

      <!-- Block 03 / POOL & TRIGGER -->
      <PresetTrigger
        {preset}
        onPresetChange={(p) => (preset = p)}
        canDiscover={!!selectedSeed}
        {isDiscovering}
        onDiscover={handleDiscover}
      />

      {#if discoveryResults && discoveryResults.matches.length > 0 && !isDiscovering}
        <div class="border-b border-[#262629] px-4 py-2.5 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-[#8A8882]">
          <span>04 / THREE NIGHTMARES</span>
          <button type="button" onclick={handleShare} class="text-[#F2EFE9] hover:text-accent transition-colors">
            {shareLabel}
          </button>
        </div>
      {/if}

      <!-- Block 04 / RESULTS STACK -->
      <ResultsStack
        bind:this={resultsStackRef}
        {discoveryResults}
        watchlist={library.watchlist}
        seenList={library.seenList}
        onToggleWatchlist={handleToggleWatchlist}
        onUseAsSeed={(movie) => {
          selectSeedMovie(movie.id, movie);
          discoveryResults = null;
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        onMarkSeen={handleToggleSeen}
      />

      <!-- Mobile Theme Accent Strip & Colophon -->
      <footer class="lg:hidden mt-auto border-t border-[#262629] py-3 px-4 flex items-center justify-between bg-[#0A0A0B]">
        <div class="flex items-center gap-3 text-[#8A8882] font-mono text-[10px] uppercase tracking-wider">
          <div class="flex items-center gap-1.5">
            <span class="w-2 h-2 inline-block shrink-0" style="background-color: var(--accent);"></span>
            <span>ACCENT</span>
          </div>
          <span class="text-[#262629]">|</span>
          <a href="/movies-like" class="hover:text-accent transition-colors">[MOVIES LIKE…]</a>
          <a
            href="https://github.com/sidchigo/kuro"
            target="_blank"
            rel="noopener noreferrer"
            class="hover:text-accent transition-colors"
          >
            [GITHUB ↗]
          </a>
        </div>
        <AccentSwitcher showLabel={false} />
      </footer>
      <div class="lg:hidden border-t border-[#262629] py-3 px-4 bg-[#0A0A0B]">
        <InferenceSwitcher />
      </div>
    </main>

    <!-- 3. RIGHT COLUMN: Watchlist, Recent Seeds & Watched Archive -->
    <RightColumn
      {currentUser}
      onOpenAuth={() => (isAuthModalOpen = true)}
      sortedWatchlist={library.sortedWatchlist}
      recentSeeds={library.recentSeeds}
      seenList={library.seenList}
      onSelectWatchlistSeed={(item) => selectSeedMovie(item.id, item)}
      onWatchlistMarkSeen={handleToggleSeen}
      onRemoveWatchlist={(id) => library.removeFromWatchlist(id)}
      onLoadRecentSeed={handleLoadRecentSeed}
      onRateSeenMovie={(id, rating) => library.rateSeen(id, rating)}
      onUndoSeen={(id) => library.undoSeen(id)}
      onClearSeen={() => library.clearSeen()}
    />
  </div>

  <!-- Auth Modal (Google 1-Click & Local Credentials Access) -->
  <AuthModal
    isOpen={isAuthModalOpen}
    onClose={() => (isAuthModalOpen = false)}
    {authError}
    onAuthSuccess={handleAuthSuccess}
  />
</div>
