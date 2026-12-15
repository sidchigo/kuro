import type { RequestHandler } from './$types';
import { z } from 'zod';
import { requireAdmin } from '$lib/auth';
import {
  getGenerationStatus,
  getSeoCounts,
  seedSeoFilms,
  startBatchGeneration,
} from '$lib/server/seoPages';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });

export const GET: RequestHandler = async ({ request, cookies }) => {
  const adminCheck = await requireAdmin(request, cookies);
  if ('errorResponse' in adminCheck) return adminCheck.errorResponse;
  return json({ counts: await getSeoCounts(), generation: getGenerationStatus() });
};

const ActionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('seed'), pages: z.number().int().min(1).max(100).default(25) }),
  z.object({ action: z.literal('generate'), limit: z.number().int().min(1).max(1000).default(50) }),
]);

export const POST: RequestHandler = async ({ request, cookies }) => {
  const adminCheck = await requireAdmin(request, cookies);
  if ('errorResponse' in adminCheck) return adminCheck.errorResponse;

  const parsed = ActionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: 'Invalid action.' }, 400);

  try {
    if (parsed.data.action === 'seed') {
      const result = await seedSeoFilms(parsed.data.pages);
      return json({ ...result, counts: await getSeoCounts(), generation: getGenerationStatus() });
    }
    const generation = await startBatchGeneration(parsed.data.limit);
    return json({ counts: await getSeoCounts(), generation });
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : 'SEO action failed.' }, 500);
  }
};
