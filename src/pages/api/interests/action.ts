import type { APIRoute } from 'astro';
import { interestActionSchema } from '../../../lib/validation';
import { jsonResponse } from '../../../lib/helpers';
import { InterestService } from '../../../services/InterestService';

export const POST: APIRoute = async ({ request, locals }) => {
  if (!locals.user) return jsonResponse({ error: 'Unauthorized' }, 401);
  try {
    const body = await request.json();
    const parsed = interestActionSchema.safeParse(body);
    if (!parsed.success) {
      return jsonResponse({ error: parsed.error.issues[0]?.message || 'Invalid action.' }, 400);
    }
    const res = await InterestService.actOnInterest(
      locals.user,
      parsed.data.interestId,
      parsed.data.action,
    );
    return jsonResponse({ ...res, message: `Interest ${parsed.data.action}ed successfully.` });
  } catch (err: unknown) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'Action failed.' }, 400);
  }
};
