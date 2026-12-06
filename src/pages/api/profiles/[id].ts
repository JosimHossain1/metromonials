import type { APIRoute } from 'astro';
import { jsonResponse } from '../../../lib/helpers';
import { ProfileService } from '../../../services/ProfileService';

export const GET: APIRoute = async ({ params, locals }) => {
  if (!locals.user) return jsonResponse({ error: 'Unauthorized' }, 401);
  if (!params.id) return jsonResponse({ error: 'Profile ID required' }, 400);

  const result = await ProfileService.getFullProfileForViewer(locals.user, params.id);
  if ('error' in result) {
    return jsonResponse({ error: result.error }, result.status);
  }
  return jsonResponse(result);
};
