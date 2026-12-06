import { readJSON, updateJSON } from '../lib/json-storage';
import { generateId } from '../lib/helpers';
import type {
  PaymentMethod,
  PaymentRecord,
  SubscriptionPlan,
  SubscriptionWithPlan,
  UserSubscription,
} from '../types/models';
import { NotificationService } from './NotificationService';

const PLANS_FILE = 'subscription-plans.json';
const SUBS_FILE = 'subscriptions.json';
const PAYMENTS_FILE = 'payments.json';

const DEFAULT_FREE_PLAN: SubscriptionPlan = {
  id: 'PLAN-FREE',
  slug: 'free',
  name: 'Free',
  tagline: 'Start your journey and create your verified matrimonial profile.',
  price: 0,
  durationDays: 365,
  limits: {
    profileViews: 5,
    interests: 2,
    contactUnlocks: 0,
  },
  features: ['basic_search'],
  highlights: [
    'Create one matrimonial profile',
    'Browse up to 5 full profiles / month',
    'Send 2 interests per month',
    'Basic profile privacy controls',
  ],
  isActive: true,
  sortOrder: 0,
};

export const SubscriptionService = {
  async listPlans(onlyActive = false): Promise<SubscriptionPlan[]> {
    const plans = await readJSON<SubscriptionPlan[]>(PLANS_FILE, [DEFAULT_FREE_PLAN]);
    return plans
      .filter((p) => (onlyActive ? p.isActive : true))
      .sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99));
  },

  async getPlanById(planId: string): Promise<SubscriptionPlan | null> {
    const plans = await this.listPlans(false);
    return plans.find((p) => p.id === planId) ?? null;
  },

  async savePlan(input: Omit<SubscriptionPlan, 'id' | 'slug' | 'sortOrder'> & { id?: string }): Promise<SubscriptionPlan> {
    let saved: SubscriptionPlan | null = null;
    await updateJSON<SubscriptionPlan[]>(PLANS_FILE, [], (list) => {
      if (input.id) {
        return list.map((p) => {
          if (p.id !== input.id) return p;
          saved = { ...p, ...input };
          return saved;
        });
      }
      saved = {
        ...input,
        id: generateId('PLAN'),
        slug: input.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        sortOrder: list.length,
      };
      return [...list, saved];
    });
    return saved!;
  },

  async getActiveSubscription(userId: string): Promise<SubscriptionWithPlan> {
    const plans = await this.listPlans(false);
    const planMap = new Map(plans.map((p) => [p.id, p]));
    const subs = await readJSON<UserSubscription[]>(SUBS_FILE, []);
    const now = Date.now();

    // Auto-expire overdue subscriptions
    let changed = false;
    const updatedSubs = subs.map((s) => {
      if (s.userId === userId && s.status === 'active' && new Date(s.endDate).getTime() < now) {
        changed = true;
        return { ...s, status: 'expired' as const };
      }
      return s;
    });
    if (changed) {
      await updateJSON<UserSubscription[]>(SUBS_FILE, [], () => updatedSubs);
    }

    // Prefer non-free active plan, otherwise active free plan
    const userActives = updatedSubs.filter((s) => s.userId === userId && s.status === 'active');
    let active =
      userActives.find((s) => s.planId !== 'PLAN-FREE') ??
      userActives[0];

    if (!active) {
      const nowIso = new Date().toISOString();
      const fallbackSub: UserSubscription = {
        id: generateId('SUB'),
        userId,
        planId: 'PLAN-FREE',
        status: 'active',
        startDate: nowIso,
        endDate: new Date(now + 365 * 86400000).toISOString(),
        usage: { profileViews: 0, interests: 0, contactUnlocks: 0 },
        viewedProfileIds: [],
        unlockedUserIds: [],
        createdAt: nowIso,
      };
      await updateJSON<UserSubscription[]>(SUBS_FILE, [], (list) => [fallbackSub, ...list]);
      active = fallbackSub;
    }

    const plan = planMap.get(active.planId) ?? DEFAULT_FREE_PLAN;
    return {
      ...active,
      plan,
      remaining: {
        profileViews: Math.max(0, plan.limits.profileViews - active.usage.profileViews),
        interests: Math.max(0, plan.limits.interests - active.usage.interests),
        contactUnlocks: Math.max(0, plan.limits.contactUnlocks - active.usage.contactUnlocks),
      },
    };
  },

  async checkAndConsumeProfileView(
    userId: string,
    profileId: string,
  ): Promise<{ allowed: boolean; alreadyViewed: boolean; subscription: SubscriptionWithPlan }> {
    const sub = await this.getActiveSubscription(userId);
    if (sub.viewedProfileIds.includes(profileId)) {
      return { allowed: true, alreadyViewed: true, subscription: sub };
    }
    if (sub.usage.profileViews >= sub.plan.limits.profileViews) {
      return { allowed: false, alreadyViewed: false, subscription: sub };
    }

    await updateJSON<UserSubscription[]>(SUBS_FILE, [], (list) =>
      list.map((s) => {
        if (s.id !== sub.id) return s;
        if (s.viewedProfileIds.includes(profileId)) return s;
        return {
          ...s,
          usage: { ...s.usage, profileViews: s.usage.profileViews + 1 },
          viewedProfileIds: [...s.viewedProfileIds, profileId],
        };
      }),
    );

    const refreshed = await this.getActiveSubscription(userId);
    return { allowed: true, alreadyViewed: false, subscription: refreshed };
  },

  async consumeInterestQuota(userId: string): Promise<{ allowed: boolean; remaining: number }> {
    const sub = await this.getActiveSubscription(userId);
    if (sub.usage.interests >= sub.plan.limits.interests) {
      return { allowed: false, remaining: 0 };
    }
    await updateJSON<UserSubscription[]>(SUBS_FILE, [], (list) =>
      list.map((s) =>
        s.id === sub.id ? { ...s, usage: { ...s.usage, interests: s.usage.interests + 1 } } : s,
      ),
    );
    return { allowed: true, remaining: Math.max(0, sub.plan.limits.interests - (sub.usage.interests + 1)) };
  },

  async consumeContactUnlockQuota(
    userId: string,
    targetUserId: string,
  ): Promise<{ allowed: boolean; alreadyUnlocked: boolean }> {
    const sub = await this.getActiveSubscription(userId);
    if (sub.unlockedUserIds.includes(targetUserId)) {
      return { allowed: true, alreadyUnlocked: true };
    }
    if (sub.usage.contactUnlocks >= sub.plan.limits.contactUnlocks) {
      return { allowed: false, alreadyUnlocked: false };
    }
    await updateJSON<UserSubscription[]>(SUBS_FILE, [], (list) =>
      list.map((s) =>
        s.id === sub.id
          ? {
              ...s,
              usage: { ...s.usage, contactUnlocks: s.usage.contactUnlocks + 1 },
              unlockedUserIds: [...s.unlockedUserIds, targetUserId],
            }
          : s,
      ),
    );
    return { allowed: true, alreadyUnlocked: false };
  },

  async initiatePayment(userId: string, planId: string, method: PaymentMethod, phoneReference?: string): Promise<PaymentRecord> {
    const plan = await this.getPlanById(planId);
    if (!plan || !plan.isActive) throw new Error('Selected subscription plan is not available.');

    const record: PaymentRecord = {
      id: generateId('PAY'),
      userId,
      planId: plan.id,
      planName: plan.name,
      amount: plan.price,
      currency: 'BDT',
      method,
      status: 'pending',
      transactionId: `${method.toUpperCase()}-TXN-${Date.now().toString().slice(-6)}`,
      phoneReference,
      createdAt: new Date().toISOString(),
    };
    await updateJSON<PaymentRecord[]>(PAYMENTS_FILE, [], (list) => [record, ...list]);
    return record;
  },

  async confirmPayment(paymentId: string, actorUserId?: string): Promise<{ payment: PaymentRecord; subscription: UserSubscription }> {
    const payments = await readJSON<PaymentRecord[]>(PAYMENTS_FILE, []);
    const payment = payments.find((p) => p.id === paymentId);
    if (!payment) throw new Error('Payment record not found.');
    if (actorUserId && payment.userId !== actorUserId) {
      throw new Error('Not authorized to confirm this payment.');
    }
    if (payment.status === 'success') {
      const sub = await this.getActiveSubscription(payment.userId);
      return { payment, subscription: sub };
    }

    const plan = await this.getPlanById(payment.planId);
    if (!plan) throw new Error('Plan no longer exists.');

    const now = new Date();
    const nowIso = now.toISOString();
    const endIso = new Date(now.getTime() + plan.durationDays * 86400000).toISOString();

    const confirmedPayment: PaymentRecord = {
      ...payment,
      status: 'success',
      confirmedAt: nowIso,
    };

    await updateJSON<PaymentRecord[]>(PAYMENTS_FILE, [], (list) =>
      list.map((p) => (p.id === paymentId ? confirmedPayment : p)),
    );

    const newSub: UserSubscription = {
      id: generateId('SUB'),
      userId: payment.userId,
      planId: plan.id,
      status: 'active',
      startDate: nowIso,
      endDate: endIso,
      usage: { profileViews: 0, interests: 0, contactUnlocks: 0 },
      viewedProfileIds: [],
      unlockedUserIds: [],
      createdAt: nowIso,
    };

    await updateJSON<UserSubscription[]>(SUBS_FILE, [], (list) => {
      const deactivated = list.map((s) =>
        s.userId === payment.userId && s.status === 'active'
          ? { ...s, status: 'expired' as const }
          : s,
      );
      return [newSub, ...deactivated];
    });

    await NotificationService.create({
      userId: payment.userId,
      type: 'subscription_activated',
      title: `${plan.name} Plan Activated`,
      message: `Your ${plan.name} membership is now active for ${plan.durationDays} days. Enjoy enhanced match discovery!`,
      link: '/dashboard/subscription',
    });

    return { payment: confirmedPayment, subscription: newSub };
  },

  async adminActivateOrExtend(userId: string, planId: string, extraDays = 30): Promise<UserSubscription> {
    const plan = await this.getPlanById(planId);
    if (!plan) throw new Error('Plan not found.');
    const now = new Date();
    const nowIso = now.toISOString();
    const endIso = new Date(now.getTime() + extraDays * 86400000).toISOString();

    const newSub: UserSubscription = {
      id: generateId('SUB'),
      userId,
      planId: plan.id,
      status: 'active',
      startDate: nowIso,
      endDate: endIso,
      usage: { profileViews: 0, interests: 0, contactUnlocks: 0 },
      viewedProfileIds: [],
      unlockedUserIds: [],
      createdAt: nowIso,
    };

    await updateJSON<UserSubscription[]>(SUBS_FILE, [], (list) => [
      newSub,
      ...list.map((s) => (s.userId === userId && s.status === 'active' ? { ...s, status: 'expired' as const } : s)),
    ]);

    await NotificationService.create({
      userId,
      type: 'subscription_activated',
      title: `${plan.name} Plan Activated by Admin`,
      message: `An administrator activated your ${plan.name} plan valid for ${extraDays} days.`,
      link: '/dashboard/subscription',
    });

    return newSub;
  },

  async listPaymentsForUser(userId: string): Promise<PaymentRecord[]> {
    const list = await readJSON<PaymentRecord[]>(PAYMENTS_FILE, []);
    return list
      .filter((p) => p.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  async listAllPayments(): Promise<PaymentRecord[]> {
    const list = await readJSON<PaymentRecord[]>(PAYMENTS_FILE, []);
    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  async listAllSubscriptions(): Promise<UserSubscription[]> {
    const list = await readJSON<UserSubscription[]>(SUBS_FILE, []);
    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },
};
