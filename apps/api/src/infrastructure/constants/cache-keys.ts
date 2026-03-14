/**
 * Deterministic cache key factories for the DonorLens v2 API.
 *
 * Each factory mirrors the exact key format currently used in service files.
 * Uses sorted JSON for filter objects to prevent key ordering issues.
 */

function stableStringify(obj: Record<string, unknown>): string {
  return JSON.stringify(obj, Object.keys(obj).sort());
}

export const CacheKeys = {
  // ── Donations ────────────────────────────────────────────────────
  /** `donations:list:{orgId}:{sortedFilters}` */
  donationList: (orgId: string, filters: Record<string, unknown>) =>
    `donations:list:${orgId}:${stableStringify(filters)}`,
  /** `donations:list:{orgId}:*` */
  donationListPattern: (orgId: string) => `donations:list:${orgId}:*`,

  // ── Contacts / Donors ────────────────────────────────────────────
  /** `contacts:list:{orgId}:{sortedFilters}` */
  contactList: (orgId: string, filters: Record<string, unknown>) =>
    `contacts:list:${orgId}:${stableStringify(filters)}`,
  /** `contacts:list:{orgId}:*` */
  contactListPattern: (orgId: string) => `contacts:list:${orgId}:*`,

  // ── Campaigns ────────────────────────────────────────────────────
  /** `campaigns:list:{orgId}:{sortedFilters}` */
  campaignList: (orgId: string, filters: Record<string, unknown>) =>
    `campaigns:list:${orgId}:${stableStringify(filters)}`,
  /** `campaigns:list:{orgId}:*` */
  campaignListPattern: (orgId: string) => `campaigns:list:${orgId}:*`,
  /** `campaigns:public:{orgSlug}:{campaignSlug}` */
  campaignPublic: (orgSlug: string, campaignSlug: string) =>
    `campaigns:public:${orgSlug}:${campaignSlug}`,
  /** `campaigns:*:{orgId}:*` — broad invalidation across campaign-related caches */
  campaignAllPattern: (orgId: string) => `campaigns:*:${orgId}:*`,

  // ── Events ───────────────────────────────────────────────────────
  /** `events:list:{orgId}:{sortedFilters}` */
  eventList: (orgId: string, filters: Record<string, unknown>) =>
    `events:list:${orgId}:${stableStringify(filters)}`,
  /** `events:list:{orgId}:*` */
  eventListPattern: (orgId: string) => `events:list:${orgId}:*`,

  // ── Organizations ────────────────────────────────────────────────
  /** `organizations:list:{orgId}:{sortedFilters}` */
  organizationList: (orgId: string, filters: Record<string, unknown>) =>
    `organizations:list:${orgId}:${stableStringify(filters)}`,
  /** `organizations:list:{orgId}:*` */
  organizationListPattern: (orgId: string) => `organizations:list:${orgId}:*`,

  // ── Segments ─────────────────────────────────────────────────────
  /** `segments:list:{orgId}:{sortedFilters}` */
  segmentList: (orgId: string, filters: Record<string, unknown>) =>
    `segments:list:${orgId}:${stableStringify(filters)}`,
  /** `segments:list:{orgId}:*` */
  segmentListPattern: (orgId: string) => `segments:list:${orgId}:*`,

  // ── Workflows ────────────────────────────────────────────────────
  /** `workflows:list:{orgId}:{sortedFilters}` */
  workflowList: (orgId: string, filters: Record<string, unknown>) =>
    `workflows:list:${orgId}:${stableStringify(filters)}`,
  /** `workflows:list:{orgId}:*` */
  workflowListPattern: (orgId: string) => `workflows:list:${orgId}:*`,

  // ── Tasks ────────────────────────────────────────────────────────
  /** `tasks:list:{orgId}:{sortedFilters}` */
  taskList: (orgId: string, filters: Record<string, unknown>) =>
    `tasks:list:${orgId}:${stableStringify(filters)}`,
  /** `tasks:contact:{orgId}:{contactId}:{sortedFilters}` */
  tasksByContact: (orgId: string, contactId: string, filters: Record<string, unknown>) =>
    `tasks:contact:${orgId}:${contactId}:${stableStringify(filters)}`,
  /** `tasks:list:{orgId}:*` */
  taskListPattern: (orgId: string) => `tasks:list:${orgId}:*`,
  /** `tasks:contact:{orgId}:*` */
  taskContactPattern: (orgId: string) => `tasks:contact:${orgId}:*`,

  // ── Insights ─────────────────────────────────────────────────────
  /** `insights:list:{orgId}:{sortedFilters}` */
  insightList: (orgId: string, filters: Record<string, unknown>) =>
    `insights:list:${orgId}:${stableStringify(filters)}`,
  /** `insights:unread:{orgId}` */
  insightUnread: (orgId: string) => `insights:unread:${orgId}`,
  /** `insights:*:{orgId}:*` */
  insightAllPattern: (orgId: string) => `insights:*:${orgId}:*`,

  // ── Communications (Email Campaigns) ─────────────────────────────
  /** `campaigns:email:{orgId}:{sortedFilters}` */
  emailCampaignList: (orgId: string, filters: Record<string, unknown>) =>
    `campaigns:email:${orgId}:${stableStringify(filters)}`,
  /** `campaigns:analytics:{orgId}:{from}:{to}` */
  emailAnalytics: (orgId: string, from?: string, to?: string) =>
    `campaigns:analytics:${orgId}:${from ?? ''}:${to ?? ''}`,
  /** `campaigns:email:{orgId}:*` */
  emailCampaignListPattern: (orgId: string) => `campaigns:email:${orgId}:*`,

  // ── Dashboard ────────────────────────────────────────────────────
  /** `dashboard:stats:{orgId}{suffix}` — suffix includes date range params */
  dashboardStats: (orgId: string, suffix = '') => `dashboard:stats:${orgId}${suffix}`,
  /** `dashboard:stats:{orgId}*` */
  dashboardStatsPattern: (orgId: string) => `dashboard:stats:${orgId}*`,

  // ── Pledges ──────────────────────────────────────────────────────
  /** `pledges:stats:{orgId}` */
  pledgeStats: (orgId: string) => `pledges:stats:${orgId}`,

  // ── Recurring Donations ──────────────────────────────────────────
  /** `recurring:metrics:{orgId}` */
  recurringMetrics: (orgId: string) => `recurring:metrics:${orgId}`,

  // ── Matching Gifts ───────────────────────────────────────────────
  /** `mgc:search:{query}:{limit}` */
  matchingGiftCompanySearch: (query: string, limit: number) => `mgc:search:${query}:${limit}`,
  /** `mg:stats:{orgId}` */
  matchingGiftStats: (orgId: string) => `mg:stats:${orgId}`,

  // ── Forms ────────────────────────────────────────────────────────
  /** `form:public:{orgSlug}:{formSlug}` */
  formPublic: (orgSlug: string, formSlug: string) => `form:public:${orgSlug}:${formSlug}`,

  // ── Branding ─────────────────────────────────────────────────────
  /** `branding:org:{orgId}` */
  brandingOrg: (orgId: string) => `branding:org:${orgId}`,
  /** `branding:resolved:{orgId}` */
  brandingResolved: (orgId: string) => `branding:resolved:${orgId}`,

  // ── Reports ──────────────────────────────────────────────────────
  /** `report:result:{runId}` */
  reportResult: (runId: string) => `report:result:${runId}`,

  // ── Import / Export ──────────────────────────────────────────────
  /** `import:{jobId}` */
  importJob: (jobId: string) => `import:${jobId}`,

  // ── AI Analytics ─────────────────────────────────────────────────
  /** `ai-analytics:overview:{orgId}:{suffix}` */
  aiAnalyticsOverview: (orgId: string, suffix: string) =>
    `ai-analytics:overview:${orgId}:${suffix}`,
} as const;

/** Default TTLs (in seconds) used across service caches */
export const CacheTTL = {
  /** Standard list cache — 5 minutes */
  LIST: 300,
  /** Public page cache — 5 minutes */
  PUBLIC: 300,
  /** Dashboard stats — 5 minutes */
  DASHBOARD: 300,
  /** Branding — 5 minutes */
  BRANDING: 300,
  /** Insight unread count — 1 minute */
  INSIGHT_UNREAD: 60,
  /** Report result — 1 hour */
  REPORT: 3600,
  /** Import job data — module-defined */
  IMPORT: 86_400,
} as const;
