import { z } from 'zod';

const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Must be a valid hex color');

const socialLinksSchema = z.object({
  facebook: z.string().url().optional(),
  twitter: z.string().url().optional(),
  instagram: z.string().url().optional(),
  linkedin: z.string().url().optional(),
}).optional();

export const orgBrandingSchema = z.object({
  primaryColor: hexColor.optional(),
  secondaryColor: hexColor.optional(),
  backgroundColor: hexColor.optional(),
  textColor: hexColor.optional(),
  fontFamily: z.string().max(100).optional(),
  logoUrl: z.string().url().optional(),
  faviconUrl: z.string().url().optional(),
  coverImageUrl: z.string().url().optional(),
  headerStyle: z.enum(['minimal', 'banner', 'hero']).optional(),
  buttonStyle: z.enum(['rounded', 'pill', 'square']).optional(),
  showPoweredBy: z.boolean().optional(),
  socialLinks: socialLinksSchema,
  thankYouMessage: z.string().max(2000).optional(),
  receiptMessage: z.string().max(2000).optional(),
});

export const brandingOverridesSchema = z.object({
  primaryColor: hexColor.optional(),
  secondaryColor: hexColor.optional(),
  backgroundColor: hexColor.optional(),
  textColor: hexColor.optional(),
  coverImageUrl: z.string().url().optional(),
  headerStyle: z.enum(['minimal', 'banner', 'hero']).optional(),
  buttonStyle: z.enum(['rounded', 'pill', 'square']).optional(),
  thankYouMessage: z.string().max(2000).optional(),
});
