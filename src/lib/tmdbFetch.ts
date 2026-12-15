import https from 'node:https';

/**
 * Reused TLS connections: a fresh handshake per request was adding seconds to each search.
 * Resets are still retried below.
 */
const keepAliveAgent = new https.Agent({ keepAlive: true, keepAliveMsecs: 15000, maxSockets: 16 });

/** TMDB responses change slowly: cache them for 6 hours (bounded), and share in-flight requests. */
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const CACHE_MAX_ENTRIES = 3000;
const responseCache = new Map<string, { expires: number; data: unknown }>();
const inFlight = new Map<string, Promise<unknown>>();

function cacheKey(url: string): string {
  // Keep the API key out of the cache key.
  return url.replace(/([?&])api_key=[^&]*&?/, '$1');
}

export async function tmdbFetch<T = any>(
  url: string,
  headers: Record<string, string> = {},
  retries = 4
): Promise<T> {
  const key = cacheKey(url);
  const hit = responseCache.get(key);
  if (hit && hit.expires > Date.now()) {
    // refresh LRU position
    responseCache.delete(key);
    responseCache.set(key, hit);
    return hit.data as T;
  }
  const pending = inFlight.get(key);
  if (pending) return pending as Promise<T>;

  const request = fetchWithRetry<T>(url, headers, retries)
    .then((data) => {
      responseCache.set(key, { expires: Date.now() + CACHE_TTL_MS, data });
      if (responseCache.size > CACHE_MAX_ENTRIES) {
        const oldest = responseCache.keys().next().value;
        if (oldest !== undefined) responseCache.delete(oldest);
      }
      return data;
    })
    .finally(() => inFlight.delete(key));
  inFlight.set(key, request);
  return request;
}

/**
 * Resilient HTTP/1.1 client for TMDB APIs with auto-retry.
 * Prevents CloudFront HTTP/2 / TLS resets on cloud environments (e.g. OCI).
 */
async function fetchWithRetry<T>(
  url: string,
  headers: Record<string, string>,
  retries: number
): Promise<T> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await new Promise<T>((resolve, reject) => {
        const req = https.get(
          url,
          {
            agent: keepAliveAgent,
            headers: {
              Accept: 'application/json',
              'User-Agent':
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
              ...headers,
            },
          },
          (res) => {
            let data = '';
            res.on('data', (chunk) => {
              data += chunk;
            });
            res.on('end', () => {
              if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
                try {
                  resolve(JSON.parse(data) as T);
                } catch (e) {
                  reject(new Error(`Failed to parse TMDB JSON from ${url}: ${e}`));
                }
              } else {
                reject(new Error(`TMDB HTTP ${res.statusCode} for ${url}: ${data}`));
              }
            });
          }
        );

        req.on('error', (err) => {
          reject(err);
        });

        req.setTimeout(8000, () => {
          req.destroy(new Error(`TMDB request timed out after 8000ms: ${url}`));
        });
      });
    } catch (err: any) {
      const isNetworkError =
        err?.code === 'ECONNRESET' ||
        err?.code === 'ETIMEDOUT' ||
        err?.code === 'EAI_AGAIN' ||
        err?.message?.includes('timed out');
      if (attempt < retries && isNetworkError) {
        await new Promise((r) => setTimeout(r, 200 * (attempt + 1)));
        continue;
      }
      throw err;
    }
  }
  throw new Error(`Failed to fetch ${url} after ${retries} retries`);
}
