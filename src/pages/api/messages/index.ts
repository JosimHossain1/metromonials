import type { APIRoute } from 'astro';
import { z } from 'zod';
import { jsonResponse } from '../../../lib/helpers';
import { InterestService } from '../../../services/InterestService';

const schema = z.object({
  connectionId: z.string().min(3),
  body: z.string().trim().min(1, 'Message cannot be empty').max(1000),
});

export const POST: APIRoute = async ({ request, locals }) => {
  if (!locals.user) return jsonResponse({ error: 'Unauthorized' }, 401);
  try {
    const raw = await request.json();
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      return jsonResponse({ error: parsed.error.issues[0]?.message || 'Invalid message.' }, 400);
    }
    const msg = await InterestService.sendConnectionMessage(
      locals.user,
      parsed.data.connectionId,
      parsed.data.body,
    );
    return jsonResponse({ messageRecord: msg }, 201);
  } catch (err: unknown) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'Failed to send message.' }, 400);
  }
};
