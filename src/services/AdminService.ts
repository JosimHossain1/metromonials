import { readJSON, updateJSON } from '../lib/json-storage';
import type {
  AccountStatus,
  PaymentRecord,
  Profile,
  ReportRecord,
  SiteSettings,
  SubscriptionPlan,
  User,
  UserSubscription,
} from '../types/models';
import { sanitizeUser } from './AuthService';
import { SafetyService } from './SafetyService';

const USERS_FILE = 'users.json';
const PROFILES_FILE = 'profiles.json';
const SUBS_FILE = 'subscriptions.json';
const PLANS_FILE = 'subscription-plans.json';
const PAYMENTS_FILE = 'payments.json';
const REPORTS_FILE = 'reports.json';
const SETTINGS_FILE = 'settings.json';

export const DEFAULT_SETTINGS: SiteSettings = {
  siteName: 'Metromonial',
  tagline: 'Connecting Hearts, Building Futures.',
  contactEmail: 'support@metromonial.com',
  contactPhone: '+880 1711-000888',
  officeAddress: 'House 42, Road 11, Banani, Dhaka 1213, Bangladesh',
  heroEyebrow: "BANGLADESH'S TRUSTED MATRIMONIAL PLATFORM",
  heroTitle: 'Find Your',
  heroTitleAccent: 'Life Partner',
  heroSubtitle:
    'A trusted platform for Bangladeshi individuals and families to find the right match with verified and genuine profiles.',
  stats: {
    registeredMembers: '50,000+',
    verifiedProfiles: '35,000+',
    successfulMatches: '8,000+',
    satisfaction: '4.9/5',
  },
  testimonials: [
    {
      id: 'TST-1',
      coupleName: 'Rafi & Mita',
      location: 'Dhaka',
      quote:
        'We found each other on Metromonial. The process was simple, respectful and family friendly. Now we are happily married!',
      image: '/images/success-couple.jpg',
      marriedDate: 'October 2026',
    },
    {
      id: 'TST-2',
      coupleName: 'Mahmudul & Samira',
      location: 'Chattogram',
      quote:
        'Our parents loved the verified biodata format and privacy controls. Within two months both families met and finalized everything gracefully.',
      image: '/images/success-couple.jpg',
      marriedDate: 'August 2026',
    },
  ],
  faqs: [
    {
      id: 'FAQ-1',
      question: 'How does Metromonial verify matrimonial profiles?',
      answer:
        'Every submitted profile goes through manual moderation by our verification team. We check profile completeness, photo authenticity, phone/email ownership, and optional identity documents before approving profiles for discovery.',
    },
    {
      id: 'FAQ-2',
      question: 'Can parents or family members create a profile on behalf of their child?',
      answer:
        'Yes! Family-assisted registration is built into Metromonial. You can indicate whether the profile is created by Self, Father, Mother, Brother, Sister, or Relative.',
    },
    {
      id: 'FAQ-3',
      question: 'Who can see my profile and contact details?',
      answer:
        'We strictly enforce opposite-gender visibility on the server side — male members only discover approved female profiles and vice versa. Your phone number and email remain hidden by default until unlocked under privacy rules.',
    },
    {
      id: 'FAQ-4',
      question: 'How do subscription viewing limits work?',
      answer:
        'Each unique profile you open counts only once during your subscription cycle. Reopening an already viewed profile never consumes another view.',
    },
    {
      id: 'FAQ-5',
      question: 'Can I download a formatted Bangladeshi matrimonial biodata PDF?',
      answer:
        'Yes. From your User Dashboard you can generate a clean, family-ready matrimonial biodata sheet and print or save it as PDF with customizable privacy fields.',
    },
  ],
  aboutContent:
    'Metromonial was founded to give Bangladeshi individuals and families a dignified, secure, and modern way to discover compatible life partners. Combining human verification, strict privacy controls, and intelligent two-way matching, we prioritize genuine family connections over endless casual browsing.',
  safetyGuidelines: [
    'Always communicate respectfully and involve family members early when progressing toward a match.',
    'Never transfer money or share sensitive financial/banking credentials with anyone you meet online.',
    'Verify employment, educational, and family details through in-person family meetings before commitment.',
    'Use the in-app Report & Block tools immediately if any profile appears suspicious or disrespectful.',
  ],
  maintenanceMode: false,
  autoApproveProfiles: false,
};

export const AdminService = {
  async getSettings(): Promise<SiteSettings> {
    return readJSON<SiteSettings>(SETTINGS_FILE, DEFAULT_SETTINGS);
  },

  async updateSettings(partial: Partial<SiteSettings>): Promise<SiteSettings> {
    return updateJSON<SiteSettings>(SETTINGS_FILE, DEFAULT_SETTINGS, (current) => ({
      ...current,
      ...partial,
      stats: { ...current.stats, ...(partial.stats ?? {}) },
    }));
  },

  async getDashboardOverview() {
    const [users, profiles, subs, plans, payments, reports, blockedCount] = await Promise.all([
      readJSON<User[]>(USERS_FILE, []),
      readJSON<Profile[]>(PROFILES_FILE, []),
      readJSON<UserSubscription[]>(SUBS_FILE, []),
      readJSON<SubscriptionPlan[]>(PLANS_FILE, []),
      readJSON<PaymentRecord[]>(PAYMENTS_FILE, []),
      readJSON<ReportRecord[]>(REPORTS_FILE, []),
      SafetyService.getAllBlocksCount(),
    ]);

    const regularUsers = users.filter((u) => u.role === 'user');
    const maleCount = regularUsers.filter((u) => u.gender === 'male').length;
    const femaleCount = regularUsers.filter((u) => u.gender === 'female').length;

    const approvedProfiles = profiles.filter((p) => p.approvalStatus === 'approved').length;
    const pendingProfiles = profiles.filter((p) => p.approvalStatus === 'pending');
    const rejectedProfiles = profiles.filter((p) => p.approvalStatus === 'rejected').length;
    const suspendedUsers = regularUsers.filter((u) => u.status === 'suspended').length;
    const featuredProfiles = profiles.filter((p) => p.isFeatured).length;

    const activePaidSubs = subs.filter((s) => s.status === 'active' && s.planId !== 'PLAN-FREE');
    const expiredSubs = subs.filter((s) => s.status === 'expired').length;
    const totalRevenue = payments
      .filter((p) => p.status === 'success')
      .reduce((sum, p) => sum + p.amount, 0);
    const pendingPayments = payments.filter((p) => p.status === 'pending').length;
    const pendingReports = reports.filter((r) => r.status === 'pending' || r.status === 'reviewing').length;

    const userMap = new Map(users.map((u) => [u.id, sanitizeUser(u)]));
    const planMap = new Map(plans.map((p) => [p.id, p]));

    const pendingApprovalsList = pendingProfiles
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .slice(0, 6)
      .map((p) => ({
        profile: p,
        user: userMap.get(p.userId),
      }));

    const recentSubscriptions = activePaidSubs
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 6)
      .map((s) => ({
        subscription: s,
        user: userMap.get(s.userId),
        plan: planMap.get(s.planId),
      }));

    // Monthly trend data (Jan–Dec) combining realistic platform growth + live registrations
    const monthlyRegistrations = [
      { month: 'Jan', count: 1020 },
      { month: 'Feb', count: 1640 },
      { month: 'Mar', count: 1380 },
      { month: 'Apr', count: 2150 },
      { month: 'May', count: 2540 },
      { month: 'Jun', count: 2180 },
      { month: 'Jul', count: 2780 },
      { month: 'Aug', count: 2420 },
      { month: 'Sep', count: 3120 },
      { month: 'Oct', count: 2940 },
      { month: 'Nov', count: 3890 },
      { month: 'Dec', count: 4050 + regularUsers.length },
    ];

    return {
      kpis: {
        totalMembers: regularUsers.length,
        maleMembers: maleCount,
        femaleMembers: femaleCount,
        activeSubscriptions: activePaidSubs.length,
        expiredSubscriptions: expiredSubs,
        totalRevenue,
        approvedProfiles,
        pendingApprovals: pendingProfiles.length,
        rejectedProfiles,
        suspendedUsers,
        pendingReports,
        blockedUsers: blockedCount,
        pendingPayments,
        featuredProfiles,
      },
      monthlyRegistrations,
      pendingApprovalsList,
      recentSubscriptions,
    };
  },

  async updateUserStatus(userId: string, status: AccountStatus): Promise<void> {
    await updateJSON<User[]>(USERS_FILE, [], (users) =>
      users.map((u) => (u.id === userId ? { ...u, status } : u)),
    );
  },

  async toggleUserVerification(
    userId: string,
    field: 'phone' | 'photo' | 'identity' | 'education',
    value: boolean,
  ): Promise<void> {
    await updateJSON<User[]>(USERS_FILE, [], (users) =>
      users.map((u) =>
        u.id === userId ? { ...u, verifications: { ...u.verifications, [field]: value } } : u,
      ),
    );
  },

  async deleteUser(userId: string): Promise<void> {
    await updateJSON<User[]>(USERS_FILE, [], (users) => users.filter((u) => u.id !== userId));
    await updateJSON<Profile[]>(PROFILES_FILE, [], (profiles) => profiles.filter((p) => p.userId !== userId));
  },
};
