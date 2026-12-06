import type { APIRoute } from 'astro';
import { z } from 'zod';
import { jsonResponse } from '../../../lib/helpers';
import { SubscriptionService } from '../../../services/SubscriptionService';

const schema = z.object({
  userId: z.string().min(3),
  planId: z.string().min(3),
  durationDays: z.coerce.number().min(1).max(365).default(30),
});

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = await request.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) return jsonResponse({ error: 'Invalid subscription grant payload.' }, 400);
    const sub = await SubscriptionService.adminActivateOrExtend(
      parsed.data.userId,
      parsed.data.planId,
      parsed.data.durationDays,
    );
    return jsonResponse({ subscription: sub, message: 'Subscription activated for member.' });
  } catch (err: unknown) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'Activation failed.' }, 400);
  }
};
