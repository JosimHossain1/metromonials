import type { APIRoute } from 'astro';
import { z } from 'zod';
import { jsonResponse } from '../../../lib/helpers';
import { SafetyService } from '../../../services/SafetyService';

const schema = z.object({
  targetUserId: z.string().min(3),
  action: z.enum(['block', 'unblock']),
});

export const POST: APIRoute = async ({ request, locals }) => {
  if (!locals.user) return jsonResponse({ error: 'Unauthorized' }, 401);
  try {
    const body = await request.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) return jsonResponse({ error: 'Invalid request.' }, 400);

    if (parsed.data.action === 'block') {
      await SafetyService.blockUser(locals.user.id, parsed.data.targetUserId);
      return jsonResponse({ ok: true, message: 'User has been blocked.' });
    }
    await SafetyService.unblockUser(locals.user.id, parsed.data.targetUserId);
    return jsonResponse({ ok: true, message: 'User has been unblocked.' });
  } catch (err: unknown) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'Action failed.' }, 400);
  }
};
