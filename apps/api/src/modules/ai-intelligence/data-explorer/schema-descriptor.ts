export function getSchemaDescription(): string {
  return `Available tables (all have organization_id column — always filter by it):

contacts (id UUID, first_name TEXT, last_name TEXT, email TEXT, phone TEXT, donor_status TEXT ['active','lapsed','prospect','inactive'], total_given BIGINT [cents], total_gifts INT, last_gift_date TIMESTAMPTZ, tags TEXT[], created_at TIMESTAMPTZ)

donations (id UUID, contact_id UUID FK→contacts, campaign_id UUID FK→campaigns, amount BIGINT [cents], currency TEXT, payment_method TEXT, donation_date TIMESTAMPTZ, memo TEXT, created_at TIMESTAMPTZ)

campaigns (id UUID, name TEXT, description TEXT, goal_amount BIGINT [cents], raised_amount BIGINT [cents], status TEXT, start_date TIMESTAMPTZ, end_date TIMESTAMPTZ, created_at TIMESTAMPTZ)

events (id UUID, name TEXT, description TEXT, start_date TIMESTAMPTZ, end_date TIMESTAMPTZ, venue_name TEXT, status TEXT, capacity INT, created_at TIMESTAMPTZ)

event_attendees (id UUID, event_id UUID FK→events, contact_id UUID FK→contacts, ticket_id UUID, status TEXT, checked_in_at TIMESTAMPTZ, created_at TIMESTAMPTZ)

communications (id UUID, contact_id UUID FK→contacts, type TEXT, subject TEXT, status TEXT, sent_at TIMESTAMPTZ, opened_at TIMESTAMPTZ, created_at TIMESTAMPTZ)

recurring_donations (id UUID, contact_id UUID FK→contacts, amount BIGINT [cents], frequency TEXT, status TEXT, next_charge_date TIMESTAMPTZ, created_at TIMESTAMPTZ)

pledges (id UUID, contact_id UUID FK→contacts, campaign_id UUID FK→campaigns, total_amount BIGINT [cents], paid_amount BIGINT [cents], status TEXT, created_at TIMESTAMPTZ)

IMPORTANT NOTES:
- All monetary amounts are stored in cents. Divide by 100.0 to display as dollars.
- Always include WHERE organization_id = $1 for EVERY table referenced.
- Use $1 as the organization_id parameter placeholder.`;
}
