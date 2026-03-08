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
}

export type RouteResult =
  | { type: 'scope_reject'; message: string }
  | { type: 'clarification'; question: string; options: string[] }
  | { type: 'template'; tools: TemplateToolCall[]; responseTemplate: string }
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
      /\b(event\s+stats|how\s+(is|are)\s+(this|the|my)\s+event|event\s+(progress|performance|overview)|analyz\w*\s+(this\s+)?event)\b/i.test(msg) &&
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
      const name = m?.[1]?.replace(/^the\s+/i, '').replace(/^event\s+/i, '').trim() ?? '';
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
      /^(view|show|list)\s+(me\s+)?(all\s+)?(upcoming\s+|published\s+)?events?\s*$/i.test(msg.trim()),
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
      const m = msg.match(/\b(?:attendees?\s+(?:for|at|to)|who.*(?:attending|registered|signed up)\s+(?:for|at|to))\s+(.+?)$/i);
      const name = m?.[1]?.replace(/^the\s+/i, '').replace(/\s+event\s*$/i, '').trim() ?? '';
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
      /\b(campaign\s+stats|how\s+(is|are)\s+(this|the|my)\s+campaign|campaign\s+(progress|performance|overview)|analyz\w*\s+(this\s+)?campaign)\b/i.test(msg) &&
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
      /\b(analyz\w*)\s+(.+?)\s*campaign\b/i.test(msg) ||
      /\b(analyz\w*)\s+(.+?)$/i.test(msg),
    route: (msg) => {
      const m = msg.match(/\b(?:analyz\w*)\s+(.+?)(?:\s+campaign)?\s*$/i);
      const name = m?.[1]?.replace(/^the\s+/i, '').replace(/^campaign\s+/i, '').trim() ?? '';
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
      /\b(top\s+donors?\s+for|donors?\s+(?:who\s+)?(?:gave|donated|contributed)\s+to)\s+.+/i.test(msg),
    route: (msg) => {
      const m = msg.match(/\b(?:top\s+donors?\s+for|donors?\s+(?:who\s+)?(?:gave|donated|contributed)\s+to)\s+(.+?)$/i);
      const name = m?.[1]?.replace(/^the\s+/i, '').replace(/\s+campaign\s*$/i, '').trim() ?? '';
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
      tools: [{ name: 'segment_contacts', input: { criteria: { minDonationAmount: 0 } } }],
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
      tools: [{ name: 'get_donation_stats', input: { entityType: 'contact', entityId: ctx!.entityId! } }],
      responseTemplate: 'Here are the donation stats for this donor:',
    }),
  },

  // ── Org stats ──────────────────────────────────────────────────────────
  {
    match: (msg) => /\b(org(anization)?\s+stats|dashboard\s+overview|org\s+overview)\b/i.test(msg),
    route: (_msg, ctx) => ({
      type: 'template',
      tools: [{ name: 'get_donation_stats', input: { entityType: 'organization', entityId: ctx?.entityId ?? 'org' } }],
      responseTemplate: 'Here is your organization overview:',
    }),
  },
];

export function routeMessage(message: string, context?: RouteContext): RouteResult {
  if (OUT_OF_SCOPE_PATTERNS.some((p) => p.test(message))) {
    return { type: 'scope_reject', message: SCOPE_REJECT_MESSAGE };
  }

  for (const template of TEMPLATES) {
    if (template.match(message, context)) {
      return template.route(message, context);
    }
  }

  return { type: 'passthrough' };
}
