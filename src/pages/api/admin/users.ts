import type { APIRoute } from 'astro';
import { z } from 'zod';
import { jsonResponse } from '../../../lib/helpers';
import { isSuperAdmin } from '../../../lib/permissions';
import { AdminService } from '../../../services/AdminService';
import { AuthService } from '../../../services/AuthService';

const statusSchema = z.object({
  action: z.literal('status'),
  userId: z.string().min(3),
  status: z.enum(['approved', 'pending', 'rejected', 'suspended', 'deactivated']),
});

const verifySchema = z.object({
  action: z.literal('verify'),
  userId: z.string().min(3),
  field: z.enum(['phone', 'photo', 'identity', 'education']),
  value: z.boolean(),
});

const deleteSchema = z.object({
  action: z.literal('delete'),
  userId: z.string().min(3),
});

const createAdminSchema = z.object({
  action: z.literal('create_admin'),
  name: z.string().trim().min(2),
  email: z.string().trim().email(),
  phone: z.string().trim().min(8),
  password: z.string().min(6),
  role: z.enum(['admin', 'super_admin']),
});

export const POST: APIRoute = async ({ request, locals }) => {
  try {
    const body = await request.json();

    if (body.action === 'status') {
      const parsed = statusSchema.parse(body);
      await AdminService.updateUserStatus(parsed.userId, parsed.status);
      return jsonResponse({ ok: true, message: `User status updated to ${parsed.status}.` });
    }

    if (body.action === 'verify') {
      const parsed = verifySchema.parse(body);
      await AdminService.toggleUserVerification(parsed.userId, parsed.field, parsed.value);
      return jsonResponse({ ok: true, message: 'Verification badge updated.' });
    }

    if (body.action === 'delete') {
      const parsed = deleteSchema.parse(body);
      if (parsed.userId === locals.user?.id) {
        return jsonResponse({ error: 'You cannot delete your own admin account.' }, 400);
      }
      await AdminService.deleteUser(parsed.userId);
      return jsonResponse({ ok: true, message: 'User account removed.' });
    }

    if (body.action === 'create_admin') {
      if (!isSuperAdmin(locals.user)) {
        return jsonResponse({ error: 'Only Super Admin can create new administrator accounts.' }, 403);
      }
      const parsed = createAdminSchema.parse(body);
      const admin = await AuthService.createAdminAccount(parsed);
      return jsonResponse({ admin, message: `${parsed.role} account created.` }, 201);
    }

    return jsonResponse({ error: 'Unsupported action.' }, 400);
  } catch (err: unknown) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'Admin action failed.' }, 400);
  }
};
