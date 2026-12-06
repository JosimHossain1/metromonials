export type Gender = 'male' | 'female';
export type UserRole = 'user' | 'admin' | 'super_admin';
export type AccountStatus = 'incomplete' | 'pending' | 'approved' | 'rejected' | 'suspended' | 'deactivated';
export type ProfileApprovalStatus = 'incomplete' | 'pending' | 'approved' | 'rejected';
export type ProfileVisibility = 'public' | 'members_only' | 'hidden';
export type ProfileCreatedBy = 'self' | 'father' | 'mother' | 'brother' | 'sister' | 'relative';
export type MaritalStatus = 'never_married' | 'divorced' | 'widowed' | 'annulled';
export type InterestStatus = 'pending' | 'accepted' | 'rejected' | 'withdrawn';
export type PaymentStatus = 'pending' | 'success' | 'failed';
export type PaymentMethod = 'demo' | 'bkash' | 'nagad' | 'rocket' | 'sslcommerz';
export type ReportStatus = 'pending' | 'reviewing' | 'resolved' | 'dismissed';

export interface UserVerifications {
  email: boolean;
  phone: boolean;
  photo: boolean;
  identity: boolean;
  education: boolean;
}

export interface UserPrivacy {
  hideProfile: boolean;
  hidePhotos: boolean;
  disableDiscovery: boolean;
  allowContactUnlock: boolean;
  requireMutualForContact: boolean;
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  whatsapp?: string;
  passwordHash: string;
  gender: Gender;
  dateOfBirth: string;
  religion: string;
  role: UserRole;
  status: AccountStatus;
  verifications: UserVerifications;
  privacy: UserPrivacy;
  avatar?: string;
  createdAt: string;
  lastLoginAt?: string;
}

export type UserPublic = Omit<User, 'passwordHash'>;

export interface ProfileBasicInfo {
  fullName: string;
  gender: Gender;
  dateOfBirth: string;
  heightCm: number;
  heightLabel: string;
  weightKg?: number;
  maritalStatus: MaritalStatus;
  religion: string;
  bloodGroup?: string;
  nationality: string;
  division: string;
  district: string;
  upazila?: string;
  presentAddress: string;
  permanentAddress: string;
}

export interface ProfileEducation {
  highestEducation: string;
  qualification: string;
  institution: string;
  institutionType?: string;
  subject: string;
  passingYear?: string;
  otherInfo?: string;
}

export interface ProfileProfession {
  occupation: string;
  company?: string;
  designation?: string;
  incomeRange: string;
  workLocation: string;
}

export interface ProfileFamily {
  fatherOccupation: string;
  motherOccupation: string;
  brothers: number;
  sisters: number;
  financialStatus: string;
  familyType: 'nuclear' | 'joint';
  familyValues: string;
  aboutFamily?: string;
}

export interface ProfileLifestyle {
  foodHabits: string;
  smokingHabits: string;
  hobbies: string[];
  interests: string[];
  lifestylePreferences?: string;
  aboutMyself: string;
}

export interface PartnerPreferences {
  minAge: number;
  maxAge: number;
  minHeightCm: number;
  maxHeightCm: number;
  maritalStatus: string[];
  education: string[];
  profession: string[];
  districts: string[];
  religion: string;
  familyBackground: string;
  otherExpectations?: string;
}

export interface Profile {
  id: string;
  userId: string;
  gender: Gender;
  profileCreatedBy: ProfileCreatedBy;
  basicInfo: ProfileBasicInfo;
  education: ProfileEducation;
  profession: ProfileProfession;
  family: ProfileFamily;
  lifestyle: ProfileLifestyle;
  partnerPreferences: PartnerPreferences;
  photos: string[];
  mainPhoto: string;
  approvalStatus: ProfileApprovalStatus;
  rejectionReason?: string;
  visibility: ProfileVisibility;
  isFeatured: boolean;
  completionScore: number;
  createdAt: string;
  updatedAt: string;
}

export interface SafeProfileCard {
  id: string;
  userId: string;
  gender: Gender;
  name: string;
  age: number;
  heightLabel: string;
  maritalStatus: MaritalStatus;
  religion: string;
  division: string;
  district: string;
  education: string;
  institution: string;
  occupation: string;
  incomeRange: string;
  familyType: 'nuclear' | 'joint';
  financialStatus: string;
  mainPhoto: string;
  hidePhotos: boolean;
  isFeatured: boolean;
  approvalStatus: ProfileApprovalStatus;
  verifications: UserVerifications;
  matchScore?: number;
  isShortlisted?: boolean;
  interestStatus?: InterestStatus | null;
  interestDirection?: 'sent' | 'received' | null;
  isConnected?: boolean;
  createdAt: string;
}

export interface SubscriptionPlan {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  price: number;
  durationDays: number;
  limits: {
    profileViews: number;
    interests: number;
    contactUnlocks: number;
  };
  features: string[];
  highlights: string[];
  isPopular?: boolean;
  isActive: boolean;
  sortOrder: number;
}

export interface UserSubscription {
  id: string;
  userId: string;
  planId: string;
  status: 'active' | 'expired' | 'cancelled';
  startDate: string;
  endDate: string;
  usage: {
    profileViews: number;
    interests: number;
    contactUnlocks: number;
  };
  viewedProfileIds: string[];
  unlockedUserIds: string[];
  createdAt: string;
}

export interface SubscriptionWithPlan extends UserSubscription {
  plan: SubscriptionPlan;
  remaining: {
    profileViews: number;
    interests: number;
    contactUnlocks: number;
  };
}

export interface PaymentRecord {
  id: string;
  userId: string;
  planId: string;
  planName: string;
  amount: number;
  currency: 'BDT';
  method: PaymentMethod;
  status: PaymentStatus;
  transactionId: string;
  phoneReference?: string;
  createdAt: string;
  confirmedAt?: string;
}

export interface InterestRecord {
  id: string;
  senderId: string;
  receiverId: string;
  status: InterestStatus;
  message?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ConnectionRecord {
  id: string;
  userIds: [string, string];
  interestId: string;
  createdAt: string;
}

export interface ShortlistRecord {
  id: string;
  userId: string;
  targetUserId: string;
  targetProfileId: string;
  note: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProfileViewRecord {
  id: string;
  viewerId: string;
  viewedUserId: string;
  viewedProfileId: string;
  viewedAt: string;
}

export interface ContactUnlockRecord {
  id: string;
  userId: string;
  targetUserId: string;
  targetProfileId: string;
  unlockedAt: string;
}

export interface NotificationRecord {
  id: string;
  userId: string;
  type:
    | 'profile_approved'
    | 'profile_rejected'
    | 'interest_received'
    | 'interest_accepted'
    | 'interest_rejected'
    | 'new_connection'
    | 'profile_viewed'
    | 'subscription_activated'
    | 'subscription_expired'
    | 'contact_unlocked'
    | 'account_warning'
    | 'system';
  title: string;
  message: string;
  link?: string;
  read: boolean;
  createdAt: string;
}

export interface ReportRecord {
  id: string;
  reporterId: string;
  reportedUserId: string;
  reportedProfileId: string;
  reason: string;
  details: string;
  status: ReportStatus;
  adminNote?: string;
  createdAt: string;
  resolvedAt?: string;
}

export interface BlockRecord {
  id: string;
  blockerId: string;
  blockedUserId: string;
  createdAt: string;
}

export interface MessageRecord {
  id: string;
  connectionId: string;
  senderId: string;
  receiverId: string;
  body: string;
  read: boolean;
  createdAt: string;
}

export interface SiteSettings {
  siteName: string;
  tagline: string;
  contactEmail: string;
  contactPhone: string;
  officeAddress: string;
  heroEyebrow: string;
  heroTitle: string;
  heroTitleAccent: string;
  heroSubtitle: string;
  stats: {
    registeredMembers: string;
    verifiedProfiles: string;
    successfulMatches: string;
    satisfaction: string;
  };
  testimonials: Array<{
    id: string;
    coupleName: string;
    location: string;
    quote: string;
    image: string;
    marriedDate: string;
  }>;
  faqs: Array<{
    id: string;
    question: string;
    answer: string;
  }>;
  aboutContent: string;
  safetyGuidelines: string[];
  maintenanceMode: boolean;
  autoApproveProfiles: boolean;
}
