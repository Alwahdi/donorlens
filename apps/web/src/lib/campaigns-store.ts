/**
 * In-memory campaigns store.
 *
 * Module-level singleton — survives client-side navigation within a session.
 * Seeded with mock data; replaced by real API data once the backend is wired up.
 */

export type CampaignStatus = 'active' | 'completed' | 'draft' | 'paused';

export interface Campaign {
  id: string;
  name: string;
  status: CampaignStatus;
  goalAmount: number;
  raisedAmount: number;
  donorCount: number;
  startDate: string;
  endDate?: string;
  type?: string;
  description?: string;
}

const SEED: Campaign[] = [
  {
    id: '1',
    name: 'Annual Fund 2026',
    status: 'active',
    goalAmount: 50000,
    raisedAmount: 45231,
    donorCount: 142,
    startDate: '2026-01-01',
    endDate: '2026-12-31',
    type: 'Annual',
    description:
      'Our flagship annual fundraising campaign supporting core operations and program delivery.',
  },
  {
    id: '2',
    name: 'Emergency Relief',
    status: 'active',
    goalAmount: 25000,
    raisedAmount: 18750,
    donorCount: 89,
    startDate: '2026-02-01',
    endDate: '2026-03-31',
    type: 'Special',
    description: 'Rapid-response fund to support communities impacted by natural disasters.',
  },
  {
    id: '3',
    name: 'Education Program',
    status: 'active',
    goalAmount: 30000,
    raisedAmount: 12300,
    donorCount: 45,
    startDate: '2026-01-15',
    endDate: '2026-06-30',
    type: 'Program',
    description: 'Scholarships and learning resources for underprivileged youth.',
  },
  {
    id: '4',
    name: 'Healthcare Initiative',
    status: 'active',
    goalAmount: 40000,
    raisedAmount: 22100,
    donorCount: 67,
    startDate: '2026-02-10',
    endDate: '2026-08-31',
    type: 'Program',
    description: 'Free healthcare screenings and medicine for low-income families.',
  },
  {
    id: '5',
    name: 'Holiday Giving 2025',
    status: 'completed',
    goalAmount: 35000,
    raisedAmount: 38450,
    donorCount: 156,
    startDate: '2025-11-01',
    endDate: '2025-12-31',
    type: 'Special',
    description: 'End-of-year giving campaign that exceeded its goal by 10%.',
  },
  {
    id: '6',
    name: 'Summer Camp Fundraiser',
    status: 'draft',
    goalAmount: 15000,
    raisedAmount: 0,
    donorCount: 0,
    startDate: '2026-04-01',
    endDate: '2026-07-31',
    type: 'Program',
    description: 'Funding free summer camp experiences for children from underserved communities.',
  },
  {
    id: '7',
    name: 'Building Renovation',
    status: 'paused',
    goalAmount: 100000,
    raisedAmount: 42000,
    donorCount: 78,
    startDate: '2025-09-01',
    type: 'Capital',
    description: 'Capital campaign to renovate and expand our main facility.',
  },
  {
    id: '8',
    name: 'Scholarship Fund',
    status: 'active',
    goalAmount: 20000,
    raisedAmount: 8900,
    donorCount: 34,
    startDate: '2026-01-01',
    endDate: '2026-12-31',
    type: 'Program',
    description: 'Merit and need-based scholarships for college-bound students.',
  },
  {
    id: '9',
    name: 'Community Garden',
    status: 'active',
    goalAmount: 8000,
    raisedAmount: 3200,
    donorCount: 28,
    startDate: '2026-02-01',
    endDate: '2026-05-31',
    type: 'Special',
    description: 'Urban garden to provide fresh produce and green space to local residents.',
  },
  {
    id: '10',
    name: 'Veteran Support Fund',
    status: 'draft',
    goalAmount: 60000,
    raisedAmount: 0,
    donorCount: 0,
    startDate: '2026-03-01',
    endDate: '2026-09-30',
    type: 'Program',
    description: 'Mental health and housing support for veterans transitioning to civilian life.',
  },
];

// Module-level store — persists across client-side navigation
let _campaigns: Campaign[] = [...SEED];

export function getCampaigns(): Campaign[] {
  return _campaigns;
}

export function getCampaignById(id: string): Campaign | undefined {
  return _campaigns.find((c) => c.id === id);
}

export function addCampaign(campaign: Campaign): void {
  _campaigns = [campaign, ..._campaigns];
}
