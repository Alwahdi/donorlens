import { pool } from '../client.js';
import { createClient } from '@supabase/supabase-js';

async function getOrCreateSupabaseUser(email: string, password: string): Promise<string | null> {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.log('⚠️  No SUPABASE_SERVICE_ROLE_KEY — skipping Supabase user creation');
    return null;
  }

  const supabase = createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });

  if (error) {
    if (error.message.includes('already') || error.status === 422) {
      const { data: listData } = await supabase.auth.admin.listUsers();
      const existing = listData?.users?.find((u) => u.email === email);
      if (existing) {
        await supabase.auth.admin.updateUserById(existing.id, { password });
        return existing.id;
      }
    }
    console.warn('⚠️  Supabase user creation failed:', error.message);
    return null;
  }

  return data.user.id;
}

export async function seedDevelopment() {
  console.log('🌱 Seeding development data...');

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Disable triggers so we can clean up freely (prevent_hard_delete, audit triggers)
    await client.query('SET session_replication_role = replica');

    // ── 1. Find admin user ──────────────────────────────────────────────────
    const adminResult = await client.query(
      `SELECT id, organization_id FROM users WHERE email = 'yusuf@donorlens.ai' LIMIT 1`
    );
    const adminUser = adminResult.rows[0] ?? null;
    const adminUserId = adminUser?.id;
    const adminOrgId = adminUser?.organization_id;

    // ── 2. Clean all non-admin data ─────────────────────────────────────────
    // Delete child tables first (FK order)
    const tablesToClean = [
      'payment_records',
      'stripe_webhook_events',
      'subscriptions',
      'stripe_accounts',
      'event_attendees',
      'event_tickets',
      'events',
      'donations',
      'organization_leadership',
      'organization_onboarding',
      'organization_verifications',
      'audit_logs',
      'idempotency_keys',
      'report_exports',
      'report_runs',
      'report_schedules',
      'report_definitions',
      'webhook_deliveries',
      'webhooks',
      'api_keys',
      'notifications',
    ];

    for (const table of tablesToClean) {
      if (adminOrgId) {
        await client
          .query(`DELETE FROM ${table} WHERE organization_id != $1`, [adminOrgId])
          .catch(() => {});
        // Also clean admin org's demo data so it's fresh
        await client
          .query(`DELETE FROM ${table} WHERE organization_id = $1`, [adminOrgId])
          .catch(() => {});
      } else {
        await client.query(`DELETE FROM ${table}`).catch(() => {});
      }
    }

    // Tables without organization_id column
    for (const table of ['stripe_webhook_events', 'admin_audit_logs', 'platform_admins']) {
      await client.query(`DELETE FROM ${table}`).catch(() => {});
    }

    // Clean contacts, campaigns (have org_id)
    if (adminOrgId) {
      await client.query(`DELETE FROM contacts WHERE organization_id != $1`, [adminOrgId]);
      await client.query(`DELETE FROM contacts WHERE organization_id = $1`, [adminOrgId]);
      await client.query(`DELETE FROM campaigns WHERE organization_id != $1`, [adminOrgId]);
      await client.query(`DELETE FROM campaigns WHERE organization_id = $1`, [adminOrgId]);
    } else {
      await client.query(`DELETE FROM contacts`);
      await client.query(`DELETE FROM campaigns`);
    }

    // Clean organization_members (keep admin's membership)
    if (adminOrgId && adminUserId) {
      await client.query(
        `DELETE FROM organization_members WHERE NOT (organization_id = $1 AND user_id = $2)`,
        [adminOrgId, adminUserId]
      );
    } else {
      await client.query(`DELETE FROM organization_members`);
    }

    // Clean users (keep admin)
    if (adminUserId) {
      await client.query(`DELETE FROM users WHERE id != $1`, [adminUserId]);
    } else {
      await client.query(`DELETE FROM users`);
    }

    // Clean orgs (keep admin's org)
    if (adminOrgId) {
      await client.query(`DELETE FROM organizations WHERE id != $1`, [adminOrgId]);
    } else {
      await client.query(`DELETE FROM organizations`);
    }

    console.log('🧹 Cleaned existing data');

    // ── 3. Create demo organization ─────────────────────────────────────────
    const orgResult = await client.query(
      `INSERT INTO organizations (
        name, slug, email, phone, website,
        verification_status, onboarding_completed_at,
        ein_number, nonprofit_type, mission_statement,
        address_line1, city, state, postal_code, country,
        founded_year, annual_budget_range, settings
      ) VALUES (
        'Hope Foundation', 'hope-foundation', 'info@hopefoundation.org', '(555) 123-4567', 'https://hopefoundation.org',
        'verified', NOW() - INTERVAL '30 days',
        '12-3456789', '501c3', 'Empowering communities through education, healthcare, and sustainable development programs worldwide.',
        '123 Charity Lane', 'San Francisco', 'CA', '94102', 'US',
        2018, '1m_5m', '{"timezone": "America/Los_Angeles", "currency": "USD"}'::jsonb
      ) RETURNING id`
    );
    const orgId = orgResult.rows[0].id;
    console.log(`✅ Created org: Hope Foundation (${orgId})`);

    // ── 4. Create demo user (synced with Supabase) ────────────────────────
    const supabaseUserId = await getOrCreateSupabaseUser('demo@hopefoundation.org', 'password123');

    let demoUserId: string;
    if (supabaseUserId) {
      // Use Supabase UUID as the user ID so JWT auth works
      const userResult = await client.query(
        `INSERT INTO users (id, organization_id, email, first_name, last_name, role, is_active)
         VALUES ($1, $2, 'demo@hopefoundation.org', 'Sarah', 'Chen', 'admin', true)
         RETURNING id`,
        [supabaseUserId, orgId]
      );
      demoUserId = userResult.rows[0].id;
    } else {
      // Fallback: random UUID (won't be able to log in via Supabase)
      const userResult = await client.query(
        `INSERT INTO users (organization_id, email, first_name, last_name, role, is_active, password_hash)
         VALUES ($1, 'demo@hopefoundation.org', 'Sarah', 'Chen', 'admin', true,
                 '$2b$10$H/ncKv5mdefmFgDS3bd5T.RV2dAdfyznrL9H8VQYR0e6JaxzOR9/u')
         RETURNING id`,
        [orgId]
      );
      demoUserId = userResult.rows[0].id;
    }

    await client.query(
      `INSERT INTO organization_members (organization_id, user_id, role)
       VALUES ($1, $2, 'owner')`,
      [orgId, demoUserId]
    );
    console.log(`✅ Created user: demo@hopefoundation.org`);

    // ── 5. Onboarding + Verification (completed) ───────────────────────────
    const now = new Date();
    const daysAgo = (n: number) => new Date(now.getTime() - n * 86400000).toISOString();

    await client.query(
      `INSERT INTO organization_onboarding (
        organization_id, user_id,
        step_org_profile, step_nonprofit_details, step_address, step_leadership, step_review_submit,
        is_complete, completed_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, true, $7)`,
      [orgId, demoUserId, daysAgo(35), daysAgo(34), daysAgo(33), daysAgo(32), daysAgo(31)]
    );

    await client.query(
      `INSERT INTO organization_verifications (
        organization_id, submitted_at, reviewed_at, status, irs_verified, irs_verified_at, irs_ein_match,
        documents_submitted, history
      ) VALUES ($1, $2, $3, 'verified', true, $3, true,
        '[{"type":"irs_determination","uploaded_at":"${daysAgo(31)}"}]'::jsonb,
        '[{"status":"verified","at":"${daysAgo(30)}","reason":"All documents verified"}]'::jsonb
      )`,
      [orgId, daysAgo(31), daysAgo(30)]
    );

    await client.query(
      `INSERT INTO organization_leadership (organization_id, user_id, title, first_name, last_name, email, phone)
       VALUES ($1, $2, 'Executive Director', 'Sarah', 'Chen', 'sarah@hopefoundation.org', '(555) 123-4568')`,
      [orgId, demoUserId]
    );
    console.log('✅ Onboarding + verification completed');

    // ── 6. Stripe Account ───────────────────────────────────────────────────
    await client.query(
      `INSERT INTO stripe_accounts (organization_id, stripe_account_id, charges_enabled, payouts_enabled, onboarding_complete, details_submitted)
       VALUES ($1, 'acct_demo_hope_foundation', true, true, true, true)`,
      [orgId]
    );

    // ── 7. Contacts / Donors ────────────────────────────────────────────────
    const contacts = [
      {
        first: 'James',
        last: 'Morrison',
        email: 'james.morrison@gmail.com',
        phone: '(555) 201-0001',
        city: 'San Francisco',
        state: 'CA',
        status: 'active',
        given: 12500,
        gifts: 15,
        lastGift: daysAgo(5),
      },
      {
        first: 'Emily',
        last: 'Nakamura',
        email: 'emily.n@outlook.com',
        phone: '(555) 201-0002',
        city: 'Portland',
        state: 'OR',
        status: 'active',
        given: 8750,
        gifts: 10,
        lastGift: daysAgo(12),
      },
      {
        first: 'Robert',
        last: 'Fitzgerald',
        email: 'rfitzgerald@yahoo.com',
        phone: '(555) 201-0003',
        city: 'Seattle',
        state: 'WA',
        status: 'active',
        given: 25000,
        gifts: 8,
        lastGift: daysAgo(20),
      },
      {
        first: 'Maria',
        last: 'Santos',
        email: 'maria.santos@icloud.com',
        phone: '(555) 201-0004',
        city: 'Los Angeles',
        state: 'CA',
        status: 'active',
        given: 5200,
        gifts: 12,
        lastGift: daysAgo(30),
      },
      {
        first: 'David',
        last: 'Kim',
        email: 'david.kim@gmail.com',
        phone: '(555) 201-0005',
        city: 'Austin',
        state: 'TX',
        status: 'active',
        given: 15000,
        gifts: 6,
        lastGift: daysAgo(8),
      },
      {
        first: 'Priya',
        last: 'Patel',
        email: 'priya.patel@hotmail.com',
        phone: '(555) 201-0006',
        city: 'Chicago',
        state: 'IL',
        status: 'active',
        given: 3800,
        gifts: 9,
        lastGift: daysAgo(45),
      },
      {
        first: 'Michael',
        last: "O'Brien",
        email: 'mobrien@gmail.com',
        phone: '(555) 201-0007',
        city: 'Denver',
        state: 'CO',
        status: 'active',
        given: 7600,
        gifts: 7,
        lastGift: daysAgo(15),
      },
      {
        first: 'Lisa',
        last: 'Chang',
        email: 'lisa.chang@proton.me',
        phone: '(555) 201-0008',
        city: 'New York',
        state: 'NY',
        status: 'lapsed',
        given: 2400,
        gifts: 4,
        lastGift: daysAgo(200),
      },
      {
        first: 'William',
        last: 'Drayton',
        email: 'wdrayton@gmail.com',
        phone: '(555) 201-0009',
        city: 'Boston',
        state: 'MA',
        status: 'lapsed',
        given: 1500,
        gifts: 3,
        lastGift: daysAgo(180),
      },
      {
        first: 'Angela',
        last: 'Reeves',
        email: 'areeves@outlook.com',
        phone: '(555) 201-0010',
        city: 'Miami',
        state: 'FL',
        status: 'lapsed',
        given: 900,
        gifts: 2,
        lastGift: daysAgo(250),
      },
      {
        first: 'Thomas',
        last: 'Hartley',
        email: 'thartley@yahoo.com',
        phone: null,
        city: 'Phoenix',
        state: 'AZ',
        status: 'prospect',
        given: 0,
        gifts: 0,
        lastGift: null,
      },
      {
        first: 'Samantha',
        last: 'Nguyen',
        email: 'snguyen@gmail.com',
        phone: '(555) 201-0012',
        city: 'Dallas',
        state: 'TX',
        status: 'prospect',
        given: 0,
        gifts: 0,
        lastGift: null,
      },
      {
        first: 'Karen',
        last: 'Williams',
        email: 'kwilliams@icloud.com',
        phone: '(555) 201-0013',
        city: 'Atlanta',
        state: 'GA',
        status: 'prospect',
        given: 0,
        gifts: 0,
        lastGift: null,
      },
      {
        first: 'Andrew',
        last: 'Russo',
        email: 'arusso@proton.me',
        phone: '(555) 201-0014',
        city: 'Minneapolis',
        state: 'MN',
        status: 'inactive',
        given: 500,
        gifts: 1,
        lastGift: daysAgo(400),
      },
      {
        first: 'Jennifer',
        last: 'Marshall',
        email: 'jmarshall@gmail.com',
        phone: '(555) 201-0015',
        city: 'Nashville',
        state: 'TN',
        status: 'active',
        given: 6100,
        gifts: 11,
        lastGift: daysAgo(3),
      },
    ];

    const contactIds: string[] = [];
    for (const c of contacts) {
      const res = await client.query(
        `INSERT INTO contacts (
          organization_id, first_name, last_name, email, phone,
          city, state, country, donor_status, total_given, total_gifts, last_gift_date
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'US', $8, $9, $10, $11)
        RETURNING id`,
        [
          orgId,
          c.first,
          c.last,
          c.email,
          c.phone,
          c.city,
          c.state,
          c.status,
          c.given,
          c.gifts,
          c.lastGift,
        ]
      );
      contactIds.push(res.rows[0].id);
    }
    console.log(`✅ Created ${contactIds.length} contacts/donors`);

    // ── 8. Campaigns ────────────────────────────────────────────────────────
    const campaignsData = [
      {
        name: 'Annual Fund Drive 2025',
        slug: 'annual-fund-2025',
        desc: 'Our flagship annual campaign supporting all program areas. Every dollar helps us continue our mission of community empowerment.',
        goal: 100000,
        raised: 67850,
        donors: 42,
        status: 'active',
        type: 'fundraising',
        start: daysAgo(90),
        end: null,
      },
      {
        name: 'Youth Education Program',
        slug: 'youth-education',
        desc: 'Providing scholarships, tutoring, and after-school programs for underprivileged youth in the Bay Area.',
        goal: 50000,
        raised: 31200,
        donors: 28,
        status: 'active',
        type: 'program',
        start: daysAgo(60),
        end: null,
      },
      {
        name: 'Emergency Relief Fund',
        slug: 'emergency-relief',
        desc: 'Rapid response funding for families affected by natural disasters and community emergencies.',
        goal: 25000,
        raised: 26800,
        donors: 35,
        status: 'completed',
        type: 'emergency',
        start: daysAgo(180),
        end: daysAgo(30),
      },
      {
        name: 'Holiday Giving Campaign',
        slug: 'holiday-giving-2025',
        desc: 'Spread holiday joy with gifts, meals, and warm clothing for families in need.',
        goal: 75000,
        raised: 0,
        donors: 0,
        status: 'draft',
        type: 'seasonal',
        start: null,
        end: null,
      },
    ];

    const campaignIds: string[] = [];
    for (const c of campaignsData) {
      const res = await client.query(
        `INSERT INTO campaigns (organization_id, name, slug, description, goal_amount, raised_amount, donor_count, status, type, start_date, end_date, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
         RETURNING id`,
        [
          orgId,
          c.name,
          c.slug,
          c.desc,
          c.goal,
          c.raised,
          c.donors,
          c.status,
          c.type,
          c.start,
          c.end,
          demoUserId,
        ]
      );
      campaignIds.push(res.rows[0].id);
    }
    console.log(`✅ Created ${campaignIds.length} campaigns`);

    // ── 9. Donations ────────────────────────────────────────────────────────
    const donationsData: Array<{
      contactIdx: number;
      campaignIdx: number;
      amount: number;
      status: string;
      method: string;
      date: string;
      isRecurring: boolean;
      freq: string | null;
    }> = [
      // Annual Fund Drive — active donors
      {
        contactIdx: 0,
        campaignIdx: 0,
        amount: 2500,
        status: 'completed',
        method: 'card',
        date: daysAgo(5),
        isRecurring: false,
        freq: null,
      },
      {
        contactIdx: 0,
        campaignIdx: 0,
        amount: 1000,
        status: 'completed',
        method: 'card',
        date: daysAgo(65),
        isRecurring: true,
        freq: 'monthly',
      },
      {
        contactIdx: 0,
        campaignIdx: 0,
        amount: 1000,
        status: 'completed',
        method: 'card',
        date: daysAgo(35),
        isRecurring: true,
        freq: 'monthly',
      },
      {
        contactIdx: 1,
        campaignIdx: 0,
        amount: 500,
        status: 'completed',
        method: 'card',
        date: daysAgo(12),
        isRecurring: true,
        freq: 'monthly',
      },
      {
        contactIdx: 1,
        campaignIdx: 0,
        amount: 500,
        status: 'completed',
        method: 'card',
        date: daysAgo(42),
        isRecurring: true,
        freq: 'monthly',
      },
      {
        contactIdx: 1,
        campaignIdx: 0,
        amount: 500,
        status: 'completed',
        method: 'card',
        date: daysAgo(72),
        isRecurring: true,
        freq: 'monthly',
      },
      {
        contactIdx: 2,
        campaignIdx: 0,
        amount: 10000,
        status: 'completed',
        method: 'bank_transfer',
        date: daysAgo(20),
        isRecurring: false,
        freq: null,
      },
      {
        contactIdx: 3,
        campaignIdx: 0,
        amount: 250,
        status: 'completed',
        method: 'card',
        date: daysAgo(30),
        isRecurring: true,
        freq: 'monthly',
      },
      {
        contactIdx: 3,
        campaignIdx: 0,
        amount: 250,
        status: 'completed',
        method: 'card',
        date: daysAgo(60),
        isRecurring: true,
        freq: 'monthly',
      },
      {
        contactIdx: 4,
        campaignIdx: 0,
        amount: 5000,
        status: 'completed',
        method: 'bank_transfer',
        date: daysAgo(8),
        isRecurring: false,
        freq: null,
      },
      {
        contactIdx: 5,
        campaignIdx: 0,
        amount: 200,
        status: 'completed',
        method: 'card',
        date: daysAgo(45),
        isRecurring: false,
        freq: null,
      },
      {
        contactIdx: 6,
        campaignIdx: 0,
        amount: 1500,
        status: 'completed',
        method: 'card',
        date: daysAgo(15),
        isRecurring: false,
        freq: null,
      },
      {
        contactIdx: 14,
        campaignIdx: 0,
        amount: 750,
        status: 'completed',
        method: 'card',
        date: daysAgo(3),
        isRecurring: false,
        freq: null,
      },
      {
        contactIdx: 14,
        campaignIdx: 0,
        amount: 500,
        status: 'pending',
        method: 'bank_transfer',
        date: daysAgo(1),
        isRecurring: false,
        freq: null,
      },

      // Youth Education Program
      {
        contactIdx: 0,
        campaignIdx: 1,
        amount: 2000,
        status: 'completed',
        method: 'card',
        date: daysAgo(50),
        isRecurring: false,
        freq: null,
      },
      {
        contactIdx: 1,
        campaignIdx: 1,
        amount: 1000,
        status: 'completed',
        method: 'card',
        date: daysAgo(40),
        isRecurring: false,
        freq: null,
      },
      {
        contactIdx: 2,
        campaignIdx: 1,
        amount: 5000,
        status: 'completed',
        method: 'check',
        date: daysAgo(35),
        isRecurring: false,
        freq: null,
      },
      {
        contactIdx: 3,
        campaignIdx: 1,
        amount: 200,
        status: 'completed',
        method: 'card',
        date: daysAgo(55),
        isRecurring: true,
        freq: 'monthly',
      },
      {
        contactIdx: 4,
        campaignIdx: 1,
        amount: 3000,
        status: 'completed',
        method: 'bank_transfer',
        date: daysAgo(25),
        isRecurring: false,
        freq: null,
      },
      {
        contactIdx: 5,
        campaignIdx: 1,
        amount: 150,
        status: 'completed',
        method: 'card',
        date: daysAgo(48),
        isRecurring: false,
        freq: null,
      },
      {
        contactIdx: 6,
        campaignIdx: 1,
        amount: 1000,
        status: 'completed',
        method: 'card',
        date: daysAgo(18),
        isRecurring: false,
        freq: null,
      },
      {
        contactIdx: 14,
        campaignIdx: 1,
        amount: 850,
        status: 'completed',
        method: 'card',
        date: daysAgo(10),
        isRecurring: false,
        freq: null,
      },

      // Emergency Relief Fund (completed campaign)
      {
        contactIdx: 0,
        campaignIdx: 2,
        amount: 5000,
        status: 'completed',
        method: 'bank_transfer',
        date: daysAgo(170),
        isRecurring: false,
        freq: null,
      },
      {
        contactIdx: 1,
        campaignIdx: 2,
        amount: 2000,
        status: 'completed',
        method: 'card',
        date: daysAgo(165),
        isRecurring: false,
        freq: null,
      },
      {
        contactIdx: 2,
        campaignIdx: 2,
        amount: 5000,
        status: 'completed',
        method: 'bank_transfer',
        date: daysAgo(160),
        isRecurring: false,
        freq: null,
      },
      {
        contactIdx: 3,
        campaignIdx: 2,
        amount: 500,
        status: 'completed',
        method: 'card',
        date: daysAgo(155),
        isRecurring: false,
        freq: null,
      },
      {
        contactIdx: 4,
        campaignIdx: 2,
        amount: 2000,
        status: 'completed',
        method: 'card',
        date: daysAgo(150),
        isRecurring: false,
        freq: null,
      },
      {
        contactIdx: 5,
        campaignIdx: 2,
        amount: 300,
        status: 'completed',
        method: 'card',
        date: daysAgo(145),
        isRecurring: false,
        freq: null,
      },
      {
        contactIdx: 6,
        campaignIdx: 2,
        amount: 1000,
        status: 'completed',
        method: 'card',
        date: daysAgo(140),
        isRecurring: false,
        freq: null,
      },
      {
        contactIdx: 7,
        campaignIdx: 2,
        amount: 800,
        status: 'completed',
        method: 'card',
        date: daysAgo(135),
        isRecurring: false,
        freq: null,
      },
      {
        contactIdx: 8,
        campaignIdx: 2,
        amount: 500,
        status: 'completed',
        method: 'card',
        date: daysAgo(130),
        isRecurring: false,
        freq: null,
      },
      {
        contactIdx: 9,
        campaignIdx: 2,
        amount: 400,
        status: 'completed',
        method: 'card',
        date: daysAgo(125),
        isRecurring: false,
        freq: null,
      },
      {
        contactIdx: 13,
        campaignIdx: 2,
        amount: 500,
        status: 'refunded',
        method: 'card',
        date: daysAgo(170),
        isRecurring: false,
        freq: null,
      },

      // Misc donations not tied to campaigns
      {
        contactIdx: 0,
        campaignIdx: -1,
        amount: 1000,
        status: 'completed',
        method: 'check',
        date: daysAgo(100),
        isRecurring: false,
        freq: null,
      },
      {
        contactIdx: 4,
        campaignIdx: -1,
        amount: 5000,
        status: 'completed',
        method: 'bank_transfer',
        date: daysAgo(200),
        isRecurring: false,
        freq: null,
      },
      {
        contactIdx: 7,
        campaignIdx: -1,
        amount: 800,
        status: 'completed',
        method: 'card',
        date: daysAgo(210),
        isRecurring: false,
        freq: null,
      },
      {
        contactIdx: 7,
        campaignIdx: -1,
        amount: 800,
        status: 'completed',
        method: 'card',
        date: daysAgo(270),
        isRecurring: false,
        freq: null,
      },
      {
        contactIdx: 8,
        campaignIdx: -1,
        amount: 500,
        status: 'completed',
        method: 'card',
        date: daysAgo(240),
        isRecurring: false,
        freq: null,
      },
      {
        contactIdx: 8,
        campaignIdx: -1,
        amount: 500,
        status: 'completed',
        method: 'card',
        date: daysAgo(300),
        isRecurring: false,
        freq: null,
      },
      {
        contactIdx: 9,
        campaignIdx: -1,
        amount: 500,
        status: 'completed',
        method: 'card',
        date: daysAgo(260),
        isRecurring: false,
        freq: null,
      },
      {
        contactIdx: 14,
        campaignIdx: -1,
        amount: 4000,
        status: 'completed',
        method: 'bank_transfer',
        date: daysAgo(90),
        isRecurring: false,
        freq: null,
      },
    ];

    const donationIds: string[] = [];
    for (const d of donationsData) {
      const campaignId = d.campaignIdx >= 0 ? campaignIds[d.campaignIdx] : null;
      const res = await client.query(
        `INSERT INTO donations (
          organization_id, contact_id, campaign_id, amount, status,
          payment_method, date, is_recurring, recurring_frequency, created_by
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        RETURNING id`,
        [
          orgId,
          contactIds[d.contactIdx],
          campaignId,
          d.amount,
          d.status,
          d.method,
          d.date,
          d.isRecurring,
          d.freq,
          demoUserId,
        ]
      );
      donationIds.push(res.rows[0].id);
    }
    console.log(`✅ Created ${donationIds.length} donations`);

    // ── 10. Payment Records (for completed card/bank donations) ─────────────
    let piCounter = 1;
    for (let i = 0; i < donationsData.length; i++) {
      const d = donationsData[i];
      if (d.status !== 'completed' || d.method === 'check') continue;
      await client.query(
        `INSERT INTO payment_records (
          organization_id, reference_type, reference_id,
          stripe_payment_intent_id, stripe_charge_id, stripe_account_id,
          amount_cents, platform_fee_cents, status
        ) VALUES ($1, 'donation', $2, $3, $4, 'acct_demo_hope_foundation', $5, $6, 'succeeded')`,
        [
          orgId,
          donationIds[i],
          `pi_demo_${String(piCounter).padStart(4, '0')}`,
          `ch_demo_${String(piCounter).padStart(4, '0')}`,
          Math.round(d.amount * 100),
          Math.round(d.amount * 100 * 0.029),
        ]
      );
      piCounter++;
    }
    console.log(`✅ Created ${piCounter - 1} payment records`);

    // ── 11. Events ──────────────────────────────────────────────────────────
    const eventsData = [
      {
        name: 'Annual Hope Gala 2025',
        slug: 'annual-gala-2025',
        desc: 'Join us for an elegant evening of dinner, live music, and fundraising to support our community programs. Black-tie optional.',
        type: 'gala',
        status: 'published',
        venueName: 'The Grand Ballroom at Fairmont',
        venueAddress: '950 Mason St, San Francisco, CA 94108',
        isVirtual: false,
        virtualUrl: null,
        startDate: futureDays(45),
        endDate: futureDays(45, 4),
        capacity: 300,
        regRequired: true,
        regDeadline: futureDays(40),
        campaignIdx: 0,
      },
      {
        name: 'Virtual Fundraiser Webinar',
        slug: 'virtual-fundraiser-webinar',
        desc: 'An online event showcasing our impact stories and future plans. Includes a live Q&A with our leadership team.',
        type: 'virtual',
        status: 'published',
        venueName: null,
        venueAddress: null,
        isVirtual: true,
        virtualUrl: 'https://zoom.us/j/demo123456',
        startDate: futureDays(20),
        endDate: futureDays(20, 2),
        capacity: 500,
        regRequired: true,
        regDeadline: futureDays(19),
        campaignIdx: 1,
      },
      {
        name: 'Community 5K Run for Education',
        slug: 'community-5k-2025',
        desc: 'A family-friendly 5K run through Golden Gate Park. All proceeds go to our Youth Education Program.',
        type: 'walk_run',
        status: 'completed',
        venueName: 'Golden Gate Park',
        venueAddress: 'Golden Gate Park, San Francisco, CA',
        isVirtual: false,
        virtualUrl: null,
        startDate: daysAgo(14),
        endDate: daysAgo(14),
        capacity: 200,
        regRequired: true,
        regDeadline: daysAgo(15),
        campaignIdx: 1,
      },
    ];

    const eventIds: string[] = [];
    for (const e of eventsData) {
      const res = await client.query(
        `INSERT INTO events (
          organization_id, name, slug, description, type, status,
          venue_name, venue_address, is_virtual, virtual_url,
          start_date, end_date, capacity, registration_required, registration_deadline,
          campaign_id, created_by
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
        RETURNING id`,
        [
          orgId,
          e.name,
          e.slug,
          e.desc,
          e.type,
          e.status,
          e.venueName,
          e.venueAddress,
          e.isVirtual,
          e.virtualUrl,
          e.startDate,
          e.endDate,
          e.capacity,
          e.regRequired,
          e.regDeadline,
          e.campaignIdx >= 0 ? campaignIds[e.campaignIdx] : null,
          demoUserId,
        ]
      );
      eventIds.push(res.rows[0].id);
    }
    console.log(`✅ Created ${eventIds.length} events`);

    // ── 12. Event Tickets ───────────────────────────────────────────────────
    const ticketsData = [
      // Gala
      {
        eventIdx: 0,
        name: 'VIP Table (10 seats)',
        desc: 'Premium front-row table with champagne reception and meet-and-greet.',
        price: 5000,
        capacity: 10,
        sold: 6,
        order: 1,
      },
      {
        eventIdx: 0,
        name: 'General Admission',
        desc: 'Dinner, drinks, and live entertainment.',
        price: 250,
        capacity: 200,
        sold: 142,
        order: 2,
      },
      {
        eventIdx: 0,
        name: 'Young Professional',
        desc: 'Discounted admission for ages 21-30.',
        price: 125,
        capacity: 50,
        sold: 38,
        order: 3,
      },
      // Webinar
      {
        eventIdx: 1,
        name: 'Free Registration',
        desc: 'Complimentary access to the live webinar.',
        price: 0,
        capacity: 400,
        sold: 156,
        order: 1,
      },
      {
        eventIdx: 1,
        name: 'Supporter Pass',
        desc: 'Includes exclusive recording and bonus Q&A session.',
        price: 25,
        capacity: 100,
        sold: 44,
        order: 2,
      },
      // 5K Run
      {
        eventIdx: 2,
        name: 'Adult Runner',
        desc: 'Standard 5K entry with t-shirt and medal.',
        price: 35,
        capacity: 150,
        sold: 120,
        order: 1,
      },
      {
        eventIdx: 2,
        name: 'Family Pack (4)',
        desc: 'Entry for 2 adults + 2 children under 12.',
        price: 80,
        capacity: 30,
        sold: 22,
        order: 2,
      },
      {
        eventIdx: 2,
        name: 'Virtual Runner',
        desc: 'Run from anywhere and get a medal shipped to you.',
        price: 20,
        capacity: null,
        sold: 35,
        order: 3,
      },
    ];

    const ticketIds: string[] = [];
    for (const t of ticketsData) {
      const res = await client.query(
        `INSERT INTO event_tickets (event_id, name, description, price, capacity, sold_count, is_active, sort_order)
         VALUES ($1, $2, $3, $4, $5, $6, true, $7)
         RETURNING id`,
        [eventIds[t.eventIdx], t.name, t.desc, t.price, t.capacity, t.sold, t.order]
      );
      ticketIds.push(res.rows[0].id);
    }
    console.log(`✅ Created ${ticketIds.length} event tickets`);

    // ── 13. Event Attendees ─────────────────────────────────────────────────
    const attendeesData = [
      // Gala attendees (upcoming - registered)
      { eventIdx: 0, contactIdx: 0, ticketIdx: 1, status: 'registered', regDate: daysAgo(10) },
      { eventIdx: 0, contactIdx: 1, ticketIdx: 1, status: 'registered', regDate: daysAgo(8) },
      { eventIdx: 0, contactIdx: 2, ticketIdx: 0, status: 'registered', regDate: daysAgo(15) },
      { eventIdx: 0, contactIdx: 3, ticketIdx: 1, status: 'registered', regDate: daysAgo(7) },
      { eventIdx: 0, contactIdx: 4, ticketIdx: 0, status: 'registered', regDate: daysAgo(12) },
      { eventIdx: 0, contactIdx: 5, ticketIdx: 2, status: 'registered', regDate: daysAgo(5) },
      { eventIdx: 0, contactIdx: 6, ticketIdx: 1, status: 'registered', regDate: daysAgo(3) },
      { eventIdx: 0, contactIdx: 14, ticketIdx: 1, status: 'registered', regDate: daysAgo(2) },

      // Webinar attendees (upcoming - registered)
      { eventIdx: 1, contactIdx: 0, ticketIdx: 4, status: 'registered', regDate: daysAgo(6) },
      { eventIdx: 1, contactIdx: 3, ticketIdx: 3, status: 'registered', regDate: daysAgo(4) },
      { eventIdx: 1, contactIdx: 5, ticketIdx: 3, status: 'registered', regDate: daysAgo(3) },
      { eventIdx: 1, contactIdx: 11, ticketIdx: 3, status: 'registered', regDate: daysAgo(2) },
      { eventIdx: 1, contactIdx: 12, ticketIdx: 3, status: 'registered', regDate: daysAgo(1) },

      // 5K Run attendees (past - mix of checked_in and cancelled)
      { eventIdx: 2, contactIdx: 0, ticketIdx: 5, status: 'checked_in', regDate: daysAgo(25) },
      { eventIdx: 2, contactIdx: 1, ticketIdx: 5, status: 'checked_in', regDate: daysAgo(22) },
      { eventIdx: 2, contactIdx: 3, ticketIdx: 6, status: 'checked_in', regDate: daysAgo(20) },
      { eventIdx: 2, contactIdx: 5, ticketIdx: 5, status: 'checked_in', regDate: daysAgo(18) },
      { eventIdx: 2, contactIdx: 6, ticketIdx: 5, status: 'checked_in', regDate: daysAgo(17) },
      { eventIdx: 2, contactIdx: 7, ticketIdx: 7, status: 'checked_in', regDate: daysAgo(21) },
      { eventIdx: 2, contactIdx: 8, ticketIdx: 5, status: 'cancelled', regDate: daysAgo(24) },
      { eventIdx: 2, contactIdx: 14, ticketIdx: 5, status: 'checked_in', regDate: daysAgo(16) },
    ];

    for (const a of attendeesData) {
      const contact = contacts[a.contactIdx];
      const checkInDate = a.status === 'checked_in' ? eventsData[a.eventIdx].startDate : null;
      await client.query(
        `INSERT INTO event_attendees (
          event_id, contact_id, ticket_id, first_name, last_name, email,
          phone, status, registration_date, check_in_date
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          eventIds[a.eventIdx],
          contactIds[a.contactIdx],
          ticketIds[a.ticketIdx],
          contact.first,
          contact.last,
          contact.email,
          contact.phone,
          a.status,
          a.regDate,
          checkInDate,
        ]
      );
    }
    console.log(`✅ Created ${attendeesData.length} event attendees`);

    // ── 14. Re-enable triggers ──────────────────────────────────────────────
    await client.query('SET session_replication_role = DEFAULT');

    // ── 15. Make admin a platform admin if exists ───────────────────────────
    if (adminUserId) {
      await client
        .query(
          `INSERT INTO platform_admins (user_id, notes) VALUES ($1, 'Seed: primary admin') ON CONFLICT DO NOTHING`,
          [adminUserId]
        )
        .catch(() => {});

      // Also add admin as member of demo org so they can view it
      await client.query(
        `INSERT INTO organization_members (organization_id, user_id, role) VALUES ($1, $2, 'admin')
         ON CONFLICT (organization_id, user_id) DO NOTHING`,
        [orgId, adminUserId]
      );
      console.log(`✅ Admin user preserved and linked to demo org`);
    }

    // ── 16. Refresh materialized views ──────────────────────────────────────
    try {
      await client.query('SELECT refresh_reporting_views()');
      console.log('✅ Materialized views refreshed');
    } catch {
      console.log('⚠️  Could not refresh materialized views (may not exist yet)');
    }

    await client.query('COMMIT');
    console.log('\n🎉 Development seed completed!');
    console.log('   Org:      Hope Foundation');
    console.log('   User:     demo@hopefoundation.org (password: password123)');
    console.log(`   Contacts: ${contacts.length}`);
    console.log(`   Campaigns: ${campaignsData.length}`);
    console.log(`   Donations: ${donationsData.length}`);
    console.log(
      `   Events: ${eventsData.length} (${ticketsData.length} tickets, ${attendeesData.length} attendees)`
    );
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('❌ Seed error:', error);
    throw error;
  } finally {
    client.release();
  }
}

function futureDays(n: number, extraHours = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + n);
  d.setHours(d.getHours() + extraHours);
  return d.toISOString();
}
