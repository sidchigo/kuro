import type { Handle, ServerInit } from '@sveltejs/kit';
import { building } from '$app/environment';
import { getFeatureExtractionPipeline, getServerVibeAnchors } from '$lib/embeddings';

/**
 * Server is the default ranking engine, so load EmbeddingGemma and the vibe anchors
 * at boot instead of on the first visitor's request. Fire-and-forget: startup is not blocked.
 */
export const init: ServerInit = () => {
  if (building) return;
  const started = Date.now();
  getFeatureExtractionPipeline()
    .then(() => getServerVibeAnchors())
    .then(() => console.log(`[kuro] Embedding model warm in ${Date.now() - started}ms`))
    .catch((err) => console.warn('[kuro] Embedding warmup failed; will retry on first request:', err));
};

export const handle: Handle = async ({ event, resolve }) => {
  if (event.url.pathname === '/login') {
    return new Response(null, {
      status: 302,
      headers: {
        Location: '/',
        'Clear-Site-Data': '"cache", "storage"',
        'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
      },
    });
  }

  const response = await resolve(event);

  // Enforce zero caching on all HTML documents and SvelteKit route data payloads
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('text/html') || event.url.pathname.includes('__data.json')) {
    response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
    response.headers.set('Pragma', 'no-cache');
    response.headers.set('Expires', '0');
    response.headers.delete('ETag');
  }

  return response;
};
