import { z } from 'zod';

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const orgListSchema = paginationSchema.extend({
  status: z.enum(['not_submitted', 'pending', 'verified', 'rejected', 'suspended']).optional(),
  search: z.string().max(200).optional(),
});

export const userListSchema = paginationSchema.extend({
  search: z.string().max(200).optional(),
});

export const donationListSchema = paginationSchema.extend({
  organizationId: z.string().uuid().optional(),
  status: z.enum(['completed', 'pending', 'failed', 'refunded']).optional(),
  minAmount: z.coerce.number().min(0).optional(),
  maxAmount: z.coerce.number().min(0).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

export const eventListSchema = paginationSchema.extend({
  organizationId: z.string().uuid().optional(),
  status: z.enum(['draft', 'published', 'cancelled', 'completed']).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

export const contactListSchema = paginationSchema.extend({
  organizationId: z.string().uuid().optional(),
  donorStatus: z.enum(['active', 'lapsed', 'new', 'major', 'recurring']).optional(),
  search: z.string().max(200).optional(),
});

export const auditLogListSchema = paginationSchema.extend({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  action: z.string().max(100).optional(),
  targetType: z.enum(['organization', 'user', 'verification', 'system']).optional(),
});

export const verificationListSchema = paginationSchema.extend({
  status: z.enum(['pending', 'verified', 'rejected', 'info_requested']).default('pending'),
});

export const reviewVerificationSchema = z.object({
  action: z.enum(['approve', 'reject', 'request_info']),
  rejectionReason: z.string().max(2000).optional(),
  notes: z.string().max(2000).optional(),
});

export const suspendOrgSchema = z.object({
  reason: z.string().max(2000).optional(),
});

export const disableUserSchema = z.object({
  reason: z.string().max(2000).optional(),
});

export const updateOrgSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  email: z.string().email().optional(),
  phone: z.string().max(50).optional(),
  website: z.string().url().optional(),
  missionStatement: z.string().max(5000).optional(),
  einNumber: z.string().max(20).optional(),
}).refine(data => Object.keys(data).length > 0, { message: 'At least one field required' });

export const updateMemberRoleSchema = z.object({
  role: z.enum(['admin', 'member', 'viewer']),
});

export const revenueQuerySchema = z.object({
  period: z.enum(['3m', '6m', '12m', '24m']).default('12m'),
});

export type OrgListDto = z.infer<typeof orgListSchema>;
export type UserListDto = z.infer<typeof userListSchema>;
export type DonationListDto = z.infer<typeof donationListSchema>;
export type EventListDto = z.infer<typeof eventListSchema>;
export type ContactListDto = z.infer<typeof contactListSchema>;
export type AuditLogListDto = z.infer<typeof auditLogListSchema>;
export type ReviewVerificationDto = z.infer<typeof reviewVerificationSchema>;
export type UpdateOrgDto = z.infer<typeof updateOrgSchema>;
export type UpdateMemberRoleDto = z.infer<typeof updateMemberRoleSchema>;
