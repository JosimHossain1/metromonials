import type { APIRoute } from 'astro';
import { planMutationSchema } from '../../../lib/validation';
import { jsonResponse } from '../../../lib/helpers';
import { SubscriptionService } from '../../../services/SubscriptionService';

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = await request.json();
    const parsed = planMutationSchema.safeParse(body);
    if (!parsed.success) {
      return jsonResponse({ error: parsed.error.issues[0]?.message || 'Invalid plan data.' }, 400);
    }
    const plan = await SubscriptionService.savePlan(parsed.data);
    return jsonResponse({ plan, message: `Plan "${plan.name}" saved successfully.` });
  } catch (err: unknown) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'Failed to save plan.' }, 400);
  }
};
