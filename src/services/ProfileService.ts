import { readJSON, updateJSON } from '../lib/json-storage';
import { calculateAge, cmToHeightLabel, generateId } from '../lib/helpers';
import { canAccessOppositeGenderProfile, isAdmin } from '../lib/permissions';
import type {
  ConnectionRecord,
  InterestRecord,
  Profile,
  ProfileApprovalStatus,
  ProfileViewRecord,
  SafeProfileCard,
  ShortlistRecord,
  User,
  UserPublic,
} from '../types/models';
import { MatchingService } from './MatchingService';
import { NotificationService } from './NotificationService';
import { SafetyService } from './SafetyService';
import { SubscriptionService } from './SubscriptionService';
import { sanitizeUser } from './AuthService';

const PROFILES_FILE = 'profiles.json';
const USERS_FILE = 'users.json';
const INTERESTS_FILE = 'interests.json';
const SHORTLISTS_FILE = 'shortlists.json';
const CONNECTIONS_FILE = 'connections.json';
const VIEWS_FILE = 'profile-views.json';

export interface DiscoveryFilters {
  q?: string;
  minAge?: number;
  maxAge?: number;
  minHeightCm?: number;
  maxHeightCm?: number;
  maritalStatus?: string;
  district?: string;
  division?: string;
  religion?: string;
  education?: string;
  occupation?: string;
  incomeRange?: string;
  familyType?: string;
  financialStatus?: string;
  verifiedOnly?: boolean;
  withPhotosOnly?: boolean;
  featuredOnly?: boolean;
  recentlyJoined?: boolean;
  sort?: 'match' | 'recent' | 'age_asc' | 'age_desc';
}

export interface ProfileCompletionBreakdown {
  total: number;
  sections: {
    basicInfo: boolean;
    educationProfession: boolean;
    familyInfo: boolean;
    lifestyle: boolean;
    partnerPreference: boolean;
    photos: boolean;
  };
}

export const ProfileService = {
  calculateCompletion(profile: Profile): ProfileCompletionBreakdown {
    const basicInfo = Boolean(
      profile.basicInfo.fullName &&
        profile.basicInfo.dateOfBirth &&
        profile.basicInfo.heightCm &&
        profile.basicInfo.district &&
        profile.basicInfo.presentAddress,
    );
    const educationProfession = Boolean(
      profile.education.highestEducation &&
        profile.education.institution &&
        profile.profession.occupation,
    );
    const familyInfo = Boolean(
      profile.family.fatherOccupation &&
        profile.family.motherOccupation &&
        profile.family.financialStatus,
    );
    const lifestyle = Boolean(
      profile.lifestyle.foodHabits && profile.lifestyle.aboutMyself && profile.lifestyle.aboutMyself.length >= 15,
    );
    const partnerPreference = Boolean(
      profile.partnerPreferences.minAge &&
        profile.partnerPreferences.maxAge &&
        profile.partnerPreferences.religion,
    );
    const photos = Boolean(profile.mainPhoto && profile.photos.length >= 2);

    const weights = [
      basicInfo ? 20 : 5,
      educationProfession ? 20 : 0,
      familyInfo ? 15 : 0,
      lifestyle ? 15 : 0,
      partnerPreference ? 15 : 5,
      photos ? 15 : profile.mainPhoto ? 5 : 0,
    ];
    const total = Math.min(100, weights.reduce((a, b) => a + b, 0));

    return {
      total,
      sections: {
        basicInfo,
        educationProfession,
        familyInfo,
        lifestyle,
        partnerPreference,
        photos,
      },
    };
  },

  async getAllProfiles(): Promise<Profile[]> {
    return readJSON<Profile[]>(PROFILES_FILE, []);
  },

  async getByUserId(userId: string): Promise<Profile | null> {
    const profiles = await this.getAllProfiles();
    return profiles.find((p) => p.userId === userId) ?? null;
  },

  async getById(profileId: string): Promise<Profile | null> {
    const profiles = await this.getAllProfiles();
    return profiles.find((p) => p.id === profileId) ?? null;
  },

  async updateProfile(
    userId: string,
    payload: Partial<Profile> & { submitForApproval?: boolean },
  ): Promise<Profile> {
    const users = await readJSON<User[]>(USERS_FILE, []);
    const user = users.find((u) => u.id === userId);
    if (!user) throw new Error('User not found.');

    let updatedProfile: Profile | null = null;
    await updateJSON<Profile[]>(PROFILES_FILE, [], (profiles) =>
      profiles.map((p) => {
        if (p.userId !== userId) return p;

        const mergedBasic = {
          ...p.basicInfo,
          ...(payload.basicInfo ?? {}),
          gender: p.gender, // Gender is immutable after registration
        };
        if (mergedBasic.heightCm) {
          mergedBasic.heightLabel = cmToHeightLabel(mergedBasic.heightCm);
        }

        const merged: Profile = {
          ...p,
          profileCreatedBy: payload.profileCreatedBy ?? p.profileCreatedBy,
          basicInfo: mergedBasic,
          education: { ...p.education, ...(payload.education ?? {}) },
          profession: { ...p.profession, ...(payload.profession ?? {}) },
          family: { ...p.family, ...(payload.family ?? {}) },
          lifestyle: { ...p.lifestyle, ...(payload.lifestyle ?? {}) },
          partnerPreferences: { ...p.partnerPreferences, ...(payload.partnerPreferences ?? {}) },
          visibility: payload.visibility ?? p.visibility,
          mainPhoto: payload.mainPhoto ?? p.mainPhoto,
          photos: payload.photos ?? p.photos,
          updatedAt: new Date().toISOString(),
        };

        const completion = this.calculateCompletion(merged);
        merged.completionScore = completion.total;

        if (payload.submitForApproval) {
          merged.approvalStatus = 'pending';
          merged.rejectionReason = undefined;
        }

        updatedProfile = merged;
        return merged;
      }),
    );

    if (!updatedProfile) throw new Error('Profile not found.');

    // Sync display name, avatar, and pending account status on user record
    const prof = updatedProfile as Profile;
    await updateJSON<User[]>(USERS_FILE, [], (list) =>
      list.map((u) => {
        if (u.id !== userId) return u;
        return {
          ...u,
          name: prof.basicInfo.fullName || u.name,
          avatar: prof.mainPhoto || u.avatar,
          status: payload.submitForApproval
            ? 'pending'
            : u.status === 'incomplete' && prof.completionScore >= 60
              ? 'pending'
              : u.status,
        };
      }),
    );

    if (payload.submitForApproval) {
      await NotificationService.create({
        userId,
        type: 'system',
        title: 'Profile Submitted for Review',
        message: 'Our verification team will review your profile shortly. You will be notified once approved.',
        link: '/dashboard/profile',
      });
    }

    return prof;
  },

  async setApprovalStatus(
    profileId: string,
    status: ProfileApprovalStatus,
    rejectionReason?: string,
    isFeatured?: boolean,
  ): Promise<Profile | null> {
    let target: Profile | null = null;
    await updateJSON<Profile[]>(PROFILES_FILE, [], (profiles) =>
      profiles.map((p) => {
        if (p.id !== profileId) return p;
        target = {
          ...p,
          approvalStatus: status,
          rejectionReason: status === 'rejected' ? rejectionReason || 'Please update incomplete or unclear information.' : undefined,
          isFeatured: typeof isFeatured === 'boolean' ? isFeatured : p.isFeatured,
          updatedAt: new Date().toISOString(),
        };
        return target;
      }),
    );

    if (!target) return null;
    const updated = target as Profile;

    await updateJSON<User[]>(USERS_FILE, [], (users) =>
      users.map((u) => {
        if (u.id !== updated.userId) return u;
        return {
          ...u,
          status: status === 'approved' ? 'approved' : status === 'rejected' ? 'rejected' : u.status,
          verifications:
            status === 'approved'
              ? { ...u.verifications, photo: true, identity: true }
              : u.verifications,
        };
      }),
    );

    if (status === 'approved') {
      await NotificationService.create({
        userId: updated.userId,
        type: 'profile_approved',
        title: 'Profile Approved & Live!',
        message: 'Congratulations! Your matrimonial profile has been verified and approved by our team.',
        link: '/dashboard/discover',
      });
    } else if (status === 'rejected') {
      await NotificationService.create({
        userId: updated.userId,
        type: 'profile_rejected',
        title: 'Profile Needs Corrections',
        message: updated.rejectionReason || 'Please review your profile details and resubmit for approval.',
        link: '/dashboard/edit-profile',
      });
    }

    return updated;
  },

  toSafeCard(
    profile: Profile,
    user: UserPublic | undefined,
    extra?: Partial<SafeProfileCard>,
  ): SafeProfileCard {
    return {
      id: profile.id,
      userId: profile.userId,
      gender: profile.gender,
      name: profile.basicInfo.fullName,
      age: calculateAge(profile.basicInfo.dateOfBirth),
      heightLabel: profile.basicInfo.heightLabel || cmToHeightLabel(profile.basicInfo.heightCm),
      maritalStatus: profile.basicInfo.maritalStatus,
      religion: profile.basicInfo.religion,
      division: profile.basicInfo.division,
      district: profile.basicInfo.district,
      education: profile.education.qualification || profile.education.highestEducation || 'Graduate',
      institution: profile.education.institution || 'Bangladesh',
      occupation: profile.profession.occupation || 'Professional',
      incomeRange: profile.profession.incomeRange || 'Not Disclosed',
      familyType: profile.family.familyType || 'nuclear',
      financialStatus: profile.family.financialStatus || 'Middle Class',
      mainPhoto: profile.mainPhoto,
      hidePhotos: Boolean(user?.privacy?.hidePhotos),
      isFeatured: profile.isFeatured,
      approvalStatus: profile.approvalStatus,
      verifications: user?.verifications ?? {
        email: true,
        phone: true,
        photo: true,
        identity: true,
        education: false,
      },
      createdAt: profile.createdAt,
      ...extra,
    };
  },

  // Public homepage featured profiles (privacy-safe: no contact info, first name/gender/age only)
  async getPublicFeaturedProfiles(limit = 8): Promise<SafeProfileCard[]> {
    const [profiles, users] = await Promise.all([
      this.getAllProfiles(),
      readJSON<User[]>(USERS_FILE, []),
    ]);
    const userMap = new Map(users.map((u) => [u.id, sanitizeUser(u)]));

    return profiles
      .filter((p) => {
        const u = userMap.get(p.userId);
        return (
          p.approvalStatus === 'approved' &&
          p.visibility === 'public' &&
          u &&
          u.status === 'approved' &&
          !u.privacy.hideProfile &&
          !u.privacy.disableDiscovery
        );
      })
      .sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured))
      .slice(0, limit)
      .map((p) => this.toSafeCard(p, userMap.get(p.userId)));
  },

  // Server-enforced opposite-gender discovery & search
  async discoverProfiles(viewer: UserPublic, filters: DiscoveryFilters = {}): Promise<SafeProfileCard[]> {
    const [profiles, users, blockedIds, interests, shortlists, connections] = await Promise.all([
      this.getAllProfiles(),
      readJSON<User[]>(USERS_FILE, []),
      SafetyService.getBlockedUserIds(viewer.id),
      readJSON<InterestRecord[]>(INTERESTS_FILE, []),
      readJSON<ShortlistRecord[]>(SHORTLISTS_FILE, []),
      readJSON<ConnectionRecord[]>(CONNECTIONS_FILE, []),
    ]);

    const userMap = new Map(users.map((u) => [u.id, sanitizeUser(u)]));
    const viewerProfile = profiles.find((p) => p.userId === viewer.id) ?? null;

    const shortlistedSet = new Set(
      shortlists.filter((s) => s.userId === viewer.id).map((s) => s.targetProfileId),
    );
    const connectedUserIds = new Set<string>();
    for (const c of connections) {
      if (c.userIds.includes(viewer.id)) {
        const other = c.userIds.find((id) => id !== viewer.id);
        if (other) connectedUserIds.add(other);
      }
    }

    const thirtyDaysAgo = Date.now() - 30 * 86400000;

    const eligible = profiles.filter((p) => {
      if (p.userId === viewer.id) return false;
      const targetUser = userMap.get(p.userId);
      if (!targetUser) return false;
      if (targetUser.privacy.disableDiscovery) return false;

      // Mandatory server-side gender & approval enforcement
      const access = canAccessOppositeGenderProfile(viewer, p, targetUser, blockedIds);
      if (!access.allowed) return false;

      // Apply filters
      const age = calculateAge(p.basicInfo.dateOfBirth);
      if (filters.minAge && age < filters.minAge) return false;
      if (filters.maxAge && age > filters.maxAge) return false;
      if (filters.minHeightCm && p.basicInfo.heightCm < filters.minHeightCm) return false;
      if (filters.maxHeightCm && p.basicInfo.heightCm > filters.maxHeightCm) return false;

      if (filters.maritalStatus && filters.maritalStatus !== 'any' && p.basicInfo.maritalStatus !== filters.maritalStatus) {
        return false;
      }
      if (filters.district && filters.district !== 'any' && p.basicInfo.district.toLowerCase() !== filters.district.toLowerCase()) {
        return false;
      }
      if (filters.division && filters.division !== 'any' && p.basicInfo.division.toLowerCase() !== filters.division.toLowerCase()) {
        return false;
      }
      if (filters.religion && filters.religion !== 'any' && p.basicInfo.religion.toLowerCase() !== filters.religion.toLowerCase()) {
        return false;
      }
      if (
        filters.education &&
        filters.education !== 'any' &&
        !`${p.education.highestEducation} ${p.education.qualification} ${p.education.subject}`
          .toLowerCase()
          .includes(filters.education.toLowerCase())
      ) {
        return false;
      }
      if (
        filters.occupation &&
        filters.occupation !== 'any' &&
        !p.profession.occupation.toLowerCase().includes(filters.occupation.toLowerCase())
      ) {
        return false;
      }
      if (
        filters.incomeRange &&
        filters.incomeRange !== 'any' &&
        p.profession.incomeRange !== filters.incomeRange
      ) {
        return false;
      }
      if (filters.familyType && filters.familyType !== 'any' && p.family.familyType !== filters.familyType) {
        return false;
      }
      if (
        filters.financialStatus &&
        filters.financialStatus !== 'any' &&
        p.family.financialStatus.toLowerCase() !== filters.financialStatus.toLowerCase()
      ) {
        return false;
      }
      if (filters.verifiedOnly && !targetUser.verifications.identity) return false;
      if (filters.withPhotosOnly && (!p.mainPhoto || targetUser.privacy.hidePhotos)) return false;
      if (filters.featuredOnly && !p.isFeatured) return false;
      if (filters.recentlyJoined && new Date(p.createdAt).getTime() < thirtyDaysAgo) return false;

      if (filters.q) {
        const needle = filters.q.toLowerCase();
        const hay = [
          p.id,
          p.basicInfo.fullName,
          p.basicInfo.district,
          p.education.qualification,
          p.education.institution,
          p.education.subject,
          p.profession.occupation,
          p.profession.company,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(needle)) return false;
      }

      return true;
    });

    const cards = eligible.map((p) => {
      const targetUser = userMap.get(p.userId);
      const match = MatchingService.calculateCompatibility(viewerProfile, p);
      const relInterest = interests.find(
        (i) =>
          (i.senderId === viewer.id && i.receiverId === p.userId) ||
          (i.receiverId === viewer.id && i.senderId === p.userId),
      );
      return this.toSafeCard(p, targetUser, {
        matchScore: match.score,
        isShortlisted: shortlistedSet.has(p.id),
        interestStatus: relInterest?.status ?? null,
        interestDirection: relInterest
          ? relInterest.senderId === viewer.id
            ? 'sent'
            : 'received'
          : null,
        isConnected: connectedUserIds.has(p.userId),
      });
    });

    switch (filters.sort) {
      case 'recent':
        return cards.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      case 'age_asc':
        return cards.sort((a, b) => a.age - b.age);
      case 'age_desc':
        return cards.sort((a, b) => b.age - a.age);
      case 'match':
      default:
        return cards.sort((a, b) => (b.matchScore ?? 0) - (a.matchScore ?? 0));
    }
  },

  // Full profile access with server-side gender check, unique view quota tracking, and contact privacy gating
  async getFullProfileForViewer(viewer: UserPublic, profileId: string) {
    const profile = await this.getById(profileId);
    if (!profile) return { error: 'Profile not found.', status: 404 as const };

    const users = await readJSON<User[]>(USERS_FILE, []);
    const targetRaw = users.find((u) => u.id === profile.userId);
    const targetUser = targetRaw ? sanitizeUser(targetRaw) : undefined;
    const blockedIds = await SafetyService.getBlockedUserIds(viewer.id);

    const access = canAccessOppositeGenderProfile(viewer, profile, targetUser, blockedIds);
    if (!access.allowed) {
      return { error: access.reason || 'Access denied.', status: 403 as const };
    }

    const isSelf = profile.userId === viewer.id;
    const viewerIsAdmin = isAdmin(viewer);

    // Check subscription view quota for regular members viewing others
    let quotaExceeded = false;
    if (!isSelf && !viewerIsAdmin) {
      const check = await SubscriptionService.checkAndConsumeProfileView(viewer.id, profile.id);
      if (!check.allowed) {
        quotaExceeded = true;
      } else if (!check.alreadyViewed) {
        // Record profile visitor entry & notify viewed member
        const viewRecord: ProfileViewRecord = {
          id: generateId('VIW'),
          viewerId: viewer.id,
          viewedUserId: profile.userId,
          viewedProfileId: profile.id,
          viewedAt: new Date().toISOString(),
        };
        await updateJSON<ProfileViewRecord[]>(VIEWS_FILE, [], (list) => [viewRecord, ...list]);
        await NotificationService.create({
          userId: profile.userId,
          type: 'profile_viewed',
          title: 'Someone Viewed Your Profile',
          message: `${viewer.name} viewed your matrimonial profile.`,
          link: '/dashboard/visitors',
        });
      }
    }

    const viewerProfile = await this.getByUserId(viewer.id);
    const match = isSelf ? null : MatchingService.calculateCompatibility(viewerProfile, profile);

    const [interests, shortlists, connections, sub] = await Promise.all([
      readJSON<InterestRecord[]>(INTERESTS_FILE, []),
      readJSON<ShortlistRecord[]>(SHORTLISTS_FILE, []),
      readJSON<ConnectionRecord[]>(CONNECTIONS_FILE, []),
      SubscriptionService.getActiveSubscription(viewer.id),
    ]);

    const relInterest = interests.find(
      (i) =>
        (i.senderId === viewer.id && i.receiverId === profile.userId) ||
        (i.receiverId === viewer.id && i.senderId === profile.userId),
    );
    const shortlist = shortlists.find(
      (s) => s.userId === viewer.id && s.targetProfileId === profile.id,
    );
    const isConnected = connections.some(
      (c) => c.userIds.includes(viewer.id) && c.userIds.includes(profile.userId),
    );

    const contactUnlocked =
      viewerIsAdmin || isSelf || sub.unlockedUserIds.includes(profile.userId);

    // Never expose phone/email unless unlocked, self, or admin
    const contactInfo = contactUnlocked && targetUser
      ? {
          email: targetUser.email,
          phone: targetUser.phone,
          whatsapp: targetUser.whatsapp || targetUser.phone,
        }
      : null;

    return {
      status: 200 as const,
      quotaExceeded,
      profile,
      age: calculateAge(profile.basicInfo.dateOfBirth),
      verifications: targetUser?.verifications,
      privacy: {
        hidePhotos: Boolean(targetUser?.privacy.hidePhotos && !isSelf && !viewerIsAdmin),
        allowContactUnlock: Boolean(targetUser?.privacy.allowContactUnlock),
        requireMutualForContact: Boolean(targetUser?.privacy.requireMutualForContact),
      },
      match,
      interest: relInterest ?? null,
      shortlist: shortlist ?? null,
      isConnected,
      contactUnlocked,
      contactInfo,
    };
  },
};
