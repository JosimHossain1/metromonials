import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { AstroCookies } from 'astro';
import { readJSON, updateJSON } from '../lib/json-storage';
import { generateId, cmToHeightLabel } from '../lib/helpers';
import {
  SESSION_COOKIE_NAME,
  SESSION_REMEMBER_TTL_SECONDS,
  SESSION_TTL_SECONDS,
} from '../lib/constants';
import type { Gender, Profile, User, UserPublic, UserRole } from '../types/models';
import { NotificationService } from './NotificationService';

const USERS_FILE = 'users.json';
const PROFILES_FILE = 'profiles.json';
const SUBS_FILE = 'subscriptions.json';
const SESSION_SECRET = process.env.SESSION_SECRET || 'metromonial-bd-super-secret-hmac-key-2026';

interface SessionPayload {
  uid: string;
  role: UserRole;
  exp: number;
}

function signSession(payload: SessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySession(token?: string): SessionPayload | null {
  if (!token || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as SessionPayload;
    if (!decoded.uid || decoded.exp < Date.now()) return null;
    return decoded;
  } catch {
    return null;
  }
}

export function sanitizeUser(user: User): UserPublic {
  const { passwordHash: _removed, ...pub } = user;
  return pub;
}

export const AuthService = {
  async hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, 10);
  },

  async verifyPassword(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  },

  setSessionCookie(cookies: AstroCookies, user: UserPublic, rememberMe = false): void {
    const ttl = rememberMe ? SESSION_REMEMBER_TTL_SECONDS : SESSION_TTL_SECONDS;
    const token = signSession({
      uid: user.id,
      role: user.role,
      exp: Date.now() + ttl * 1000,
    });
    cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: ttl,
      secure: process.env.NODE_ENV === 'production',
    });
  },

  clearSessionCookie(cookies: AstroCookies): void {
    cookies.delete(SESSION_COOKIE_NAME, { path: '/' });
  },

  async getSessionUser(cookies: AstroCookies): Promise<UserPublic | null> {
    const token = cookies.get(SESSION_COOKIE_NAME)?.value;
    const payload = verifySession(token);
    if (!payload) return null;
    const users = await readJSON<User[]>(USERS_FILE, []);
    const found = users.find((u) => u.id === payload.uid);
    if (!found || found.status === 'deactivated') return null;
    return sanitizeUser(found);
  },

  async findUserById(userId: string): Promise<UserPublic | null> {
    const users = await readJSON<User[]>(USERS_FILE, []);
    const found = users.find((u) => u.id === userId);
    return found ? sanitizeUser(found) : null;
  },

  async listAllUsers(): Promise<UserPublic[]> {
    const users = await readJSON<User[]>(USERS_FILE, []);
    return users.map(sanitizeUser);
  },

  async register(input: {
    name: string;
    email: string;
    phone: string;
    password: string;
    gender: Gender;
    dateOfBirth: string;
    religion?: string;
  }): Promise<{ user: UserPublic; profile: Profile }> {
    const users = await readJSON<User[]>(USERS_FILE, []);
    const normalizedEmail = input.email.trim().toLowerCase();
    const normalizedPhone = input.phone.replace(/^\+?88/, '').trim();

    if (users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
      throw new Error('An account with this email address already exists.');
    }
    if (users.some((u) => u.phone.replace(/^\+?88/, '') === normalizedPhone)) {
      throw new Error('An account with this phone number already exists.');
    }

    const passwordHash = await this.hashPassword(input.password);
    const now = new Date().toISOString();
    const userId = generateId('USR');
    const defaultAvatar = input.gender === 'male' ? '/images/male-4.jpg' : '/images/female-2.jpg';

    const newUser: User = {
      id: userId,
      name: input.name.trim(),
      email: normalizedEmail,
      phone: normalizedPhone,
      passwordHash,
      gender: input.gender,
      dateOfBirth: input.dateOfBirth,
      religion: input.religion || 'islam',
      role: 'user',
      status: 'incomplete',
      verifications: {
        email: true,
        phone: false,
        photo: false,
        identity: false,
        education: false,
      },
      privacy: {
        hideProfile: false,
        hidePhotos: false,
        disableDiscovery: false,
        allowContactUnlock: true,
        requireMutualForContact: false,
      },
      avatar: defaultAvatar,
      createdAt: now,
      lastLoginAt: now,
    };

    await updateJSON<User[]>(USERS_FILE, [], (list) => [newUser, ...list]);

    // Initialize skeleton matrimonial profile
    const profileId = generateId('PRO');
    const defaultHeight = input.gender === 'male' ? 173 : 160;
    const newProfile: Profile = {
      id: profileId,
      userId,
      gender: input.gender,
      profileCreatedBy: 'self',
      basicInfo: {
        fullName: newUser.name,
        gender: input.gender,
        dateOfBirth: input.dateOfBirth,
        heightCm: defaultHeight,
        heightLabel: cmToHeightLabel(defaultHeight),
        maritalStatus: 'never_married',
        religion: newUser.religion,
        nationality: 'Bangladeshi',
        division: 'Dhaka',
        district: 'Dhaka',
        presentAddress: '',
        permanentAddress: '',
      },
      education: {
        highestEducation: '',
        qualification: '',
        institution: '',
        subject: '',
      },
      profession: {
        occupation: '',
        incomeRange: 'Not Disclosed',
        workLocation: 'Dhaka',
      },
      family: {
        fatherOccupation: '',
        motherOccupation: '',
        brothers: 0,
        sisters: 0,
        financialStatus: 'Middle Class',
        familyType: 'nuclear',
        familyValues: 'Moderate & Balanced',
      },
      lifestyle: {
        foodHabits: 'Halal / Traditional',
        smokingHabits: 'Non-smoker',
        hobbies: [],
        interests: [],
        aboutMyself: '',
      },
      partnerPreferences: {
        minAge: input.gender === 'male' ? 21 : 25,
        maxAge: input.gender === 'male' ? 28 : 34,
        minHeightCm: input.gender === 'male' ? 152 : 168,
        maxHeightCm: input.gender === 'male' ? 170 : 185,
        maritalStatus: ['never_married'],
        education: ['Bachelor\'s (BBA / BA / BSc / Honors)', 'Master\'s (MSc / MBA / MA)'],
        profession: ['Any'],
        districts: ['Dhaka'],
        religion: newUser.religion,
        familyBackground: 'Moderate & Balanced',
      },
      photos: [defaultAvatar],
      mainPhoto: defaultAvatar,
      approvalStatus: 'incomplete',
      visibility: 'public',
      isFeatured: false,
      completionScore: 25,
      createdAt: now,
      updatedAt: now,
    };

    await updateJSON<Profile[]>(PROFILES_FILE, [], (list) => [newProfile, ...list]);

    // Auto-assign Free Plan subscription
    const endDate = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
    await updateJSON<Array<Record<string, unknown>>>(SUBS_FILE, [], (list) => [
      {
        id: generateId('SUB'),
        userId,
        planId: 'PLAN-FREE',
        status: 'active',
        startDate: now,
        endDate,
        usage: { profileViews: 0, interests: 0, contactUnlocks: 0 },
        viewedProfileIds: [],
        unlockedUserIds: [],
        createdAt: now,
      },
      ...list,
    ]);

    await NotificationService.create({
      userId,
      type: 'system',
      title: 'Welcome to Metromonial!',
      message: 'Complete your 7-step matrimonial profile and submit it for admin verification to appear in matches.',
      link: '/dashboard/edit-profile',
    });

    return { user: sanitizeUser(newUser), profile: newProfile };
  },

  async login(identifier: string, password: string): Promise<UserPublic> {
    const users = await readJSON<User[]>(USERS_FILE, []);
    const cleanId = identifier.trim().toLowerCase();
    const cleanPhone = identifier.replace(/^\+?88/, '').trim();

    const user = users.find(
      (u) => u.email.toLowerCase() === cleanId || u.phone.replace(/^\+?88/, '') === cleanPhone,
    );

    if (!user) {
      throw new Error('Invalid email/phone or password.');
    }

    const ok = await this.verifyPassword(password, user.passwordHash);
    if (!ok) {
      throw new Error('Invalid email/phone or password.');
    }

    if (user.status === 'suspended') {
      throw new Error('Your account has been suspended. Please contact Metromonial support.');
    }
    if (user.status === 'deactivated') {
      throw new Error('This account has been deactivated.');
    }

    const now = new Date().toISOString();
    await updateJSON<User[]>(USERS_FILE, [], (list) =>
      list.map((u) => (u.id === user.id ? { ...u, lastLoginAt: now } : u)),
    );

    return sanitizeUser({ ...user, lastLoginAt: now });
  },

  async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<void> {
    const users = await readJSON<User[]>(USERS_FILE, []);
    const user = users.find((u) => u.id === userId);
    if (!user) throw new Error('User not found.');
    const valid = await this.verifyPassword(currentPassword, user.passwordHash);
    if (!valid) throw new Error('Current password is incorrect.');
    const nextHash = await this.hashPassword(newPassword);
    await updateJSON<User[]>(USERS_FILE, [], (list) =>
      list.map((u) => (u.id === userId ? { ...u, passwordHash: nextHash } : u)),
    );
  },

  async createAdminAccount(input: {
    name: string;
    email: string;
    phone: string;
    password: string;
    role: 'admin' | 'super_admin';
  }): Promise<UserPublic> {
    const users = await readJSON<User[]>(USERS_FILE, []);
    if (users.some((u) => u.email.toLowerCase() === input.email.toLowerCase())) {
      throw new Error('An account with this email already exists.');
    }
    const passwordHash = await this.hashPassword(input.password);
    const now = new Date().toISOString();
    const adminUser: User = {
      id: generateId('ADM'),
      name: input.name,
      email: input.email.toLowerCase(),
      phone: input.phone,
      passwordHash,
      gender: 'male',
      dateOfBirth: '1990-01-01',
      religion: 'islam',
      role: input.role,
      status: 'approved',
      verifications: { email: true, phone: true, photo: true, identity: true, education: true },
      privacy: {
        hideProfile: true,
        hidePhotos: false,
        disableDiscovery: true,
        allowContactUnlock: false,
        requireMutualForContact: true,
      },
      avatar: '/images/male-3.jpg',
      createdAt: now,
    };
    await updateJSON<User[]>(USERS_FILE, [], (list) => [adminUser, ...list]);
    return sanitizeUser(adminUser);
  },
};
