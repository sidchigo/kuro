<script lang="ts">
  import type { PageData } from "./$types";
  import KuroApp from "../components/KuroApp.svelte";
  import Seo from "../components/Seo.svelte";
  import { SITE_URL } from "$lib/seo/site";

  let { data }: { data: PageData } = $props();

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        url: `${SITE_URL}/`,
        name: "kuro.",
        description: "Personalized horror movie recommendations from one film and one sentence.",
        publisher: { "@type": "Person", name: "Siddhesh Naik", url: "https://siddheshnaik.dev" },
      },
      {
        "@type": "WebApplication",
        "@id": `${SITE_URL}/#webapp`,
        name: "kuro.",
        url: `${SITE_URL}/`,
        applicationCategory: "EntertainmentApplication",
        operatingSystem: "All",
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        description:
          "Pick a horror movie you've seen, describe in one sentence what stayed with you, and get three horror movie recommendations matched to that feeling.",
        featureList: [
          "Horror movie recommendations based on a film and a sentence",
          "Cult gems and foreign horror filters",
          "Watchlist ranked by your taste",
        ],
      },
    ],
  };
</script>

<Seo
  title="kuro. — Horror Movie Recommendations Based on What Scared You"
  description="Pick a horror movie you've seen, say in one sentence what stayed with you, and get three horror movies matched to that exact feeling — from cult gems to foreign horror."
  path="/"
  {jsonLd}
/>

<KuroApp
  initialUser={data.user}
  initialWatchlist={data.watchlist}
  initialSeenList={data.seenList}
  initialRecentSeeds={data.recentSeeds}
  authError={data.authError}
  initialSeedId={data.initialSeedId}
  initialSentence={data.initialSentence}
  initialPreset={data.initialPreset}
  autoRun={data.autoRun}
/>
