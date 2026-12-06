import type { APIRoute } from 'astro';
import { registerSchema } from '../../../lib/validation';
import { jsonResponse } from '../../../lib/helpers';
import { AuthService } from '../../../services/AuthService';

export const POST: APIRoute = async ({ request, cookies }) => {
  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return jsonResponse(
        { error: parsed.error.issues[0]?.message || 'Invalid registration details.' },
        400,
      );
    }

    const { user, profile } = await AuthService.register(parsed.data);
    AuthService.setSessionCookie(cookies, user, true);

    return jsonResponse({ user, profile, redirect: '/dashboard/edit-profile' }, 201);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Registration failed.';
    return jsonResponse({ error: message }, 400);
  }
};
