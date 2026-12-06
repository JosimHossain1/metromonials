import type { APIRoute } from 'astro';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { jsonResponse } from '../../../lib/helpers';
import { ProfileService } from '../../../services/ProfileService';

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_SIZE = 3 * 1024 * 1024; // 3MB

export const POST: APIRoute = async ({ request, locals }) => {
  if (!locals.user) return jsonResponse({ error: 'Unauthorized' }, 401);
  try {
    const formData = await request.formData();
    const file = formData.get('photo');
    const setAsMain = formData.get('setAsMain') === 'true';

    if (!(file instanceof File)) {
      return jsonResponse({ error: 'Please select an image file to upload.' }, 400);
    }
    if (!ALLOWED_TYPES.has(file.type)) {
      return jsonResponse({ error: 'Only JPG, PNG, and WebP images are allowed.' }, 400);
    }
    if (file.size > MAX_SIZE) {
      return jsonResponse({ error: 'Photo size must be 3MB or less.' }, 400);
    }

    const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
    const filename = `${locals.user.id.toLowerCase()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
    const uploadDir = path.resolve(process.cwd(), 'public/uploads/profiles');
    await fs.mkdir(uploadDir, { recursive: true });

    const buffer = Buffer.from(await file.arrayBuffer());
    await fs.writeFile(path.join(uploadDir, filename), buffer);

    const publicUrl = `/uploads/profiles/${filename}`;
    const current = await ProfileService.getByUserId(locals.user.id);
    if (current) {
      const nextPhotos = Array.from(new Set([...(current.photos || []), publicUrl]));
      await ProfileService.updateProfile(locals.user.id, {
        photos: nextPhotos,
        mainPhoto: setAsMain || !current.mainPhoto ? publicUrl : current.mainPhoto,
      });
    }

    return jsonResponse({ url: publicUrl, message: 'Photo uploaded successfully.' }, 201);
  } catch (err: unknown) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'Upload failed.' }, 500);
  }
};
