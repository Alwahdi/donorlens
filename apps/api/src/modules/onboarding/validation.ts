/**
 * Onboarding Module -- Validation Schemas
 */

import { z } from 'zod';

// ---------------------------------------------------------------------------
// Step 1: Org Profile
// ---------------------------------------------------------------------------
export const saveOrgProfileSchema = z.object({
  name: z.string().min(2, 'Organization name must be at least 2 characters').max(255),
  website: z.string().url('Please enter a valid website URL').optional().or(z.literal('')),
  phone: z.string().max(50).optional(),
  logoUrl: z.string().url().optional().or(z.literal('')),
});

// ---------------------------------------------------------------------------
// Step 2: Nonprofit Details
// ---------------------------------------------------------------------------
export const saveNonprofitDetailsSchema = z.object({
  einNumber: z
    .string()
    .regex(/^\d{2}-\d{7}$/, 'EIN must be in the format XX-XXXXXXX')
    .optional()
    .or(z.literal('')),
  nonprofitType: z.enum(['501c3', '501c4', 'fiscal_sponsor', 'other']),
  missionStatement: z
    .string()
    .min(50, 'Mission statement must be at least 50 characters')
    .max(2000),
  foundedYear: z
    .number()
    .int()
    .min(1800, 'Founded year must be after 1800')
    .max(new Date().getFullYear(), 'Founded year cannot be in the future')
    .optional(),
  annualBudgetRange: z.enum(['under_100k', '100k_500k', '500k_1m', '1m_5m', 'over_5m']).optional(),
});

// ---------------------------------------------------------------------------
// Step 3: Address
// ---------------------------------------------------------------------------
export const saveAddressSchema = z.object({
  addressLine1: z.string().min(5, 'Street address is required').max(255),
  addressLine2: z.string().max(255).optional().or(z.literal('')),
  city: z.string().min(2, 'City is required').max(100),
  state: z.string().min(2, 'State is required').max(50),
  postalCode: z.string().min(3, 'Postal code is required').max(20),
  country: z.string().min(2, 'Country is required').max(100).default('US'),
});

// ---------------------------------------------------------------------------
// Step 4: Leadership / Authorized Representative
// ---------------------------------------------------------------------------
export const saveLeadershipSchema = z.object({
  title: z.string().min(2, 'Title is required (e.g. Executive Director, CEO)').max(100),
  firstName: z.string().min(1, 'First name is required').max(100),
  lastName: z.string().min(1, 'Last name is required').max(100),
  email: z.string().email('Valid email is required'),
  phone: z.string().max(50).optional().or(z.literal('')),
  isAuthorizedSigner: z.boolean().default(false),
});

// ---------------------------------------------------------------------------
// Submit for verification (Step 5)
// ---------------------------------------------------------------------------
export const submitForVerificationSchema = z.object({
  // Terms acceptance -- must be explicitly agreed
  termsAccepted: z.literal(true, {
    errorMap: () => ({ message: 'You must accept the terms of service' }),
  }),
  privacyAccepted: z.literal(true, {
    errorMap: () => ({ message: 'You must accept the privacy policy' }),
  }),
  // Self-attestation that org is a legitimate nonprofit
  attestOrganizationLegitimate: z.literal(true, {
    errorMap: () => ({ message: 'You must attest that your organization is legitimate' }),
  }),
});

// ---------------------------------------------------------------------------
// EIN Quick-Check
// ---------------------------------------------------------------------------
export const verifyEINSchema = z.object({
  ein: z
    .string()
    .regex(/^\d{2}-?\d{7}$/, 'EIN must be 9 digits (XX-XXXXXXX or XXXXXXXXX)')
    .transform((v) => v.replace('-', '')),
  orgName: z.string().min(2, 'Organization name required for matching').max(255).optional(),
});

// ---------------------------------------------------------------------------
// Admin -- Review verification
// ---------------------------------------------------------------------------
export const adminVerifySchema = z.object({
  action: z.enum(['approve', 'reject', 'request_info']),
  rejectionReason: z.string().max(1000).optional(),
  rejectionCode: z.string().max(100).optional(),
  notes: z.string().max(2000).optional(),
});

// ---------------------------------------------------------------------------
// TypeScript inference types
// ---------------------------------------------------------------------------
export type SaveOrgProfileDto = z.infer<typeof saveOrgProfileSchema>;
export type SaveNonprofitDetailsDto = z.infer<typeof saveNonprofitDetailsSchema>;
export type SaveAddressDto = z.infer<typeof saveAddressSchema>;
export type SaveLeadershipDto = z.infer<typeof saveLeadershipSchema>;
export type SubmitForVerificationDto = z.infer<typeof submitForVerificationSchema>;
export type VerifyEINDto = z.infer<typeof verifyEINSchema>;
export type AdminVerifyDto = z.infer<typeof adminVerifySchema>;
