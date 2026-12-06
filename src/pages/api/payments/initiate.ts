import type { APIRoute } from 'astro';
import { paymentInitiateSchema } from '../../../lib/validation';
import { jsonResponse } from '../../../lib/helpers';
import { SubscriptionService } from '../../../services/SubscriptionService';

export const POST: APIRoute = async ({ request, locals }) => {
  if (!locals.user) return jsonResponse({ error: 'Unauthorized' }, 401);
  try {
    const body = await request.json();
    const parsed = paymentInitiateSchema.safeParse(body);
    if (!parsed.success) {
      return jsonResponse({ error: parsed.error.issues[0]?.message || 'Invalid payment request.' }, 400);
    }
    const payment = await SubscriptionService.initiatePayment(
      locals.user.id,
      parsed.data.planId,
      parsed.data.method,
      parsed.data.phoneReference,
    );
    return jsonResponse({ payment }, 201);
  } catch (err: unknown) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'Payment initiation failed.' }, 400);
  }
};
