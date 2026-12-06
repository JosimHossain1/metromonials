import type { APIRoute } from 'astro';
import { interestSendSchema } from '../../../lib/validation';
import { jsonResponse } from '../../../lib/helpers';
import { InterestService } from '../../../services/InterestService';

export const POST: APIRoute = async ({ request, locals }) => {
  if (!locals.user) return jsonResponse({ error: 'Unauthorized' }, 401);
  try {
    const body = await request.json();
    const parsed = interestSendSchema.safeParse(body);
    if (!parsed.success) {
      return jsonResponse({ error: parsed.error.issues[0]?.message || 'Invalid interest request.' }, 400);
    }
    const interest = await InterestService.sendInterest(
      locals.user,
      parsed.data.receiverId,
      parsed.data.message,
    );
    return jsonResponse({ interest, message: 'Interest sent successfully!' }, 201);
  } catch (err: unknown) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'Failed to send interest.' }, 400);
  }
};
