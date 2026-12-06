import type { APIRoute } from 'astro';
import { z } from 'zod';
import { jsonResponse } from '../../../lib/helpers';
import { InterestService } from '../../../services/InterestService';

const schema = z.object({
  targetProfileId: z.string().min(3),
});

export const POST: APIRoute = async ({ request, locals }) => {
  if (!locals.user) return jsonResponse({ error: 'Unauthorized' }, 401);
  try {
    const body = await request.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) return jsonResponse({ error: 'Profile ID is required.' }, 400);

    const contact = await InterestService.unlockContact(locals.user, parsed.data.targetProfileId);
    return jsonResponse({ contact, message: 'Contact information unlocked!' });
  } catch (err: unknown) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'Unable to unlock contact.' }, 400);
  }
};
