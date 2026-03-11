import { db } from '../../infrastructure/database/kysely.js';
import { sql } from 'kysely';

export interface PlaybookStep {
  type: 'segment' | 'email' | 'wait' | 'check' | 'task';
  config: Record<string, unknown>;
}

export interface PlaybookTemplate {
  name: string;
  description: string;
  category: 'retention' | 'acquisition' | 'engagement' | 'campaign' | 'event';
  triggerConditions: Record<string, unknown>;
  steps: PlaybookStep[];
  approvalRequired: boolean;
  successMetric: string;
}

export const PLAYBOOK_TEMPLATES: PlaybookTemplate[] = [
  {
    name: 'Re-engage Lapsed Donors',
    description:
      'Automatically identify and re-engage donors who have not given in the past 12 months.',
    category: 'retention',
    triggerConditions: { lapsedDays: 365 },
    steps: [
      {
        type: 'segment',
        config: {
          label: 'Segment lapsed donors',
          criteria: { donorStatus: 'lapsed', daysSinceLastGift: 365 },
        },
      },
      {
        type: 'email',
        config: {
          label: 'Send personalized re-engagement email',
          template: 'reengagement',
          subject: 'We miss you, {{firstName}}!',
          personalized: true,
        },
      },
      {
        type: 'wait',
        config: { label: 'Wait 3 days for response', days: 3 },
      },
      {
        type: 'check',
        config: {
          label: 'Check for new donation',
          checkType: 'donation',
          sinceTrigger: true,
        },
      },
      {
        type: 'task',
        config: {
          label: 'Create follow-up task if no donation',
          title: 'Follow up with lapsed donor',
          priority: 'high',
          onlyIfCheckFailed: true,
        },
      },
    ],
    approvalRequired: true,
    successMetric: 'donation_received',
  },
  {
    name: 'New Donor Welcome',
    description: 'Welcome new first-time donors with a multi-touch onboarding sequence.',
    category: 'acquisition',
    triggerConditions: { event: 'first_donation' },
    steps: [
      {
        type: 'email',
        config: {
          label: 'Send thank-you email',
          template: 'welcome_thankyou',
          subject: 'Thank you for your generous gift!',
          personalized: true,
        },
      },
      {
        type: 'wait',
        config: { label: 'Wait 1 day', days: 1 },
      },
      {
        type: 'email',
        config: {
          label: 'Send impact story email',
          template: 'impact_story',
          subject: 'See the impact of your generosity',
          personalized: true,
        },
      },
      {
        type: 'wait',
        config: { label: 'Wait 7 days', days: 7 },
      },
      {
        type: 'task',
        config: {
          label: 'Suggest recurring giving',
          title: 'Follow up with new donor about recurring giving',
          priority: 'medium',
        },
      },
    ],
    approvalRequired: true,
    successMetric: 'recurring_setup',
  },
  {
    name: 'Campaign Close Push',
    description:
      'Send targeted appeals to contacts who have not yet donated to an active campaign nearing its deadline.',
    category: 'campaign',
    triggerConditions: { campaignDaysRemaining: 7 },
    steps: [
      {
        type: 'segment',
        config: {
          label: 'Segment non-donor contacts',
          criteria: { hasNotDonatedToCampaign: true },
        },
      },
      {
        type: 'email',
        config: {
          label: 'Send campaign appeal email',
          template: 'campaign_appeal',
          subject: 'Only {{daysLeft}} days left to make an impact!',
          personalized: true,
        },
      },
      {
        type: 'wait',
        config: { label: 'Wait 2 days', days: 2 },
      },
      {
        type: 'email',
        config: {
          label: 'Send reminder to non-responders',
          template: 'campaign_reminder',
          subject: "Last chance — don't miss your opportunity to give",
          personalized: true,
          onlyNonResponders: true,
        },
      },
    ],
    approvalRequired: true,
    successMetric: 'campaign_donation',
  },
  {
    name: 'Post-Event Follow-up',
    description:
      'Engage event attendees after the event with thanks, a feedback survey, and a donation ask.',
    category: 'event',
    triggerConditions: { event: 'event_completed' },
    steps: [
      {
        type: 'email',
        config: {
          label: 'Thank attendees',
          template: 'event_thankyou',
          subject: 'Thank you for attending {{eventName}}!',
          personalized: true,
        },
      },
      {
        type: 'wait',
        config: { label: 'Wait 2 days', days: 2 },
      },
      {
        type: 'email',
        config: {
          label: 'Send feedback survey',
          template: 'event_survey',
          subject: 'How was your experience at {{eventName}}?',
          personalized: true,
        },
      },
      {
        type: 'wait',
        config: { label: 'Wait 3 days', days: 3 },
      },
      {
        type: 'email',
        config: {
          label: 'Suggest donation',
          template: 'event_donation_ask',
          subject: 'Continue the impact from {{eventName}}',
          personalized: true,
        },
      },
    ],
    approvalRequired: true,
    successMetric: 'donation_after_event',
  },
];

export async function seedPlaybookTemplates(): Promise<void> {
  for (const template of PLAYBOOK_TEMPLATES) {
    await sql`
      INSERT INTO playbooks (organization_id, name, description, category, trigger_conditions, steps, is_template, approval_required, success_metric)
      VALUES (
        NULL,
        ${template.name},
        ${template.description},
        ${template.category},
        ${JSON.stringify(template.triggerConditions)}::jsonb,
        ${JSON.stringify(template.steps)}::jsonb,
        true,
        ${template.approvalRequired},
        ${template.successMetric}
      )
      ON CONFLICT (name) WHERE is_template = true DO NOTHING
    `.execute(db);
  }
}
