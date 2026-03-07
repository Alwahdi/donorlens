/**
 * Comprehensive data consistency audit.
 * Runs against the REAL database to verify cross-table integrity.
 *
 * Run: pnpm --filter @dl/api-server test:real -- consistency-audit
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Client } from 'pg';

const DATABASE_URL = process.env.DATABASE_URL ?? '';
let db: Client;

beforeAll(async () => {
  db = new Client({ connectionString: DATABASE_URL, ssl: { rejectUnauthorized: false } });
  await db.connect();
});

afterAll(async () => {
  await db.end();
});

// ─── Campaign ↔ Donation Consistency ────────────────────────────────────────

describe('Campaign ↔ Donation consistency', () => {
  it('campaign.raised_amount matches SUM of completed donations', async () => {
    const { rows } = await db.query(`
      SELECT c.id, c.name, c.raised_amount,
        COALESCE(sub.total, 0) as computed_total
      FROM campaigns c
      LEFT JOIN (
        SELECT campaign_id, SUM(amount) as total
        FROM donations
        WHERE status = 'completed' AND deleted_at IS NULL
        GROUP BY campaign_id
      ) sub ON sub.campaign_id = c.id
      WHERE c.deleted_at IS NULL
        AND COALESCE(c.raised_amount, 0) != COALESCE(sub.total, 0)
    `);

    if (rows.length > 0) {
      console.table(rows.map(r => ({
        campaign: r.name,
        stored: Number(r.raised_amount),
        computed: Number(r.computed_total),
        diff: Number(r.raised_amount) - Number(r.computed_total),
      })));
    }
    expect(rows).toHaveLength(0);
  });

  it('campaign.donor_count matches COUNT DISTINCT contacts from completed donations', async () => {
    const { rows } = await db.query(`
      SELECT c.id, c.name, c.donor_count,
        COALESCE(sub.donors, 0) as computed_donors
      FROM campaigns c
      LEFT JOIN (
        SELECT campaign_id, COUNT(DISTINCT contact_id) as donors
        FROM donations
        WHERE status = 'completed' AND deleted_at IS NULL AND contact_id IS NOT NULL
        GROUP BY campaign_id
      ) sub ON sub.campaign_id = c.id
      WHERE c.deleted_at IS NULL
        AND COALESCE(c.donor_count, 0) != COALESCE(sub.donors, 0)
    `);

    if (rows.length > 0) console.table(rows);
    expect(rows).toHaveLength(0);
  });
});

// ─── Contact ↔ Donation Consistency ─────────────────────────────────────────

describe('Contact ↔ Donation consistency', () => {
  it('contact.total_given matches SUM of completed donations', async () => {
    const { rows } = await db.query(`
      SELECT ct.id, ct.email, ct.total_given,
        COALESCE(sub.total, 0) as computed_total
      FROM contacts ct
      LEFT JOIN (
        SELECT contact_id, SUM(amount) as total
        FROM donations
        WHERE status = 'completed' AND deleted_at IS NULL
        GROUP BY contact_id
      ) sub ON sub.contact_id = ct.id
      WHERE ct.deleted_at IS NULL
        AND ct.donor_status IN ('active', 'lapsed')
        AND ABS(COALESCE(ct.total_given, 0) - COALESCE(sub.total, 0)) > 0.01
    `);

    if (rows.length > 0) {
      console.table(rows.map(r => ({
        email: r.email,
        stored: Number(r.total_given),
        computed: Number(r.computed_total),
        diff: Number(r.total_given) - Number(r.computed_total),
      })));
    }
    expect(rows).toHaveLength(0);
  });

  it('contact.total_gifts matches COUNT of completed donations', async () => {
    const { rows } = await db.query(`
      SELECT ct.id, ct.email, ct.total_gifts,
        COALESCE(sub.gifts, 0) as computed_gifts
      FROM contacts ct
      LEFT JOIN (
        SELECT contact_id, COUNT(*) as gifts
        FROM donations
        WHERE status = 'completed' AND deleted_at IS NULL
        GROUP BY contact_id
      ) sub ON sub.contact_id = ct.id
      WHERE ct.deleted_at IS NULL
        AND COALESCE(ct.total_gifts, 0) != COALESCE(sub.gifts, 0)
    `);

    if (rows.length > 0) console.table(rows);
    expect(rows).toHaveLength(0);
  });
});

// ─── Payment Record ↔ Donation Consistency ──────────────────────────────────

describe('Payment Record ↔ Donation consistency', () => {
  it('every succeeded donation payment_record has a corresponding donation row', async () => {
    const { rows } = await db.query(`
      SELECT pr.id, pr.stripe_payment_intent_id, pr.reference_id, pr.status,
        pr.metadata->>'donorEmail' as donor_email
      FROM payment_records pr
      WHERE pr.reference_type = 'donation'
        AND pr.status = 'succeeded'
        AND NOT EXISTS (
          SELECT 1 FROM donations d WHERE d.id = pr.reference_id
        )
        AND NOT EXISTS (
          SELECT 1 FROM donations d WHERE d.stripe_payment_intent_id = pr.stripe_payment_intent_id
        )
    `);

    if (rows.length > 0) {
      console.log('Orphaned payment records (succeeded but no donation):');
      console.table(rows);
    }
    expect(rows).toHaveLength(0);
  });

  it('every donation with stripe_payment_intent_id has a payment_record', async () => {
    const { rows } = await db.query(`
      SELECT d.id, d.stripe_payment_intent_id, d.amount, d.donor_email
      FROM donations d
      WHERE d.stripe_payment_intent_id IS NOT NULL
        AND d.deleted_at IS NULL
        AND NOT EXISTS (
          SELECT 1 FROM payment_records pr
          WHERE pr.stripe_payment_intent_id = d.stripe_payment_intent_id
        )
    `);

    if (rows.length > 0) {
      console.log('Donations with missing payment_records:');
      console.table(rows);
    }
    expect(rows).toHaveLength(0);
  });

  it('payment_record amounts match donation amounts (within rounding)', async () => {
    const { rows } = await db.query(`
      SELECT d.id, d.amount as donation_amount,
        pr.amount_cents as pr_amount_cents,
        pr.metadata->>'originalAmountCents' as original_cents
      FROM donations d
      JOIN payment_records pr ON pr.stripe_payment_intent_id = d.stripe_payment_intent_id
      WHERE d.deleted_at IS NULL
        AND d.stripe_payment_intent_id IS NOT NULL
        AND ABS(
          d.amount - COALESCE(
            (pr.metadata->>'originalAmountCents')::numeric / 100,
            pr.amount_cents::numeric / 100
          )
        ) > 0.01
    `);

    if (rows.length > 0) {
      console.log('Amount mismatches between donations and payment_records:');
      console.table(rows);
    }
    expect(rows).toHaveLength(0);
  });
});

// ─── Stripe Account ↔ Organization Consistency ──────────────────────────────

describe('Stripe Account consistency', () => {
  it('every stripe_account references a valid organization', async () => {
    const { rows } = await db.query(`
      SELECT sa.stripe_account_id, sa.organization_id
      FROM stripe_accounts sa
      WHERE NOT EXISTS (
        SELECT 1 FROM organizations o WHERE o.id = sa.organization_id
      )
    `);
    expect(rows).toHaveLength(0);
  });

  it('no organization has duplicate stripe accounts', async () => {
    const { rows } = await db.query(`
      SELECT organization_id, COUNT(*) as count
      FROM stripe_accounts
      GROUP BY organization_id
      HAVING COUNT(*) > 1
    `);
    expect(rows).toHaveLength(0);
  });
});

// ─── Donation Status Integrity ──────────────────────────────────────────────

describe('Donation status integrity', () => {
  it('no donation has an invalid status', async () => {
    const { rows } = await db.query(`
      SELECT id, status FROM donations
      WHERE status NOT IN ('pending', 'completed', 'failed', 'refunded', 'cancelled')
        AND deleted_at IS NULL
    `);
    expect(rows).toHaveLength(0);
  });

  it('refunded donations have matching refunded payment_records', async () => {
    const { rows } = await db.query(`
      SELECT d.id, d.status, pr.status as pr_status
      FROM donations d
      JOIN payment_records pr ON pr.stripe_payment_intent_id = d.stripe_payment_intent_id
      WHERE d.status = 'refunded'
        AND d.deleted_at IS NULL
        AND pr.status NOT IN ('refunded', 'partially_refunded')
    `);

    if (rows.length > 0) {
      console.log('Donation/payment_record refund status mismatch:');
      console.table(rows);
    }
    expect(rows).toHaveLength(0);
  });
});

// ─── Event ↔ Attendee ↔ Ticket Consistency ──────────────────────────────────

describe('Event data consistency', () => {
  it('event_attendees reference valid events', async () => {
    const { rows } = await db.query(`
      SELECT ea.id, ea.event_id
      FROM event_attendees ea
      WHERE NOT EXISTS (SELECT 1 FROM events e WHERE e.id = ea.event_id)
    `);
    expect(rows).toHaveLength(0);
  });

  it('event_attendees reference valid tickets', async () => {
    const { rows } = await db.query(`
      SELECT ea.id, ea.ticket_id
      FROM event_attendees ea
      WHERE ea.ticket_id IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM event_tickets et WHERE et.id = ea.ticket_id)
    `);
    expect(rows).toHaveLength(0);
  });

  it('ticket sold_count matches actual attendee count', async () => {
    const { rows } = await db.query(`
      SELECT et.id, et.name, et.sold_count,
        COALESCE(sub.actual, 0) as actual_count
      FROM event_tickets et
      LEFT JOIN (
        SELECT ticket_id, COUNT(*) as actual
        FROM event_attendees
        WHERE status != 'cancelled'
        GROUP BY ticket_id
      ) sub ON sub.ticket_id = et.id
      WHERE COALESCE(et.sold_count, 0) != COALESCE(sub.actual, 0)
    `);

    if (rows.length > 0) {
      console.log('Ticket sold_count mismatch:');
      console.table(rows);
    }
    expect(rows).toHaveLength(0);
  });
});

// ─── Webhook Idempotency ────────────────────────────────────────────────────

describe('Webhook integrity', () => {
  it('no duplicate webhook events', async () => {
    const { rows } = await db.query(`
      SELECT stripe_event_id, COUNT(*) as count
      FROM stripe_webhook_events
      GROUP BY stripe_event_id
      HAVING COUNT(*) > 1
    `);
    expect(rows).toHaveLength(0);
  });
});

// ─── Organization membership integrity ──────────────────────────────────────

describe('Organization membership integrity', () => {
  it('every org_member references a valid user and organization', async () => {
    const { rows } = await db.query(`
      SELECT om.user_id, om.organization_id
      FROM organization_members om
      WHERE NOT EXISTS (SELECT 1 FROM users u WHERE u.id = om.user_id)
         OR NOT EXISTS (SELECT 1 FROM organizations o WHERE o.id = om.organization_id)
    `);
    expect(rows).toHaveLength(0);
  });
});
