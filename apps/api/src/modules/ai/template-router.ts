/**
 * Template Router
 *
 * Pre-LLM routing: intercepts common patterns and handles them with
 * deterministic templates instead of burning LLM tokens.
 */

export interface RouteContext {
  pagePath?: string;
  entityType?: string;
  entityId?: string;
  module?: string;
  action?: string;
}

export type RouteResult =
  | { type: 'scope_reject'; message: string }
  | { type: 'clarification'; question: string; options: string[] }
  | {
      type: 'template';
      tools: TemplateToolCall[];
      responseTemplate: string;
      suggestions?: string[];
    }
  | { type: 'passthrough' };

export interface TemplateToolCall {
  name: string;
  input: Record<string, unknown>;
}

const OUT_OF_SCOPE_PATTERNS = [
  /\b(weather|forecast|temperature)\b/i,
  /\b(joke|funny|humor)\b/i,
  /\b(code|program|javascript|python|react|sql)\b/i,
  /\b(recipe|cook|food)\b/i,
  /\b(news|politics|sports score)\b/i,
  /\b(math|calculate|solve)\b/i,
  /\b(translate|translation)\b/i,
  /\b(trivia|quiz|riddle)\b/i,
];

const SCOPE_REJECT_MESSAGE =
  "I'm focused on helping you manage your donors, campaigns, and events. How can I help with that?";

interface TemplatePattern {
  match: (msg: string, ctx?: RouteContext) => boolean;
  route: (msg: string, ctx?: RouteContext) => RouteResult;
}

const TEMPLATES: TemplatePattern[] = [
  // ── Clarifications ──────────────────────────────────────────────────────
  {
    match: (msg) => /^(show|list|get)\s+(me\s+)?(all\s+)?(donors?|contacts?)$/i.test(msg.trim()),
    route: () => ({
      type: 'clarification',
      question: 'Which donors are you looking for?',
      options: ['Top donors by giving', 'Recently lapsed donors', 'Search by name'],
    }),
  },
  {
    match: (msg) => /^(get|show|view)\s+(me\s+)?(the\s+)?stats$/i.test(msg.trim()),
    route: () => ({
      type: 'clarification',
      question: 'Stats for what?',
      options: ['Organization overview', 'A specific campaign', 'A specific donor'],
    }),
  },
  {
    match: (msg) => /^help\s+(me\s+)?(with\s+)?(a\s+)?campaigns?$/i.test(msg.trim()),
    route: () => ({
      type: 'clarification',
      question: 'I can help! What would you like to do?',
      options: ['View active campaigns', 'Analyze a specific campaign', 'Create a new one'],
    }),
  },

  // ── Events ──────────────────────────────────────────────────────────────
  {
    match: (msg) => /^(show|list|get)\s+(me\s+)?(all\s+)?(events?)\s*$/i.test(msg.trim()),
    route: () => ({
      type: 'clarification',
      question: 'Which events are you looking for?',
      options: ['Upcoming events', 'Past events', 'Search by name'],
    }),
  },
  {
    match: (msg) => /^help\s+(me\s+)?(with\s+)?(a\s+|an\s+)?events?$/i.test(msg.trim()),
    route: () => ({
      type: 'clarification',
      question: 'I can help with events! What would you like to do?',
      options: ['View upcoming events', 'Analyze a specific event', 'Create a new event'],
    }),
  },

  // ── Event analysis (with context — on an event page) ────────────────
  {
    match: (msg, ctx) =>
      /\b(event\s+stats|how\s+(is|are)\s+(this|the|my)\s+event|event\s+(progress|performance|overview)|analyz\w*\s+(this\s+)?event)\b/i.test(
        msg
      ) &&
      ctx?.entityType === 'event' &&
      !!ctx?.entityId,
    route: (_msg, ctx) => ({
      type: 'template',
      tools: [{ name: 'analyze_event', input: { eventId: ctx!.entityId! } }],
      responseTemplate: '__USE_TOOL_SUMMARY__',
    }),
  },
  {
    match: (msg, ctx) =>
      /\b(stats|numbers|overview|how.*(doing|going)|attendees?|registration)\b/i.test(msg) &&
      ctx?.entityType === 'event' &&
      !!ctx?.entityId,
    route: (_msg, ctx) => ({
      type: 'template',
      tools: [{ name: 'analyze_event', input: { eventId: ctx!.entityId! } }],
      responseTemplate: '__USE_TOOL_SUMMARY__',
    }),
  },

  // ── Event analysis (without context — show picker) ──────────────────
  {
    match: (msg) =>
      /\b(analyz\w*)\s+(a\s+)?(event|event'?s?\s+performance)\b/i.test(msg) &&
      !/(analyz\w*)\s+\w{3,}\s+event/i.test(msg),
    route: () => ({
      type: 'template',
      tools: [{ name: 'search_events', input: { status: 'all' } }],
      responseTemplate: '__EVENT_PICKER_ANALYZE__',
    }),
  },

  // ── "Analyze <name> event" — search by name then analyze ────────────
  {
    match: (msg) => /\b(analyz\w*)\s+(.+?)\s*event\b/i.test(msg),
    route: (msg) => {
      const m = msg.match(/\b(?:analyz\w*)\s+(.+?)(?:\s+event)?\s*$/i);
      const name =
        m?.[1]
          ?.replace(/^the\s+/i, '')
          .replace(/^event\s+/i, '')
          .trim() ?? '';
      return {
        type: 'template',
        tools: [{ name: 'search_events', input: { query: name } }],
        responseTemplate: `__EVENT_SEARCH_ANALYZE__:${name}`,
      };
    },
  },

  // ── Search / list events ────────────────────────────────────────────
  {
    match: (msg) =>
      /^(search|find|look\s*up)\s+(for\s+)?(events?|an\s+event)\s*$/i.test(msg.trim()) ||
      /^(view|show|list)\s+(me\s+)?(all\s+)?(upcoming\s+|published\s+)?events?\s*$/i.test(
        msg.trim()
      ),
    route: () => ({
      type: 'template',
      tools: [{ name: 'search_events', input: { status: 'all' } }],
      responseTemplate: '__EVENT_PICKER_SELECT__',
    }),
  },

  // ── Attendees for event ─────────────────────────────────────────────
  {
    match: (msg) =>
      /\b(attendees?|who.*(attending|registered|signed up))\s+(for|at|to)\s+.+/i.test(msg),
    route: (msg) => {
      const m = msg.match(
        /\b(?:attendees?\s+(?:for|at|to)|who.*(?:attending|registered|signed up)\s+(?:for|at|to))\s+(.+?)$/i
      );
      const name =
        m?.[1]
          ?.replace(/^the\s+/i, '')
          .replace(/\s+event\s*$/i, '')
          .trim() ?? '';
      return {
        type: 'template',
        tools: [{ name: 'search_events', input: { query: name } }],
        responseTemplate: `__EVENT_ATTENDEES__:${name}`,
      };
    },
  },

  // ── Campaign analysis (with context — on a campaign page) ──────────────
  {
    match: (msg, ctx) =>
      /\b(campaign\s+stats|how\s+(is|are)\s+(this|the|my)\s+campaign|campaign\s+(progress|performance|overview)|analyz\w*\s+(this\s+)?campaign)\b/i.test(
        msg
      ) &&
      ctx?.entityType === 'campaign' &&
      !!ctx?.entityId,
    route: (_msg, ctx) => ({
      type: 'template',
      tools: [{ name: 'analyze_campaign', input: { campaignId: ctx!.entityId! } }],
      responseTemplate: '__USE_TOOL_SUMMARY__',
    }),
  },
  {
    match: (msg, ctx) =>
      /\b(stats|numbers|overview|how.*(doing|going))\b/i.test(msg) &&
      ctx?.entityType === 'campaign' &&
      !!ctx?.entityId,
    route: (_msg, ctx) => ({
      type: 'template',
      tools: [{ name: 'analyze_campaign', input: { campaignId: ctx!.entityId! } }],
      responseTemplate: '__USE_TOOL_SUMMARY__',
    }),
  },

  // ── Campaign analysis (without context — show picker) ──────────────────
  {
    match: (msg) =>
      /\b(analyz\w*)\s+(a\s+)?(campaign|campaign'?s?\s+performance)\b/i.test(msg) &&
      !/(analyz\w*)\s+\w{3,}\s+campaign/i.test(msg), // Don't match "analyze TEST campaign"
    route: () => ({
      type: 'template',
      tools: [{ name: 'search_campaigns', input: { status: 'all' } }],
      responseTemplate: '__CAMPAIGN_PICKER_ANALYZE__',
    }),
  },

  // ── "Analyze <name> campaign" — search by name then analyze ────────────
  {
    match: (msg) =>
      /\b(analyz\w*)\s+(.+?)\s*campaign\b/i.test(msg) || /\b(analyz\w*)\s+(.+?)$/i.test(msg),
    route: (msg) => {
      const m = msg.match(/\b(?:analyz\w*)\s+(.+?)(?:\s+campaign)?\s*$/i);
      const name =
        m?.[1]
          ?.replace(/^the\s+/i, '')
          .replace(/^campaign\s+/i, '')
          .trim() ?? '';
      return {
        type: 'template',
        tools: [{ name: 'search_campaigns', input: { query: name } }],
        responseTemplate: `__CAMPAIGN_SEARCH_ANALYZE__:${name}`,
      };
    },
  },

  // ── Search / list campaigns ────────────────────────────────────────────
  {
    match: (msg) =>
      /^(search|find|look\s*up)\s+(for\s+)?(campaigns?|a\s+campaign)\s*$/i.test(msg.trim()) ||
      /^(view|show|list)\s+(me\s+)?(all\s+)?(active\s+)?campaigns?\s*$/i.test(msg.trim()) ||
      /^(search\s+for\s+campaigns?|search\s+campaigns?)\s*$/i.test(msg.trim()),
    route: () => ({
      type: 'template',
      tools: [{ name: 'search_campaigns', input: { status: 'all' } }],
      responseTemplate: '__CAMPAIGN_PICKER_SELECT__',
    }),
  },

  // ── Donor-specific templates ───────────────────────────────────────────
  // Campaign-scoped donors: "View top donors for X" / "donors who gave to X"
  {
    match: (msg) =>
      /\b(top\s+donors?\s+for|donors?\s+(?:who\s+)?(?:gave|donated|contributed)\s+to)\s+.+/i.test(
        msg
      ),
    route: (msg) => {
      const m = msg.match(
        /\b(?:top\s+donors?\s+for|donors?\s+(?:who\s+)?(?:gave|donated|contributed)\s+to)\s+(.+?)$/i
      );
      const name =
        m?.[1]
          ?.replace(/^the\s+/i, '')
          .replace(/\s+campaign\s*$/i, '')
          .trim() ?? '';
      return {
        type: 'template',
        tools: [{ name: 'search_campaigns', input: { query: name } }],
        responseTemplate: `__CAMPAIGN_DONORS__:${name}`,
      };
    },
  },
  // Generic top donors (no campaign context)
  {
    match: (msg) => /\btop\s+donors?\b/i.test(msg),
    route: () => ({
      type: 'template',
      tools: [{ name: 'segment_contacts', input: { criteria: {} } }],
      responseTemplate: 'Here are your top donors by total giving:',
    }),
  },
  {
    match: (msg, ctx) =>
      /\b(this|current)\s+(donor|contact)\b/i.test(msg) &&
      ctx?.entityType === 'contact' &&
      !!ctx?.entityId,
    route: (_msg, ctx) => ({
      type: 'template',
      tools: [{ name: 'get_contact_details', input: { contactId: ctx!.entityId! } }],
      responseTemplate: 'Here are the details for this contact:',
    }),
  },
  {
    match: (msg, ctx) =>
      /\b(stats|numbers|overview|how.*(doing|going)|donation|giving)\b/i.test(msg) &&
      ctx?.entityType === 'contact' &&
      !!ctx?.entityId,
    route: (_msg, ctx) => ({
      type: 'template',
      tools: [
        { name: 'get_donation_stats', input: { entityType: 'contact', entityId: ctx!.entityId! } },
      ],
      responseTemplate: 'Here are the donation stats for this donor:',
    }),
  },

  // ── Org stats ──────────────────────────────────────────────────────────
  {
    match: (msg) => /\b(org(anization)?\s+stats|dashboard\s+overview|org\s+overview)\b/i.test(msg),
    route: () => ({
      type: 'template',
      tools: [{ name: 'get_donation_stats', input: { entityType: 'organization' } }],
      responseTemplate: 'Here is your organization overview:',
    }),
  },

  // ── Donation trends / stats queries ────────────────────────────────────
  {
    match: (msg) =>
      /\b(donation|giving|fundrais)\s*(trend|stat|overview|summary|number|total|report)\b/i.test(
        msg
      ) ||
      /\b(trend|stat|overview|summary|report)\w*\s*(for\s+)?(donation|giving|fundrais)\b/i.test(
        msg
      ) ||
      /\b(how\s+much)\b.*\b(rais|donat|collect|receiv)\b/i.test(msg),
    route: () => ({
      type: 'template',
      tools: [{ name: 'get_donation_stats', input: { entityType: 'organization' } }],
      responseTemplate: 'Here are your donation statistics:',
      suggestions: ['Show top donors', 'View by campaign', 'Show monthly breakdown'],
    }),
  },
  {
    match: (msg) =>
      /\b(this|last|current|previous)\s+(quarter|month|year|week)\b/i.test(msg) &&
      /\b(donation|giving|rais|revenue|money|fund)\b/i.test(msg),
    route: () => ({
      type: 'template',
      tools: [{ name: 'get_donation_stats', input: { entityType: 'organization' } }],
      responseTemplate: 'Here are your donation statistics:',
      suggestions: ['Show top donors', 'View active campaigns', 'Compare campaigns'],
    }),
  },

  // ── Donor count / quick stats ─────────────────────────────────────────
  {
    match: (msg) =>
      /\b(how\s+many)\b.*\b(donor|contact|supporter)\b/i.test(msg) ||
      /\b(total|count)\s*(of\s+)?(donor|contact|supporter)\b/i.test(msg),
    route: () => ({
      type: 'template',
      tools: [{ name: 'segment_contacts', input: { criteria: {} } }],
      responseTemplate: 'Here is your donor count:',
      suggestions: ['Show top donors', 'Show at-risk donors', 'View donor report'],
    }),
  },

  // ── Campaign count / active campaigns ─────────────────────────────────
  {
    match: (msg) =>
      /\b(how\s+many)\b.*\b(campaign)\b/i.test(msg) ||
      /\b(active|running|current)\s+campaign\b/i.test(msg),
    route: () => ({
      type: 'template',
      tools: [{ name: 'search_campaigns', input: { status: 'active' } }],
      responseTemplate: 'Here are your active campaigns:',
      suggestions: ['Analyze a campaign', 'View all campaigns', 'Create a new campaign'],
    }),
  },

  // ── Upcoming events ───────────────────────────────────────────────────
  {
    match: (msg) =>
      /\b(how\s+many)\b.*\b(event)\b/i.test(msg) ||
      /\b(upcoming|next|scheduled)\s+event\b/i.test(msg) ||
      /\b(what|any)\s+event\b.*\b(coming|planned|scheduled)\b/i.test(msg),
    route: () => ({
      type: 'template',
      tools: [{ name: 'search_events', input: { status: 'published' } }],
      responseTemplate: 'Here are your upcoming events:',
      suggestions: ['Analyze an event', 'View all events', 'Create a new event'],
    }),
  },
];

// ── Module Action Routing ─────────────────────────────────────────────────
// Maps frontend module action IDs to deterministic tool calls.
// Complex actions (do/create) fall through to LLM passthrough.

const MODULE_ACTION_ROUTES: Record<string, (ctx?: RouteContext) => RouteResult> = {
  // ── Donors ────────────────────────────────────────────────────────────
  'donors-all': () => ({
    type: 'template',
    tools: [{ name: 'segment_contacts', input: { criteria: {} } }],
    responseTemplate: 'Here are all your donors:',
    suggestions: [
      'Show at-risk donors',
      'Show top donors',
      'View donor report',
      'Draft thank-you emails',
    ],
  }),
  'donors-at-risk': () => ({
    type: 'template',
    tools: [{ name: 'segment_contacts', input: { criteria: { lastDonationDays: 180 } } }],
    responseTemplate: 'Here are donors who may be at risk of lapsing (no gift in 180+ days):',
    suggestions: ['Draft re-engagement email', 'Show all donors', 'View donor report'],
  }),
  'donors-champions': () => ({
    type: 'template',
    tools: [{ name: 'segment_contacts', input: { criteria: { minDonationAmount: 1 } } }],
    responseTemplate: 'Here are your top donors by total giving:',
    suggestions: ['Draft thank-you email', 'Show recent donors', 'View donation stats'],
  }),
  'donors-recent': () => ({
    type: 'template',
    tools: [{ name: 'segment_contacts', input: { criteria: { lastDonationDays: 30 } } }],
    responseTemplate: 'Here are donors who gave in the last 30 days:',
    suggestions: ['Send thank-you notes', 'Show top donors', 'View donation overview'],
  }),
  'donors-report': () => ({
    type: 'template',
    tools: [
      { name: 'get_donation_stats', input: { entityType: 'organization' } },
      { name: 'segment_contacts', input: { criteria: {} } },
    ],
    responseTemplate: 'Here is your donor intelligence overview:',
    suggestions: ['Show at-risk donors', 'Show top donors', 'View active campaigns'],
  }),
  'donors-thank-you': () => ({
    type: 'template',
    tools: [{ name: 'segment_contacts', input: { criteria: { lastDonationDays: 7 } } }],
    responseTemplate: 'Here are recent donors to send thank-you notes to:',
    suggestions: ['Show all donors', 'View donation overview', 'Draft a campaign appeal'],
  }),
  'donors-reengage': () => ({
    type: 'template',
    tools: [{ name: 'segment_contacts', input: { criteria: { lastDonationDays: 365 } } }],
    responseTemplate:
      "Here are lapsed donors who haven't given in over a year — great re-engagement candidates:",
    suggestions: ['Show at-risk donors', 'Show all donors', 'View active campaigns'],
  }),
  'donors-export': () => ({
    type: 'template',
    tools: [{ name: 'segment_contacts', input: { criteria: {} } }],
    responseTemplate:
      'Here is your full donor list. You can export from the Donors page in your dashboard.',
    suggestions: ['Show donor report', 'Show top donors', 'View donation overview'],
  }),
  'donors-lapsed': () => ({
    type: 'template',
    tools: [{ name: 'segment_contacts', input: { criteria: { lastDonationDays: 365 } } }],
    responseTemplate: "Here are lapsed donors who haven't given in over a year:",
    suggestions: ['Draft re-engagement email', 'Show at-risk donors', 'Show all donors'],
  }),
  'donors-prospects': () => ({
    type: 'template',
    tools: [{ name: 'segment_contacts', input: { criteria: {} } }],
    responseTemplate: 'Here are your prospect donors:',
    suggestions: ['Show all donors', 'View donation overview', 'Compose an email'],
  }),
  'donors-recurring': () => ({
    type: 'template',
    tools: [{ name: 'segment_contacts', input: { criteria: {} } }],
    responseTemplate: 'Here are your recurring donors:',
    suggestions: ['Show top donors', 'View donation overview', 'Show all donors'],
  }),
  'donors-first-time': () => ({
    type: 'template',
    tools: [{ name: 'segment_contacts', input: { criteria: { lastDonationDays: 90 } } }],
    responseTemplate: 'Here are first-time donors from the last 90 days:',
    suggestions: ['Send thank-you notes', 'Show all donors', 'View donation overview'],
  }),
  'donors-segment': () => ({
    type: 'clarification',
    question: 'What criteria would you like for your donor segment?',
    options: [
      'Donors who gave over $1,000',
      'Donors who gave in the last 30 days',
      'Lapsed donors (no gift in 180+ days)',
      'Recurring donors',
    ],
  }),
  'donors-add': () => ({
    type: 'clarification',
    question: "I'll help you add a new donor. What information do you have?",
    options: [
      'I have their name and email',
      'I want to search for an existing contact first',
      'I want to import from a file',
    ],
  }),
  'donors-import': () => ({
    type: 'clarification',
    question:
      'To import donors, please use the Import feature in your Donors dashboard. What else can I help with?',
    options: ['Show me all donors', 'Add a single donor', 'View donor report'],
  }),

  // ── Money ─────────────────────────────────────────────────────────────
  'money-all': () => ({
    type: 'template',
    tools: [{ name: 'get_donation_stats', input: { entityType: 'organization' } }],
    responseTemplate: 'Here is your donation overview:',
    suggestions: [
      'Show top donors',
      'View active campaigns',
      'Show recent donors',
      'Record a donation',
    ],
  }),
  'money-recent': () => ({
    type: 'template',
    tools: [{ name: 'get_donation_stats', input: { entityType: 'organization' } }],
    responseTemplate: 'Here are recent donations:',
    suggestions: ['View donation overview', 'Show recent donors', 'Show top donors'],
  }),
  'money-by-campaign': () => ({
    type: 'template',
    tools: [
      { name: 'search_campaigns', input: { status: 'all' } },
      { name: 'get_donation_stats', input: { entityType: 'organization' } },
    ],
    responseTemplate: 'Here are your donations grouped by campaign:',
    suggestions: ['Analyze a campaign', 'View donation overview', 'Show active campaigns'],
  }),
  'money-by-month': () => ({
    type: 'template',
    tools: [{ name: 'get_donation_stats', input: { entityType: 'organization' } }],
    responseTemplate: 'Here are your monthly donation trends:',
    suggestions: ['View donation overview', 'Show top donors', 'View active campaigns'],
  }),
  'money-recurring': () => ({
    type: 'template',
    tools: [{ name: 'get_donation_stats', input: { entityType: 'organization' } }],
    responseTemplate: 'Here is your recurring giving overview:',
    suggestions: ['View donation overview', 'Show all donors', 'View pledges'],
  }),
  'money-pledges': () => ({
    type: 'template',
    tools: [{ name: 'get_donation_stats', input: { entityType: 'organization' } }],
    responseTemplate: 'Here is your pledges overview:',
    suggestions: ['View donation overview', 'Show pending donations', 'Record a donation'],
  }),
  'money-pending': () => ({
    type: 'template',
    tools: [{ name: 'get_donation_stats', input: { entityType: 'organization' } }],
    responseTemplate: 'Here are pending donations awaiting processing:',
    suggestions: ['Process a payment', 'View donation overview', 'Show all donors'],
  }),
  'money-tax': () => ({
    type: 'template',
    tools: [{ name: 'get_donation_stats', input: { entityType: 'organization' } }],
    responseTemplate: 'Here is your tax receipt summary:',
    suggestions: ['View donation overview', 'Export donations', 'Show all donors'],
  }),
  'money-export': () => ({
    type: 'template',
    tools: [{ name: 'get_donation_stats', input: { entityType: 'organization' } }],
    responseTemplate:
      'Here is a summary of your donations. You can export detailed records from your Money dashboard.',
    suggestions: ['View donation overview', 'Show top donors', 'View tax receipts'],
  }),
  'money-process': () => ({
    type: 'clarification',
    question: 'What payment would you like to process?',
    options: [
      'Record a cash/check donation',
      'Process a credit card payment',
      'View pending payments',
    ],
  }),
  'money-record': () => ({
    type: 'clarification',
    question: "I'll help you record a donation. What details do you have?",
    options: [
      'I know the donor and amount',
      'Search for a donor first',
      'Record an anonymous donation',
    ],
  }),
  'money-pledge': () => ({
    type: 'clarification',
    question: "I'll help you create a pledge. What details do you have?",
    options: ['I know the donor and amount', 'Search for a donor first', 'View existing pledges'],
  }),

  // ── Campaigns ─────────────────────────────────────────────────────────
  'campaigns-all': () => ({
    type: 'template',
    tools: [{ name: 'search_campaigns', input: { status: 'all' } }],
    responseTemplate: '__CAMPAIGN_PICKER_SELECT__',
    suggestions: ['Show active campaigns', 'Analyze a campaign', 'View campaign report'],
  }),
  'campaigns-active': () => ({
    type: 'template',
    tools: [{ name: 'search_campaigns', input: { status: 'active' } }],
    responseTemplate: 'Here are your active campaigns:',
    suggestions: [
      'Analyze a campaign',
      'Draft a campaign appeal',
      'View all campaigns',
      'Show donation overview',
    ],
  }),
  'campaigns-completed': () => ({
    type: 'template',
    tools: [{ name: 'search_campaigns', input: { status: 'completed' } }],
    responseTemplate: 'Here are your completed campaigns:',
    suggestions: ['View active campaigns', 'View campaign report', 'Show all campaigns'],
  }),
  'campaigns-draft': () => ({
    type: 'template',
    tools: [{ name: 'search_campaigns', input: { status: 'draft' } }],
    responseTemplate: 'Here are your draft campaigns:',
    suggestions: ['View active campaigns', 'Create new campaign', 'View all campaigns'],
  }),
  'campaigns-analyze': () => ({
    type: 'template',
    tools: [{ name: 'search_campaigns', input: { status: 'all' } }],
    responseTemplate: '__CAMPAIGN_PICKER_ANALYZE__',
  }),
  'campaigns-appeal': () => ({
    type: 'template',
    tools: [{ name: 'search_campaigns', input: { status: 'active' } }],
    responseTemplate: 'Select a campaign to draft an appeal for:',
    suggestions: ['View active campaigns', 'Show top donors', 'Compose an email'],
  }),
  'campaigns-report': () => ({
    type: 'template',
    tools: [{ name: 'search_campaigns', input: { status: 'all' } }],
    responseTemplate: 'Here is your campaign performance overview:',
    suggestions: ['Analyze a campaign', 'Show active campaigns', 'View donation overview'],
  }),
  'campaigns-share': () => ({
    type: 'template',
    tools: [{ name: 'search_campaigns', input: { status: 'active' } }],
    responseTemplate: 'Select a campaign to share:',
    suggestions: ['View active campaigns', 'Draft a campaign appeal', 'Show all campaigns'],
  }),
  'campaigns-compare': () => ({
    type: 'template',
    tools: [{ name: 'search_campaigns', input: { status: 'all' } }],
    responseTemplate: 'Here are all your campaigns for comparison:',
    suggestions: ['Analyze a campaign', 'View active campaigns', 'View donation overview'],
  }),
  'campaigns-create': () => ({
    type: 'clarification',
    question: "I'll help you create a new campaign. What type?",
    options: [
      'Fundraising campaign',
      'Peer-to-peer campaign',
      'Event-based campaign',
      'Annual fund',
    ],
  }),

  // ── Events ────────────────────────────────────────────────────────────
  'events-analyze': () => ({
    type: 'template',
    tools: [{ name: 'search_events', input: { status: 'all' } }],
    responseTemplate: '__EVENT_PICKER_ANALYZE__',
  }),
  'events-all': () => ({
    type: 'template',
    tools: [{ name: 'search_events', input: { status: 'all' } }],
    responseTemplate: '__EVENT_PICKER_SELECT__',
    suggestions: ['Show upcoming events', 'Analyze an event', 'Create a new event'],
  }),
  'events-upcoming': () => ({
    type: 'template',
    tools: [{ name: 'search_events', input: { status: 'published' } }],
    responseTemplate: 'Here are your upcoming events:',
    suggestions: ['Analyze an event', 'Send event reminders', 'Manage check-in', 'View all events'],
  }),
  'events-past': () => ({
    type: 'template',
    tools: [{ name: 'search_events', input: { status: 'completed' } }],
    responseTemplate: 'Here are your past events:',
    suggestions: ['Generate post-event report', 'View upcoming events', 'View all events'],
  }),
  'events-reminders': () => ({
    type: 'template',
    tools: [{ name: 'search_events', input: { status: 'published' } }],
    responseTemplate: 'Select an event to send reminders for:',
    suggestions: ['View upcoming events', 'Send invitations', 'View all events'],
  }),
  'events-checkin': () => ({
    type: 'template',
    tools: [{ name: 'search_events', input: { status: 'published' } }],
    responseTemplate: 'Select an event for check-in management:',
    suggestions: ['View upcoming events', 'Send event reminders', 'View all events'],
  }),
  'events-post-report': () => ({
    type: 'template',
    tools: [{ name: 'search_events', input: { status: 'completed' } }],
    responseTemplate: 'Select a completed event to generate a post-event report:',
    suggestions: ['View past events', 'View upcoming events', 'View all events'],
  }),
  'events-invite': () => ({
    type: 'template',
    tools: [{ name: 'search_events', input: { status: 'published' } }],
    responseTemplate: 'Select an event to send invitations for:',
    suggestions: ['View upcoming events', 'Send event reminders', 'Show all donors'],
  }),
  'events-create': () => ({
    type: 'clarification',
    question: "I'll help you create a new event. What type?",
    options: ['Gala / Fundraiser', 'Workshop / Seminar', 'Virtual event', 'Community gathering'],
  }),

  // ── Messages ──────────────────────────────────────────────────────────
  'messages-all': () => ({
    type: 'template',
    tools: [{ name: 'segment_contacts', input: { criteria: {} } }],
    responseTemplate: 'Here are your recent contacts. Select one to view communication history:',
    suggestions: [
      'Compose an email',
      'Draft thank-you notes',
      'Send bulk message',
      'View email templates',
    ],
  }),
  'messages-drafts': () => ({
    type: 'clarification',
    question: "You don't have any draft messages in this stream. What would you like to do?",
    options: ['Compose a new email', 'Draft a thank-you note', 'Draft a campaign appeal'],
  }),
  'messages-sent': () => ({
    type: 'template',
    tools: [{ name: 'segment_contacts', input: { criteria: {} } }],
    responseTemplate: 'Here are your contacts. Select one to view sent messages:',
    suggestions: ['Compose an email', 'View all contacts', 'Draft thank-you notes'],
  }),
  'messages-templates': () => ({
    type: 'clarification',
    question: 'What type of email template would you like?',
    options: [
      'Thank-you template',
      'Welcome template',
      'Campaign appeal template',
      'Event invitation template',
    ],
  }),
  'messages-bulk': () => ({
    type: 'template',
    tools: [{ name: 'segment_contacts', input: { criteria: {} } }],
    responseTemplate: 'Select a donor segment to send a bulk message to:',
    suggestions: ['Show at-risk donors', 'Show recent donors', 'View all contacts'],
  }),
  'messages-newsletter': () => ({
    type: 'clarification',
    question: "I'll help you create a newsletter. What would you like to include?",
    options: [
      'Monthly donor update',
      'Campaign progress report',
      'Event announcement',
      'Custom newsletter',
    ],
  }),
  'messages-scheduled': () => ({
    type: 'clarification',
    question: "You don't have any scheduled messages in this stream. What would you like to do?",
    options: ['Schedule a new email', 'View all contacts', 'Draft a campaign appeal'],
  }),
  'messages-thank-all': () => ({
    type: 'template',
    tools: [{ name: 'segment_contacts', input: { criteria: { lastDonationDays: 7 } } }],
    responseTemplate: 'Here are recent donors to draft thank-you emails for:',
    suggestions: ['Show all donors', 'View donation overview', 'Compose an email'],
  }),
  'messages-compose': () => ({
    type: 'clarification',
    question: 'Who would you like to email?',
    options: [
      'Search for a contact',
      'Email recent donors',
      'Email lapsed donors',
      'Email all contacts',
    ],
  }),
  'messages-template': () => ({
    type: 'clarification',
    question: 'What type of email template would you like to create?',
    options: [
      'Thank-you template',
      'Welcome template',
      'Campaign appeal template',
      'Event invitation template',
    ],
  }),
};

// ── Suggestion Text Routing ──────────────────────────────────────────────────
// Maps exact suggestion chip / clarification option text to deterministic routes.
// Prevents suggestion clicks from falling through to LLM passthrough.

const SUGGESTION_ROUTES: Record<string, () => RouteResult> = {
  // Donors
  'show at-risk donors': () => MODULE_ACTION_ROUTES['donors-at-risk']!(),
  'show top donors': () => MODULE_ACTION_ROUTES['donors-champions']!(),
  'view donor report': () => MODULE_ACTION_ROUTES['donors-report']!(),
  'show donor report': () => MODULE_ACTION_ROUTES['donors-report']!(),
  'draft thank-you emails': () => MODULE_ACTION_ROUTES['donors-thank-you']!(),
  'draft thank-you email': () => MODULE_ACTION_ROUTES['donors-thank-you']!(),
  'draft thank-you notes': () => MODULE_ACTION_ROUTES['donors-thank-you']!(),
  'send thank-you notes': () => MODULE_ACTION_ROUTES['donors-thank-you']!(),
  'draft re-engagement email': () => MODULE_ACTION_ROUTES['donors-reengage']!(),
  'show all donors': () => MODULE_ACTION_ROUTES['donors-all']!(),
  'show me all donors': () => MODULE_ACTION_ROUTES['donors-all']!(),
  'show recent donors': () => MODULE_ACTION_ROUTES['donors-recent']!(),
  'add a single donor': () => MODULE_ACTION_ROUTES['donors-add']!(),
  'top donors by giving': () => MODULE_ACTION_ROUTES['donors-champions']!(),
  'recently lapsed donors': () => MODULE_ACTION_ROUTES['donors-at-risk']!(),

  // Money
  'view donation overview': () => MODULE_ACTION_ROUTES['money-all']!(),
  'view donation stats': () => MODULE_ACTION_ROUTES['money-all']!(),
  'show donation overview': () => MODULE_ACTION_ROUTES['money-all']!(),
  'record a donation': () => MODULE_ACTION_ROUTES['money-record']!(),
  'view pledges': () => MODULE_ACTION_ROUTES['money-pledges']!(),
  'view existing pledges': () => MODULE_ACTION_ROUTES['money-pledges']!(),
  'show pending donations': () => MODULE_ACTION_ROUTES['money-pending']!(),
  'view pending payments': () => MODULE_ACTION_ROUTES['money-pending']!(),
  'process a payment': () => MODULE_ACTION_ROUTES['money-process']!(),
  'export donations': () => MODULE_ACTION_ROUTES['money-export']!(),
  'view tax receipts': () => MODULE_ACTION_ROUTES['money-tax']!(),
  'record a cash/check donation': () => MODULE_ACTION_ROUTES['money-record']!(),
  'process a credit card payment': () => MODULE_ACTION_ROUTES['money-record']!(),
  'record an anonymous donation': () => MODULE_ACTION_ROUTES['money-record']!(),

  // Campaigns
  'view active campaigns': () => MODULE_ACTION_ROUTES['campaigns-active']!(),
  'show active campaigns': () => MODULE_ACTION_ROUTES['campaigns-active']!(),
  'view all campaigns': () => MODULE_ACTION_ROUTES['campaigns-all']!(),
  'show all campaigns': () => MODULE_ACTION_ROUTES['campaigns-all']!(),
  'view completed campaigns': () => MODULE_ACTION_ROUTES['campaigns-completed']!(),
  'analyze a campaign': () => MODULE_ACTION_ROUTES['campaigns-analyze']!(),
  'analyze a specific campaign': () => MODULE_ACTION_ROUTES['campaigns-analyze']!(),
  'view campaign report': () => MODULE_ACTION_ROUTES['campaigns-report']!(),
  'draft a campaign appeal': () => MODULE_ACTION_ROUTES['campaigns-appeal']!(),
  'create a new campaign': () => MODULE_ACTION_ROUTES['campaigns-create']!(),
  'create a new one': () => MODULE_ACTION_ROUTES['campaigns-create']!(),
  'search for campaigns': () => MODULE_ACTION_ROUTES['campaigns-all']!(),

  // Events
  'view upcoming events': () => MODULE_ACTION_ROUTES['events-upcoming']!(),
  'show upcoming events': () => MODULE_ACTION_ROUTES['events-upcoming']!(),
  'upcoming events': () => MODULE_ACTION_ROUTES['events-upcoming']!(),
  'view past events': () => MODULE_ACTION_ROUTES['events-past']!(),
  'past events': () => MODULE_ACTION_ROUTES['events-past']!(),
  'view all events': () => MODULE_ACTION_ROUTES['events-all']!(),
  'analyze an event': () => ({
    type: 'template',
    tools: [{ name: 'search_events', input: { status: 'all' } }],
    responseTemplate: '__EVENT_PICKER_ANALYZE__',
  }),
  'analyze a specific event': () => ({
    type: 'template',
    tools: [{ name: 'search_events', input: { status: 'all' } }],
    responseTemplate: '__EVENT_PICKER_ANALYZE__',
  }),
  'create a new event': () => MODULE_ACTION_ROUTES['events-create']!(),
  'send event reminders': () => MODULE_ACTION_ROUTES['events-reminders']!(),
  'send invitations': () => MODULE_ACTION_ROUTES['events-invite']!(),
  'manage check-in': () => MODULE_ACTION_ROUTES['events-checkin']!(),
  'generate post-event report': () => MODULE_ACTION_ROUTES['events-post-report']!(),

  // Messages
  'compose an email': () => MODULE_ACTION_ROUTES['messages-compose']!(),
  'compose a new email': () => MODULE_ACTION_ROUTES['messages-compose']!(),
  'send bulk message': () => MODULE_ACTION_ROUTES['messages-bulk']!(),
  'view email templates': () => MODULE_ACTION_ROUTES['messages-templates']!(),
  'view all contacts': () => MODULE_ACTION_ROUTES['donors-all']!(),

  // Clarification follow-ups
  'i have their name and email': () => ({
    type: 'clarification',
    question:
      "Great! Please provide the donor's details in this format:\nFirst name, last name, email address",
    options: ['Show me all donors', 'View donor report'],
  }),
  'i want to search for an existing contact first': () => ({
    type: 'clarification',
    question: "What's the name or email of the contact you're looking for?",
    options: ['Show me all donors', 'Add a new donor'],
  }),
  'search for a donor first': () => MODULE_ACTION_ROUTES['donors-all']!(),
  'search for a contact': () => MODULE_ACTION_ROUTES['donors-all']!(),
  'i know the donor and amount': () => ({
    type: 'clarification',
    question:
      'Please provide the donor name and donation amount.\nFor example: "Record $500 from John Smith"',
    options: ['Show me all donors', 'View donation overview'],
  }),
  'email recent donors': () => MODULE_ACTION_ROUTES['donors-recent']!(),
  'email lapsed donors': () => MODULE_ACTION_ROUTES['donors-reengage']!(),
  'email all contacts': () => MODULE_ACTION_ROUTES['donors-all']!(),
  'organization overview': () => MODULE_ACTION_ROUTES['money-all']!(),
  'show monthly breakdown': () => MODULE_ACTION_ROUTES['money-by-month']!(),
  'view by campaign': () => MODULE_ACTION_ROUTES['money-by-campaign']!(),
  'schedule a new email': () => MODULE_ACTION_ROUTES['messages-compose']!(),

  // Donor segment clarification follow-ups
  'donors who gave over $1,000': () => ({
    type: 'template',
    tools: [{ name: 'segment_contacts', input: { criteria: { minDonationAmount: 100000 } } }],
    responseTemplate: 'Here are donors who gave over $1,000:',
    suggestions: ['Draft thank-you email', 'Show all donors', 'View donation overview'],
  }),
  'donors who gave in the last 30 days': () => MODULE_ACTION_ROUTES['donors-recent']!(),
  'lapsed donors (no gift in 180+ days)': () => MODULE_ACTION_ROUTES['donors-at-risk']!(),
  'recurring donors': () => MODULE_ACTION_ROUTES['donors-recurring']!(),

  // New campaign clarification options
  'create new campaign': () => MODULE_ACTION_ROUTES['campaigns-create']!(),
  'show draft campaigns': () => MODULE_ACTION_ROUTES['campaigns-draft']!(),
  'view draft campaigns': () => MODULE_ACTION_ROUTES['campaigns-draft']!(),
  'compare campaigns': () => MODULE_ACTION_ROUTES['campaigns-compare']!(),

  // Thank-you messages
  'draft a thank-you note': () => MODULE_ACTION_ROUTES['donors-thank-you']!(),
  'add a new donor': () => MODULE_ACTION_ROUTES['donors-add']!(),
};

export function routeMessage(message: string, context?: RouteContext): RouteResult {
  // Check module action routing first (from streams frontend)
  if (context?.action && MODULE_ACTION_ROUTES[context.action]) {
    return MODULE_ACTION_ROUTES[context.action](context);
  }

  // Check exact suggestion text match (case-insensitive)
  const normalizedMsg = message.trim().toLowerCase();
  if (SUGGESTION_ROUTES[normalizedMsg]) {
    return SUGGESTION_ROUTES[normalizedMsg]();
  }

  if (OUT_OF_SCOPE_PATTERNS.some((p) => p.test(message))) {
    return { type: 'scope_reject', message: SCOPE_REJECT_MESSAGE };
  }

  for (const template of TEMPLATES) {
    if (template.match(message, context)) {
      return template.route(message, context);
    }
  }

  // ── Catch-all keyword matching ─────────────────────────────────────────
  // Prevents common queries from falling through to LLM
  const msg = message.toLowerCase();
  if (
    /\b(donor|donors|contact|contacts)\b/.test(msg) &&
    /\b(show|list|view|all|table|get)\b/.test(msg)
  ) {
    return MODULE_ACTION_ROUTES['donors-all']!();
  }
  if (
    /\b(donation|donations|money|revenue|giving|gift|gifts)\b/.test(msg) &&
    /\b(show|view|overview|stats|summary|report)\b/.test(msg)
  ) {
    return MODULE_ACTION_ROUTES['money-all']!();
  }
  if (/\b(campaign|campaigns)\b/.test(msg) && /\b(show|list|view|all|active|report)\b/.test(msg)) {
    return MODULE_ACTION_ROUTES['campaigns-all']!();
  }
  if (/\b(event|events)\b/.test(msg) && /\b(show|list|view|all|upcoming)\b/.test(msg)) {
    return MODULE_ACTION_ROUTES['events-all']!();
  }
  if (/\b(donor|donors)\b/.test(msg) && /\b(report|intelligence|analysis|insight)\b/.test(msg)) {
    return MODULE_ACTION_ROUTES['donors-report']!();
  }
  if (
    /\b(thank.?you|thanks|grateful)\b/.test(msg) &&
    /\b(email|note|letter|send|draft)\b/.test(msg)
  ) {
    return MODULE_ACTION_ROUTES['donors-thank-you']!();
  }
  if (/\b(record|log|add)\b/.test(msg) && /\b(donation|gift|payment)\b/.test(msg)) {
    return MODULE_ACTION_ROUTES['money-record']!();
  }

  return { type: 'passthrough' };
}
