import { pool, closeDatabase } from '../infrastructure/database/client.js';
import type pg from 'pg';

const ORG_ID = process.argv[2] || process.env.DEMO_ORG_ID;
const USER_ID = process.argv[3] || process.env.DEMO_USER_ID;

if (!ORG_ID || !USER_ID) {
  console.error('Usage: tsx src/scripts/seed-demo.ts <org_id> <user_id>');
  console.error('  or set DEMO_ORG_ID and DEMO_USER_ID env vars');
  process.exit(1);
}

const DEMO_TAG = 'demo-seed-2026';

const now = new Date();
const daysAgo = (n: number): string => new Date(now.getTime() - n * 86400000).toISOString();
const daysFromNow = (n: number): string => new Date(now.getTime() + n * 86400000).toISOString();

// ── Realistic Nonprofit Donor Data ────────────────────────────────────────────

const FIRST_NAMES = [
  'Margaret', 'Eleanor', 'Catherine', 'Dorothy', 'Patricia', 'Barbara', 'Helen',
  'Virginia', 'Frances', 'Evelyn', 'Ruth', 'Alice', 'Grace', 'Beatrice', 'Lillian',
  'James', 'Robert', 'William', 'Charles', 'Richard', 'Thomas', 'George',
  'Edward', 'Henry', 'Arthur', 'David', 'Michael', 'Daniel', 'Benjamin', 'Samuel',
  'Aisha', 'Priya', 'Mei', 'Fatima', 'Yuki', 'Rosa', 'Olga', 'Ingrid',
  'Carlos', 'Ahmed', 'Wei', 'Raj', 'Kenji', 'Luis', 'Andrei', 'Sven',
  'Abigail', 'Sophia', 'Olivia', 'Noah',
];

const LAST_NAMES = [
  'Vanderbilt', 'Rockefeller', 'Whitfield', 'Pemberton', 'Ashworth', 'Sinclair',
  'Montgomery', 'Blackwood', 'Harrington', 'Worthington', 'Chambers', 'Fitzgerald',
  'Morrison', 'Nakamura', 'Santos', 'Patel', 'Kim', 'Chen', 'O\'Brien', 'Reeves',
  'Drayton', 'Hartley', 'Nguyen', 'Williams', 'Marshall', 'Russo', 'Goldman',
  'Thornton', 'Mercer', 'Caldwell', 'Preston', 'Whitaker', 'Delgado', 'Yamamoto',
  'Okafor', 'Singh', 'Petrov', 'Johansson', 'Alvarez', 'Ibrahim', 'Kowalski',
  'Bergström', 'Tanaka', 'Müller', 'Fischer', 'Dubois', 'Costa', 'Rossi',
  'Sullivan', 'Patterson',
];

const CITIES: Array<{ city: string; state: string; zip: string }> = [
  { city: 'San Francisco', state: 'CA', zip: '94102' },
  { city: 'New York', state: 'NY', zip: '10001' },
  { city: 'Chicago', state: 'IL', zip: '60601' },
  { city: 'Los Angeles', state: 'CA', zip: '90001' },
  { city: 'Seattle', state: 'WA', zip: '98101' },
  { city: 'Austin', state: 'TX', zip: '73301' },
  { city: 'Portland', state: 'OR', zip: '97201' },
  { city: 'Denver', state: 'CO', zip: '80201' },
  { city: 'Boston', state: 'MA', zip: '02101' },
  { city: 'Miami', state: 'FL', zip: '33101' },
  { city: 'Nashville', state: 'TN', zip: '37201' },
  { city: 'Atlanta', state: 'GA', zip: '30301' },
  { city: 'Minneapolis', state: 'MN', zip: '55401' },
  { city: 'Phoenix', state: 'AZ', zip: '85001' },
  { city: 'Philadelphia', state: 'PA', zip: '19101' },
];

const PAYMENT_METHODS = ['card', 'bank_transfer', 'check', 'card', 'card'];
const DONATION_STATUSES = ['completed', 'completed', 'completed', 'completed', 'pending', 'refunded'];

function randomFrom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomBetween(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function generatePhone(): string {
  return `(${randomBetween(200, 999)}) ${randomBetween(200, 999)}-${String(randomBetween(1000, 9999))}`;
}

function generateEmail(first: string, last: string, idx: number): string {
  const domains = ['gmail.com', 'outlook.com', 'yahoo.com', 'icloud.com', 'proton.me', 'hotmail.com'];
  const clean = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');
  const patterns = [
    `${clean(first)}.${clean(last)}`,
    `${clean(first)[0]}${clean(last)}`,
    `${clean(first)}${clean(last)[0]}`,
    `${clean(first)}.${clean(last)}${idx}`,
  ];
  return `${patterns[idx % patterns.length]}@${domains[idx % domains.length]}`;
}

function generateDonationAmount(): number {
  const tier = Math.random();
  if (tier < 0.40) return randomBetween(25, 100);
  if (tier < 0.65) return randomBetween(100, 500);
  if (tier < 0.80) return randomBetween(500, 1000);
  if (tier < 0.92) return randomBetween(1000, 5000);
  if (tier < 0.97) return randomBetween(5000, 10000);
  return randomBetween(10000, 50000);
}

// ── Main Seed ─────────────────────────────────────────────────────────────────

async function seedDemo() {
  const client = await pool.connect();

  try {
    // Idempotency check
    const existing = await client.query(
      `SELECT COUNT(*)::int AS cnt FROM contacts WHERE organization_id = $1 AND tags @> $2::jsonb`,
      [ORG_ID, JSON.stringify([DEMO_TAG])]
    );
    if (existing.rows[0].cnt > 0) {
      console.log(`Demo data already exists (${existing.rows[0].cnt} tagged contacts). Skipping.`);
      console.log('To re-seed, delete contacts with the demo-seed-2026 tag first.');
      return;
    }

    await client.query('BEGIN');
    await client.query('SET session_replication_role = replica');

    // ── 1. Contacts (50) ──────────────────────────────────────────────────────
    const contactIds: string[] = [];
    const contacts: Array<{
      id: string; firstName: string; lastName: string; email: string;
      donorStatus: string; totalGiven: number; totalGifts: number;
      lastGiftDate: string | null; isRecurring: boolean;
    }> = [];

    for (let i = 0; i < 50; i++) {
      const firstName = FIRST_NAMES[i % FIRST_NAMES.length];
      const lastName = LAST_NAMES[i % LAST_NAMES.length];
      const email = generateEmail(firstName, lastName, i);
      const loc = CITIES[i % CITIES.length];

      let donorStatus: string;
      let totalGiven = 0;
      let totalGifts = 0;
      let lastGiftDate: string | null = null;
      const isRecurring = i % 7 === 0;

      if (i < 20) {
        donorStatus = 'active';
        totalGifts = randomBetween(3, 20);
        totalGiven = totalGifts * randomBetween(100, 2000);
        lastGiftDate = daysAgo(randomBetween(1, 60));
      } else if (i < 30) {
        donorStatus = 'lapsed';
        totalGifts = randomBetween(1, 5);
        totalGiven = totalGifts * randomBetween(50, 500);
        lastGiftDate = daysAgo(randomBetween(180, 400));
      } else if (i < 40) {
        donorStatus = 'prospect';
      } else if (i < 45) {
        donorStatus = 'active';
        totalGifts = randomBetween(1, 3);
        totalGiven = totalGifts * randomBetween(25, 200);
        lastGiftDate = daysAgo(randomBetween(1, 30));
      } else {
        donorStatus = 'inactive';
        totalGifts = randomBetween(1, 2);
        totalGiven = totalGifts * randomBetween(25, 100);
        lastGiftDate = daysAgo(randomBetween(400, 700));
      }

      const res = await client.query(
        `INSERT INTO contacts (
          organization_id, first_name, last_name, email, phone,
          address_line1, city, state, postal_code, country,
          donor_status, total_given, total_gifts, last_gift_date,
          tags, created_by
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'US', $10, $11, $12, $13, $14, $15)
        RETURNING id`,
        [
          ORG_ID, firstName, lastName, email, i < 45 ? generatePhone() : null,
          `${randomBetween(100, 9999)} ${randomFrom(['Main', 'Oak', 'Elm', 'Park', 'Maple', 'Cedar', 'Pine'])} ${randomFrom(['St', 'Ave', 'Blvd', 'Dr', 'Ln'])}`,
          loc.city, loc.state, loc.zip,
          donorStatus, totalGiven, totalGifts, lastGiftDate,
          JSON.stringify([DEMO_TAG]),
          USER_ID,
        ]
      );

      const id = res.rows[0].id;
      contactIds.push(id);
      contacts.push({ id, firstName, lastName, email, donorStatus, totalGiven, totalGifts, lastGiftDate, isRecurring });
    }
    console.log(`Created ${contactIds.length} contacts`);

    // ── 2. Campaigns (4) ──────────────────────────────────────────────────────
    const campaignsData = [
      { name: 'Spring Gala 2026', slug: `spring-gala-2026-${DEMO_TAG}`, desc: 'Our premier annual fundraising event supporting community programs and scholarships.', goal: 150000, status: 'active', type: 'fundraising', start: daysAgo(60), end: daysFromNow(30) },
      { name: 'Back to School Drive', slug: `back-to-school-${DEMO_TAG}`, desc: 'Providing school supplies, backpacks, and uniforms to underprivileged students.', goal: 40000, status: 'active', type: 'program', start: daysAgo(30), end: daysFromNow(60) },
      { name: 'Winter Relief 2025', slug: `winter-relief-2025-${DEMO_TAG}`, desc: 'Emergency cold-weather assistance including shelter, coats, and hot meals.', goal: 60000, status: 'completed', type: 'emergency', start: daysAgo(300), end: daysAgo(210) },
      { name: 'End-of-Year Matching', slug: `eoy-matching-${DEMO_TAG}`, desc: 'Every dollar you give is matched 1:1 by our board of directors.', goal: 200000, status: 'draft', type: 'seasonal', start: null, end: null },
    ];

    const campaignIds: string[] = [];
    for (const c of campaignsData) {
      const res = await client.query(
        `INSERT INTO campaigns (organization_id, name, slug, description, goal_amount, status, type, start_date, end_date, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         RETURNING id`,
        [ORG_ID, c.name, c.slug, c.desc, c.goal, c.status, c.type, c.start, c.end, USER_ID]
      );
      campaignIds.push(res.rows[0].id);
    }
    console.log(`Created ${campaignIds.length} campaigns`);

    // ── 3. Donations (100) ────────────────────────────────────────────────────
    const donationIds: string[] = [];
    for (let i = 0; i < 100; i++) {
      const contactIdx = i % 35; // only donors (not all prospects)
      const contact = contacts[contactIdx];
      if (contact.donorStatus === 'prospect') continue;

      const amount = generateDonationAmount();
      const status = randomFrom(DONATION_STATUSES);
      const method = randomFrom(PAYMENT_METHODS);
      const monthsBack = randomBetween(0, 11);
      const dayInMonth = randomBetween(1, 28);
      const donationDate = new Date(now.getFullYear(), now.getMonth() - monthsBack, dayInMonth);
      const campaignIdx = i < 40 ? 0 : i < 65 ? 1 : i < 85 ? 2 : -1;
      const isRecurring = contact.isRecurring && method === 'card';

      const res = await client.query(
        `INSERT INTO donations (
          organization_id, contact_id, campaign_id, amount, currency, status,
          payment_method, date, is_recurring, recurring_frequency,
          notes, created_by
        ) VALUES ($1, $2, $3, $4, 'USD', $5, $6, $7, $8, $9, $10, $11)
        RETURNING id`,
        [
          ORG_ID, contactIds[contactIdx],
          campaignIdx >= 0 ? campaignIds[campaignIdx] : null,
          amount, status, method,
          donationDate.toISOString(),
          isRecurring, isRecurring ? 'monthly' : null,
          status === 'refunded' ? 'Donor requested refund' : null,
          USER_ID,
        ]
      );
      donationIds.push(res.rows[0].id);
    }
    console.log(`Created ${donationIds.length} donations`);

    // ── 4. Segments (5) ───────────────────────────────────────────────────────
    const segmentsData = [
      {
        name: 'Major Donors',
        description: 'Contacts who have given more than $1,000 in total.',
        rules: { combinator: 'and', rules: [{ field: 'total_given', operator: '>', value: 1000 }] },
      },
      {
        name: 'Lapsed Donors',
        description: 'Donors with no gift in the last 6 months.',
        rules: { combinator: 'and', rules: [{ field: 'last_gift_date', operator: '<', value: daysAgo(180) }, { field: 'total_gifts', operator: '>', value: 0 }] },
      },
      {
        name: 'Monthly Givers',
        description: 'Contacts with active recurring donations.',
        rules: { combinator: 'and', rules: [{ field: 'is_recurring', operator: '=', value: true }] },
      },
      {
        name: 'Event Attendees',
        description: 'Contacts who have attended at least one event.',
        rules: { combinator: 'and', rules: [{ field: 'event_attendance', operator: '>', value: 0 }] },
      },
      {
        name: 'New This Year',
        description: 'Contacts created in the current calendar year.',
        rules: { combinator: 'and', rules: [{ field: 'created_at', operator: '>=', value: `${now.getFullYear()}-01-01` }] },
      },
    ];

    const segmentIds: string[] = [];
    for (const s of segmentsData) {
      const res = await client.query(
        `INSERT INTO segments (organization_id, name, description, rules, is_dynamic, source, created_by)
         VALUES ($1, $2, $3, $4, true, 'manual', $5)
         RETURNING id`,
        [ORG_ID, s.name, s.description, JSON.stringify(s.rules), USER_ID]
      );
      segmentIds.push(res.rows[0].id);
    }

    // Populate segment_members
    const majorDonorContacts = contacts.filter(c => c.totalGiven > 1000);
    const lapsedContacts = contacts.filter(c => c.donorStatus === 'lapsed');
    const recurringContacts = contacts.filter(c => c.isRecurring && c.totalGifts > 0);
    const newThisYear = contacts.slice(40, 45);

    const memberMappings: Array<{ segIdx: number; contactList: typeof contacts }> = [
      { segIdx: 0, contactList: majorDonorContacts },
      { segIdx: 1, contactList: lapsedContacts },
      { segIdx: 2, contactList: recurringContacts },
      { segIdx: 3, contactList: contacts.slice(0, 8) },
      { segIdx: 4, contactList: newThisYear },
    ];

    for (const { segIdx, contactList } of memberMappings) {
      for (const c of contactList) {
        await client.query(
          `INSERT INTO segment_members (segment_id, contact_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
          [segmentIds[segIdx], c.id]
        );
      }
      await client.query(
        `UPDATE segments SET contact_count = $1, last_computed_at = NOW() WHERE id = $2`,
        [contactList.length, segmentIds[segIdx]]
      );
    }
    console.log(`Created ${segmentIds.length} segments with members`);

    // ── 5. Tasks (10) ─────────────────────────────────────────────────────────
    const tasksData: Array<{
      title: string; description: string; status: string; priority: string;
      dueDate: string | null; completedAt: string | null; contactIdx: number | null;
      source: string; tags: string[];
    }> = [
      { title: 'Follow up with Margaret Vanderbilt on major gift pledge', description: 'Schedule a call to discuss the $25,000 pledge for the Spring Gala.', status: 'open', priority: 'high', dueDate: daysFromNow(3), completedAt: null, contactIdx: 0, source: 'manual', tags: ['major-gift', 'follow-up'] },
      { title: 'Send thank-you letters for Winter Relief donors', description: 'Batch of 35 personalized thank-you letters for the completed campaign.', status: 'in_progress', priority: 'medium', dueDate: daysFromNow(7), completedAt: null, contactIdx: null, source: 'manual', tags: ['stewardship'] },
      { title: 'Update donor records from gala RSVPs', description: 'Cross-reference gala registration list with contact database.', status: 'completed', priority: 'medium', dueDate: daysAgo(2), completedAt: daysAgo(1), contactIdx: null, source: 'manual', tags: ['data-entry'] },
      { title: 'Review lapsed donor re-engagement list', description: 'AI-generated list of 10 lapsed donors with highest reactivation probability.', status: 'open', priority: 'high', dueDate: daysAgo(1), completedAt: null, contactIdx: null, source: 'ai', tags: ['lapsed', 'ai-generated'] },
      { title: 'Call Robert Whitfield about matching gift program', description: 'His employer offers a 2:1 match — confirm eligibility for recent $5,000 gift.', status: 'open', priority: 'urgent', dueDate: daysFromNow(1), completedAt: null, contactIdx: 2, source: 'manual', tags: ['matching-gift'] },
      { title: 'Prepare Q1 donor impact report', description: 'Compile statistics and stories for quarterly newsletter.', status: 'in_progress', priority: 'medium', dueDate: daysFromNow(14), completedAt: null, contactIdx: null, source: 'manual', tags: ['reporting'] },
      { title: 'Schedule board meeting follow-up calls', description: 'Board approved three new initiatives — schedule calls with key donors.', status: 'open', priority: 'medium', dueDate: daysFromNow(5), completedAt: null, contactIdx: null, source: 'manual', tags: ['board', 'outreach'] },
      { title: 'Verify address for Patricia Ashworth', description: 'Returned mail — need updated mailing address before annual appeal.', status: 'open', priority: 'low', dueDate: daysAgo(5), completedAt: null, contactIdx: 4, source: 'system', tags: ['data-quality'] },
      { title: 'Process recurring donation failures', description: 'Three monthly donors had card declines this cycle — reach out for updated payment info.', status: 'open', priority: 'high', dueDate: daysAgo(3), completedAt: null, contactIdx: null, source: 'automation', tags: ['recurring', 'payment'] },
      { title: 'Archive completed Winter Relief campaign', description: 'Move campaign assets to archive and generate final report.', status: 'completed', priority: 'low', dueDate: daysAgo(10), completedAt: daysAgo(8), contactIdx: null, source: 'manual', tags: ['campaign', 'archive'] },
    ];

    for (const t of tasksData) {
      await client.query(
        `INSERT INTO tasks (
          organization_id, contact_id, assigned_to, created_by,
          title, description, status, priority, due_date, completed_at,
          source, tags, metadata
        ) VALUES ($1, $2, $3, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [
          ORG_ID,
          t.contactIdx !== null ? contactIds[t.contactIdx] : null,
          USER_ID,
          t.title, t.description, t.status, t.priority,
          t.dueDate, t.completedAt,
          t.source,
          `{${t.tags.map(tag => `"${tag}"`).join(',')}}`,
          JSON.stringify({ demoSeed: DEMO_TAG }),
        ]
      );
    }
    console.log(`Created ${tasksData.length} tasks`);

    // ── 6. Workflows (3) ──────────────────────────────────────────────────────
    const workflowsData = [
      {
        name: 'Welcome Series',
        description: 'Automated 3-email welcome sequence for new donors.',
        status: 'active',
        triggerType: 'event',
        triggerConfig: { event: 'donation.created', conditions: { isFirstGift: true } },
        steps: [
          { type: 'email', delay: 0, config: { template: 'welcome-thank-you', subject: 'Welcome to the Hope Foundation family!' } },
          { type: 'wait', delay: 3, unit: 'days' },
          { type: 'email', delay: 0, config: { template: 'impact-story', subject: 'See how your gift makes a difference' } },
          { type: 'wait', delay: 7, unit: 'days' },
          { type: 'email', delay: 0, config: { template: 'get-involved', subject: 'Other ways to support our mission' } },
        ],
        runCount: 28,
        lastRunAt: daysAgo(3),
      },
      {
        name: 'Lapsed Re-engagement',
        description: 'Win-back sequence for donors who haven\'t given in 6+ months.',
        status: 'active',
        triggerType: 'segment_enter',
        triggerConfig: { segmentId: segmentIds[1], checkInterval: 'weekly' },
        steps: [
          { type: 'email', delay: 0, config: { template: 'we-miss-you', subject: 'We miss you, {{first_name}}!' } },
          { type: 'wait', delay: 14, unit: 'days' },
          { type: 'email', delay: 0, config: { template: 'impact-update', subject: 'Look what we\'ve accomplished together' } },
          { type: 'condition', config: { field: 'email_opened', operator: '=', value: true } },
          { type: 'task', delay: 0, config: { title: 'Call lapsed donor {{first_name}} {{last_name}}', priority: 'high' } },
        ],
        runCount: 12,
        lastRunAt: daysAgo(7),
      },
      {
        name: 'Thank You After Gift',
        description: 'Immediate thank-you email with receipt after every donation.',
        status: 'active',
        triggerType: 'event',
        triggerConfig: { event: 'donation.created', conditions: { status: 'completed' } },
        steps: [
          { type: 'email', delay: 0, config: { template: 'donation-receipt', subject: 'Thank you for your generous gift of ${{amount}}!' } },
          { type: 'condition', config: { field: 'amount', operator: '>=', value: 1000 } },
          { type: 'task', delay: 0, config: { title: 'Personal call — ${{amount}} gift from {{first_name}} {{last_name}}', priority: 'high', assignTo: 'owner' } },
        ],
        runCount: 89,
        lastRunAt: daysAgo(1),
      },
    ];

    const workflowIds: string[] = [];
    for (const w of workflowsData) {
      const res = await client.query(
        `INSERT INTO workflows (
          organization_id, name, description, status, trigger_type,
          trigger_config, steps, run_count, last_run_at, created_by
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        RETURNING id`,
        [
          ORG_ID, w.name, w.description, w.status, w.triggerType,
          JSON.stringify(w.triggerConfig), JSON.stringify(w.steps),
          w.runCount, w.lastRunAt, USER_ID,
        ]
      );
      workflowIds.push(res.rows[0].id);
    }

    // Add some workflow runs
    const workflowRunContacts = contacts.filter(c => c.totalGifts > 0).slice(0, 8);
    for (let i = 0; i < workflowRunContacts.length; i++) {
      const wfIdx = i % 3;
      const isComplete = i < 4;
      await client.query(
        `INSERT INTO workflow_runs (
          workflow_id, contact_id, status, current_step, step_results,
          started_at, completed_at, next_step_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          workflowIds[wfIdx],
          workflowRunContacts[i].id,
          isComplete ? 'completed' : 'running',
          isComplete ? workflowsData[wfIdx].steps.length : randomBetween(0, 2),
          JSON.stringify(isComplete ? [{ step: 0, status: 'completed', at: daysAgo(10) }] : []),
          daysAgo(randomBetween(5, 30)),
          isComplete ? daysAgo(randomBetween(1, 5)) : null,
          isComplete ? null : daysFromNow(randomBetween(1, 7)),
        ]
      );
    }
    console.log(`Created ${workflowIds.length} workflows with ${workflowRunContacts.length} runs`);

    // ── 7. Email Campaigns (2) ────────────────────────────────────────────────
    const emailCampaignsData = [
      {
        name: 'Spring Appeal 2026',
        subject: 'Your support can change lives this spring',
        fromName: 'Hope Foundation',
        previewText: 'Join us in making a difference for families in need.',
        htmlContent: '<html><body><h1>Spring Appeal 2026</h1><p>Dear {{first_name}},</p><p>As spring arrives, we are launching our biggest initiative yet...</p><p><a href="{{donate_url}}">Give Now</a></p></body></html>',
        textContent: 'Spring Appeal 2026\n\nDear {{first_name}},\n\nAs spring arrives, we are launching our biggest initiative yet...\n\nGive now: {{donate_url}}',
        status: 'sent',
        segmentIdx: 0,
        recipientCount: 42,
        sentCount: 40,
        openCount: 28,
        clickCount: 12,
        bounceCount: 2,
        unsubscribeCount: 1,
        sentAt: daysAgo(15),
      },
      {
        name: 'Monthly Newsletter — March 2026',
        subject: 'March Newsletter: Impact Stories & Upcoming Events',
        fromName: 'Hope Foundation',
        previewText: 'See what your generosity accomplished this month.',
        htmlContent: '<html><body><h1>March Newsletter</h1><p>Dear {{first_name}},</p><p>Here are this month\'s highlights...</p></body></html>',
        textContent: 'March Newsletter\n\nDear {{first_name}},\n\nHere are this month\'s highlights...',
        status: 'draft',
        segmentIdx: null,
        recipientCount: 0,
        sentCount: 0,
        openCount: 0,
        clickCount: 0,
        bounceCount: 0,
        unsubscribeCount: 0,
        sentAt: null,
      },
    ];

    const emailCampaignIds: string[] = [];
    for (const ec of emailCampaignsData) {
      const res = await client.query(
        `INSERT INTO email_campaigns (
          organization_id, name, subject, from_name, preview_text,
          html_content, text_content, status, segment_id,
          recipient_count, sent_count, open_count, click_count,
          bounce_count, unsubscribe_count, sent_at, created_by
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
        RETURNING id`,
        [
          ORG_ID, ec.name, ec.subject, ec.fromName, ec.previewText,
          ec.htmlContent, ec.textContent, ec.status,
          ec.segmentIdx !== null ? segmentIds[ec.segmentIdx] : null,
          ec.recipientCount, ec.sentCount, ec.openCount, ec.clickCount,
          ec.bounceCount, ec.unsubscribeCount, ec.sentAt, USER_ID,
        ]
      );
      emailCampaignIds.push(res.rows[0].id);
    }

    // Create sends for the "sent" campaign
    const sentCampaignContacts = majorDonorContacts.slice(0, 20);
    for (let i = 0; i < sentCampaignContacts.length; i++) {
      const c = sentCampaignContacts[i];
      let sendStatus: string;
      let openedAt: string | null = null;
      let clickedAt: string | null = null;
      let bouncedAt: string | null = null;

      if (i < 12) {
        sendStatus = 'clicked';
        openedAt = daysAgo(14);
        clickedAt = daysAgo(14);
      } else if (i < 16) {
        sendStatus = 'opened';
        openedAt = daysAgo(randomBetween(12, 14));
      } else if (i < 18) {
        sendStatus = 'delivered';
      } else {
        sendStatus = 'bounced';
        bouncedAt = daysAgo(15);
      }

      await client.query(
        `INSERT INTO email_campaign_sends (
          campaign_id, contact_id, email, status, opened_at, clicked_at, bounced_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [emailCampaignIds[0], c.id, c.email, sendStatus, openedAt, clickedAt, bouncedAt]
      );
    }
    console.log(`Created ${emailCampaignIds.length} email campaigns with ${sentCampaignContacts.length} sends`);

    // ── 8. AI Insights (8) ────────────────────────────────────────────────────
    const insightsData: Array<{
      type: string; title: string; summary: string; severity: string;
      entityType: string | null; entityIdx: number | null;
      details: Record<string, unknown>;
    }> = [
      {
        type: 'anomaly',
        title: 'Unusual spike in donation refunds',
        summary: 'Refund rate increased 340% compared to the 90-day average. 4 refunds processed in the last 7 days versus a typical rate of 1 per month.',
        severity: 'warning',
        entityType: null, entityIdx: null,
        details: { refundCount: 4, avgRefundRate: 1, period: '7d', percentIncrease: 340 },
      },
      {
        type: 'trend',
        title: 'Monthly giving revenue up 23% quarter-over-quarter',
        summary: 'Recurring donation revenue grew from $4,200/mo to $5,166/mo this quarter, driven by 8 new monthly donors.',
        severity: 'positive',
        entityType: null, entityIdx: null,
        details: { previousQuarter: 4200, currentQuarter: 5166, newRecurringDonors: 8 },
      },
      {
        type: 'recommendation',
        title: 'Upgrade candidate: Eleanor Rockefeller',
        summary: 'Based on giving history and engagement patterns, Eleanor Rockefeller has a 78% probability of increasing her annual gift from $2,400 to $5,000 if personally solicited.',
        severity: 'info',
        entityType: 'contact', entityIdx: 1,
        details: { currentAnnualGift: 2400, suggestedAsk: 5000, probability: 0.78, signals: ['consistent-giver', 'event-attendee', 'email-engaged'] },
      },
      {
        type: 'lapsed_donor',
        title: '8 donors at risk of lapsing',
        summary: '8 previously active donors have not given in 4-5 months and may lapse without intervention. Combined lifetime value: $18,400.',
        severity: 'warning',
        entityType: null, entityIdx: null,
        details: { atRiskCount: 8, lifetimeValue: 18400, avgDaysSinceGift: 145 },
      },
      {
        type: 'milestone',
        title: 'Spring Gala 2026 reached 50% of goal',
        summary: 'The Spring Gala 2026 campaign has raised $75,000 of its $150,000 goal with 30 days remaining.',
        severity: 'positive',
        entityType: 'campaign', entityIdx: 0,
        details: { raised: 75000, goal: 150000, percentComplete: 50, daysRemaining: 30 },
      },
      {
        type: 'engagement_drop',
        title: 'Email open rate declining',
        summary: 'Email open rates dropped from 42% to 28% over the last 3 campaigns. Consider refreshing subject lines and send times.',
        severity: 'warning',
        entityType: null, entityIdx: null,
        details: { previousOpenRate: 0.42, currentOpenRate: 0.28, campaignsAnalyzed: 3 },
      },
      {
        type: 'recommendation',
        title: 'Optimal send time identified',
        summary: 'Analysis of the last 5 campaigns shows Tuesday 10am PT has the highest open rate (48%) and click rate (18%).',
        severity: 'info',
        entityType: null, entityIdx: null,
        details: { bestDay: 'Tuesday', bestTime: '10:00 AM PT', openRate: 0.48, clickRate: 0.18 },
      },
      {
        type: 'upgrade_candidate',
        title: 'Corporate matching opportunity detected',
        summary: 'William Pemberton\'s employer (Acme Corp) offers a 2:1 corporate match. His $3,000 gift could become $9,000 with match documentation.',
        severity: 'positive',
        entityType: 'contact', entityIdx: 3,
        details: { donorGift: 3000, matchRatio: '2:1', potentialTotal: 9000, employer: 'Acme Corp' },
      },
    ];

    for (const ins of insightsData) {
      let entityId: string | null = null;
      if (ins.entityType === 'contact' && ins.entityIdx !== null) {
        entityId = contactIds[ins.entityIdx];
      } else if (ins.entityType === 'campaign' && ins.entityIdx !== null) {
        entityId = campaignIds[ins.entityIdx];
      }

      await client.query(
        `INSERT INTO ai_insights (
          organization_id, type, title, summary, details, severity,
          entity_type, entity_id, is_read, is_dismissed, action_taken,
          expires_at, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, false, false, $10, $11)`,
        [
          ORG_ID, ins.type, ins.title, ins.summary,
          JSON.stringify(ins.details), ins.severity,
          ins.entityType, entityId,
          insightsData.indexOf(ins) < 2,
          daysFromNow(30),
          daysAgo(randomBetween(0, 7)),
        ]
      );
    }
    console.log(`Created ${insightsData.length} AI insights`);

    // ── Re-enable triggers & commit ───────────────────────────────────────────
    await client.query('SET session_replication_role = DEFAULT');
    await client.query('COMMIT');

    console.log('\nDemo seed completed successfully!');
    console.log(`  Org:             ${ORG_ID}`);
    console.log(`  Contacts:        50`);
    console.log(`  Donations:       ${donationIds.length}`);
    console.log(`  Campaigns:       ${campaignIds.length}`);
    console.log(`  Segments:        ${segmentIds.length}`);
    console.log(`  Tasks:           ${tasksData.length}`);
    console.log(`  Workflows:       ${workflowIds.length} (${workflowRunContacts.length} runs)`);
    console.log(`  Email Campaigns: ${emailCampaignIds.length} (${sentCampaignContacts.length} sends)`);
    console.log(`  AI Insights:     ${insightsData.length}`);
    console.log(`  Tag:             ${DEMO_TAG} (for idempotency)`);
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Seed error:', error);
    process.exit(1);
  } finally {
    client.release();
  }
}

seedDemo()
  .then(() => closeDatabase())
  .then(() => process.exit(0))
  .catch(() => process.exit(1));
