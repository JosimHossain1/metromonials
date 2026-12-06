import type { APIRoute } from 'astro';
import { reportSchema } from '../../../lib/validation';
import { jsonResponse } from '../../../lib/helpers';
import { ProfileService } from '../../../services/ProfileService';
import { SafetyService } from '../../../services/SafetyService';

export const POST: APIRoute = async ({ request, locals }) => {
  if (!locals.user) return jsonResponse({ error: 'Unauthorized' }, 401);
  try {
    const body = await request.json();
    const parsed = reportSchema.safeParse(body);
    if (!parsed.success) {
      return jsonResponse({ error: parsed.error.issues[0]?.message || 'Invalid report details.' }, 400);
    }
    const profile = await ProfileService.getById(parsed.data.reportedProfileId);
    if (!profile) return jsonResponse({ error: 'Reported profile not found.' }, 404);

    const report = await SafetyService.createReport({
      reporterId: locals.user.id,
      reportedUserId: profile.userId,
      reportedProfileId: profile.id,
      reason: parsed.data.reason,
      details: parsed.data.details,
    });
    return jsonResponse({ report, message: 'Report submitted. Our moderation team will investigate.' }, 201);
  } catch (err: unknown) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'Failed to submit report.' }, 400);
  }
};
