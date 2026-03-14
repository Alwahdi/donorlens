/**
 * Database Helper for Tests
 *
 * Provides utilities for seeding test data and cleanup.
 */

import { randomUUID } from 'crypto';
import { pool } from '../../src/infrastructure/database/client.js';
import bcrypt from 'bcrypt';

// =============================================================================
// Types
// =============================================================================

export interface SeededOrganization {
  id: string;
  name: string;
  slug: string;
  createdAt: Date;
}

export interface SeededUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  passwordHash: string;
  organizationId: string;
  role: string;
  createdAt: Date;
}

export interface SeededContact {
  id: string;
  organizationId: string;
  firstName: string;
  lastName: string;
  email: string;
}

export interface SeededDonation {
  id: string;
  organizationId: string;
  amountCents: number;
  currency: string;
  status: string;
}

export interface SeededEvent {
  id: string;
  organizationId: string;
  name: string;
  status: string;
}

export interface SeededCampaign {
  id: string;
  organizationId: string;
  name: string;
  slug: string;
  status: string;
}

export interface SeededFullOrg {
  org: SeededOrganization;
  owner: SeededUser;
}

// =============================================================================
// Full Org Seeding (org + owner + membership in one call)
// =============================================================================

export async function seedFullOrg(overrides?: {
  orgId?: string;
  orgName?: string;
  userEmail?: string;
  userName?: string;
}): Promise<SeededFullOrg> {
  const orgId = overrides?.orgId || randomUUID();
  const org = await seedOrganization({
    id: orgId,
    name: overrides?.orgName || 'Test Organization',
  });
  const owner = await seedUser(org.id, {
    email: overrides?.userEmail || `owner-${randomUUID().substring(0, 8)}@example.com`,
    firstName: overrides?.userName?.split(' ')[0] || 'Test',
    lastName: overrides?.userName?.split(' ')[1] || 'Owner',
    role: 'owner',
  });
  return { org, owner };
}

// =============================================================================
// Organization Seeding
// =============================================================================

export async function seedOrganization(
  overrides?: Partial<SeededOrganization>
): Promise<SeededOrganization> {
  const id = overrides?.id || randomUUID();
  const name = overrides?.name || 'Test Organization';
  const slug = overrides?.slug || `test-org-${randomUUID().substring(0, 8)}`;

  const result = await pool.query<{
    id: string;
    name: string;
    slug: string;
    created_at: Date;
  }>(
    `INSERT INTO organizations (id, name, slug, created_at, updated_at)
     VALUES ($1, $2, $3, NOW(), NOW())
     RETURNING id, name, slug, created_at`,
    [id, name, slug]
  );

  const row = result.rows[0];
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    createdAt: new Date(row.created_at),
  };
}

// =============================================================================
// User Seeding
// =============================================================================

export async function seedUser(
  organizationId: string,
  overrides?: Partial<SeededUser>
): Promise<SeededUser> {
  const id = overrides?.id || randomUUID();
  const email = overrides?.email || `test-${randomUUID().substring(0, 8)}@example.com`;
  const firstName = overrides?.firstName || 'Test';
  const lastName = overrides?.lastName || 'User';
  const password = 'Test123!@#';
  const passwordHash = overrides?.passwordHash || (await bcrypt.hash(password, 10));
  const role = overrides?.role || 'owner';

  const userResult = await pool.query<{
    id: string;
    email: string;
    first_name: string;
    last_name: string;
    created_at: Date;
  }>(
    `INSERT INTO users (id, email, first_name, last_name, password_hash, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
     RETURNING id, email, first_name, last_name, created_at`,
    [id, email, firstName, lastName, passwordHash]
  );

  await pool.query(
    `INSERT INTO organization_members (user_id, organization_id, role, created_at, updated_at)
     VALUES ($1, $2, $3, NOW(), NOW())
     ON CONFLICT (user_id, organization_id) DO NOTHING`,
    [id, organizationId, role]
  );

  const row = userResult.rows[0];
  return {
    id: row.id,
    email: row.email,
    firstName: row.first_name,
    lastName: row.last_name,
    passwordHash,
    organizationId,
    role,
    createdAt: new Date(row.created_at),
  };
}

// =============================================================================
// Domain Entity Seeding
// =============================================================================

export async function seedContact(
  organizationId: string,
  overrides?: Partial<SeededContact>
): Promise<SeededContact> {
  const id = overrides?.id || randomUUID();
  const firstName = overrides?.firstName || 'Test';
  const lastName = overrides?.lastName || 'Contact';
  const email = overrides?.email || `contact-${Date.now()}@example.com`;

  await pool.query(
    `INSERT INTO contacts (id, organization_id, first_name, last_name, email, donor_status, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, 'prospect', NOW(), NOW())`,
    [id, organizationId, firstName, lastName, email]
  );

  return { id, organizationId, firstName, lastName, email };
}

export async function seedDonation(
  organizationId: string,
  contactId?: string,
  overrides?: Partial<SeededDonation & { donorName?: string }>
): Promise<SeededDonation> {
  const id = overrides?.id || randomUUID();
  const amount = (overrides?.amountCents || 10000) / 100;
  const currency = overrides?.currency || 'usd';
  const status = overrides?.status || 'completed';

  await pool.query(
    `INSERT INTO donations (id, organization_id, contact_id, amount, currency, payment_method, status, date, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW(), NOW())`,
    [id, organizationId, contactId || null, amount, currency, 'check', status]
  );

  return { id, organizationId, amountCents: amount * 100, currency, status };
}

export async function seedEvent(
  organizationId: string,
  overrides?: Partial<SeededEvent & { slug?: string }>
): Promise<SeededEvent> {
  const id = overrides?.id || randomUUID();
  const name = overrides?.name || 'Test Event';
  const slug = overrides?.slug || `test-event-${randomUUID().substring(0, 8)}`;
  const status = overrides?.status || 'published';

  await pool.query(
    `INSERT INTO events (id, organization_id, name, slug, status, start_date, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, NOW() + INTERVAL '30 days', NOW(), NOW())`,
    [id, organizationId, name, slug, status]
  );

  return { id, organizationId, name, status };
}

export async function seedCampaign(
  organizationId: string,
  overrides?: Partial<SeededCampaign>
): Promise<SeededCampaign> {
  const id = overrides?.id || randomUUID();
  const name = overrides?.name || 'Test Campaign';
  const slug = overrides?.slug || `test-campaign-${randomUUID().substring(0, 8)}`;
  const status = overrides?.status || 'active';

  await pool.query(
    `INSERT INTO campaigns (id, organization_id, name, slug, status, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, NOW(), NOW())`,
    [id, organizationId, name, slug, status]
  );

  return { id, organizationId, name, slug, status };
}

export async function seedEventTicket(
  eventId: string,
  overrides?: Partial<{
    id: string;
    name: string;
    price: number;
    capacity: number;
    quantity: number;
  }>
): Promise<{ id: string; eventId: string; name: string }> {
  const id = overrides?.id || randomUUID();
  const name = overrides?.name || 'General Admission';
  const price = overrides?.price ?? 0;
  const capacity = overrides?.capacity ?? overrides?.quantity ?? 100;

  await pool.query(
    `INSERT INTO event_tickets (id, event_id, name, price, capacity, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, NOW(), NOW())`,
    [id, eventId, name, price, capacity]
  );

  return { id, eventId, name };
}

export async function seedEventAttendee(
  eventId: string,
  ticketId: string,
  overrides?: Partial<{
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    status: string;
  }>
): Promise<{ id: string; eventId: string }> {
  const id = overrides?.id || randomUUID();
  const firstName = overrides?.firstName || 'Test';
  const lastName = overrides?.lastName || 'Attendee';
  const email = overrides?.email || `attendee-${Date.now()}@example.com`;
  const status = overrides?.status || 'registered';

  await pool.query(
    `INSERT INTO event_attendees (id, event_id, ticket_id, first_name, last_name, email, status, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())`,
    [id, eventId, ticketId, firstName, lastName, email, status]
  );

  return { id, eventId };
}

// =============================================================================
// Task Seeding
// =============================================================================

export interface SeededTask {
  id: string;
  organizationId: string;
  title: string;
  status: string;
  priority: string;
}

export async function seedTask(
  organizationId: string,
  userId: string,
  overrides?: Partial<{
    id: string;
    title: string;
    description: string;
    status: string;
    priority: string;
    contactId: string;
    assignedTo: string;
    dueDate: string;
    tags: string[];
  }>
): Promise<SeededTask> {
  const id = overrides?.id || randomUUID();
  const title = overrides?.title || 'Test Task';
  const status = overrides?.status || 'open';
  const priority = overrides?.priority || 'medium';

  await pool.query(
    `INSERT INTO tasks (id, organization_id, created_by, title, description, status, priority, contact_id, assigned_to, due_date, tags, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW(), NOW())`,
    [
      id,
      organizationId,
      userId,
      title,
      overrides?.description ?? null,
      status,
      priority,
      overrides?.contactId ?? null,
      overrides?.assignedTo ?? null,
      overrides?.dueDate ?? null,
      overrides?.tags ?? '{}',
    ]
  );

  return { id, organizationId, title, status, priority };
}

// =============================================================================
// Segment Seeding
// =============================================================================

export interface SeededSegment {
  id: string;
  organizationId: string;
  name: string;
}

export async function seedSegment(
  organizationId: string,
  userId: string,
  overrides?: Partial<{
    id: string;
    name: string;
    description: string;
    rules: any;
    isDynamic: boolean;
  }>
): Promise<SeededSegment> {
  const id = overrides?.id || randomUUID();
  const name = overrides?.name || 'Test Segment';

  await pool.query(
    `INSERT INTO segments (id, organization_id, name, description, rules, is_dynamic, created_by, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())`,
    [
      id,
      organizationId,
      name,
      overrides?.description ?? null,
      JSON.stringify(overrides?.rules ?? { combinator: 'and', rules: [] }),
      overrides?.isDynamic ?? true,
      userId,
    ]
  );

  return { id, organizationId, name };
}

export async function seedSegmentMember(segmentId: string, contactId: string): Promise<void> {
  await pool.query(
    `INSERT INTO segment_members (segment_id, contact_id, added_at) VALUES ($1, $2, NOW())`,
    [segmentId, contactId]
  );
}

// =============================================================================
// Workflow Seeding
// =============================================================================

export interface SeededWorkflow {
  id: string;
  organizationId: string;
  name: string;
  status: string;
  triggerType: string;
}

export async function seedWorkflow(
  organizationId: string,
  userId: string,
  overrides?: Partial<{
    id: string;
    name: string;
    description: string;
    status: string;
    triggerType: string;
    triggerConfig: any;
    steps: any[];
  }>
): Promise<SeededWorkflow> {
  const id = overrides?.id || randomUUID();
  const name = overrides?.name || 'Test Workflow';
  const status = overrides?.status || 'draft';
  const triggerType = overrides?.triggerType || 'manual';

  await pool.query(
    `INSERT INTO workflows (id, organization_id, name, description, status, trigger_type, trigger_config, steps, created_by, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW(), NOW())`,
    [
      id,
      organizationId,
      name,
      overrides?.description ?? null,
      status,
      triggerType,
      JSON.stringify(overrides?.triggerConfig ?? {}),
      JSON.stringify(overrides?.steps ?? []),
      userId,
    ]
  );

  return { id, organizationId, name, status, triggerType };
}

export interface SeededWorkflowRun {
  id: string;
  workflowId: string;
  status: string;
}

export async function seedWorkflowRun(
  workflowId: string,
  overrides?: Partial<{
    id: string;
    contactId: string;
    status: string;
  }>
): Promise<SeededWorkflowRun> {
  const id = overrides?.id || randomUUID();
  const status = overrides?.status || 'running';

  await pool.query(
    `INSERT INTO workflow_runs (id, workflow_id, contact_id, status, current_step, step_results, started_at)
     VALUES ($1, $2, $3, $4, 0, '[]', NOW())`,
    [id, workflowId, overrides?.contactId ?? null, status]
  );

  return { id, workflowId, status };
}

// =============================================================================
// Payment Method & Offline Report Seeding
// =============================================================================

export interface SeededPaymentMethod {
  id: string;
  organizationId: string;
  method: string;
  enabled: boolean;
}

export async function seedPaymentMethod(
  organizationId: string,
  overrides?: Partial<{
    id: string;
    method: string;
    enabled: boolean;
    displayName: string;
    instructions: string;
    accountIdentifier: string;
    checkPayableTo: string;
    checkMailAddress: string;
    sortOrder: number;
  }>
): Promise<SeededPaymentMethod> {
  const id = overrides?.id || randomUUID();
  const method = overrides?.method || 'check';
  const enabled = overrides?.enabled ?? true;

  await pool.query(
    `INSERT INTO organization_payment_methods (id, organization_id, method, enabled, display_name, instructions, account_identifier, check_payable_to, check_mail_address, sort_order, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), NOW())`,
    [
      id,
      organizationId,
      method,
      enabled,
      overrides?.displayName ?? null,
      overrides?.instructions ?? null,
      overrides?.accountIdentifier ?? null,
      overrides?.checkPayableTo ?? null,
      overrides?.checkMailAddress ?? null,
      overrides?.sortOrder ?? 0,
    ]
  );

  return { id, organizationId, method, enabled };
}

export interface SeededOfflineReport {
  id: string;
  organizationId: string;
  campaignId: string | null;
  donorName: string;
  amountCents: number;
  reviewStatus: string;
}

export async function seedOfflineReport(
  organizationId: string,
  overrides?: Partial<{
    id: string;
    campaignId: string;
    donorName: string;
    donorEmail: string;
    donorPhone: string;
    paymentMethod: string;
    amountCents: number;
    transactionRef: string;
    paidAt: Date;
    notes: string;
    reviewStatus: string;
    reviewedBy: string;
    reviewNotes: string;
    donationId: string;
  }>
): Promise<SeededOfflineReport> {
  const id = overrides?.id || randomUUID();
  const donorName = overrides?.donorName || 'Test Donor';
  const amountCents = overrides?.amountCents || 5000;
  const reviewStatus = overrides?.reviewStatus || 'pending';
  const campaignId = overrides?.campaignId ?? null;

  await pool.query(
    `INSERT INTO offline_payment_reports (id, organization_id, campaign_id, donor_name, donor_email, donor_phone, payment_method, amount_cents, transaction_ref, paid_at, notes, review_status, reviewed_by, review_notes, donation_id, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, NOW(), NOW())`,
    [
      id,
      organizationId,
      campaignId,
      donorName,
      overrides?.donorEmail ?? null,
      overrides?.donorPhone ?? null,
      overrides?.paymentMethod || 'zelle',
      amountCents,
      overrides?.transactionRef ?? null,
      overrides?.paidAt ?? new Date(),
      overrides?.notes ?? null,
      reviewStatus,
      overrides?.reviewedBy ?? null,
      overrides?.reviewNotes ?? null,
      overrides?.donationId ?? null,
    ]
  );

  return { id, organizationId, campaignId, donorName, amountCents, reviewStatus };
}

// =============================================================================
// API Key Seeding
// =============================================================================

export async function seedApiKey(
  organizationId: string,
  userId: string,
  overrides?: Partial<{
    id: string;
    name: string;
    keyPrefix: string;
    keyHash: string;
    scopes: string[];
    isActive: boolean;
  }>
): Promise<{ id: string; organizationId: string; name: string }> {
  const id = overrides?.id || randomUUID();
  const name = overrides?.name || 'Test API Key';
  const keyPrefix = overrides?.keyPrefix || 'dlk_test';
  const keyHash = overrides?.keyHash || randomUUID();

  await pool.query(
    `INSERT INTO api_keys (id, organization_id, name, key_prefix, key_hash, scopes, is_active, created_by, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW())`,
    [
      id,
      organizationId,
      name,
      keyPrefix,
      keyHash,
      overrides?.scopes ?? ['contacts:read'],
      overrides?.isActive ?? true,
      userId,
    ]
  );

  return { id, organizationId, name };
}

// =============================================================================
// Webhook Endpoint Seeding
// =============================================================================

export async function seedWebhookEndpoint(
  organizationId: string,
  overrides?: Partial<{
    id: string;
    url: string;
    secret: string;
    events: string[];
    description: string;
    enabled: boolean;
  }>
): Promise<{ id: string; organizationId: string; url: string }> {
  const id = overrides?.id || randomUUID();
  const url = overrides?.url || 'https://example.com/webhook';
  const secret = overrides?.secret || `whsec_${randomUUID()}`;

  await pool.query(
    `INSERT INTO webhook_endpoints (id, organization_id, url, secret, events, description, enabled, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())`,
    [
      id,
      organizationId,
      url,
      secret,
      JSON.stringify(overrides?.events ?? ['donation.created']),
      overrides?.description ?? null,
      overrides?.enabled ?? true,
    ]
  );

  return { id, organizationId, url };
}

// =============================================================================
// Form Seeding
// =============================================================================

export async function seedForm(
  organizationId: string,
  overrides?: Partial<{
    id: string;
    name: string;
    slug: string;
    type: string;
    status: string;
    fields: any;
    settings: any;
    campaignId: string;
    createdBy: string;
  }>
): Promise<{ id: string; organizationId: string; name: string; slug: string; status: string }> {
  const id = overrides?.id || randomUUID();
  const name = overrides?.name || 'Test Form';
  const slug = overrides?.slug || `test-form-${randomUUID().substring(0, 8)}`;
  const status = overrides?.status || 'active';

  await pool.query(
    `INSERT INTO forms (id, organization_id, name, slug, type, status, fields, settings, campaign_id, created_by, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), NOW())`,
    [
      id,
      organizationId,
      name,
      slug,
      overrides?.type ?? 'donation',
      status,
      JSON.stringify(overrides?.fields ?? []),
      JSON.stringify(overrides?.settings ?? {}),
      overrides?.campaignId ?? null,
      overrides?.createdBy ?? null,
    ]
  );

  return { id, organizationId, name, slug, status };
}

export async function seedFormSubmission(
  formId: string,
  organizationId: string,
  overrides?: Partial<{
    id: string;
    data: any;
    contactId: string;
    ipAddress: string;
  }>
): Promise<{ id: string; formId: string }> {
  const id = overrides?.id || randomUUID();

  await pool.query(
    `INSERT INTO form_submissions (id, form_id, organization_id, data, contact_id, ip_address, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, NOW())`,
    [
      id,
      formId,
      organizationId,
      JSON.stringify(overrides?.data ?? { name: 'Test' }),
      overrides?.contactId ?? null,
      overrides?.ipAddress ?? null,
    ]
  );

  return { id, formId };
}

// =============================================================================
// Pledge Seeding
// =============================================================================

export async function seedPledge(
  organizationId: string,
  contactId: string,
  overrides?: Partial<{
    id: string;
    totalAmount: number;
    paidAmount: number;
    status: string;
    schedule: string;
    campaignId: string;
    startDate: string;
    createdBy: string;
  }>
): Promise<{
  id: string;
  organizationId: string;
  contactId: string;
  totalAmount: number;
  status: string;
}> {
  const id = overrides?.id || randomUUID();
  const totalAmount = overrides?.totalAmount ?? 1000;
  const status = overrides?.status ?? 'active';

  await pool.query(
    `INSERT INTO pledges (id, organization_id, contact_id, campaign_id, total_amount, paid_amount, status, schedule, start_date, created_by, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), NOW())`,
    [
      id,
      organizationId,
      contactId,
      overrides?.campaignId ?? null,
      totalAmount,
      overrides?.paidAmount ?? 0,
      status,
      overrides?.schedule ?? 'monthly',
      overrides?.startDate ?? new Date().toISOString().split('T')[0],
      overrides?.createdBy ?? null,
    ]
  );

  return { id, organizationId, contactId, totalAmount, status };
}

export async function seedPledgeInstallment(
  pledgeId: string,
  organizationId: string,
  overrides?: Partial<{
    id: string;
    amount: number;
    dueDate: string;
    status: string;
    paidAmount: number;
  }>
): Promise<{ id: string; pledgeId: string }> {
  const id = overrides?.id || randomUUID();

  await pool.query(
    `INSERT INTO pledge_installments (id, pledge_id, organization_id, amount, due_date, status, paid_amount, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())`,
    [
      id,
      pledgeId,
      organizationId,
      overrides?.amount ?? 100,
      overrides?.dueDate ?? new Date().toISOString().split('T')[0],
      overrides?.status ?? 'pending',
      overrides?.paidAmount ?? 0,
    ]
  );

  return { id, pledgeId };
}

// =============================================================================
// Recurring Donation Seeding
// =============================================================================

export async function seedRecurringDonation(
  organizationId: string,
  overrides?: Partial<{
    id: string;
    contactId: string;
    campaignId: string;
    stripeSubscriptionId: string;
    stripeCustomerId: string;
    stripeAccountId: string;
    amountCents: number;
    frequency: string;
    status: string;
    donorEmail: string;
    donorName: string;
    portalTokenHash: string;
  }>
): Promise<{ id: string; organizationId: string; status: string }> {
  const id = overrides?.id || randomUUID();
  const status = overrides?.status ?? 'active';

  await pool.query(
    `INSERT INTO recurring_donation_subscriptions (id, organization_id, contact_id, campaign_id, stripe_subscription_id, stripe_customer_id, stripe_account_id, amount_cents, frequency, currency, status, donor_email, donor_name, portal_token_hash, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'usd', $10, $11, $12, $13, NOW(), NOW())`,
    [
      id,
      organizationId,
      overrides?.contactId ?? null,
      overrides?.campaignId ?? null,
      overrides?.stripeSubscriptionId ?? `sub_test_${randomUUID().substring(0, 8)}`,
      overrides?.stripeCustomerId ?? `cus_test_${randomUUID().substring(0, 8)}`,
      overrides?.stripeAccountId ?? `acct_test_${randomUUID().substring(0, 8)}`,
      overrides?.amountCents ?? 5000,
      overrides?.frequency ?? 'monthly',
      status,
      overrides?.donorEmail ?? 'donor@example.com',
      overrides?.donorName ?? 'Test Donor',
      overrides?.portalTokenHash ?? null,
    ]
  );

  return { id, organizationId, status };
}

// =============================================================================
// Matching Gift Seeding
// =============================================================================

export async function seedMatchingGiftCompany(
  overrides?: Partial<{
    id: string;
    name: string;
    domain: string;
    matchRatio: number;
    isActive: boolean;
  }>
): Promise<{ id: string; name: string }> {
  const id = overrides?.id || randomUUID();
  const name = overrides?.name || 'Test Corp';

  await pool.query(
    `INSERT INTO matching_gift_companies (id, name, domain, match_ratio, is_active, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, NOW(), NOW())`,
    [
      id,
      name,
      overrides?.domain ?? 'testcorp.com',
      overrides?.matchRatio ?? 1.0,
      overrides?.isActive ?? true,
    ]
  );

  return { id, name };
}

export async function seedMatchingGiftRequest(
  organizationId: string,
  donationId: string,
  companyId: string,
  overrides?: Partial<{
    id: string;
    contactId: string;
    companyName: string;
    status: string;
    estimatedAmount: number;
    createdBy: string;
  }>
): Promise<{ id: string; organizationId: string; status: string }> {
  const id = overrides?.id || randomUUID();
  const status = overrides?.status ?? 'pending';

  await pool.query(
    `INSERT INTO matching_gift_requests (id, organization_id, donation_id, contact_id, company_id, company_name, status, estimated_amount, created_by, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW(), NOW())`,
    [
      id,
      organizationId,
      donationId,
      overrides?.contactId ?? null,
      companyId,
      overrides?.companyName ?? 'Test Corp',
      status,
      overrides?.estimatedAmount ?? null,
      overrides?.createdBy ?? null,
    ]
  );

  return { id, organizationId, status };
}

// =============================================================================
// Notification Seeding
// =============================================================================

export async function seedNotification(
  organizationId: string,
  overrides?: Partial<{
    id: string;
    userId: string;
    type: string;
    title: string;
    message: string;
    category: string;
    read: boolean;
    data: any;
  }>
): Promise<{ id: string; organizationId: string; title: string }> {
  const id = overrides?.id || randomUUID();
  const title = overrides?.title || 'Test Notification';

  await pool.query(
    `INSERT INTO notifications (id, organization_id, user_id, type, title, message, category, read, data, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())`,
    [
      id,
      organizationId,
      overrides?.userId ?? null,
      overrides?.type ?? 'info',
      title,
      overrides?.message ?? 'Test notification message',
      overrides?.category ?? 'system',
      overrides?.read ?? false,
      overrides?.data ? JSON.stringify(overrides.data) : null,
    ]
  );

  return { id, organizationId, title };
}

// =============================================================================
// Saved View Seeding
// =============================================================================

export async function seedSavedView(
  userId: string,
  organizationId: string,
  overrides?: Partial<{
    id: string;
    module: string;
    name: string;
    state: any;
    isDefault: boolean;
    sortOrder: number;
  }>
): Promise<{ id: string; module: string; name: string }> {
  const id = overrides?.id || randomUUID();
  const name = overrides?.name || 'Test View';
  const module = overrides?.module || 'contacts';

  await pool.query(
    `INSERT INTO saved_views (id, user_id, organization_id, module, name, state, is_default, sort_order, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW())`,
    [
      id,
      userId,
      organizationId,
      module,
      name,
      JSON.stringify(overrides?.state ?? {}),
      overrides?.isDefault ?? false,
      overrides?.sortOrder ?? 0,
    ]
  );

  return { id, module, name };
}

// =============================================================================
// SSO Configuration Seeding
// =============================================================================

export async function seedSsoConfiguration(
  organizationId: string,
  overrides?: Partial<{
    id: string;
    provider: string;
    providerType: string;
    clientId: string;
    issuerUrl: string;
    enabled: boolean;
  }>
): Promise<{ id: string; organizationId: string }> {
  const id = overrides?.id || randomUUID();

  await pool.query(
    `INSERT INTO sso_configurations (id, organization_id, provider, provider_type, client_id, issuer_url, enabled, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())`,
    [
      id,
      organizationId,
      overrides?.provider ?? 'test-provider',
      overrides?.providerType ?? 'oidc',
      overrides?.clientId ?? 'test-client-id',
      overrides?.issuerUrl ?? 'https://idp.example.com',
      overrides?.enabled ?? false,
    ]
  );

  return { id, organizationId };
}

// =============================================================================
// Active Session Seeding
// =============================================================================

export async function seedActiveSession(
  userId: string,
  organizationId: string,
  overrides?: Partial<{
    id: string;
    deviceType: string;
    browser: string;
    os: string;
    ipAddress: string;
  }>
): Promise<{ id: string; userId: string }> {
  const id = overrides?.id || randomUUID();

  await pool.query(
    `INSERT INTO active_sessions (id, user_id, organization_id, device_type, browser, os, ip_address, last_active_at, created_at, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW(), NOW() + INTERVAL '30 days')`,
    [
      id,
      userId,
      organizationId,
      overrides?.deviceType ?? 'desktop',
      overrides?.browser ?? 'Chrome',
      overrides?.os ?? 'Windows',
      overrides?.ipAddress ?? '127.0.0.1',
    ]
  );

  return { id, userId };
}

// =============================================================================
// Tour Progress Seeding
// =============================================================================

export async function seedTourProgress(
  userId: string,
  organizationId: string,
  overrides?: Partial<{
    id: string;
    track: string;
    currentStep: number;
    completedSteps: number[];
    status: string;
  }>
): Promise<{ id: string; track: string; status: string }> {
  const id = overrides?.id || randomUUID();
  const track = overrides?.track ?? 'getting-started';
  const status = overrides?.status ?? 'not_started';

  await pool.query(
    `INSERT INTO tour_progress (id, user_id, organization_id, track, current_step, completed_steps, status, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())`,
    [
      id,
      userId,
      organizationId,
      track,
      overrides?.currentStep ?? 0,
      JSON.stringify(overrides?.completedSteps ?? []),
      status,
    ]
  );

  return { id, track, status };
}

// =============================================================================
// Receipt Settings Seeding
// =============================================================================

export async function seedReceiptSettings(
  organizationId: string,
  overrides?: Partial<{
    id: string;
    headerText: string;
    footerText: string;
    legalText: string;
    receiptPrefix: string;
  }>
): Promise<{ id: string; organizationId: string }> {
  const id = overrides?.id || randomUUID();

  await pool.query(
    `INSERT INTO receipt_settings (id, organization_id, header_text, footer_text, legal_text, receipt_prefix, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
     ON CONFLICT (organization_id) DO UPDATE SET header_text = EXCLUDED.header_text`,
    [
      id,
      organizationId,
      overrides?.headerText ?? null,
      overrides?.footerText ?? null,
      overrides?.legalText ?? null,
      overrides?.receiptPrefix ?? 'RCP',
    ]
  );

  return { id, organizationId };
}

// =============================================================================
// Compliance Seeding
// =============================================================================

export async function seedDataRequest(
  organizationId: string,
  userId: string,
  overrides?: Partial<{
    id: string;
    contactId: string;
    contactEmail: string;
    type: string;
    status: string;
  }>
): Promise<{ id: string; organizationId: string; type: string; status: string }> {
  const id = overrides?.id || randomUUID();
  const type = overrides?.type ?? 'export';
  const status = overrides?.status ?? 'pending';

  await pool.query(
    `INSERT INTO data_requests (id, organization_id, contact_id, contact_email, type, status, requested_by, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())`,
    [
      id,
      organizationId,
      overrides?.contactId ?? null,
      overrides?.contactEmail ?? 'test@example.com',
      type,
      status,
      userId,
    ]
  );

  return { id, organizationId, type, status };
}

export async function seedConsentRecord(
  organizationId: string,
  contactId: string,
  overrides?: Partial<{
    id: string;
    consentType: string;
    granted: boolean;
    source: string;
  }>
): Promise<{ id: string }> {
  const id = overrides?.id || randomUUID();

  await pool.query(
    `INSERT INTO consent_records (id, organization_id, contact_id, consent_type, granted, granted_at, source, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, NOW(), $6, NOW(), NOW())`,
    [
      id,
      organizationId,
      contactId,
      overrides?.consentType ?? 'email_marketing',
      overrides?.granted ?? true,
      overrides?.source ?? 'dashboard',
    ]
  );

  return { id };
}

// =============================================================================
// Email Preferences Seeding
// =============================================================================

export async function seedEmailSuppression(
  organizationId: string,
  overrides?: Partial<{
    id: string;
    email: string;
    reason: string;
  }>
): Promise<{ id: string; email: string }> {
  const id = overrides?.id || randomUUID();
  const email = overrides?.email || `suppressed-${Date.now()}@example.com`;

  await pool.query(
    `INSERT INTO email_suppressions (id, organization_id, email, reason, created_at)
     VALUES ($1, $2, $3, $4, NOW())`,
    [id, organizationId, email, overrides?.reason ?? 'hard_bounce']
  );

  return { id, email };
}

export async function seedEmailPreference(
  organizationId: string,
  overrides?: Partial<{
    id: string;
    email: string;
    donationReceipts: boolean;
    campaignUpdates: boolean;
    eventInvites: boolean;
    newsletters: boolean;
    frequency: string;
  }>
): Promise<{ id: string; email: string }> {
  const id = overrides?.id || randomUUID();
  const email = overrides?.email || `prefs-${Date.now()}@example.com`;

  await pool.query(
    `INSERT INTO email_preferences (id, organization_id, email, donation_receipts, campaign_updates, event_invites, newsletters, frequency, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())`,
    [
      id,
      organizationId,
      email,
      overrides?.donationReceipts ?? true,
      overrides?.campaignUpdates ?? true,
      overrides?.eventInvites ?? true,
      overrides?.newsletters ?? true,
      overrides?.frequency ?? 'immediate',
    ]
  );

  return { id, email };
}

// =============================================================================
// Bulk Operation Seeding
// =============================================================================

export async function seedBulkOperation(
  organizationId: string,
  userId: string,
  overrides?: Partial<{
    id: string;
    operation: string;
    resourceType: string;
    totalCount: number;
    processedCount: number;
    status: string;
    input: any;
  }>
): Promise<{ id: string; organizationId: string; status: string }> {
  const id = overrides?.id || randomUUID();
  const status = overrides?.status ?? 'completed';

  await pool.query(
    `INSERT INTO bulk_operations (id, organization_id, user_id, operation, resource_type, total_count, processed_count, status, input, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())`,
    [
      id,
      organizationId,
      userId,
      overrides?.operation ?? 'update',
      overrides?.resourceType ?? 'contact',
      overrides?.totalCount ?? 10,
      overrides?.processedCount ?? 10,
      status,
      JSON.stringify(overrides?.input ?? {}),
    ]
  );

  return { id, organizationId, status };
}

// =============================================================================
// Platform Admin Seeding
// =============================================================================

export async function seedPlatformAdmin(userId: string): Promise<void> {
  await pool.query(
    `INSERT INTO platform_admins (id, user_id, granted_at) VALUES ($1, $2, NOW()) ON CONFLICT (user_id) DO NOTHING`,
    [randomUUID(), userId]
  );
}

// =============================================================================
// Upload Seeding
// =============================================================================

export async function seedUpload(
  organizationId: string,
  userId: string,
  overrides?: Partial<{
    id: string;
    originalFilename: string;
    storageKey: string;
    mimeType: string;
    fileSize: number;
  }>
): Promise<{ id: string; organizationId: string }> {
  const id = overrides?.id || randomUUID();

  await pool.query(
    `INSERT INTO uploads (id, organization_id, uploaded_by, original_filename, storage_key, mime_type, file_size, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())`,
    [
      id,
      organizationId,
      userId,
      overrides?.originalFilename ?? 'test.png',
      overrides?.storageKey ?? `uploads/${randomUUID()}.png`,
      overrides?.mimeType ?? 'image/png',
      overrides?.fileSize ?? 1024,
    ]
  );

  return { id, organizationId };
}

// =============================================================================
// Cleanup
// =============================================================================

const TRUNCATE_ORDER = [
  // New module tables (child tables first)
  'notification_channel_deliveries',
  'notification_channels',
  'notification_digest_queue',
  'notification_settings',
  'notification_preferences',
  'notifications',
  'webhook_deliveries',
  'webhook_endpoints',
  'sso_sessions',
  'sso_configurations',
  'active_sessions',
  'form_submissions',
  'forms',
  'pledge_installments',
  'pledges',
  'dunning_events',
  'recurring_donation_subscriptions',
  'matching_gift_requests',
  'matching_gift_companies',
  'tax_receipt_log',
  'receipt_settings',
  'saved_views',
  'data_requests',
  'consent_records',
  'data_retention_policies',
  'email_suppressions',
  'email_preferences',
  'tour_events',
  'tour_progress',
  'setup_checklist',
  'bulk_operations',
  'early_access_requests',
  'uploads',
  'api_keys',
  'compliance_requests',
  'dashboard_layouts',
  // Existing tables
  'offline_payment_reports',
  'organization_payment_methods',
  'workflow_runs',
  'workflows',
  'segment_members',
  'segments',
  'tasks',
  'event_attendees',
  'event_tickets',
  'events',
  'donations',
  'campaigns',
  'contacts',
  'organization_onboarding',
  'organization_leadership',
  'organization_verifications',
  'stripe_webhook_events',
  'payment_records',
  'subscriptions',
  'stripe_accounts',
  'report_exports',
  'report_runs',
  'report_schedules',
  'report_definitions',
  'idempotency_keys',
  'admin_audit_logs',
  'audit_logs',
  'mfa_recovery_codes',
  'mfa_secrets',
  'user_sessions',
  'token_blocklist',
  'platform_admins',
  'organization_members',
  'users',
  'organizations',
];

export async function truncateAllTables(): Promise<void> {
  const tables = TRUNCATE_ORDER.join(', ');
  try {
    await pool.query(`TRUNCATE TABLE ${tables} CASCADE`);
  } catch {
    // If some tables don't exist, truncate individually
    for (const table of TRUNCATE_ORDER) {
      await pool.query(`TRUNCATE TABLE ${table} CASCADE`).catch(() => {});
    }
  }
}

/**
 * Clean up test data (legacy — uses pattern-based DELETE)
 */
export async function cleanupTestData(): Promise<void> {
  await pool.query(
    "DELETE FROM mfa_recovery_codes WHERE user_id IN (SELECT id FROM users WHERE email LIKE '%@example.com')"
  );
  await pool.query(
    "DELETE FROM mfa_secrets WHERE user_id IN (SELECT id FROM users WHERE email LIKE '%@example.com')"
  );
  await pool.query(
    "DELETE FROM user_sessions WHERE user_id IN (SELECT id FROM users WHERE email LIKE '%@example.com')"
  );
  await pool.query(
    "DELETE FROM token_blocklist WHERE user_id IN (SELECT id FROM users WHERE email LIKE '%@example.com')"
  );
  await pool.query(
    "DELETE FROM organization_members WHERE user_id IN (SELECT id FROM users WHERE email LIKE '%@example.com')"
  );
  await pool.query("DELETE FROM users WHERE email LIKE '%@example.com'");
  await pool.query("DELETE FROM organizations WHERE slug LIKE 'test-org-%'");
}
