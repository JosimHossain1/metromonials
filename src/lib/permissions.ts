import type { UserPublic, Profile } from '../types/models';

export function isAdmin(user: UserPublic | null | undefined): boolean {
  return !!user && (user.role === 'admin' || user.role === 'super_admin');
}

export function isSuperAdmin(user: UserPublic | null | undefined): boolean {
  return !!user && user.role === 'super_admin';
}

export function isAccountUsable(user: UserPublic | null | undefined): boolean {
  if (!user) return false;
  return user.status !== 'suspended' && user.status !== 'deactivated';
}

export function canAccessOppositeGenderProfile(
  viewer: UserPublic,
  targetProfile: Profile,
  targetUser: UserPublic | undefined,
  blockedIds: Set<string>,
): { allowed: boolean; reason?: string } {
  if (isAdmin(viewer)) {
    return { allowed: true };
  }

  if (!isAccountUsable(viewer)) {
    return { allowed: false, reason: 'Your account is currently suspended or deactivated.' };
  }

  if (targetProfile.userId === viewer.id) {
    return { allowed: true };
  }

  if (targetProfile.approvalStatus !== 'approved') {
    return { allowed: false, reason: 'This profile is not publicly available yet.' };
  }

  if (targetProfile.visibility === 'hidden' || targetUser?.privacy?.hideProfile) {
    return { allowed: false, reason: 'This member has temporarily hidden their profile.' };
  }

  if (!targetUser || targetUser.status === 'suspended' || targetUser.status === 'deactivated') {
    return { allowed: false, reason: 'This profile is unavailable.' };
  }

  if (targetProfile.gender === viewer.gender) {
    return { allowed: false, reason: 'Gender visibility policy restricts access to this profile.' };
  }

  if (blockedIds.has(targetProfile.userId)) {
    return { allowed: false, reason: 'This profile is unavailable.' };
  }

  return { allowed: true };
}
