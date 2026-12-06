import type { APIRoute } from 'astro';
import { loginSchema } from '../../../lib/validation';
import { jsonResponse } from '../../../lib/helpers';
import { AuthService } from '../../../services/AuthService';
import { isAdmin } from '../../../lib/permissions';

export const POST: APIRoute = async ({ request, cookies }) => {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return jsonResponse({ error: parsed.error.issues[0]?.message || 'Invalid credentials.' }, 400);
    }

    const user = await AuthService.login(parsed.data.identifier, parsed.data.password);
    AuthService.setSessionCookie(cookies, user, parsed.data.rememberMe);

    const redirect = isAdmin(user) ? '/admin' : '/dashboard';
    return jsonResponse({ user, redirect }, 200);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Login failed.';
    return jsonResponse({ error: message }, 401);
  }
};
