/**
 * Stream Streaming Handler
 *
 * Agentic streaming loop with template routing, model selection,
 * provider failover, structured block emission, and tool retry/timeout.
 */

import { anthropic } from '../../infrastructure/ai/providers/anthropic.js';
import { groq } from '../../infrastructure/ai/providers/groq.js';
import type { AIMessage, StreamEvent } from '../../infrastructure/ai/providers/anthropic.js';
import { conversationService } from '../../infrastructure/ai/conversations.js';
import {
  executeToolCall,
  CRM_TOOLS,
  AGENT_TOOLS,
  META_TOOL_NAMES,
} from '../../infrastructure/ai/tools/index.js';
import { executeAgentLoop } from '../../infrastructure/ai/agent-loop.js';
import { logger } from '../../infrastructure/observability/logger.js';
import { buildSystemPrompt, TOOL_LABELS } from './system-prompt.js';
import { routeMessage, type RouteContext } from './template-router.js';
import { selectModel, MODEL_CONFIG, type ModelTier } from './model-router.js';
import { countTokens, countTokensSync } from '../../infrastructure/ai/tokens.js';
import {
  scrub,
  rehydrate,
  createStreamRehydrator,
  type PlaceholderMap,
} from '../../infrastructure/ai/pii-scrubber.js';
import { recordToolCall } from '../ai-analytics/service.js';
import { resolveExperiment } from '../ai-analytics/service.js';
import { calculateCost } from '../../infrastructure/ai/cost-calculator.js';
import { usageQuotaService } from '../../infrastructure/ai/usage-quota.js';
import { mapToolError } from '../../infrastructure/ai/tool-error-mapper.js';
import {
  trimConversationHistory,
  isMessageTooLong,
} from '../../infrastructure/ai/context-window.js';

const TOOL_TIMEOUT_MS = 15_000;
const REQUEST_TIMEOUT_MS = 120_000;
const MAX_RETRIES = 3;
const BASE_DELAY_MS = 500;
const JITTER_FACTOR = 0.2;

const NON_RETRYABLE_PATTERNS =
  /not found|no email|permission denied|forbidden|invalid|unauthorized|bad request/i;
const TRANSIENT_PATTERNS =
  /timeout|timed out|ECONNRESET|ECONNREFUSED|503|502|429|rate limit|overloaded/i;

interface StreamParams {
  message: string;
  conversationId?: string;
  organizationId: string;
  userId: string;
  context?: RouteContext;
}

type SendFn = (event: string, data: object) => void;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatAmount(v: unknown): string {
  const n = Number(v);
  if (isNaN(n)) return '$0';
  return `$${Math.round(n).toLocaleString()}`;
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error(`Tool "${label}" timed out after ${ms}ms`)), ms)
    ),
  ]);
}

function isTransientError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  if (NON_RETRYABLE_PATTERNS.test(message)) return false;
  if (TRANSIENT_PATTERNS.test(message)) return true;
  return true;
}

function getRetryDelay(attempt: number): number {
  const base = BASE_DELAY_MS * Math.pow(3, attempt); // 500ms, 1500ms, 4500ms
  const jitter = base * JITTER_FACTOR * (Math.random() * 2 - 1); // ±20%
  return Math.round(base + jitter);
}

async function retryToolCall(
  name: string,
  input: Record<string, unknown>,
  ctx: { organizationId: string; userId: string }
): Promise<unknown> {
  let lastError: unknown;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      return await withTimeout(executeToolCall(name, input, ctx), TOOL_TIMEOUT_MS, name);
    } catch (err: any) {
      lastError = err;

      if (!isTransientError(err)) {
        throw err;
      }

      if (attempt >= MAX_RETRIES) {
        break;
      }

      const delay = getRetryDelay(attempt);
      logger.warn(
        { err, toolName: name, attempt: attempt + 1, maxRetries: MAX_RETRIES, delayMs: delay },
        'Tool call failed, retrying with backoff'
      );
      await new Promise((r) => setTimeout(r, delay));
    }
  }

  throw lastError;
}

function emitStructuredBlocks(toolName: string, result: unknown, send: SendFn): void {
  if (!result || typeof result !== 'object') return;

  switch (toolName) {
    case 'search_contacts': {
      if (Array.isArray(result)) {
        send('structured_block', {
          type: 'data-table',
          data: {
            entityType: 'donor',
            columns: ['Name', 'Email', 'Status', 'Total Given'],
            rows: (result as any[]).map((c) => ({
              _id: c.id,
              Name: [c.firstName, c.lastName].filter(Boolean).join(' '),
              Email: c.email ?? '',
              Status: c.donorStatus ?? '',
              'Total Given': c.totalGiven ?? 0,
            })),
          },
        });
      }
      break;
    }
    case 'get_contact_details': {
      const c = result as any;
      send('structured_block', {
        type: 'entity-card',
        data: {
          name: [c.firstName, c.lastName].filter(Boolean).join(' ') || c.name || 'Unknown',
          subtitle: c.email ?? c.donorStatus ?? '',
          href: c.id ? `/dashboard/donors/${c.id}` : undefined,
          stats: [
            ...(c.totalGiven != null
              ? [{ label: 'Total Given', value: `$${Number(c.totalGiven).toLocaleString()}` }]
              : []),
            ...(c.totalGifts != null ? [{ label: 'Gifts', value: String(c.totalGifts) }] : []),
            ...(c.donorStatus ? [{ label: 'Status', value: c.donorStatus }] : []),
          ],
        },
      });
      break;
    }
    case 'get_donation_stats': {
      const s = result as any;
      const metrics: Array<Record<string, unknown>> = [];
      if (s.totalDonations != null)
        metrics.push({
          label: 'Total Donations',
          value: `$${Number(s.totalDonations).toLocaleString()}`,
        });
      if (s.donorCount != null)
        metrics.push({ label: 'Donors', value: String(s.donorCount), icon: 'donors' });
      if (s.averageDonation != null)
        metrics.push({
          label: 'Avg Donation',
          value: `$${Number(s.averageDonation).toLocaleString()}`,
        });
      if (s.donationCount != null) metrics.push({ label: 'Gifts', value: String(s.donationCount) });
      if (metrics.length === 0) {
        for (const [k, v] of Object.entries(s)) {
          if (typeof v === 'number')
            metrics.push({ label: k.replace(/([A-Z])/g, ' $1').trim(), value: String(v) });
        }
      }
      send('structured_block', { type: 'metric-grid', data: { metrics } });
      break;
    }
    case 'draft_email':
    case 'draft_personalized_email': {
      const e = result as any;
      send('structured_block', {
        type: 'email-draft',
        data: {
          subject: e.subject ?? '',
          to: e.to ?? e.recipientEmail ?? '',
          body: e.body ?? e.content ?? e.html ?? JSON.stringify(e),
        },
      });
      break;
    }
    case 'segment_contacts': {
      const seg = result as any;
      if (seg.contacts && Array.isArray(seg.contacts)) {
        send('structured_block', {
          type: 'data-table',
          data: {
            entityType: 'donor',
            columns: ['Name', 'Email', 'Status', 'Total Given'],
            rows: seg.contacts.map((c: any) => ({
              _id: c.id,
              Name: [c.firstName, c.lastName].filter(Boolean).join(' '),
              Email: c.email ?? '',
              Status: c.donorStatus ?? '',
              'Total Given': c.totalGiven ?? 0,
            })),
          },
        });
      }
      if (seg.count !== undefined) {
        send('structured_block', {
          type: 'metric-card',
          data: {
            label: 'Contacts in segment',
            value: String(seg.count),
          },
        });
      }
      break;
    }
    case 'analyze_campaign': {
      const a = result as any;
      // Emit key metrics as a grid
      const metrics: Array<Record<string, unknown>> = [];
      if (a.pct != null) metrics.push({ label: 'Progress', value: `${Number(a.pct).toFixed(1)}%` });
      if (a.donors?.unique != null)
        metrics.push({ label: 'Donors', value: String(a.donors.unique) });
      if (a.donors?.avgGift != null)
        metrics.push({
          label: 'Avg Gift',
          value: `$${Math.round(Number(a.donors.avgGift)).toLocaleString()}`,
        });
      if (a.pace?.weeklyVelocity != null)
        metrics.push({
          label: 'Weekly Pace',
          value: `$${Math.round(Number(a.pace.weeklyVelocity)).toLocaleString()}`,
        });
      if (a.sentiment)
        metrics.push({
          label: 'Health',
          value: a.sentiment.charAt(0).toUpperCase() + a.sentiment.slice(1),
        });
      if (metrics.length > 0) {
        send('structured_block', { type: 'metric-grid', data: { metrics } });
      }
      // Emit top donors chart if available
      if (Array.isArray(a.topDonors) && a.topDonors.length > 0) {
        const maxGiven = a.topDonors[0].totalGiven;
        send('structured_block', {
          type: 'chart-summary',
          data: {
            title: `Top Donors — ${a.campaignName ?? 'Campaign'}`,
            bars: a.topDonors.slice(0, 5).map((d: any) => ({
              label: d.name,
              value: d.totalGiven,
              max: maxGiven,
            })),
          },
        });
      }
      break;
    }
    case 'search_campaigns': {
      if (Array.isArray(result)) {
        send('structured_block', {
          type: 'data-table',
          data: {
            entityType: 'campaign',
            columns: ['Name', 'Status', 'Goal', 'Raised'],
            rows: (result as any[]).map((c) => ({
              _id: c.id,
              Name: c.name ?? '',
              Status: c.status ?? '',
              Goal: c.goalAmount ?? 0,
              Raised: c.raisedAmount ?? c.currentAmount ?? 0,
            })),
          },
        });
      }
      break;
    }
    case 'search_events': {
      if (Array.isArray(result)) {
        send('structured_block', {
          type: 'data-table',
          data: {
            entityType: 'event',
            columns: ['Name', 'Status', 'Type', 'Date', 'Attendees', 'Capacity'],
            rows: (result as any[]).map((e) => ({
              _id: e.id,
              Name: e.name ?? '',
              Status: e.status ?? '',
              Type: e.type ?? '',
              Date: e.startDate ? new Date(e.startDate).toLocaleDateString() : '',
              Attendees: e.attendeeCount ?? 0,
              Capacity: e.capacity ?? '—',
            })),
          },
        });
      }
      break;
    }
    case 'analyze_event': {
      const a = result as any;
      const metrics: Array<Record<string, unknown>> = [];
      if (a.fillRate != null)
        metrics.push({ label: 'Fill Rate', value: `${Number(a.fillRate).toFixed(1)}%` });
      if (a.attendees?.total != null)
        metrics.push({ label: 'Registered', value: String(a.attendees.total) });
      if (a.attendees?.checkedIn != null)
        metrics.push({ label: 'Checked In', value: String(a.attendees.checkedIn) });
      if (a.revenue?.totalRevenue != null)
        metrics.push({
          label: 'Revenue',
          value: `$${Math.round(Number(a.revenue.totalRevenue)).toLocaleString()}`,
        });
      if (a.registration?.weeklyVelocity != null)
        metrics.push({
          label: 'Weekly Registrations',
          value: String(Math.round(a.registration.weeklyVelocity)),
        });
      if (a.sentiment)
        metrics.push({
          label: 'Health',
          value: a.sentiment.charAt(0).toUpperCase() + a.sentiment.slice(1),
        });
      if (metrics.length > 0) {
        send('structured_block', { type: 'metric-grid', data: { metrics } });
      }
      if (a.funnel && a.funnel.invitationsSent > 0) {
        send('structured_block', {
          type: 'chart-summary',
          data: {
            title: `Invitation Funnel — ${a.eventName ?? 'Event'}`,
            bars: [
              { label: 'Sent', value: a.funnel.invitationsSent, max: a.funnel.invitationsSent },
              { label: 'Opened', value: a.funnel.opened, max: a.funnel.invitationsSent },
              { label: 'Accepted', value: a.funnel.accepted, max: a.funnel.invitationsSent },
              { label: 'Declined', value: a.funnel.declined, max: a.funnel.invitationsSent },
              { label: 'Maybe', value: a.funnel.maybe, max: a.funnel.invitationsSent },
            ],
          },
        });
      }
      break;
    }
    case 'get_event_details': {
      const e = result as any;
      send('structured_block', {
        type: 'entity-card',
        data: {
          name: e.name ?? 'Unknown Event',
          subtitle: `${e.type ?? ''} · ${e.status ?? ''}`,
          href: e.id ? `/dashboard/events/${e.id}` : undefined,
          stats: [
            ...(e.stats?.totalAttendees != null
              ? [{ label: 'Attendees', value: String(e.stats.totalAttendees) }]
              : []),
            ...(e.stats?.checkedIn != null
              ? [{ label: 'Checked In', value: String(e.stats.checkedIn) }]
              : []),
            ...(e.stats?.ticketRevenue != null
              ? [{ label: 'Revenue', value: `$${Number(e.stats.ticketRevenue).toLocaleString()}` }]
              : []),
            ...(e.capacity != null ? [{ label: 'Capacity', value: String(e.capacity) }] : []),
          ],
        },
      });
      break;
    }
  }
}

function parseSuggestions(text: string): { cleaned: string; suggestions: string[] } {
  const match = text.match(/<!--SUGGESTIONS:?\s*(\[[\s\S]*?\])\s*-->/);
  if (!match) return { cleaned: text, suggestions: [] };

  try {
    const suggestions = JSON.parse(match[1]) as string[];
    const cleaned = text.replace(match[0], '').trimEnd();
    return { cleaned, suggestions };
  } catch {
    return { cleaned: text, suggestions: [] };
  }
}

function augmentToolInputWithContext(
  toolName: string,
  input: Record<string, unknown>,
  context?: RouteContext
): Record<string, unknown> {
  if (!context?.entityType || !context?.entityId) return input;

  if (toolName === 'get_donation_stats') {
    if (!input.entityType && !input.entityId) {
      return { ...input, entityType: context.entityType, entityId: context.entityId };
    }
  }

  if (toolName === 'get_contact_details' && context.entityType === 'contact') {
    if (!input.contactId) {
      return { ...input, contactId: context.entityId };
    }
  }

  if (toolName === 'get_campaign_details' && context.entityType === 'campaign') {
    if (!input.campaignId) {
      return { ...input, campaignId: context.entityId };
    }
  }

  if (toolName === 'analyze_event' && context.entityType === 'event') {
    if (!input.eventId) {
      return { ...input, eventId: context.entityId };
    }
  }

  if (toolName === 'get_event_details' && context.entityType === 'event') {
    if (!input.eventId) {
      return { ...input, eventId: context.entityId };
    }
  }

  return input;
}

function groqAvailable(): boolean {
  try {
    return !!process.env.GROQ_API_KEY;
  } catch {
    return false;
  }
}

function getProvider(tier: ModelTier) {
  if (tier === 'groq' && groqAvailable()) return groq;
  return anthropic;
}

// ---------------------------------------------------------------------------
// Main handler
// ---------------------------------------------------------------------------

export async function streamHandler(params: StreamParams, send: SendFn): Promise<void> {
  const startTime = Date.now();

  const timeoutPromise = new Promise<never>((_, reject) => {
    setTimeout(() => {
      reject(new Error(`Request timeout after ${REQUEST_TIMEOUT_MS}ms`));
    }, REQUEST_TIMEOUT_MS);
  });

  const runHandler = async () => {
    const { message, conversationId: incomingConvId, organizationId, userId, context } = params;
    const toolCtx = { organizationId, userId };

    // Reject overly long messages
    if (isMessageTooLong(message)) {
      send('error', {
        message: 'Your message is too long. Please keep messages under 2,000 words.',
      });
      return;
    }

    // ── Create or resume conversation ──────────────────────────────────────
    let conversation;
    if (incomingConvId) {
      conversation = await conversationService.getConversation(incomingConvId);
    }
    if (!conversation) {
      conversation = await conversationService.createConversation({
        organizationId,
        userId,
        title: message.substring(0, 100),
        context: (context ?? {}) as Record<string, unknown>,
      });
    }

    send('chat_start', { conversationId: conversation.id });

    const messageTokens = await countTokens(message);
    await conversationService.addMessage({
      conversationId: conversation.id,
      role: 'user',
      content: message,
      tokensUsed: messageTokens,
    });

    // ── Template router ────────────────────────────────────────────────────
    const route = routeMessage(message, context);

    if (route.type === 'scope_reject') {
      send('text_delta', { text: route.message });
      send('chat_done', { conversationId: conversation.id });
      const rejectTokens = await countTokens(route.message);
      await conversationService.addMessage({
        conversationId: conversation.id,
        role: 'assistant',
        content: route.message,
        tokensUsed: rejectTokens,
      });
      return;
    }

    if (route.type === 'clarification') {
      send('text_delta', { text: route.question });
      send('suggestions', { options: route.options });
      send('chat_done', { conversationId: conversation.id, suggestions: route.options });
      const clarifyTokens = await countTokens(route.question);
      await conversationService.addMessage({
        conversationId: conversation.id,
        role: 'assistant',
        content: route.question,
        tokensUsed: clarifyTokens,
        metadata: { suggestions: route.options },
      });
      return;
    }

    if (route.type === 'template') {
      const templateToolCalls: Array<{
        name: string;
        input: Record<string, unknown>;
        result: unknown;
      }> = [];

      for (const tool of route.tools) {
        const label = TOOL_LABELS[tool.name] ?? tool.name;
        const callId = `tpl_${tool.name}_${Date.now()}`;
        send('tool_start', { id: callId, name: tool.name, label });

        const callStart = Date.now();
        let result: unknown;
        let callSuccess = true;
        let callError: string | undefined;
        try {
          result = await retryToolCall(tool.name, tool.input, toolCtx);
        } catch (err) {
          const mapped = mapToolError(tool.name, err);
          logger.warn(
            { err, toolName: tool.name, errorCode: mapped.errorCode },
            'Template tool execution failed'
          );
          result = {
            error: mapped.userMessage,
            errorCode: mapped.errorCode,
            retryable: mapped.retryable,
          };
          callSuccess = false;
          callError = (err as Error).message;
        }

        // Fire-and-forget telemetry
        recordToolCall({
          organizationId,
          conversationId: conversation.id,
          userId,
          toolName: tool.name,
          toolInput: tool.input,
          toolResultSummary:
            typeof result === 'string'
              ? result.slice(0, 500)
              : JSON.stringify(result).slice(0, 500),
          success: callSuccess,
          errorMessage: callError,
          durationMs: Date.now() - callStart,
        }).catch(() => {});

        send('tool_end', { id: callId, result });
        emitStructuredBlocks(tool.name, result, send);
        templateToolCalls.push({ name: tool.name, input: tool.input, result });
      }

      // Dynamic response resolution based on template sentinel values
      let responseText = route.responseTemplate;
      let responseSuggestions: string[] = route.suggestions ? [...route.suggestions] : [];

      if (responseText === '__USE_TOOL_SUMMARY__') {
        const toolWithSummary = templateToolCalls.find((tc) => {
          const r = tc.result as any;
          return r && typeof r === 'object' && typeof r.summary === 'string';
        });
        if (toolWithSummary) {
          const r = toolWithSummary.result as any;
          responseText = r.summary;
          if (Array.isArray(r.suggestions)) responseSuggestions = r.suggestions;
        } else {
          responseText = 'Here are the results:';
        }
      } else if (
        responseText === '__CAMPAIGN_PICKER_ANALYZE__' ||
        responseText === '__CAMPAIGN_PICKER_SELECT__'
      ) {
        const campaigns = templateToolCalls[0]?.result;
        if (Array.isArray(campaigns) && campaigns.length > 0) {
          const isAnalyze = responseText === '__CAMPAIGN_PICKER_ANALYZE__';
          responseText = isAnalyze
            ? 'Which campaign would you like to analyze? Select one below:'
            : 'Here are your campaigns. Select one to learn more:';
          send('structured_block', {
            type: 'entity-picker',
            data: {
              title: 'Select a Campaign',
              entityType: 'campaign',
              items: campaigns.map((c: any) => ({
                id: c.id,
                name: c.name ?? 'Untitled',
                status: c.status,
                subtitle: `${formatAmount(c.raisedAmount ?? c.currentAmount ?? 0)} raised of ${formatAmount(c.goalAmount ?? 0)} goal`,
                stats: [
                  { label: 'raised', value: formatAmount(c.raisedAmount ?? c.currentAmount ?? 0) },
                  { label: 'goal', value: formatAmount(c.goalAmount ?? 0) },
                ],
                action: `Analyze ${c.name} campaign`,
              })),
            },
          });
        } else {
          responseText = 'No campaigns found. Would you like to create one?';
          responseSuggestions = ['Create a new campaign'];
        }
      } else if (responseText.startsWith('__CAMPAIGN_DONORS__:')) {
        const searchName = responseText.split(':').slice(1).join(':');
        const campaigns = templateToolCalls[0]?.result;
        if (Array.isArray(campaigns) && campaigns.length >= 1) {
          const campaign = campaigns[0] as any;
          // Fetch campaign analysis to get topDonors
          const callId = `tpl_analyze_campaign_${Date.now()}`;
          send('tool_start', {
            id: callId,
            name: 'analyze_campaign',
            label: 'Analyzing Campaign Donors',
          });
          try {
            const analysisResult = await retryToolCall(
              'analyze_campaign',
              { campaignId: campaign.id },
              toolCtx
            );
            send('tool_end', { id: callId, result: analysisResult });
            templateToolCalls.push({
              name: 'analyze_campaign',
              input: { campaignId: campaign.id },
              result: analysisResult,
            });
            const r = analysisResult as any;
            const topDonors = Array.isArray(r?.topDonors) ? r.topDonors : [];
            if (topDonors.length > 0) {
              responseText =
                `Here are the top donors for **"${campaign.name}"**:\n\n` +
                topDonors
                  .map(
                    (d: any, i: number) =>
                      `${i + 1}. **${d.name}** — ${formatAmount(d.totalGiven)} (${d.giftCount} gift${d.giftCount !== 1 ? 's' : ''})`
                  )
                  .join('\n');
              // Emit as a data table too
              send('structured_block', {
                type: 'data-table',
                data: {
                  title: `Top Donors — ${campaign.name}`,
                  columns: ['Donor', 'Total Given', 'Gifts'],
                  rows: topDonors.map((d: any) => ({
                    Donor: d.name,
                    'Total Given': formatAmount(d.totalGiven),
                    Gifts: d.giftCount,
                  })),
                },
              });
              responseSuggestions = [`Analyze ${campaign.name} campaign`, 'View active campaigns'];
            } else {
              responseText = `No donations found for **"${campaign.name}"** yet.`;
              responseSuggestions = [`Analyze ${campaign.name} campaign`];
            }
          } catch (err) {
            logger.error({ err }, 'Campaign donors lookup failed');
            responseText = `Found "${campaign.name}" but couldn't load donor data. Please try again.`;
          }
        } else {
          responseText = `No campaigns found matching "${searchName}". Would you like to search for something else?`;
          responseSuggestions = ['View active campaigns', 'Search for campaigns'];
        }
      } else if (responseText.startsWith('__CAMPAIGN_SEARCH_ANALYZE__:')) {
        const searchName = responseText.split(':').slice(1).join(':');
        const campaigns = templateToolCalls[0]?.result;
        if (Array.isArray(campaigns) && campaigns.length === 1) {
          // Exact match — auto-analyze
          const campaign = campaigns[0] as any;
          const callId = `tpl_analyze_campaign_${Date.now()}`;
          send('tool_start', { id: callId, name: 'analyze_campaign', label: 'Analyze Campaign' });
          try {
            const analysisResult = await retryToolCall(
              'analyze_campaign',
              { campaignId: campaign.id },
              toolCtx
            );
            send('tool_end', { id: callId, result: analysisResult });
            emitStructuredBlocks('analyze_campaign', analysisResult, send);
            templateToolCalls.push({
              name: 'analyze_campaign',
              input: { campaignId: campaign.id },
              result: analysisResult,
            });
            const r = analysisResult as any;
            responseText = r?.summary ?? 'Here is the analysis:';
            if (Array.isArray(r?.suggestions)) responseSuggestions = r.suggestions;
          } catch (err) {
            logger.error({ err }, 'Auto-analyze failed');
            responseText = `Found "${campaign.name}" but couldn't analyze it. Please try again.`;
          }
        } else if (Array.isArray(campaigns) && campaigns.length > 1) {
          responseText = `Found ${campaigns.length} campaigns matching "${searchName}". Which one would you like to analyze?`;
          send('structured_block', {
            type: 'entity-picker',
            data: {
              title: `Campaigns matching "${searchName}"`,
              entityType: 'campaign',
              items: campaigns.map((c: any) => ({
                id: c.id,
                name: c.name ?? 'Untitled',
                status: c.status,
                subtitle: `${formatAmount(c.raisedAmount ?? c.currentAmount ?? 0)} raised of ${formatAmount(c.goalAmount ?? 0)} goal`,
                stats: [
                  { label: 'raised', value: formatAmount(c.raisedAmount ?? c.currentAmount ?? 0) },
                  { label: 'goal', value: formatAmount(c.goalAmount ?? 0) },
                ],
                action: `Analyze ${c.name} campaign`,
              })),
            },
          });
        } else {
          responseText = `No campaigns found matching "${searchName}". Would you like to search for something else?`;
          responseSuggestions = ['View active campaigns', 'Search for campaigns'];
        }
      } else if (
        responseText === '__EVENT_PICKER_ANALYZE__' ||
        responseText === '__EVENT_PICKER_SELECT__'
      ) {
        const events = templateToolCalls[0]?.result;
        if (Array.isArray(events) && events.length > 0) {
          const isAnalyze = responseText === '__EVENT_PICKER_ANALYZE__';
          responseText = isAnalyze
            ? 'Which event would you like to analyze? Select one below:'
            : 'Here are your events. Select one to learn more:';
          send('structured_block', {
            type: 'entity-picker',
            data: {
              title: 'Select an Event',
              entityType: 'event',
              items: events.map((e: any) => ({
                id: e.id,
                name: e.name ?? 'Untitled',
                status: e.status,
                subtitle: `${e.type ?? ''} · ${e.startDate ? new Date(e.startDate).toLocaleDateString() : 'No date'} · ${e.attendeeCount ?? 0} attendees`,
                stats: [
                  { label: 'attendees', value: String(e.attendeeCount ?? 0) },
                  { label: 'capacity', value: String(e.capacity ?? '—') },
                ],
                action: `Analyze ${e.name} event`,
              })),
            },
          });
        } else {
          responseText = 'No events found. Would you like to create one?';
          responseSuggestions = ['Create a new event'];
        }
      } else if (responseText.startsWith('__EVENT_SEARCH_ANALYZE__:')) {
        const searchName = responseText.split(':').slice(1).join(':');
        const events = templateToolCalls[0]?.result;
        if (Array.isArray(events) && events.length === 1) {
          const event = events[0] as any;
          const callId = `tpl_analyze_event_${Date.now()}`;
          send('tool_start', { id: callId, name: 'analyze_event', label: 'Analyze Event' });
          try {
            const analysisResult = await retryToolCall(
              'analyze_event',
              { eventId: event.id },
              toolCtx
            );
            send('tool_end', { id: callId, result: analysisResult });
            emitStructuredBlocks('analyze_event', analysisResult, send);
            templateToolCalls.push({
              name: 'analyze_event',
              input: { eventId: event.id },
              result: analysisResult,
            });
            const r = analysisResult as any;
            responseText = r?.summary ?? 'Here is the analysis:';
            if (Array.isArray(r?.suggestions)) responseSuggestions = r.suggestions;
          } catch (err) {
            logger.error({ err }, 'Auto-analyze event failed');
            responseText = `Found "${event.name}" but couldn't analyze it. Please try again.`;
          }
        } else if (Array.isArray(events) && events.length > 1) {
          responseText = `Found ${events.length} events matching "${searchName}". Which one would you like to analyze?`;
          send('structured_block', {
            type: 'entity-picker',
            data: {
              title: `Events matching "${searchName}"`,
              entityType: 'event',
              items: events.map((e: any) => ({
                id: e.id,
                name: e.name ?? 'Untitled',
                status: e.status,
                subtitle: `${e.type ?? ''} · ${e.startDate ? new Date(e.startDate).toLocaleDateString() : 'No date'}`,
                action: `Analyze ${e.name} event`,
              })),
            },
          });
        } else {
          responseText = `No events found matching "${searchName}". Would you like to search for something else?`;
          responseSuggestions = ['View upcoming events', 'Search for events'];
        }
      } else if (responseText.startsWith('__EVENT_ATTENDEES__:')) {
        const searchName = responseText.split(':').slice(1).join(':');
        const events = templateToolCalls[0]?.result;
        if (Array.isArray(events) && events.length >= 1) {
          const event = events[0] as any;
          const callId = `tpl_get_event_details_${Date.now()}`;
          send('tool_start', { id: callId, name: 'get_event_details', label: 'Get Event Details' });
          try {
            const detailResult = await retryToolCall(
              'get_event_details',
              { eventId: event.id },
              toolCtx
            );
            send('tool_end', { id: callId, result: detailResult });
            emitStructuredBlocks('get_event_details', detailResult, send);
            templateToolCalls.push({
              name: 'get_event_details',
              input: { eventId: event.id },
              result: detailResult,
            });
            responseText = `Here are the details for **"${event.name}"**:`;
            responseSuggestions = [`Analyze ${event.name} event`, 'View all events'];
          } catch (err) {
            logger.error({ err }, 'Event attendees lookup failed');
            responseText = `Found "${event.name}" but couldn't load attendee data. Please try again.`;
          }
        } else {
          responseText = `No events found matching "${searchName}".`;
          responseSuggestions = ['View upcoming events'];
        }
      }

      send('text_delta', { text: responseText });
      if (responseSuggestions.length > 0) {
        send('suggestions', { options: responseSuggestions });
      }

      const templateTokens = await countTokens(responseText);
      const templateMsg = await conversationService.addMessage({
        conversationId: conversation.id,
        role: 'assistant',
        content: responseText,
        tokensUsed: templateTokens,
        metadata: { toolCalls: templateToolCalls, suggestions: responseSuggestions },
      });
      send('chat_done', {
        conversationId: conversation.id,
        messageId: templateMsg.id,
        suggestions: responseSuggestions,
      });
      return;
    }

    // ── Passthrough: LLM agentic loop ─────────────────────────────────────
    let memorySnippets: Array<{ source: string; content: string }> | undefined;
    try {
      const { memoryService } = await import('../../infrastructure/ai/memory-service.js');
      const memoryResults = await memoryService.searchMemory(organizationId, message, {
        limit: 5,
        threshold: 0.65,
      });
      if (memoryResults.length > 0) {
        memorySnippets = memoryResults.map((r) => ({ source: r.source, content: r.content }));
      }
    } catch {
      // Non-fatal: proceed without memory context
    }
    const systemPrompt = await buildSystemPrompt({ ...context, organizationId, memorySnippets });
    const rawHistory = await conversationService.getMessages(conversation.id, 20);
    const { messages: trimmedHistory, truncated: historyTruncated } =
      await trimConversationHistory(rawHistory);

    // Scrub PII from user messages before sending to LLM
    const piiMap: PlaceholderMap = new Map();
    const formattedMessages: AIMessage[] = trimmedHistory.map((m) => {
      if (m.role === 'user' && typeof m.content === 'string') {
        const { scrubbed, map } = scrub(m.content);
        for (const [k, v] of map) piiMap.set(k, v);
        return { role: m.role as 'user' | 'assistant', content: scrubbed };
      }
      return { role: m.role as 'user' | 'assistant', content: m.content };
    });

    // Wrap send to rehydrate PII placeholders in LLM text deltas
    const rehydrator = createStreamRehydrator(piiMap);
    const safeSend: SendFn = (event, data) => {
      if (event === 'text_delta' && typeof (data as any).text === 'string') {
        const rehydrated = rehydrator.push((data as any).text);
        if (rehydrated) send(event, { text: rehydrated });
        return;
      }
      send(event, data);
    };

    let currentMessages: AIMessage[] = formattedMessages;
    let finalText = '';
    let finalOutputTokens = 0;
    let finalInputTokens = 0;
    let round = 0;
    const maxRounds = 10;
    const allToolCalls: Array<{ name: string; input: Record<string, unknown>; result: unknown }> =
      [];
    let agentRunId: string | undefined;
    let lastTier: ModelTier = selectModel(message);
    let lastModelName: string = MODEL_CONFIG[lastTier].model;

    while (round < maxRounds) {
      round++;
      let roundText = '';
      const roundToolCalls: Array<{ id: string; name: string; input: Record<string, unknown> }> =
        [];
      const toolResults: Array<{ toolCallId: string; toolName: string; result: unknown }> = [];
      let roundOutputTokens = 0;
      let roundInputTokens = 0;

      // Select model tier
      const tier = selectModel(message, round > 1);
      const config = MODEL_CONFIG[tier];
      const provider = getProvider(tier);
      lastTier = tier;
      lastModelName = config.model;

      const streamOpts = {
        messages: currentMessages,
        system: systemPrompt,
        tools: AGENT_TOOLS,
        maxTokens: config.maxTokens,
        temperature: config.temperature,
      };

      try {
        // Primary provider call
        let stream: AsyncGenerator<StreamEvent>;
        try {
          stream = provider.streamWithTools(streamOpts);
        } catch (primaryErr) {
          logger.warn(
            { err: primaryErr, tier },
            'Primary provider init failed, attempting failover'
          );
          if (tier !== 'groq' && groqAvailable()) {
            stream = groq.streamWithTools(streamOpts);
          } else {
            stream = anthropic.streamWithTools(streamOpts);
          }
        }

        for await (const event of stream) {
          if (event.type === 'text_delta') {
            roundText += event.text;
            safeSend('text_delta', { text: event.text });
          } else if (event.type === 'tools_ready') {
            roundToolCalls.push(...event.calls);

            // Check for meta-tools first
            const metaCall = event.calls.find((c) => META_TOOL_NAMES.has(c.name));
            if (metaCall) {
              if (metaCall.name === 'ask_user') {
                const question = (metaCall.input.question as string) || 'Could you clarify?';
                const options = (metaCall.input.options as string[]) || [];
                send('text_delta', { text: question });
                if (options.length > 0) {
                  send('suggestions', { options });
                }
                send('agent_status', {
                  status: 'paused',
                  step: round,
                  maxSteps: maxRounds,
                  reasoning: 'Waiting for user clarification',
                });
                // Exit the loop — the user's next message will resume
                finalText += roundText + question;
                round = maxRounds; // prevent further rounds
                break;
              }
              if (metaCall.name === 'mark_complete') {
                const summary = (metaCall.input.summary as string) || 'Task completed.';
                if (!roundText.includes(summary)) {
                  safeSend('text_delta', { text: summary });
                  roundText += summary;
                }
                send('agent_status', {
                  status: 'completed',
                  step: round,
                  maxSteps: maxRounds,
                  reasoning: summary,
                });
                finalText += roundText;
                round = maxRounds; // prevent further rounds
                break;
              }
            }

            // Execute CRM tool calls via agent loop
            const crmCalls = event.calls.filter((c) => !META_TOOL_NAMES.has(c.name));

            if (crmCalls.length > 0) {
              // Emit agent status for multi-step awareness
              if (round === 1 && crmCalls.length > 0) {
                send('agent_status', {
                  status: 'executing',
                  step: round,
                  maxSteps: maxRounds,
                  reasoning: `Running ${crmCalls.length} tool(s)`,
                });
              }

              const { steps, runId } = await executeAgentLoop(
                {
                  organizationId,
                  userId,
                  conversationId: conversation.id,
                  goal: message,
                  tools: AGENT_TOOLS,
                  maxSteps: maxRounds * 5,
                },
                crmCalls.map((c) => ({
                  ...c,
                  input: augmentToolInputWithContext(c.name, c.input, context),
                })),
                (agentEvent) => {
                  if (agentEvent.type === 'tool_start') {
                    const label = TOOL_LABELS[agentEvent.name] ?? agentEvent.name;
                    send('tool_start', { id: agentEvent.id, name: agentEvent.name, label });
                  } else if (agentEvent.type === 'tool_end') {
                    send('tool_end', { id: agentEvent.id, result: agentEvent.result });
                    emitStructuredBlocks(agentEvent.id, agentEvent.result, send);
                  }
                }
              );

              agentRunId = runId;

              // Emit structured blocks for each completed step
              for (const step of steps) {
                emitStructuredBlocks(step.toolName, step.toolResult, send);
                toolResults.push({
                  toolCallId: `agent_${step.stepIndex}`,
                  toolName: step.toolName,
                  result: step.toolResult,
                });
                allToolCalls.push({
                  name: step.toolName,
                  input: step.toolInput,
                  result: step.toolResult,
                });
              }
            }
          } else if (event.type === 'done') {
            if (event.usage) {
              roundOutputTokens = event.usage.outputTokens;
              roundInputTokens = event.usage.inputTokens;
            }
          }
        }
      } catch (err) {
        logger.error({ err, tier, round }, 'Stream round failed — attempting failover');

        const fallbackProvider = tier !== 'groq' && groqAvailable() ? groq : anthropic;
        try {
          for await (const event of fallbackProvider.streamWithTools({
            messages: currentMessages,
            system: systemPrompt,
            tools: AGENT_TOOLS,
            maxTokens: streamOpts.maxTokens,
            temperature: streamOpts.temperature,
          })) {
            if (event.type === 'text_delta') {
              roundText += event.text;
              safeSend('text_delta', { text: event.text });
            } else if (event.type === 'tools_ready') {
              for (const call of event.calls.filter((c) => !META_TOOL_NAMES.has(c.name))) {
                const augmentedInput = augmentToolInputWithContext(call.name, call.input, context);
                const label = TOOL_LABELS[call.name] ?? call.name;
                send('tool_start', { id: call.id, name: call.name, label });
                let result: unknown;
                try {
                  result = await retryToolCall(call.name, augmentedInput, toolCtx);
                } catch (toolErr) {
                  const mapped = mapToolError(call.name, toolErr);
                  logger.warn(
                    { err: toolErr, toolName: call.name, errorCode: mapped.errorCode },
                    'Failover tool call failed'
                  );
                  result = {
                    error: mapped.userMessage,
                    errorCode: mapped.errorCode,
                    retryable: mapped.retryable,
                  };
                }
                send('tool_end', { id: call.id, result });
                emitStructuredBlocks(call.name, result, send);
                allToolCalls.push({ name: call.name, input: call.input, result });
              }
            }
          }
        } catch (fallbackErr) {
          logger.error({ err: fallbackErr }, 'Failover provider also failed');
          if (!finalText && !roundText) {
            send('text_delta', {
              text: 'I encountered an issue processing your request. Please try again.',
            });
          }
        }

        if (roundText) finalText += roundText;
        break;
      }

      if (roundText) finalText += roundText;
      finalOutputTokens += roundOutputTokens;
      finalInputTokens += roundInputTokens;

      if (toolResults.length === 0) break;

      // Build next round messages
      currentMessages = [
        ...currentMessages,
        {
          role: 'assistant',
          content: roundText || '',
          tool_calls: roundToolCalls.map((c) => ({
            id: c.id,
            type: 'function' as const,
            function: { name: c.name, arguments: JSON.stringify(c.input) },
          })),
        },
        ...toolResults.map((tr) => ({
          role: 'tool' as const,
          tool_call_id: tr.toolCallId,
          content: JSON.stringify(tr.result),
        })),
      ];
    }

    // ── Parse suggestions from final text ──────────────────────────────────
    const { cleaned, suggestions } = parseSuggestions(finalText);
    finalText = cleaned;

    // ── Persist assistant message ──────────────────────────────────────────
    let assistantMessageId: string | undefined;
    if (finalText) {
      const finalTokens = finalOutputTokens || (await countTokens(finalText));
      const costUsd = calculateCost(lastModelName, finalInputTokens, finalTokens);
      const assistantMsg = await conversationService.addMessage({
        conversationId: conversation.id,
        role: 'assistant',
        content: finalText,
        tokensUsed: finalTokens,
        modelTier: lastTier,
        modelName: lastModelName,
        inputTokens: finalInputTokens,
        outputTokens: finalTokens,
        costUsd,
        metadata: {
          toolCalls: allToolCalls.map((tc) => ({
            name: tc.name,
            input: tc.input,
            result: tc.result,
          })),
          suggestions,
        },
      });
      assistantMessageId = assistantMsg.id;

      // Record usage for quota tracking
      const totalTokens = messageTokens + finalTokens;
      usageQuotaService
        .recordUsage(params.organizationId, params.userId, totalTokens, 0)
        .catch(() => {});
    }

    // Flush any remaining buffered text from PII rehydrator
    const remainingText = rehydrator.flush();
    if (remainingText) {
      send('text_delta', { text: remainingText });
    }

    const doneOutputTokens = finalOutputTokens || (finalText ? await countTokens(finalText) : 0);
    send('chat_done', {
      conversationId: conversation.id,
      messageId: assistantMessageId,
      agentRunId,
      suggestions,
      model: {
        tier: lastTier,
        name: lastModelName,
        inputTokens: finalInputTokens,
        outputTokens: doneOutputTokens,
        costUsd: calculateCost(lastModelName, finalInputTokens, doneOutputTokens),
      },
    });
  };

  try {
    await Promise.race([runHandler(), timeoutPromise]);
  } catch (err) {
    const duration = Date.now() - startTime;
    console.error(
      '[STREAM_HANDLER_ERROR]',
      (err as Error)?.message,
      (err as Error)?.stack?.split('\n').slice(0, 3).join('\n')
    );
    logger.error({ err, duration, message: params.message.slice(0, 100) }, 'Stream handler error');

    const errorMessage =
      err instanceof Error && err.message.includes('timeout')
        ? 'Request took too long. Please try a simpler query.'
        : 'An error occurred while processing your request. Please try again.';

    try {
      send('error', { message: errorMessage });
    } catch {
      // Stream may already be closed
    }
  }
}
