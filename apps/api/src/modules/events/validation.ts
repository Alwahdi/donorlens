import { z } from 'zod';

function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 100);
}

export const createEventSchema = z
  .object({
    name: z.string().min(1).max(255),
    slug: z
      .string()
      .min(1)
      .max(100)
      .regex(/^[a-z0-9-]+$/)
      .optional(),
    description: z.string().optional(),
    type: z.enum(['gala', 'auction', 'walk_run', 'virtual', 'conference', 'other']).optional(),
    status: z.enum(['draft', 'published', 'cancelled', 'completed']).default('draft'),
    venue_name: z.string().optional(),
    venue_address: z.string().optional(),
    is_virtual: z.boolean().optional().default(false),
    virtual_url: z.string().url().optional(),
    start_date: z.coerce.date(),
    end_date: z.coerce.date().optional(),
    capacity: z.number().int().positive().max(1_000_000, 'Capacity cannot exceed 1,000,000').optional(),
    cover_image_url: z.string().url().optional(),
    registration_required: z.boolean().optional().default(false),
    registration_deadline: z.coerce.date().optional(),
    campaign_id: z.string().uuid().optional(),
  })
  .transform((data) => ({
    ...data,
    slug: data.slug ?? slugify(data.name),
  }));

export const updateEventSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  slug: z
    .string()
    .min(1)
    .max(100)
    .regex(/^[a-z0-9-]+$/)
    .optional(),
  description: z.string().optional(),
  type: z.enum(['gala', 'auction', 'walk_run', 'virtual', 'conference', 'other']).optional(),
  status: z.enum(['draft', 'published', 'cancelled', 'completed']).optional(),
  venue_name: z.string().optional(),
  venue_address: z.string().optional(),
  is_virtual: z.boolean().optional(),
  virtual_url: z.string().url().optional(),
  start_date: z.coerce.date().optional(),
  end_date: z.coerce.date().optional(),
  capacity: z.number().int().positive().max(1_000_000, 'Capacity cannot exceed 1,000,000').optional(),
  cover_image_url: z.string().url().optional(),
  registration_required: z.boolean().optional(),
  registration_deadline: z.coerce.date().optional(),
  campaign_id: z.string().uuid().nullable().optional(),
});

export const eventFiltersSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  status: z.enum(['draft', 'published', 'cancelled', 'completed']).optional(),
  type: z.enum(['gala', 'auction', 'walk_run', 'virtual', 'conference', 'other']).optional(),
  campaignId: z.string().uuid().optional(),
});

export const createTicketSchema = z.object({
  name: z.string().min(1).max(255),
  description: z.string().optional(),
  price: z.number().min(0).max(99_999_99, 'Price cannot exceed $99,999.99').default(0),
  capacity: z.number().int().positive().max(1_000_000, 'Capacity cannot exceed 1,000,000').optional(),
  sort_order: z.number().int().min(0).default(0),
});

export const updateTicketSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  description: z.string().optional(),
  price: z.number().min(0).max(99_999_99, 'Price cannot exceed $99,999.99').optional(),
  capacity: z.number().int().positive().max(1_000_000, 'Capacity cannot exceed 1,000,000').optional(),
  is_active: z.boolean().optional(),
  sort_order: z.number().int().min(0).optional(),
});

export const createAttendeeSchema = z.object({
  first_name: z.string().min(1).max(100),
  last_name: z.string().min(1).max(100),
  email: z.string().email(),
  phone: z.string().optional(),
  ticket_id: z.string().uuid().optional(),
  contact_id: z.string().uuid().optional(),
  notes: z.string().optional(),
});

export const updateAttendeeSchema = z.object({
  status: z.enum(['registered', 'checked_in', 'cancelled', 'no_show']).optional(),
  notes: z.string().optional(),
  check_in_date: z.coerce.date().optional(),
});

export const sendInvitationsSchema = z.object({
  contact_ids: z.array(z.string().uuid()).optional(),
  emails: z.array(z.object({
    email: z.string().email(),
    first_name: z.string().min(1).max(100).optional(),
    last_name: z.string().min(1).max(100).optional(),
  })).optional(),
  custom_message: z.string().max(1000).optional(),
  ticket_id: z.string().uuid().optional(),
}).refine(data => (data.contact_ids && data.contact_ids.length > 0) || (data.emails && data.emails.length > 0), {
  message: 'Provide at least one contact_id or email',
});

export const invitationFiltersSchema = z.object({
  status: z.enum(['pending', 'sent', 'delivered', 'opened', 'accepted', 'declined', 'maybe', 'expired']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const rsvpResponseSchema = z.object({
  response: z.enum(['accepted', 'declined', 'maybe']),
  note: z.string().max(500).optional(),
});

export const resendInvitationsSchema = z.object({
  invitation_ids: z.array(z.string().uuid()).optional(),
});

export const cloneEventSchema = z.object({
  name: z.string().min(1).max(255).optional(),
});

export const bulkStatusChangeSchema = z.object({
  event_ids: z.array(z.string().uuid()).min(1).max(50),
  target_status: z.enum(['published', 'cancelled', 'completed']),
});

export const templateFiltersSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const saveAsTemplateSchema = z.object({
  template_name: z.string().min(1).max(255),
});

export const createFromTemplateSchema = z.object({
  name: z.string().min(1).max(255),
  start_date: z.coerce.date(),
  end_date: z.coerce.date().optional(),
  venue_name: z.string().optional(),
  venue_address: z.string().optional(),
});

export const activityFiltersSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export const joinWaitlistSchema = z.object({
  first_name: z.string().min(1).max(255),
  last_name: z.string().min(1).max(255),
  email: z.string().email(),
  phone: z.string().max(50).optional(),
  ticket_id: z.string().uuid().optional(),
  contact_id: z.string().uuid().optional(),
  notes: z.string().optional(),
});

export type CreateEventDto = z.infer<typeof createEventSchema>;
export type UpdateEventDto = z.infer<typeof updateEventSchema>;
export type EventFiltersDto = z.infer<typeof eventFiltersSchema>;
export type CreateTicketDto = z.infer<typeof createTicketSchema>;
export type UpdateTicketDto = z.infer<typeof updateTicketSchema>;
export type CreateAttendeeDto = z.infer<typeof createAttendeeSchema>;
export type UpdateAttendeeDto = z.infer<typeof updateAttendeeSchema>;
export type SendInvitationsDto = z.infer<typeof sendInvitationsSchema>;
export type InvitationFiltersDto = z.infer<typeof invitationFiltersSchema>;
export type RsvpResponseDto = z.infer<typeof rsvpResponseSchema>;
export type ResendInvitationsDto = z.infer<typeof resendInvitationsSchema>;
export type CloneEventDto = z.infer<typeof cloneEventSchema>;
export type BulkStatusChangeDto = z.infer<typeof bulkStatusChangeSchema>;
export type TemplateFiltersDto = z.infer<typeof templateFiltersSchema>;
export type SaveAsTemplateDto = z.infer<typeof saveAsTemplateSchema>;
export type CreateFromTemplateDto = z.infer<typeof createFromTemplateSchema>;
export type ActivityFiltersDto = z.infer<typeof activityFiltersSchema>;
export type JoinWaitlistDto = z.infer<typeof joinWaitlistSchema>;
