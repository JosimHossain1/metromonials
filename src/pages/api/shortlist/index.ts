import type { APIRoute } from 'astro';
import { shortlistSchema } from '../../../lib/validation';
import { jsonResponse } from '../../../lib/helpers';
import { InterestService } from '../../../services/InterestService';

export const POST: APIRoute = async ({ request, locals }) => {
  if (!locals.user) return jsonResponse({ error: 'Unauthorized' }, 401);
  try {
    const body = await request.json();
    const parsed = shortlistSchema.safeParse(body);
    if (!parsed.success) {
      return jsonResponse({ error: parsed.error.issues[0]?.message || 'Invalid request.' }, 400);
    }
    const res = await InterestService.toggleShortlist(
      locals.user,
      parsed.data.targetProfileId,
      parsed.data.note,
    );
    return jsonResponse({
      ...res,
      message: res.shortlisted ? 'Saved to your shortlist.' : 'Removed from shortlist.',
    });
  } catch (err: unknown) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'Shortlist action failed.' }, 400);
  }
};
