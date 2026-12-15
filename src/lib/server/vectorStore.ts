import { client, ensureDbInitialized } from '$lib/db';
import { vectorCache, CACHE_VERSION_TAG } from '$lib/vectorCache';

/**
 * Server-side movie embedding store: in-memory LRU first, then SQLite.
 * Embeddings survive restarts and deploys, so a film is embedded once and reused
 * by every later search and every generated page.
 */

let tableReady: Promise<void> | null = null;

function ensureTable(): Promise<void> {
  if (!tableReady) {
    tableReady = (async () => {
      await ensureDbInitialized();
      await client.execute(`
        CREATE TABLE IF NOT EXISTS movie_vectors (
          tmdb_id INTEGER NOT NULL,
          version TEXT NOT NULL,
          vector BLOB NOT NULL,
          created_at INTEGER NOT NULL,
          PRIMARY KEY (tmdb_id, version)
        )
      `);
    })().catch((err) => {
      tableReady = null;
      throw err;
    });
  }
  return tableReady;
}

function toBlob(vec: Float32Array): Uint8Array {
  return new Uint8Array(vec.buffer.slice(vec.byteOffset, vec.byteOffset + vec.byteLength));
}

function fromBlob(value: unknown): Float32Array | null {
  if (value instanceof ArrayBuffer) return new Float32Array(value.slice(0));
  if (ArrayBuffer.isView(value)) {
    const bytes = new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
    return new Float32Array(bytes.slice().buffer);
  }
  return null;
}

export async function getVectors(ids: number[]): Promise<Map<number, Float32Array>> {
  const found = await vectorCache.getMany(ids);
  const missing = ids.filter((id) => !found.has(id));
  if (missing.length === 0) return found;

  try {
    await ensureTable();
    const placeholders = missing.map(() => '?').join(',');
    const res = await client.execute({
      sql: `SELECT tmdb_id, vector FROM movie_vectors WHERE version = ? AND tmdb_id IN (${placeholders})`,
      args: [CACHE_VERSION_TAG, ...missing],
    });
    const warm: Array<{ tmdbId: number; vector: Float32Array }> = [];
    for (const row of res.rows) {
      const vec = fromBlob(row.vector);
      if (vec) {
        const tmdbId = Number(row.tmdb_id);
        found.set(tmdbId, vec);
        warm.push({ tmdbId, vector: vec });
      }
    }
    if (warm.length) await vectorCache.setMany(warm);
  } catch (err) {
    console.warn('[vectorStore] SQLite read failed; continuing with memory cache only:', err);
  }
  return found;
}

export async function setVectors(entries: Array<{ tmdbId: number; vector: Float32Array }>): Promise<void> {
  if (entries.length === 0) return;
  await vectorCache.setMany(entries);
  try {
    await ensureTable();
    const now = Date.now();
    await client.batch(
      entries.map((e) => ({
        sql: 'INSERT OR REPLACE INTO movie_vectors (tmdb_id, version, vector, created_at) VALUES (?, ?, ?, ?)',
        args: [e.tmdbId, CACHE_VERSION_TAG, toBlob(e.vector), now],
      })),
      'write'
    );
  } catch (err) {
    console.warn('[vectorStore] SQLite write failed; vectors kept in memory only:', err);
  }
}
