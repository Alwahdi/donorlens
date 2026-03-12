export interface QueryTemplate {
  id: string;
  name: string;
  description: string;
  category:
    | 'donors'
    | 'donations'
    | 'campaigns'
    | 'events'
    | 'financial'
    | 'retention'
    | 'communications';
  question: string;
  sql: string;
  visualizationHint: 'table' | 'bar' | 'line' | 'pie' | 'number';
}

export const TEMPLATE_CATEGORIES = [
  { id: 'donors' as const, label: 'Donors', color: 'text-blue-500' },
  { id: 'donations' as const, label: 'Donations', color: 'text-emerald-500' },
  { id: 'campaigns' as const, label: 'Campaigns', color: 'text-amber-500' },
  { id: 'events' as const, label: 'Events', color: 'text-violet-500' },
  { id: 'financial' as const, label: 'Financial', color: 'text-rose-500' },
  { id: 'retention' as const, label: 'Retention', color: 'text-cyan-500' },
  { id: 'communications' as const, label: 'Comms', color: 'text-orange-500' },
] as const;

export const QUERY_TEMPLATES: QueryTemplate[] = [
  // Donors
  {
    id: 'top-donors',
    name: 'Top 10 Donors',
    description: 'Highest lifetime giving',
    category: 'donors',
    question: 'Top 10 donors by total giving',
    sql: `SELECT c.first_name, c.last_name, c.email, c.total_given / 100.0 AS total_dollars, c.total_gifts
FROM contacts c
WHERE c.organization_id = $1 AND c.donor_status = 'active'
ORDER BY c.total_given DESC
LIMIT 10`,
    visualizationHint: 'table',
  },
  {
    id: 'donors-by-status',
    name: 'Donors by Status',
    description: 'Breakdown of donor statuses',
    category: 'donors',
    question: 'How many donors do we have by status?',
    sql: `SELECT donor_status, COUNT(*) AS count
FROM contacts
WHERE organization_id = $1 AND donor_status IS NOT NULL
GROUP BY donor_status
ORDER BY count DESC`,
    visualizationHint: 'pie',
  },
  {
    id: 'new-donors-month',
    name: 'New Donors This Month',
    description: 'Contacts created this month',
    category: 'donors',
    question: 'New donors this month',
    sql: `SELECT c.first_name, c.last_name, c.email, c.created_at
FROM contacts c
WHERE c.organization_id = $1
  AND c.created_at >= date_trunc('month', CURRENT_DATE)
ORDER BY c.created_at DESC`,
    visualizationHint: 'table',
  },
  {
    id: 'lapsed-donors',
    name: 'Lapsed Donors',
    description: 'No gift in 12+ months',
    category: 'donors',
    question: 'Lapsed donors with no gift in the last 12 months',
    sql: `SELECT c.first_name, c.last_name, c.email, c.last_gift_date, c.total_given / 100.0 AS total_dollars
FROM contacts c
WHERE c.organization_id = $1
  AND c.donor_status = 'lapsed'
  AND (c.last_gift_date IS NULL OR c.last_gift_date < NOW() - INTERVAL '12 months')
ORDER BY c.total_given DESC
LIMIT 50`,
    visualizationHint: 'table',
  },
  {
    id: 'donor-count-trend',
    name: 'Donor Growth Trend',
    description: 'New donors per month over time',
    category: 'donors',
    question: 'New donors per month over the past year',
    sql: `SELECT date_trunc('month', created_at) AS month, COUNT(*) AS new_donors
FROM contacts
WHERE organization_id = $1
  AND created_at >= NOW() - INTERVAL '12 months'
GROUP BY date_trunc('month', created_at)
ORDER BY month`,
    visualizationHint: 'line',
  },

  // Donations
  {
    id: 'monthly-revenue',
    name: 'Monthly Revenue',
    description: 'Total donations by month this year',
    category: 'donations',
    question: 'Total donations by month this year',
    sql: `SELECT date_trunc('month', donation_date) AS month, SUM(amount) / 100.0 AS total_dollars, COUNT(*) AS gift_count
FROM donations
WHERE organization_id = $1
  AND donation_date >= date_trunc('year', CURRENT_DATE)
GROUP BY date_trunc('month', donation_date)
ORDER BY month`,
    visualizationHint: 'line',
  },
  {
    id: 'avg-by-campaign',
    name: 'Avg Gift by Campaign',
    description: 'Average donation per campaign',
    category: 'donations',
    question: 'Average donation amount by campaign',
    sql: `SELECT ca.name AS campaign, AVG(d.amount) / 100.0 AS avg_dollars, COUNT(*) AS gift_count
FROM donations d
JOIN campaigns ca ON ca.id = d.campaign_id AND ca.organization_id = $1
WHERE d.organization_id = $1
GROUP BY ca.name
ORDER BY avg_dollars DESC`,
    visualizationHint: 'bar',
  },
  {
    id: 'donation-by-method',
    name: 'By Payment Method',
    description: 'Gift count per payment method',
    category: 'donations',
    question: 'Donations grouped by payment method',
    sql: `SELECT payment_method, COUNT(*) AS count, SUM(amount) / 100.0 AS total_dollars
FROM donations
WHERE organization_id = $1
GROUP BY payment_method
ORDER BY count DESC`,
    visualizationHint: 'pie',
  },
  {
    id: 'recent-donations',
    name: 'Recent Donations',
    description: 'Last 25 gifts received',
    category: 'donations',
    question: 'Most recent donations',
    sql: `SELECT c.first_name, c.last_name, d.amount / 100.0 AS amount_dollars, d.payment_method, d.donation_date
FROM donations d
JOIN contacts c ON c.id = d.contact_id AND c.organization_id = $1
WHERE d.organization_id = $1
ORDER BY d.donation_date DESC
LIMIT 25`,
    visualizationHint: 'table',
  },
  {
    id: 'day-of-week',
    name: 'Gifts by Day of Week',
    description: 'Which days get the most donations',
    category: 'donations',
    question: 'Donation count by day of week',
    sql: `SELECT to_char(donation_date, 'Day') AS day_of_week, COUNT(*) AS count
FROM donations
WHERE organization_id = $1
GROUP BY to_char(donation_date, 'Day'), EXTRACT(DOW FROM donation_date)
ORDER BY EXTRACT(DOW FROM donation_date)`,
    visualizationHint: 'bar',
  },

  // Campaigns
  {
    id: 'campaign-performance',
    name: 'Campaign Performance',
    description: 'Goal vs raised per campaign',
    category: 'campaigns',
    question: 'Campaign performance — goal vs raised',
    sql: `SELECT name, goal_amount / 100.0 AS goal_dollars, raised_amount / 100.0 AS raised_dollars,
  CASE WHEN goal_amount > 0 THEN ROUND((raised_amount::numeric / goal_amount) * 100, 1) ELSE 0 END AS percent_funded,
  status
FROM campaigns
WHERE organization_id = $1
ORDER BY created_at DESC`,
    visualizationHint: 'table',
  },
  {
    id: 'campaign-donor-count',
    name: 'Donors per Campaign',
    description: 'Unique donor count by campaign',
    category: 'campaigns',
    question: 'How many unique donors per campaign?',
    sql: `SELECT ca.name AS campaign, COUNT(DISTINCT d.contact_id) AS unique_donors, COUNT(*) AS total_gifts
FROM donations d
JOIN campaigns ca ON ca.id = d.campaign_id AND ca.organization_id = $1
WHERE d.organization_id = $1
GROUP BY ca.name
ORDER BY unique_donors DESC`,
    visualizationHint: 'bar',
  },

  // Events
  {
    id: 'event-attendance',
    name: 'Event Attendance',
    description: 'Attendee count and check-in rate',
    category: 'events',
    question: 'Event attendance and check-in rates',
    sql: `SELECT e.name, e.capacity,
  COUNT(ea.id) AS registered,
  COUNT(ea.checked_in_at) AS checked_in,
  CASE WHEN COUNT(ea.id) > 0 THEN ROUND(COUNT(ea.checked_in_at)::numeric / COUNT(ea.id) * 100, 1) ELSE 0 END AS checkin_rate
FROM events e
LEFT JOIN event_attendees ea ON ea.event_id = e.id
WHERE e.organization_id = $1
GROUP BY e.id, e.name, e.capacity
ORDER BY e.start_date DESC`,
    visualizationHint: 'table',
  },
  {
    id: 'upcoming-events',
    name: 'Upcoming Events',
    description: 'Future events with registration counts',
    category: 'events',
    question: 'Upcoming events',
    sql: `SELECT e.name, e.start_date, e.venue_name, e.capacity,
  COUNT(ea.id) AS registered
FROM events e
LEFT JOIN event_attendees ea ON ea.event_id = e.id
WHERE e.organization_id = $1 AND e.start_date > NOW()
GROUP BY e.id, e.name, e.start_date, e.venue_name, e.capacity
ORDER BY e.start_date ASC`,
    visualizationHint: 'table',
  },

  // Financial
  {
    id: 'total-revenue',
    name: 'Total Revenue',
    description: 'Sum of all donations',
    category: 'financial',
    question: 'What is our total revenue?',
    sql: `SELECT SUM(amount) / 100.0 AS total_revenue_dollars
FROM donations
WHERE organization_id = $1`,
    visualizationHint: 'number',
  },
  {
    id: 'mrr',
    name: 'Monthly Recurring Revenue',
    description: 'Active recurring donation total',
    category: 'financial',
    question: 'What is our monthly recurring revenue?',
    sql: `SELECT SUM(amount) / 100.0 AS mrr_dollars, COUNT(*) AS active_subscriptions
FROM recurring_donations
WHERE organization_id = $1 AND status = 'active'`,
    visualizationHint: 'number',
  },
  {
    id: 'yoy-growth',
    name: 'Year-over-Year Revenue',
    description: 'Revenue comparison by year',
    category: 'financial',
    question: 'Year-over-year revenue comparison',
    sql: `SELECT EXTRACT(YEAR FROM donation_date) AS year, SUM(amount) / 100.0 AS total_dollars, COUNT(*) AS gift_count
FROM donations
WHERE organization_id = $1
GROUP BY EXTRACT(YEAR FROM donation_date)
ORDER BY year`,
    visualizationHint: 'bar',
  },
  {
    id: 'avg-gift-size',
    name: 'Average Gift Size',
    description: 'Overall average donation amount',
    category: 'financial',
    question: 'What is the average gift size?',
    sql: `SELECT AVG(amount) / 100.0 AS avg_gift_dollars
FROM donations
WHERE organization_id = $1`,
    visualizationHint: 'number',
  },
  {
    id: 'outstanding-pledges',
    name: 'Outstanding Pledges',
    description: 'Pledges with remaining balance',
    category: 'financial',
    question: 'Pledges with outstanding balances',
    sql: `SELECT c.first_name, c.last_name, p.total_amount / 100.0 AS pledged_dollars,
  p.paid_amount / 100.0 AS paid_dollars,
  (p.total_amount - p.paid_amount) / 100.0 AS remaining_dollars, p.status
FROM pledges p
JOIN contacts c ON c.id = p.contact_id AND c.organization_id = $1
WHERE p.organization_id = $1 AND p.total_amount > p.paid_amount
ORDER BY remaining_dollars DESC`,
    visualizationHint: 'table',
  },

  // Retention
  {
    id: 'repeat-donors',
    name: 'Repeat Donors',
    description: 'Donors with 2+ gifts',
    category: 'retention',
    question: 'Donors who have given more than once',
    sql: `SELECT c.first_name, c.last_name, c.email, c.total_gifts, c.total_given / 100.0 AS total_dollars, c.last_gift_date
FROM contacts c
WHERE c.organization_id = $1 AND c.total_gifts >= 2
ORDER BY c.total_gifts DESC
LIMIT 50`,
    visualizationHint: 'table',
  },
  {
    id: 'lapsed-high-value',
    name: 'Lapsed High-Value Donors',
    description: 'Top givers who stopped donating',
    category: 'retention',
    question: 'Lapsed donors who previously gave over $1000',
    sql: `SELECT c.first_name, c.last_name, c.email, c.total_given / 100.0 AS total_dollars, c.last_gift_date
FROM contacts c
WHERE c.organization_id = $1
  AND c.donor_status = 'lapsed'
  AND c.total_given >= 100000
ORDER BY c.total_given DESC`,
    visualizationHint: 'table',
  },
  {
    id: 'first-time-conversion',
    name: 'First-Time → Repeat Rate',
    description: 'Percentage of one-time donors who gave again',
    category: 'retention',
    question: 'What percentage of donors gave more than once?',
    sql: `SELECT
  COUNT(*) FILTER (WHERE total_gifts = 1) AS one_time_donors,
  COUNT(*) FILTER (WHERE total_gifts >= 2) AS repeat_donors,
  ROUND(COUNT(*) FILTER (WHERE total_gifts >= 2)::numeric / NULLIF(COUNT(*), 0) * 100, 1) AS repeat_rate
FROM contacts
WHERE organization_id = $1 AND total_gifts >= 1`,
    visualizationHint: 'number',
  },

  // Communications
  {
    id: 'email-open-rate',
    name: 'Email Open Rate',
    description: 'Sent vs opened emails',
    category: 'communications',
    question: 'What is our email open rate?',
    sql: `SELECT
  COUNT(*) AS total_sent,
  COUNT(opened_at) AS total_opened,
  ROUND(COUNT(opened_at)::numeric / NULLIF(COUNT(*), 0) * 100, 1) AS open_rate
FROM communications
WHERE organization_id = $1 AND type = 'email'`,
    visualizationHint: 'number',
  },
  {
    id: 'comms-by-type',
    name: 'Communications by Type',
    description: 'Breakdown of communication channels',
    category: 'communications',
    question: 'Communications grouped by type',
    sql: `SELECT type, COUNT(*) AS count
FROM communications
WHERE organization_id = $1
GROUP BY type
ORDER BY count DESC`,
    visualizationHint: 'pie',
  },
];
