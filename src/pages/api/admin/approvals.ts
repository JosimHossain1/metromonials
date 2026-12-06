import type { APIRoute } from 'astro';
import { z } from 'zod';
import { jsonResponse } from '../../../lib/helpers';
import { ProfileService } from '../../../services/ProfileService';

const schema = z.object({
  profileId: z.string().min(3),
  status: z.enum(['approved', 'rejected', 'pending']).optional(),
  rejectionReason: z.string().trim().max(400).optional(),
  isFeatured: z.boolean().optional(),
});

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = await request.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) return jsonResponse({ error: 'Invalid approval payload.' }, 400);

    const existing = await ProfileService.getById(parsed.data.profileId);
    if (!existing) return jsonResponse({ error: 'Profile not found.' }, 404);

    const updated = await ProfileService.setApprovalStatus(
      parsed.data.profileId,
      parsed.data.status ?? existing.approvalStatus,
      parsed.data.rejectionReason,
      parsed.data.isFeatured,
    );
    return jsonResponse({ profile: updated, message: 'Profile moderation updated.' });
  } catch (err: unknown) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'Moderation failed.' }, 400);
  }
};
