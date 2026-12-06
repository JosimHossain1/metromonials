export const BD_DIVISIONS = [
  'Dhaka',
  'Chattogram',
  'Sylhet',
  'Rajshahi',
  'Khulna',
  'Barishal',
  'Rangpur',
  'Mymensingh',
] as const;

export const BD_DISTRICTS = [
  'Dhaka',
  'Chattogram',
  'Sylhet',
  'Rajshahi',
  'Khulna',
  'Gazipur',
  'Narayanganj',
  'Cumilla',
  'Bogura',
  'Mymensingh',
  'Rangpur',
  'Barishal',
  'Jashore',
  'Dinajpur',
  'Tangail',
  'Narsingdi',
  'Feni',
  'Noakhali',
  'Cox\'s Bazar',
  'Pabna',
  'Kushtia',
  'Faridpur',
  'Brahmanbaria',
  'Moulvibazar',
  'Habiganj',
] as const;

export const RELIGIONS = [
  { value: 'islam', label: 'Islam' },
  { value: 'hinduism', label: 'Hinduism' },
  { value: 'christianity', label: 'Christianity' },
  { value: 'buddhism', label: 'Buddhism' },
  { value: 'other', label: 'Other' },
] as const;

export const MARITAL_STATUSES = [
  { value: 'never_married', label: 'Never Married' },
  { value: 'divorced', label: 'Divorced' },
  { value: 'widowed', label: 'Widowed' },
  { value: 'annulled', label: 'Annulled' },
] as const;

export const PROFILE_CREATED_BY = [
  { value: 'self', label: 'Self' },
  { value: 'father', label: 'Father' },
  { value: 'mother', label: 'Mother' },
  { value: 'brother', label: 'Brother' },
  { value: 'sister', label: 'Sister' },
  { value: 'relative', label: 'Relative' },
] as const;

export const EDUCATION_LEVELS = [
  'PhD / Doctorate',
  'Master\'s (MSc / MBA / MA)',
  'MBBS / Medical',
  'BSc in Engineering / CSE',
  'Bachelor\'s (BBA / BA / BSc / Honors)',
  'Diploma / Professional',
  'HSC / A-Level',
] as const;

export const OCCUPATIONS = [
  'Software Engineer',
  'Doctor / Physician',
  'Banker / Finance',
  'BCS Cadre / Govt. Service',
  'University Lecturer / Teacher',
  'Architect / Civil Engineer',
  'Business / Entrepreneur',
  'Corporate Executive',
  'Chartered Accountant',
  'Barrister / Lawyer',
  'Pharmacist',
  'Researcher / Scientist',
  'Homemaker',
  'Student (Postgraduate)',
  'Other',
] as const;

export const INCOME_RANGES = [
  'Not Disclosed',
  'Under ৳30,000',
  '৳30,000 - ৳50,000',
  '৳50,000 - ৳80,000',
  '৳80,000 - ৳1,20,000',
  '৳1,20,000 - ৳2,00,000',
  'Above ৳2,00,000',
] as const;

export const FAMILY_FINANCIAL_STATUS = [
  'Upper Class',
  'Upper Middle Class',
  'Middle Class',
  'Affluent',
] as const;

export const FAMILY_VALUES = [
  'Traditional & Religious',
  'Moderate & Balanced',
  'Modern & Liberal',
  'Conservative',
] as const;

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;

export const HEIGHT_OPTIONS = [
  { cm: 147, label: '4\' 10"' },
  { cm: 150, label: '4\' 11"' },
  { cm: 152, label: '5\' 0"' },
  { cm: 155, label: '5\' 1"' },
  { cm: 157, label: '5\' 2"' },
  { cm: 160, label: '5\' 3"' },
  { cm: 163, label: '5\' 4"' },
  { cm: 165, label: '5\' 5"' },
  { cm: 168, label: '5\' 6"' },
  { cm: 170, label: '5\' 7"' },
  { cm: 173, label: '5\' 8"' },
  { cm: 175, label: '5\' 9"' },
  { cm: 178, label: '5\' 10"' },
  { cm: 180, label: '5\' 11"' },
  { cm: 183, label: '6\' 0"' },
  { cm: 185, label: '6\' 1"' },
  { cm: 188, label: '6\' 2"' },
] as const;

export const REPORT_REASONS = [
  'Fake Information',
  'Fake Photos',
  'Harassment',
  'Suspicious Activity',
  'Fraudulent Behaviour',
  'Inappropriate Content',
] as const;

export const SESSION_COOKIE_NAME = 'metro_session';
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days
export const SESSION_REMEMBER_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days
