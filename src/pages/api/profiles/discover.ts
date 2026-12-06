import type { APIRoute } from 'astro';
import { jsonResponse } from '../../../lib/helpers';
import { ProfileService } from '../../../services/ProfileService';

export const GET: APIRoute = async ({ url, locals }) => {
  if (!locals.user) return jsonResponse({ error: 'Please login to discover profiles.' }, 401);

  const p = url.searchParams;
  const profiles = await ProfileService.discoverProfiles(locals.user, {
    q: p.get('q') || undefined,
    minAge: p.get('minAge') ? Number(p.get('minAge')) : undefined,
    maxAge: p.get('maxAge') ? Number(p.get('maxAge')) : undefined,
    minHeightCm: p.get('minHeightCm') ? Number(p.get('minHeightCm')) : undefined,
    maxHeightCm: p.get('maxHeightCm') ? Number(p.get('maxHeightCm')) : undefined,
    maritalStatus: p.get('maritalStatus') || undefined,
    district: p.get('district') || undefined,
    division: p.get('division') || undefined,
    religion: p.get('religion') || undefined,
    education: p.get('education') || undefined,
    occupation: p.get('occupation') || undefined,
    incomeRange: p.get('incomeRange') || undefined,
    familyType: p.get('familyType') || undefined,
    financialStatus: p.get('financialStatus') || undefined,
    verifiedOnly: p.get('verifiedOnly') === 'true',
    withPhotosOnly: p.get('withPhotosOnly') === 'true',
    featuredOnly: p.get('featuredOnly') === 'true',
    recentlyJoined: p.get('recentlyJoined') === 'true',
    sort: (p.get('sort') as 'match' | 'recent' | 'age_asc' | 'age_desc') || 'match',
  });

  return jsonResponse({ profiles, total: profiles.length });
};
