import type { APIRoute } from 'astro';
import { z } from 'zod';
import { jsonResponse } from '../../../lib/helpers';
import { SubscriptionService } from '../../../services/SubscriptionService';

const schema = z.object({ paymentId: z.string().min(3) });

export const POST: APIRoute = async ({ request, locals }) => {
  if (!locals.user) return jsonResponse({ error: 'Unauthorized' }, 401);
  try {
    const body = await request.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) return jsonResponse({ error: 'Payment ID is required.' }, 400);

    const res = await SubscriptionService.confirmPayment(parsed.data.paymentId, locals.user.id);
    return jsonResponse({
      ...res,
      message: 'Payment confirmed! Your subscription is now active.',
    });
  } catch (err: unknown) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'Payment confirmation failed.' }, 400);
  }
};
