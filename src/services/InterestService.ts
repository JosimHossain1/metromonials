import { readJSON, updateJSON } from '../lib/json-storage';
import { generateId } from '../lib/helpers';
import { canAccessOppositeGenderProfile } from '../lib/permissions';
import type {
  ConnectionRecord,
  ContactUnlockRecord,
  InterestRecord,
  MessageRecord,
  Profile,
  ProfileViewRecord,
  ShortlistRecord,
  User,
  UserPublic,
} from '../types/models';
import { NotificationService } from './NotificationService';
import { ProfileService } from './ProfileService';
import { SafetyService } from './SafetyService';
import { SubscriptionService } from './SubscriptionService';
import { sanitizeUser } from './AuthService';

const INTERESTS_FILE = 'interests.json';
const CONNECTIONS_FILE = 'connections.json';
const SHORTLISTS_FILE = 'shortlists.json';
const VIEWS_FILE = 'profile-views.json';
const UNLOCKS_FILE = 'contact-unlocks.json';
const MESSAGES_FILE = 'messages.json';
const USERS_FILE = 'users.json';
const PROFILES_FILE = 'profiles.json';

export const InterestService = {
  async sendInterest(sender: UserPublic, receiverId: string, message?: string): Promise<InterestRecord> {
    if (sender.id === receiverId) throw new Error('You cannot send interest to yourself.');

    const [profiles, users, blockedIds] = await Promise.all([
      readJSON<Profile[]>(PROFILES_FILE, []),
      readJSON<User[]>(USERS_FILE, []),
      SafetyService.getBlockedUserIds(sender.id),
    ]);

    const targetProfile = profiles.find((p) => p.userId === receiverId);
    const targetUserRaw = users.find((u) => u.id === receiverId);
    if (!targetProfile || !targetUserRaw) throw new Error('Target profile not found.');

    const access = canAccessOppositeGenderProfile(sender, targetProfile, sanitizeUser(targetUserRaw), blockedIds);
    if (!access.allowed) throw new Error(access.reason || 'Cannot send interest to this profile.');

    const existing = await readJSON<InterestRecord[]>(INTERESTS_FILE, []);
    const duplicate = existing.find(
      (i) => i.senderId === sender.id && i.receiverId === receiverId && (i.status === 'pending' || i.status === 'accepted'),
    );
    if (duplicate) throw new Error('You have already sent an interest to this member.');

    const quota = await SubscriptionService.consumeInterestQuota(sender.id);
    if (!quota.allowed) {
      throw new Error('Monthly interest limit reached. Upgrade your membership plan to send more interests.');
    }

    const now = new Date().toISOString();
    const record: InterestRecord = {
      id: generateId('INT'),
      senderId: sender.id,
      receiverId,
      status: 'pending',
      message: message?.trim() || 'I liked your profile and would love to connect with you and your family.',
      createdAt: now,
      updatedAt: now,
    };

    await updateJSON<InterestRecord[]>(INTERESTS_FILE, [], (list) => [record, ...list]);

    await NotificationService.create({
      userId: receiverId,
      type: 'interest_received',
      title: 'New Interest Request!',
      message: `${sender.name} has expressed interest in your matrimonial profile.`,
      link: '/dashboard/interests?tab=received',
    });

    return record;
  },

  async actOnInterest(
    actor: UserPublic,
    interestId: string,
    action: 'accept' | 'reject' | 'withdraw',
  ): Promise<{ interest: InterestRecord; connection?: ConnectionRecord }> {
    const list = await readJSON<InterestRecord[]>(INTERESTS_FILE, []);
    const target = list.find((i) => i.id === interestId);
    if (!target) throw new Error('Interest request not found.');

    if (action === 'withdraw') {
      if (target.senderId !== actor.id) throw new Error('Only the sender can withdraw this interest.');
    } else {
      if (target.receiverId !== actor.id) throw new Error('Only the receiver can respond to this interest.');
    }

    const nextStatus = action === 'accept' ? 'accepted' : action === 'reject' ? 'rejected' : 'withdrawn';
    const updated: InterestRecord = {
      ...target,
      status: nextStatus,
      updatedAt: new Date().toISOString(),
    };

    await updateJSON<InterestRecord[]>(INTERESTS_FILE, [], (items) =>
      items.map((i) => (i.id === interestId ? updated : i)),
    );

    let connection: ConnectionRecord | undefined;

    if (action === 'accept') {
      const connections = await readJSON<ConnectionRecord[]>(CONNECTIONS_FILE, []);
      const existingConn = connections.find(
        (c) => c.userIds.includes(target.senderId) && c.userIds.includes(target.receiverId),
      );
      if (!existingConn) {
        connection = {
          id: generateId('CON'),
          userIds: [target.senderId, target.receiverId],
          interestId: target.id,
          createdAt: new Date().toISOString(),
        };
        await updateJSON<ConnectionRecord[]>(CONNECTIONS_FILE, [], (items) => [connection!, ...items]);
      } else {
        connection = existingConn;
      }

      await NotificationService.create({
        userId: target.senderId,
        type: 'interest_accepted',
        title: 'Interest Accepted — New Connection!',
        message: `${actor.name} accepted your interest request. You are now mutually connected!`,
        link: '/dashboard/connections',
      });
    } else if (action === 'reject') {
      await NotificationService.create({
        userId: target.senderId,
        type: 'interest_rejected',
        title: 'Interest Response',
        message: 'A member declined your recent interest request. Keep discovering new matches!',
        link: '/dashboard/discover',
      });
    }

    return { interest: updated, connection };
  },

  async listInterestsForUser(userId: string) {
    const [interests, profiles, users] = await Promise.all([
      readJSON<InterestRecord[]>(INTERESTS_FILE, []),
      readJSON<Profile[]>(PROFILES_FILE, []),
      readJSON<User[]>(USERS_FILE, []),
    ]);
    const userMap = new Map(users.map((u) => [u.id, sanitizeUser(u)]));
    const profileByUser = new Map(profiles.map((p) => [p.userId, p]));

    const received = interests
      .filter((i) => i.receiverId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map((i) => {
        const p = profileByUser.get(i.senderId);
        return {
          ...i,
          otherProfile: p ? ProfileService.toSafeCard(p, userMap.get(i.senderId)) : null,
        };
      });

    const sent = interests
      .filter((i) => i.senderId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map((i) => {
        const p = profileByUser.get(i.receiverId);
        return {
          ...i,
          otherProfile: p ? ProfileService.toSafeCard(p, userMap.get(i.receiverId)) : null,
        };
      });

    return { received, sent };
  },

  async countPendingReceived(userId: string): Promise<number> {
    const interests = await readJSON<InterestRecord[]>(INTERESTS_FILE, []);
    return interests.filter((i) => i.receiverId === userId && i.status === 'pending').length;
  },

  async listConnectionsForUser(userId: string) {
    const [connections, profiles, users, messages] = await Promise.all([
      readJSON<ConnectionRecord[]>(CONNECTIONS_FILE, []),
      readJSON<Profile[]>(PROFILES_FILE, []),
      readJSON<User[]>(USERS_FILE, []),
      readJSON<MessageRecord[]>(MESSAGES_FILE, []),
    ]);
    const userMap = new Map(users.map((u) => [u.id, sanitizeUser(u)]));
    const profileByUser = new Map(profiles.map((p) => [p.userId, p]));

    return connections
      .filter((c) => c.userIds.includes(userId))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map((c) => {
        const otherId = c.userIds.find((id) => id !== userId)!;
        const p = profileByUser.get(otherId);
        const connMessages = messages
          .filter((m) => m.connectionId === c.id)
          .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
        return {
          ...c,
          otherUserId: otherId,
          otherProfile: p ? ProfileService.toSafeCard(p, userMap.get(otherId)) : null,
          messages: connMessages,
        };
      });
  },

  async sendConnectionMessage(sender: UserPublic, connectionId: string, body: string): Promise<MessageRecord> {
    const connections = await readJSON<ConnectionRecord[]>(CONNECTIONS_FILE, []);
    const conn = connections.find((c) => c.id === connectionId && c.userIds.includes(sender.id));
    if (!conn) throw new Error('You must be mutually connected to send messages.');
    const receiverId = conn.userIds.find((id) => id !== sender.id)!;

    const blockedIds = await SafetyService.getBlockedUserIds(sender.id);
    if (blockedIds.has(receiverId)) throw new Error('Messaging is unavailable for this connection.');

    const record: MessageRecord = {
      id: generateId('MSG'),
      connectionId,
      senderId: sender.id,
      receiverId,
      body: body.trim(),
      read: false,
      createdAt: new Date().toISOString(),
    };
    await updateJSON<MessageRecord[]>(MESSAGES_FILE, [], (list) => [...list, record]);
    return record;
  },

  async toggleShortlist(user: UserPublic, targetProfileId: string, note?: string) {
    const profile = await ProfileService.getById(targetProfileId);
    if (!profile) throw new Error('Profile not found.');

    const existing = await readJSON<ShortlistRecord[]>(SHORTLISTS_FILE, []);
    const found = existing.find((s) => s.userId === user.id && s.targetProfileId === targetProfileId);

    if (found && note === undefined) {
      await updateJSON<ShortlistRecord[]>(SHORTLISTS_FILE, [], (list) =>
        list.filter((s) => s.id !== found.id),
      );
      return { shortlisted: false, record: null };
    }

    const now = new Date().toISOString();
    if (found && note !== undefined) {
      const updated: ShortlistRecord = { ...found, note, updatedAt: now };
      await updateJSON<ShortlistRecord[]>(SHORTLISTS_FILE, [], (list) =>
        list.map((s) => (s.id === found.id ? updated : s)),
      );
      return { shortlisted: true, record: updated };
    }

    const created: ShortlistRecord = {
      id: generateId('SHL'),
      userId: user.id,
      targetUserId: profile.userId,
      targetProfileId: profile.id,
      note: note ?? '',
      createdAt: now,
      updatedAt: now,
    };
    await updateJSON<ShortlistRecord[]>(SHORTLISTS_FILE, [], (list) => [created, ...list]);
    return { shortlisted: true, record: created };
  },

  async listShortlistForUser(userId: string) {
    const [shortlists, profiles, users] = await Promise.all([
      readJSON<ShortlistRecord[]>(SHORTLISTS_FILE, []),
      readJSON<Profile[]>(PROFILES_FILE, []),
      readJSON<User[]>(USERS_FILE, []),
    ]);
    const userMap = new Map(users.map((u) => [u.id, sanitizeUser(u)]));
    const profileMap = new Map(profiles.map((p) => [p.id, p]));

    return shortlists
      .filter((s) => s.userId === userId)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .map((s) => {
        const p = profileMap.get(s.targetProfileId);
        return {
          ...s,
          profile: p ? ProfileService.toSafeCard(p, userMap.get(p.userId), { isShortlisted: true }) : null,
        };
      })
      .filter((item) => item.profile !== null);
  },

  async listVisitorsForUser(userId: string) {
    const [views, profiles, users] = await Promise.all([
      readJSON<ProfileViewRecord[]>(VIEWS_FILE, []),
      readJSON<Profile[]>(PROFILES_FILE, []),
      readJSON<User[]>(USERS_FILE, []),
    ]);
    const userMap = new Map(users.map((u) => [u.id, sanitizeUser(u)]));
    const profileByUser = new Map(profiles.map((p) => [p.userId, p]));

    // Deduplicate latest visit per visitor
    const seen = new Set<string>();
    const result = [];
    for (const v of views
      .filter((v) => v.viewedUserId === userId)
      .sort((a, b) => new Date(b.viewedAt).getTime() - new Date(a.viewedAt).getTime())) {
      if (seen.has(v.viewerId)) continue;
      seen.add(v.viewerId);
      const p = profileByUser.get(v.viewerId);
      if (!p) continue;
      result.push({
        id: v.id,
        viewedAt: v.viewedAt,
        visitorProfile: ProfileService.toSafeCard(p, userMap.get(v.viewerId)),
      });
    }
    return result;
  },

  async unlockContact(viewer: UserPublic, targetProfileId: string) {
    const profile = await ProfileService.getById(targetProfileId);
    if (!profile) throw new Error('Profile not found.');

    const users = await readJSON<User[]>(USERS_FILE, []);
    const targetRaw = users.find((u) => u.id === profile.userId);
    if (!targetRaw) throw new Error('Member not found.');
    const targetUser = sanitizeUser(targetRaw);

    const blockedIds = await SafetyService.getBlockedUserIds(viewer.id);
    const access = canAccessOppositeGenderProfile(viewer, profile, targetUser, blockedIds);
    if (!access.allowed) throw new Error(access.reason || 'Access denied.');

    if (!targetUser.privacy.allowContactUnlock) {
      throw new Error('This member has chosen to keep their contact information private.');
    }

    if (targetUser.privacy.requireMutualForContact) {
      const connections = await readJSON<ConnectionRecord[]>(CONNECTIONS_FILE, []);
      const isConnected = connections.some(
        (c) => c.userIds.includes(viewer.id) && c.userIds.includes(targetUser.id),
      );
      if (!isConnected) {
        throw new Error('This member requires a mutual connection before unlocking contact details.');
      }
    }

    const quota = await SubscriptionService.consumeContactUnlockQuota(viewer.id, targetUser.id);
    if (!quota.allowed) {
      throw new Error('Contact unlock limit reached. Upgrade to Premium or Platinum to unlock more contacts.');
    }

    if (!quota.alreadyUnlocked) {
      const unlockRecord: ContactUnlockRecord = {
        id: generateId('UNL'),
        userId: viewer.id,
        targetUserId: targetUser.id,
        targetProfileId: profile.id,
        unlockedAt: new Date().toISOString(),
      };
      await updateJSON<ContactUnlockRecord[]>(UNLOCKS_FILE, [], (list) => [unlockRecord, ...list]);
      await NotificationService.create({
        userId: targetUser.id,
        type: 'contact_unlocked',
        title: 'Contact Information Accessed',
        message: `${viewer.name} unlocked your contact details under their verified membership.`,
        link: '/dashboard/notifications',
      });
    }

    return {
      email: targetUser.email,
      phone: targetUser.phone,
      whatsapp: targetUser.whatsapp || targetUser.phone,
    };
  },
};
