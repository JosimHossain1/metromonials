import type { APIRoute } from 'astro';
import { jsonResponse } from '../../../lib/helpers';
import { NotificationService } from '../../../services/NotificationService';

export const POST: APIRoute = async ({ request, locals }) => {
  if (!locals.user) return jsonResponse({ error: 'Unauthorized' }, 401);
  const body = await request.json().catch(() => ({}));
  if (body.all) {
    await NotificationService.markAllRead(locals.user.id);
  } else if (body.id) {
    await NotificationService.markRead(locals.user.id, String(body.id));
  }
  return jsonResponse({ ok: true });
};
