import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Full name must be at least 2 characters').max(80),
  email: z.string().trim().email('Please enter a valid email address').toLowerCase(),
  phone: z
    .string()
    .trim()
    .regex(/^(?:\+?88)?01[3-9]\d{8}$/, 'Please enter a valid Bangladeshi phone number (e.g. 017XXXXXXXX)'),
  password: z.string().min(6, 'Password must be at least 6 characters').max(100),
  gender: z.enum(['male', 'female']),
  dateOfBirth: z.string().refine((val) => {
    const dob = new Date(val);
    if (Number.isNaN(dob.getTime())) return false;
    const age = (Date.now() - dob.getTime()) / (1000 * 60 * 60 * 24 * 365.25);
    return age >= 18 && age <= 75;
  }, 'You must be at least 18 years old to register'),
  religion: z.string().trim().optional().default('islam'),
  acceptTerms: z.literal(true, {
    errorMap: () => ({ message: 'You must agree to the Terms & Conditions' }),
  }),
});

export const loginSchema = z.object({
  identifier: z.string().trim().min(3, 'Enter your email or phone number'),
  password: z.string().min(1, 'Password is required'),
  rememberMe: z.boolean().optional().default(false),
});

export const profileUpdateSchema = z.object({
  profileCreatedBy: z.enum(['self', 'father', 'mother', 'brother', 'sister', 'relative']).optional(),
  basicInfo: z
    .object({
      fullName: z.string().trim().min(2).max(80),
      dateOfBirth: z.string().min(4),
      heightCm: z.coerce.number().min(130).max(220),
      weightKg: z.coerce.number().min(35).max(160).optional(),
      maritalStatus: z.enum(['never_married', 'divorced', 'widowed', 'annulled']),
      religion: z.string().trim().min(2),
      bloodGroup: z.string().trim().optional(),
      nationality: z.string().trim().default('Bangladeshi'),
      division: z.string().trim().min(2),
      district: z.string().trim().min(2),
      upazila: z.string().trim().optional(),
      presentAddress: z.string().trim().min(2),
      permanentAddress: z.string().trim().min(2),
    })
    .partial()
    .optional(),
  education: z
    .object({
      highestEducation: z.string().trim().min(2),
      qualification: z.string().trim().min(2),
      institution: z.string().trim().min(2),
      institutionType: z.string().trim().optional(),
      subject: z.string().trim().min(2),
      passingYear: z.string().trim().optional(),
      otherInfo: z.string().trim().optional(),
    })
    .partial()
    .optional(),
  profession: z
    .object({
      occupation: z.string().trim().min(2),
      company: z.string().trim().optional(),
      designation: z.string().trim().optional(),
      incomeRange: z.string().trim(),
      workLocation: z.string().trim(),
    })
    .partial()
    .optional(),
  family: z
    .object({
      fatherOccupation: z.string().trim(),
      motherOccupation: z.string().trim(),
      brothers: z.coerce.number().min(0).max(15),
      sisters: z.coerce.number().min(0).max(15),
      financialStatus: z.string().trim(),
      familyType: z.enum(['nuclear', 'joint']),
      familyValues: z.string().trim(),
      aboutFamily: z.string().trim().optional(),
    })
    .partial()
    .optional(),
  lifestyle: z
    .object({
      foodHabits: z.string().trim(),
      smokingHabits: z.string().trim(),
      hobbies: z.array(z.string()).default([]),
      interests: z.array(z.string()).default([]),
      lifestylePreferences: z.string().trim().optional(),
      aboutMyself: z.string().trim(),
    })
    .partial()
    .optional(),
  partnerPreferences: z
    .object({
      minAge: z.coerce.number().min(18).max(70),
      maxAge: z.coerce.number().min(18).max(75),
      minHeightCm: z.coerce.number().min(130).max(220),
      maxHeightCm: z.coerce.number().min(130).max(220),
      maritalStatus: z.array(z.string()),
      education: z.array(z.string()),
      profession: z.array(z.string()),
      districts: z.array(z.string()),
      religion: z.string(),
      familyBackground: z.string(),
      otherExpectations: z.string().optional(),
    })
    .partial()
    .optional(),
  visibility: z.enum(['public', 'members_only', 'hidden']).optional(),
  mainPhoto: z.string().optional(),
  photos: z.array(z.string()).optional(),
  submitForApproval: z.boolean().optional(),
});

export const interestSendSchema = z.object({
  receiverId: z.string().min(3),
  message: z.string().trim().max(300).optional(),
});

export const interestActionSchema = z.object({
  interestId: z.string().min(3),
  action: z.enum(['accept', 'reject', 'withdraw']),
});

export const shortlistSchema = z.object({
  targetProfileId: z.string().min(3),
  note: z.string().trim().max(300).optional(),
});

export const reportSchema = z.object({
  reportedProfileId: z.string().min(3),
  reason: z.string().trim().min(3),
  details: z.string().trim().min(5).max(800),
});

export const privacySchema = z.object({
  hideProfile: z.boolean().optional(),
  hidePhotos: z.boolean().optional(),
  disableDiscovery: z.boolean().optional(),
  allowContactUnlock: z.boolean().optional(),
  requireMutualForContact: z.boolean().optional(),
});

export const paymentInitiateSchema = z.object({
  planId: z.string().min(3),
  method: z.enum(['demo', 'bkash', 'nagad', 'rocket', 'sslcommerz']),
  phoneReference: z.string().trim().optional(),
});

export const planMutationSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2),
  tagline: z.string().trim().default(''),
  price: z.coerce.number().min(0),
  durationDays: z.coerce.number().min(1).max(365),
  limits: z.object({
    profileViews: z.coerce.number().min(0),
    interests: z.coerce.number().min(0),
    contactUnlocks: z.coerce.number().min(0),
  }),
  features: z.array(z.string()).default([]),
  highlights: z.array(z.string()).default([]),
  isPopular: z.boolean().optional().default(false),
  isActive: z.boolean().optional().default(true),
});
