import { readJSON, updateJSON } from '../lib/json-storage';
import { generateId } from '../lib/helpers';
import type { NotificationRecord } from '../types/models';

const FILE = 'notifications.json';

export const NotificationService = {
  async create(input: Omit<NotificationRecord, 'id' | 'read' | 'createdAt'>): Promise<NotificationRecord> {
    const record: NotificationRecord = {
      ...input,
      id: generateId('NTF'),
      read: false,
      createdAt: new Date().toISOString(),
    };
    await updateJSON<NotificationRecord[]>(FILE, [], (list) => [record, ...list]);
    return record;
  },

  async listForUser(userId: string, limit = 50): Promise<NotificationRecord[]> {
    const list = await readJSON<NotificationRecord[]>(FILE, []);
    return list
      .filter((n) => n.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, limit);
  },

  async countUnread(userId: string): Promise<number> {
    const list = await readJSON<NotificationRecord[]>(FILE, []);
    return list.filter((n) => n.userId === userId && !n.read).length;
  },

  async markRead(userId: string, notificationId: string): Promise<void> {
    await updateJSON<NotificationRecord[]>(FILE, [], (list) =>
      list.map((n) => (n.id === notificationId && n.userId === userId ? { ...n, read: true } : n)),
    );
  },

  async markAllRead(userId: string): Promise<void> {
    await updateJSON<NotificationRecord[]>(FILE, [], (list) =>
      list.map((n) => (n.userId === userId ? { ...n, read: true } : n)),
    );
  },
};
