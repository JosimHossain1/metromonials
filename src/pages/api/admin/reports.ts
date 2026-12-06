import type { APIRoute } from 'astro';
import { z } from 'zod';
import { jsonResponse } from '../../../lib/helpers';
import { SafetyService } from '../../../services/SafetyService';

const schema = z.object({
  reportId: z.string().min(3),
  status: z.enum(['pending', 'reviewing', 'resolved', 'dismissed']),
  adminNote: z.string().trim().max(500).optional(),
  suspendUser: z.boolean().optional().default(false),
});

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = await request.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) return jsonResponse({ error: 'Invalid report resolution.' }, 400);
    const report = await SafetyService.updateReportStatus(
      parsed.data.reportId,
      parsed.data.status,
      parsed.data.adminNote,
      parsed.data.suspendUser,
    );
    return jsonResponse({ report, message: 'Report moderation updated.' });
  } catch (err: unknown) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'Failed to update report.' }, 400);
  }
};
