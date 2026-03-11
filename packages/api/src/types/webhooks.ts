export type WebhookEventType =
  | 'donation.created'
  | 'donation.updated'
  | 'donation.refunded'
  | 'contact.created'
  | 'contact.updated'
  | 'contact.deleted'
  | 'campaign.created'
  | 'campaign.updated'
  | 'campaign.completed'
  | 'event.created'
  | 'event.updated'
  | 'event.attendee.registered'
  | 'event.attendee.checked_in'
  | 'form.submitted'
  | 'pledge.created'
  | 'pledge.fulfilled'
  | 'recurring_donation.created'
  | 'recurring_donation.canceled';

export type WebhookDeliveryStatus = 'pending' | 'delivered' | 'failed' | 'dead';

export interface WebhookEndpoint {
  id: string;
  organizationId: string;
  url: string;
  secret: string;
  events: WebhookEventType[];
  enabled: boolean;
  description: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface WebhookDelivery {
  id: string;
  webhookEndpointId: string;
  eventType: string;
  payload: Record<string, unknown>;
  status: WebhookDeliveryStatus;
  statusCode: number | null;
  responseBody: string | null;
  attempts: number;
  nextRetryAt: string | null;
  deliveredAt: string | null;
  createdAt: string;
}

export interface CreateWebhookInput {
  url: string;
  events: WebhookEventType[];
  description?: string;
  enabled?: boolean;
}

export interface UpdateWebhookInput {
  url?: string;
  events?: WebhookEventType[];
  description?: string;
  enabled?: boolean;
}

export interface WebhookTestResult {
  success: boolean;
  statusCode?: number;
  responseBody?: string;
  error?: string;
}
