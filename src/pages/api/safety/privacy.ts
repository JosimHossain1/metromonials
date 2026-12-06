import type { APIRoute } from 'astro';
import { privacySchema } from '../../../lib/validation';
import { jsonResponse } from '../../../lib/helpers';
import { SafetyService } from '../../../services/SafetyService';

export const POST: APIRoute = async ({ request, locals }) => {
  if (!locals.user) return jsonResponse({ error: 'Unauthorized' }, 401);
  try {
    const body = await request.json();
    const parsed = privacySchema.safeParse(body);
    if (!parsed.success) return jsonResponse({ error: 'Invalid privacy settings.' }, 400);

    const privacy = await SafetyService.updatePrivacy(locals.user.id, parsed.data);
    return jsonResponse({ privacy, message: 'Privacy preferences updated.' });
  } catch (err: unknown) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'Update failed.' }, 400);
  }
};
