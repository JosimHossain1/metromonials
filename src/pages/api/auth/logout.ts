import type { APIRoute } from 'astro';
import { AuthService } from '../../../services/AuthService';
import { jsonResponse } from '../../../lib/helpers';

export const POST: APIRoute = async ({ cookies }) => {
  AuthService.clearSessionCookie(cookies);
  return jsonResponse({ ok: true, redirect: '/' });
};

export const GET: APIRoute = async ({ cookies, redirect }) => {
  AuthService.clearSessionCookie(cookies);
  return redirect('/');
};
