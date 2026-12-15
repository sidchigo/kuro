<script lang="ts">
  import { absoluteUrl, DEFAULT_OG_IMAGE, SITE_NAME } from '$lib/seo/site';

  interface Props {
    title: string;
    description: string;
    /** Canonical path, e.g. "/movies-like/hereditary-2018" */
    path: string;
    image?: string;
    type?: 'website' | 'article';
    noindex?: boolean;
    jsonLd?: Record<string, unknown> | Record<string, unknown>[];
  }

  let { title, description, path, image = DEFAULT_OG_IMAGE, type = 'website', noindex = false, jsonLd }: Props = $props();

  let canonical = $derived(absoluteUrl(path));
  // Escape "<" so data can never close the script tag.
  let jsonLdTag = $derived(
    jsonLd
      ? `<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</` + 'script>'
      : ''
  );
</script>

<svelte:head>
  <title>{title}</title>
  <meta name="description" content={description} />
  {#if noindex}
    <meta name="robots" content="noindex, nofollow" />
  {:else}
    <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />
    <link rel="canonical" href={canonical} />
  {/if}

  <meta property="og:type" content={type} />
  <meta property="og:site_name" content={SITE_NAME} />
  <meta property="og:url" content={canonical} />
  <meta property="og:title" content={title} />
  <meta property="og:description" content={description} />
  <meta property="og:image" content={image} />

  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content={title} />
  <meta name="twitter:description" content={description} />
  <meta name="twitter:image" content={image} />
  <meta name="twitter:creator" content="@sidchigo" />

  {#if jsonLdTag}
    {@html jsonLdTag}
  {/if}
</svelte:head>
