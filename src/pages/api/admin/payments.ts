import type { APIRoute } from 'astro';
import { z } from 'zod';
import { jsonResponse } from '../../../lib/helpers';
import { SubscriptionService } from '../../../services/SubscriptionService';

const schema = z.object({ paymentId: z.string().min(3) });

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = await request.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) return jsonResponse({ error: 'Payment ID required.' }, 400);
    const res = await SubscriptionService.confirmPayment(parsed.data.paymentId);
    return jsonResponse({ ...res, message: 'Payment marked successful and subscription activated.' });
  } catch (err: unknown) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'Payment confirmation failed.' }, 400);
  }
};
