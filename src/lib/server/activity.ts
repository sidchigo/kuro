/**
 * Tracks in-flight user searches so background work (SEO page generation)
 * can step aside instead of competing with visitors for CPU.
 */
let activeUserRequests = 0;

export async function trackUserRequest<T>(work: () => Promise<T>): Promise<T> {
  activeUserRequests++;
  try {
    return await work();
  } finally {
    activeUserRequests--;
  }
}

/** Resolves once no user search is running (checked every 250ms). */
export async function waitForIdle(): Promise<void> {
  while (activeUserRequests > 0) {
    await new Promise((r) => setTimeout(r, 250));
  }
}
