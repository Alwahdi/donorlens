import type { WorkflowTemplate } from './types.js';

export const workflowTemplates: WorkflowTemplate[] = [
  {
    id: 'welcome-series',
    name: 'Welcome Series',
    description: 'Send a series of welcome emails to new first-time donors over two weeks.',
    triggerType: 'event',
    triggerConfig: { eventName: 'donation.created', condition: 'first_donation' },
    category: 'engagement',
    steps: [
      {
        id: 'ws-1',
        type: 'send_email',
        label: 'Welcome Email',
        config: { subject: 'Welcome to our community!', templateKey: 'welcome_first_donor' },
      },
      {
        id: 'ws-2',
        type: 'delay',
        label: 'Wait 3 days',
        config: { duration: 3, unit: 'days' },
      },
      {
        id: 'ws-3',
        type: 'send_email',
        label: 'Impact Story Email',
        config: { subject: 'See the impact you made', templateKey: 'impact_story' },
      },
      {
        id: 'ws-4',
        type: 'delay',
        label: 'Wait 7 days',
        config: { duration: 7, unit: 'days' },
      },
      {
        id: 'ws-5',
        type: 'send_email',
        label: 'Get Involved Email',
        config: { subject: 'Ways to get involved', templateKey: 'get_involved' },
      },
    ],
  },
  {
    id: 'lapsed-reengagement',
    name: 'Lapsed Re-engagement',
    description: 'Re-engage donors who have not given in 12+ months with targeted outreach.',
    triggerType: 'schedule',
    triggerConfig: { cron: '0 9 * * 1', segmentFilter: 'lapsed_12_months' },
    category: 'retention',
    steps: [
      {
        id: 'lr-1',
        type: 'send_email',
        label: 'We Miss You Email',
        config: { subject: 'We miss you!', templateKey: 'lapsed_reengagement' },
      },
      {
        id: 'lr-2',
        type: 'delay',
        label: 'Wait 14 days',
        config: { duration: 14, unit: 'days' },
      },
      {
        id: 'lr-3',
        type: 'condition',
        label: 'Opened previous email?',
        config: { field: 'email_opened', operator: 'eq', value: true },
        trueBranch: [
          {
            id: 'lr-3a',
            type: 'send_email',
            label: 'Personal Follow-up',
            config: { subject: 'A personal note from our team', templateKey: 'personal_followup' },
          },
        ],
        falseBranch: [
          {
            id: 'lr-3b',
            type: 'send_email',
            label: 'Last Chance Email',
            config: { subject: 'One last update before we go', templateKey: 'last_chance' },
          },
        ],
      },
    ],
  },
  {
    id: 'thank-you-sequence',
    name: 'Thank You Sequence',
    description: 'Automated thank-you for donations over $500 with a personal follow-up task.',
    triggerType: 'event',
    triggerConfig: { eventName: 'donation.completed', condition: { amount_gte: 50000 } },
    category: 'stewardship',
    steps: [
      {
        id: 'ty-1',
        type: 'send_email',
        label: 'Thank You Email',
        config: { subject: 'Thank you for your generous gift!', templateKey: 'major_gift_thanks' },
      },
      {
        id: 'ty-2',
        type: 'create_task',
        label: 'Schedule Personal Call',
        config: {
          title: 'Call major donor to thank personally',
          description: 'Donor gave $500+. Schedule a personal thank-you call within 48 hours.',
          dueInDays: 2,
        },
      },
    ],
  },
  {
    id: 'post-event-followup',
    name: 'Post-Event Follow-up',
    description: 'Follow up with attendees after they check in to an event.',
    triggerType: 'event',
    triggerConfig: { eventName: 'event.attendee_checked_in' },
    category: 'events',
    steps: [
      {
        id: 'pe-1',
        type: 'delay',
        label: 'Wait 1 day',
        config: { duration: 1, unit: 'days' },
      },
      {
        id: 'pe-2',
        type: 'send_email',
        label: 'Thank You for Attending',
        config: { subject: 'Thank you for attending!', templateKey: 'post_event_thanks' },
      },
      {
        id: 'pe-3',
        type: 'create_task',
        label: 'Follow Up with Attendee',
        config: {
          title: 'Follow up with event attendee',
          description: 'Send personalized follow-up or survey to attendee.',
          dueInDays: 3,
        },
      },
    ],
  },
];
