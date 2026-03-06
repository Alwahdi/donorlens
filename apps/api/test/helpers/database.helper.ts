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

export async function seedSegmentMember(
  segmentId: string,
  contactId: string
): Promise<void> {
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
// Cleanup
// =============================================================================

const TRUNCATE_ORDER = [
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
  'audit_logs',
  'mfa_recovery_codes',
  'mfa_secrets',
  'user_sessions',
  'token_blocklist',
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
