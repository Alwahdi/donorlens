// Database models (TypeScript types matching your SQL schema)

export interface Organization {
  id: string;
  name: string;
  slug: string;
  email: string | null;
  phone: string | null;
  website: string | null;
  logo_url: string | null;
  settings: Record<string, any>;
  created_at: Date;
  updated_at: Date;
}

export interface User {
  id: string;
  organization_id: string;
  email: string;
  password_hash: string | null;
  first_name: string | null;
  last_name: string | null;
  role: string;
  is_active: boolean;
  last_login_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export interface Contact {
  id: string;
  organization_id: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  phone: string | null;
  address_line1: string | null;
  address_line2: string | null;
  city: string | null;
  state: string | null;
  postal_code: string | null;
  country: string | null;
  donor_status: 'active' | 'lapsed' | 'prospect' | 'inactive';
  total_given: number;
  total_gifts: number;
  last_gift_date: Date | null;
  notes: string | null;
  tags: string[];
  custom_fields: Record<string, any>;
  created_at: Date;
  updated_at: Date;
}

export interface Campaign {
  id: string;
  organization_id: string;
  name: string;
  slug: string;
  description: string | null;
  goal_amount: number | null;
  raised_amount: number;
  donor_count: number;
  status: 'draft' | 'active' | 'paused' | 'completed';
  start_date: Date | null;
  end_date: Date | null;
  image_url: string | null;
  settings: Record<string, any>;
  donation_tiers: Array<{ name: string; amount: number; description?: string; emoji?: string }> | null;
  created_at: Date;
  updated_at: Date;
}

export interface Donation {
  id: string;
  organization_id: string;
  contact_id: string | null;
  campaign_id: string | null;
  amount: number;
  currency: string;
  payment_method: string;
  status: 'pending' | 'completed' | 'failed' | 'refunded';
  date: Date;
  notes: string | null;
  is_recurring: boolean;
  recurring_frequency: string | null;
  stripe_payment_intent_id: string | null;
  receipt_number: string | null;
  created_at: Date;
  updated_at: Date;
  created_by: string | null;
  updated_by: string | null;
  deleted_at: Date | null;
}

// Helper types
export type InsertOrganization = Omit<Organization, 'id' | 'created_at' | 'updated_at'>;
export type InsertUser = Omit<User, 'id' | 'created_at' | 'updated_at'>;
export type InsertContact = Omit<Contact, 'id' | 'created_at' | 'updated_at'>;
export type InsertCampaign = Omit<Campaign, 'id' | 'created_at' | 'updated_at'>;
export type InsertDonation = Omit<Donation, 'id' | 'created_at' | 'updated_at'>;
