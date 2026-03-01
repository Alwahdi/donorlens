import { Job } from 'bull';
import { queues } from '../queues.js';
import { pool } from '../../database/client.js';
import { logger } from '../../observability/logger.js';

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
}

// Weekly digest — runs Monday 9 AM UTC
queues.reports.process('send-weekly-digests', async (_job: Job) => {
  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const periodStart = weekAgo.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const periodEnd = now.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

  // Get all active orgs with their owner emails
  const orgs = await pool.query(
    `SELECT o.id, o.name, u.email
     FROM organizations o
     JOIN organization_members om ON om.organization_id = o.id AND om.role = 'owner'
     JOIN users u ON u.id = om.user_id`
  );

  for (const org of orgs.rows) {
    // Aggregate stats for the past week
    const [donations, newDonors, events] = await Promise.all([
      pool.query(
        `SELECT COUNT(*)::int as count, COALESCE(SUM(amount), 0)::float as total
         FROM donations
         WHERE organization_id = $1 AND created_at >= $2 AND status = 'completed'`,
        [org.id, weekAgo.toISOString()]
      ),
      pool.query(
        `SELECT COUNT(*)::int as count
         FROM contacts
         WHERE organization_id = $1 AND created_at >= $2 AND donor_status = 'active'`,
        [org.id, weekAgo.toISOString()]
      ),
      pool.query(
        `SELECT name, start_date
         FROM events
         WHERE organization_id = $1 AND start_date >= $2 AND start_date <= $3
         ORDER BY start_date ASC
         LIMIT 5`,
        [org.id, now.toISOString(), new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000).toISOString()]
      ),
    ]);

    const donationCount = donations.rows[0]?.count ?? 0;
    const donationTotal = donations.rows[0]?.total ?? 0;

    // Skip orgs with zero activity
    if (donationCount === 0 && (newDonors.rows[0]?.count ?? 0) === 0) continue;

    const upcomingEvents = events.rows.map((e: any) => ({
      name: e.name,
      date: new Date(e.start_date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }),
    }));

    await queues.emails.add('send-email', {
      type: 'weekly-digest',
      payload: {
        to: org.email,
        organizationName: org.name,
        donationCount,
        donationTotal: formatCurrency(donationTotal),
        newDonorCount: newDonors.rows[0]?.count ?? 0,
        upcomingEvents,
        periodStart,
        periodEnd,
      },
    });
  }

  logger.info({ orgCount: orgs.rows.length }, 'Weekly digests queued');
});

// Monthly report — runs 1st of month at 9 AM UTC
queues.reports.process('send-monthly-reports', async (_job: Job) => {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const monthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);
  const prevMonthStart = new Date(now.getFullYear(), now.getMonth() - 2, 1);
  const prevMonthEnd = new Date(now.getFullYear(), now.getMonth() - 1, 0, 23, 59, 59);

  const month = monthStart.toLocaleDateString('en-US', { month: 'long' });
  const year = String(monthStart.getFullYear());

  const orgs = await pool.query(
    `SELECT o.id, o.name, u.email
     FROM organizations o
     JOIN organization_members om ON om.organization_id = o.id AND om.role = 'owner'
     JOIN users u ON u.id = om.user_id`
  );

  for (const org of orgs.rows) {
    const [donations, prevDonations, newDonors, topDonors] = await Promise.all([
      pool.query(
        `SELECT COUNT(*)::int as count, COALESCE(SUM(amount), 0)::float as total
         FROM donations
         WHERE organization_id = $1 AND created_at >= $2 AND created_at <= $3 AND status = 'completed'`,
        [org.id, monthStart.toISOString(), monthEnd.toISOString()]
      ),
      pool.query(
        `SELECT COALESCE(SUM(amount), 0)::float as total
         FROM donations
         WHERE organization_id = $1 AND created_at >= $2 AND created_at <= $3 AND status = 'completed'`,
        [org.id, prevMonthStart.toISOString(), prevMonthEnd.toISOString()]
      ),
      pool.query(
        `SELECT COUNT(*)::int as count
         FROM contacts
         WHERE organization_id = $1 AND created_at >= $2 AND created_at <= $3 AND donor_status = 'active'`,
        [org.id, monthStart.toISOString(), monthEnd.toISOString()]
      ),
      pool.query(
        `SELECT c.first_name, c.last_name, SUM(d.amount)::float as total
         FROM donations d
         JOIN contacts c ON c.id = d.contact_id
         WHERE d.organization_id = $1 AND d.created_at >= $2 AND d.created_at <= $3 AND d.status = 'completed'
         GROUP BY c.id, c.first_name, c.last_name
         ORDER BY total DESC
         LIMIT 5`,
        [org.id, monthStart.toISOString(), monthEnd.toISOString()]
      ),
    ]);

    const donationCount = donations.rows[0]?.count ?? 0;
    if (donationCount === 0) continue;

    await queues.emails.add('send-email', {
      type: 'monthly-report',
      payload: {
        to: org.email,
        organizationName: org.name,
        donationCount,
        donationTotal: formatCurrency(donations.rows[0]?.total ?? 0),
        newDonorCount: newDonors.rows[0]?.count ?? 0,
        topDonors: topDonors.rows.map((d: any) => ({
          name: [d.first_name, d.last_name].filter(Boolean).join(' '),
          total: formatCurrency(d.total),
        })),
        month,
        year,
        previousMonthTotal: formatCurrency(prevDonations.rows[0]?.total ?? 0),
      },
    });
  }

  logger.info({ orgCount: orgs.rows.length }, 'Monthly reports queued');
});
