import { readJSON, updateJSON } from '../lib/json-storage';
import { generateId } from '../lib/helpers';
import type { BlockRecord, ReportRecord, ReportStatus, User, UserPrivacy } from '../types/models';
import { NotificationService } from './NotificationService';

const BLOCKS_FILE = 'blocks.json';
const REPORTS_FILE = 'reports.json';
const USERS_FILE = 'users.json';

export const SafetyService = {
  async getBlockedUserIds(userId: string): Promise<Set<string>> {
    const blocks = await readJSON<BlockRecord[]>(BLOCKS_FILE, []);
    const ids = new Set<string>();
    for (const b of blocks) {
      if (b.blockerId === userId) ids.add(b.blockedUserId);
      if (b.blockedUserId === userId) ids.add(b.blockerId);
    }
    return ids;
  },

  async listBlockedByUser(userId: string): Promise<BlockRecord[]> {
    const blocks = await readJSON<BlockRecord[]>(BLOCKS_FILE, []);
    return blocks.filter((b) => b.blockerId === userId);
  },

  async blockUser(blockerId: string, blockedUserId: string): Promise<BlockRecord> {
    if (blockerId === blockedUserId) throw new Error('You cannot block yourself.');
    let created: BlockRecord | null = null;
    await updateJSON<BlockRecord[]>(BLOCKS_FILE, [], (list) => {
      const existing = list.find((b) => b.blockerId === blockerId && b.blockedUserId === blockedUserId);
      if (existing) {
        created = existing;
        return list;
      }
      created = {
        id: generateId('BLK'),
        blockerId,
        blockedUserId,
        createdAt: new Date().toISOString(),
      };
      return [created, ...list];
    });
    return created!;
  },

  async unblockUser(blockerId: string, blockedUserId: string): Promise<void> {
    await updateJSON<BlockRecord[]>(BLOCKS_FILE, [], (list) =>
      list.filter((b) => !(b.blockerId === blockerId && b.blockedUserId === blockedUserId)),
    );
  },

  async createReport(input: {
    reporterId: string;
    reportedUserId: string;
    reportedProfileId: string;
    reason: string;
    details: string;
  }): Promise<ReportRecord> {
    const record: ReportRecord = {
      id: generateId('RPT'),
      ...input,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    await updateJSON<ReportRecord[]>(REPORTS_FILE, [], (list) => [record, ...list]);
    return record;
  },

  async listReports(): Promise<ReportRecord[]> {
    const list = await readJSON<ReportRecord[]>(REPORTS_FILE, []);
    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  async updateReportStatus(
    reportId: string,
    status: ReportStatus,
    adminNote?: string,
    suspendReportedUser?: boolean,
  ): Promise<ReportRecord | null> {
    let target: ReportRecord | null = null;
    await updateJSON<ReportRecord[]>(REPORTS_FILE, [], (list) =>
      list.map((r) => {
        if (r.id !== reportId) return r;
        target = {
          ...r,
          status,
          adminNote: adminNote ?? r.adminNote,
          resolvedAt: status === 'resolved' || status === 'dismissed' ? new Date().toISOString() : undefined,
        };
        return target;
      }),
    );

    if (target && suspendReportedUser) {
      const reportedUid = (target as ReportRecord).reportedUserId;
      await updateJSON<User[]>(USERS_FILE, [], (users) =>
        users.map((u) => (u.id === reportedUid ? { ...u, status: 'suspended' } : u)),
      );
      await NotificationService.create({
        userId: reportedUid,
        type: 'account_warning',
        title: 'Account Suspended After Review',
        message: adminNote || 'Your account has been suspended due to a policy violation report.',
      });
    }

    return target;
  },

  async updatePrivacy(userId: string, partial: Partial<UserPrivacy>): Promise<UserPrivacy | null> {
    let updatedPrivacy: UserPrivacy | null = null;
    await updateJSON<User[]>(USERS_FILE, [], (users) =>
      users.map((u) => {
        if (u.id !== userId) return u;
        updatedPrivacy = { ...u.privacy, ...partial };
        return { ...u, privacy: updatedPrivacy };
      }),
    );
    return updatedPrivacy;
  },

  async getAllBlocksCount(): Promise<number> {
    const blocks = await readJSON<BlockRecord[]>(BLOCKS_FILE, []);
    return blocks.length;
  },
};
