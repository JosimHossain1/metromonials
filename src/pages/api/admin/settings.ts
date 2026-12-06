import type { APIRoute } from 'astro';
import { jsonResponse } from '../../../lib/helpers';
import { AdminService } from '../../../services/AdminService';

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = await request.json();
    const updated = await AdminService.updateSettings(body);
    return jsonResponse({ settings: updated, message: 'Site content & settings saved.' });
  } catch (err: unknown) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'Failed to save settings.' }, 400);
  }
};
