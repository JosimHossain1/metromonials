import type { APIRoute } from 'astro';
import { profileUpdateSchema } from '../../../lib/validation';
import { jsonResponse } from '../../../lib/helpers';
import { ProfileService } from '../../../services/ProfileService';

export const GET: APIRoute = async ({ locals }) => {
  if (!locals.user) return jsonResponse({ error: 'Unauthorized' }, 401);
  const profile = await ProfileService.getByUserId(locals.user.id);
  return jsonResponse({ profile });
};

export const PUT: APIRoute = async ({ request, locals }) => {
  if (!locals.user) return jsonResponse({ error: 'Unauthorized' }, 401);
  try {
    const body = await request.json();
    const parsed = profileUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return jsonResponse(
        { error: parsed.error.issues[0]?.message || 'Invalid profile data.' },
        400,
      );
    }
    const updated = await ProfileService.updateProfile(locals.user.id, parsed.data as never);
    return jsonResponse({ profile: updated, message: 'Profile saved successfully.' });
  } catch (err: unknown) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'Failed to save profile.' }, 400);
  }
};
