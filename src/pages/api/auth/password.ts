import type { APIRoute } from 'astro';
import { z } from 'zod';
import { AuthService } from '../../../services/AuthService';
import { jsonResponse } from '../../../lib/helpers';

const schema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(6, 'New password must be at least 6 characters'),
});

export const POST: APIRoute = async ({ request, locals }) => {
  if (!locals.user) return jsonResponse({ error: 'Unauthorized' }, 401);
  try {
    const body = await request.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return jsonResponse({ error: parsed.error.issues[0]?.message || 'Invalid password input.' }, 400);
    }
    await AuthService.changePassword(locals.user.id, parsed.data.currentPassword, parsed.data.newPassword);
    return jsonResponse({ ok: true, message: 'Password updated successfully.' });
  } catch (err: unknown) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'Failed to update password.' }, 400);
  }
};
