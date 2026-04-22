import { z } from 'zod';
import { isFreeEmailDomain } from './domainBlocklist';

// ------- shared primitives -------

const trimmedString = (max: number) => z.string().trim().min(1).max(max);

const workEmail = z
  .string()
  .trim()
  .toLowerCase()
  .email('Enter a valid email')
  .max(255)
  .refine((v) => !isFreeEmailDomain(v), { message: 'Please use your company email, not a personal address' });

// E.164 — leading +, 8-15 digits. Matches what libphonenumber would accept
// after normalization. If the client formats to national, it must prepend +country first.
const phoneE164 = z
  .string()
  .trim()
  .regex(/^\+[1-9]\d{7,14}$/, 'Enter phone as +<country><number>');

const strongPassword = z
  .string()
  .min(12, 'Password must be at least 12 characters')
  .max(200)
  .regex(/[0-9]/, 'Include at least one number')
  .regex(/[^A-Za-z0-9]/, 'Include at least one special character');

export const JOB_ROLES = [
  'property_manager',
  'facility_director',
  'insurance_adjuster',
  'corporate_security',
  'other'
] as const;

export const PORTFOLIO_SIZES = ['1-10', '11-50', '51-200', '200+'] as const;

export const JOB_ROLE_LABELS: Record<(typeof JOB_ROLES)[number], string> = {
  property_manager: 'Property Manager',
  facility_director: 'Facility Director',
  insurance_adjuster: 'Insurance Adjuster',
  corporate_security: 'Corporate Security',
  other: 'Other'
};

export const PORTFOLIO_SIZE_LABELS: Record<(typeof PORTFOLIO_SIZES)[number], string> = {
  '1-10': '1–10 properties',
  '11-50': '11–50 properties',
  '51-200': '51–200 properties',
  '200+': '200+ properties'
};

export const TERMS_VERSION = '2026-04-21';

// ------- signup -------

export const signupSchema = z
  .object({
    firstName: trimmedString(80),
    lastName: trimmedString(80),
    email: workEmail,
    phone: phoneE164,
    password: strongPassword,
    confirmPassword: z.string(),
    companyName: trimmedString(200),
    jobRole: z.enum(JOB_ROLES),
    portfolioSize: z.enum(PORTFOLIO_SIZES),
    acceptedTerms: z
      .union([z.boolean(), z.string()])
      .transform((v) => v === true || v === 'true' || v === 'on')
      .refine((v) => v === true, 'You must accept the Terms and Privacy Policy')
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match'
  });

export type SignupInput = z.infer<typeof signupSchema>;

// ------- login -------

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email').max(255),
  password: z.string().min(1, 'Enter your password').max(200),
  // HTML unchecked checkboxes don't submit a value, so FormData.get() returns
  // null. Accept anything and normalize — truthy boolean / "true" / "on"
  // become true, everything else (including null / undefined / "") is false.
  rememberMe: z.any().transform((v) => v === true || v === 'true' || v === 'on')
});

export type LoginInput = z.infer<typeof loginSchema>;

// ------- email verification -------

export const otpSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter the 6-digit code')
});

// ------- password reset -------

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email').max(255)
});

export const resetPasswordSchema = z
  .object({
    token: z.string().min(10).max(256),
    password: strongPassword,
    confirmPassword: z.string()
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match'
  });

// ------- helpers -------

/**
 * Flattens a ZodError into `{ field: message }` — one message per field,
 * first-wins. Matches the shape our form components expect.
 */
export const flattenZodErrors = (err: z.ZodError): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const issue of err.issues) {
    const path = issue.path.join('.') || '_';
    if (!(path in out)) out[path] = issue.message;
  }
  return out;
};
