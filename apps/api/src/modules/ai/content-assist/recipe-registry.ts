/**
 * Content Assist Recipe Registry
 *
 * Static registry of all content generation recipes. Each recipe defines
 * its tier, template, required context, and optional LLM instructions.
 */

import type { ContentAssistRecipe, ContentAssistTone } from './types.js';

// ── All Tones ────────────────────────────────────────────────────────────────

const ALL_TONES: ContentAssistTone[] = ['professional', 'warm', 'casual', 'urgent', 'grateful'];

const STANDARD_TONES: ContentAssistTone[] = ['professional', 'warm', 'casual'];

// ── Recipe Map ───────────────────────────────────────────────────────────────

const RECIPES = new Map<string, ContentAssistRecipe>();

function register(recipe: ContentAssistRecipe) {
  RECIPES.set(recipe.id, recipe);
}

// ── Tier 1: Template Only (instant, zero cost) ──────────────────────────────

register({
  id: 'branding-thank-you',
  tier: 1,
  label: 'Thank You Message',
  description: 'Generate a thank-you message for donors',
  template:
    'Thank you for your generous gift of {{amount | default:"your donation"}} to {{orgName}}. Your support makes a real difference in our mission, and we are deeply grateful for your partnership.',
  requiredContext: ['orgName'],
  cacheable: true,
  tones: STANDARD_TONES,
});

register({
  id: 'branding-receipt',
  tier: 1,
  label: 'Receipt Message',
  description: 'Generate a donation receipt message',
  template:
    'This confirms your tax-deductible donation of {{amount}} to {{orgName}} on {{date}}. {{orgName}} is a registered 501(c)(3) nonprofit organization (EIN: {{ein | default:"on file"}}). No goods or services were provided in exchange for this contribution. Please retain this receipt for your tax records.',
  requiredContext: ['orgName', 'amount', 'date'],
  cacheable: true,
  tones: ['professional'],
});

register({
  id: 'tax-receipt-footer',
  tier: 1,
  label: 'Tax Receipt Footer',
  description: 'Generate standard tax receipt footer text',
  template:
    '{{orgName}} is a tax-exempt organization under Section 501(c)(3) of the Internal Revenue Code. EIN: {{ein | default:"on file"}}. No goods or services were provided in exchange for this contribution. This receipt is provided for tax purposes only.',
  requiredContext: ['orgName'],
  cacheable: true,
  tones: ['professional'],
});

register({
  id: 'payment-instructions',
  tier: 1,
  label: 'Payment Instructions',
  description: 'Generate offline payment instructions',
  template:
    'To make a donation by {{method | default:"check"}}, please make it payable to {{orgName}}{{address | default:""}}. Please include your name and email address so we can send you a receipt. For questions, contact us at {{contactEmail | default:"our office"}}.',
  requiredContext: ['orgName'],
  cacheable: true,
  tones: ['professional'],
});

register({
  id: 'segment-description',
  tier: 1,
  label: 'Segment Description',
  description: 'Auto-generate a segment description from rules',
  template: '{{rulesSummary | default:"Custom donor segment"}}',
  requiredContext: ['rulesSummary'],
  cacheable: false,
  tones: ['professional'],
});

// ── Tier 2: Template + Haiku Polish ─────────────────────────────────────────

register({
  id: 'campaign-description',
  tier: 2,
  label: 'Campaign Description',
  description: 'Generate a compelling campaign description',
  template:
    '{{name}} is a {{type | default:"fundraising"}} campaign by {{orgName | default:"our organization"}} with a goal of raising {{goal | default:"funds"}}. It runs from {{startDate | default:"now"}} to {{endDate | default:"ongoing"}}.',
  polishPrompt:
    'You are a nonprofit copywriter. Rewrite the following campaign description to be compelling and motivating. Keep it under 3 sentences. Do not invent facts — only use what is provided. Return ONLY the rewritten text.',
  requiredContext: ['name'],
  maxTokens: 200,
  cacheable: false,
  tones: ALL_TONES,
});

register({
  id: 'event-description',
  tier: 2,
  label: 'Event Description',
  description: 'Generate an engaging event description',
  template:
    '{{name}} is a {{type | default:"special"}} event{{venue | default:""}}{{date | default:""}}. {{capacity | default:""}}',
  polishPrompt:
    'You are an event marketing copywriter for nonprofits. Rewrite the following event description to be inviting and exciting. Keep it under 3 sentences. Do not invent facts. Return ONLY the rewritten text.',
  requiredContext: ['name'],
  maxTokens: 200,
  cacheable: false,
  tones: ALL_TONES,
});

register({
  id: 'email-subject',
  tier: 2,
  label: 'Email Subject Line',
  description: 'Generate email subject line variants',
  template: '{{campaignName | default:"Update"}} — {{orgName | default:"Our Organization"}}',
  polishPrompt:
    'You are an email marketing expert for nonprofits. Generate a compelling email subject line based on the following draft. Keep it under 60 characters. Optimize for open rate. Return ONLY the subject line text.',
  requiredContext: ['campaignName'],
  maxTokens: 60,
  cacheable: false,
  tones: ALL_TONES,
});

register({
  id: 'email-preview',
  tier: 2,
  label: 'Email Preview Text',
  description: 'Generate email preview/preheader text',
  template: '{{subject | default:"Check out our latest update"}} from {{orgName | default:"us"}}',
  polishPrompt:
    'You are an email marketing expert. Write a compelling email preview text (preheader) based on the following. Keep it under 90 characters. It should complement, not repeat, the subject line. Return ONLY the preview text.',
  requiredContext: ['subject'],
  maxTokens: 80,
  cacheable: false,
  tones: STANDARD_TONES,
});

register({
  id: 'task-description',
  tier: 2,
  label: 'Task Description',
  description: 'Expand a task title into a clear description',
  template: 'Task: {{title}}. {{assignee | default:""}} {{relatedEntity | default:""}}',
  polishPrompt:
    'You are a CRM task manager. Expand the following task into a clear, actionable description with 2-3 specific steps. Keep it under 100 words. Return ONLY the description.',
  requiredContext: ['title'],
  maxTokens: 150,
  cacheable: false,
  tones: ['professional'],
});

register({
  id: 'donor-notes',
  tier: 2,
  label: 'Donor Notes',
  description: 'Draft donor notes based on context',
  template:
    'Donor: {{donorName}}. Status: {{status | default:"active"}}. Last gift: {{lastGiftAmount | default:"N/A"}} on {{lastGiftDate | default:"N/A"}}. Tags: {{tags | default:"none"}}.',
  polishPrompt:
    'You are a fundraising relationship manager. Write a brief internal donor note based on the following context. Focus on actionable insights and next steps. Keep it under 80 words. Do not include PII like email or phone. Return ONLY the note.',
  requiredContext: ['donorName'],
  maxTokens: 150,
  cacheable: false,
  tones: STANDARD_TONES,
});

register({
  id: 'interaction-notes',
  tier: 2,
  label: 'Interaction Notes',
  description: 'Draft interaction/meeting notes',
  template:
    '{{type | default:"Interaction"}} with {{donorName | default:"donor"}} regarding {{subject | default:"general check-in"}}.',
  polishPrompt:
    'You are a CRM assistant. Write a brief interaction note based on the following context. Include key discussion points and any follow-up items. Keep it under 100 words. Return ONLY the note.',
  requiredContext: ['type'],
  maxTokens: 150,
  cacheable: false,
  tones: ['professional', 'warm'],
});

// ── Tier 3: Full LLM Generation ─────────────────────────────────────────────

register({
  id: 'email-body',
  tier: 3,
  label: 'Email Body',
  description: 'Generate a full email body for a campaign',
  polishPrompt:
    'You are a nonprofit email copywriter. Write a compelling fundraising email body based on the campaign context provided. Include a clear call-to-action. Keep it under 300 words. Use markdown formatting. Do not include PII.',
  requiredContext: ['campaignName'],
  tools: ['search_campaigns', 'get_donation_stats'],
  maxTokens: 1000,
  cacheable: false,
  tones: ALL_TONES,
});

register({
  id: 'personalized-email',
  tier: 3,
  label: 'Personalized Email',
  description: 'Draft a personalized email for a specific donor',
  polishPrompt:
    'You are a fundraising relationship manager. Write a personalized email to this donor based on their giving history and the provided context. Be genuine and specific. Keep it under 200 words. Do not include sensitive PII like SSN, bank details, or full addresses in the email body.',
  requiredContext: ['contactId', 'context'],
  tools: ['get_contact_details', 'get_donation_stats'],
  maxTokens: 800,
  cacheable: false,
  tones: ALL_TONES,
});

register({
  id: 'email-ab-variants',
  tier: 3,
  label: 'A/B Test Variants',
  description: 'Generate alternative email versions for A/B testing',
  polishPrompt:
    'You are an email optimization expert. Given the original email, generate a meaningfully different variant for A/B testing. Change the angle, tone, or structure — not just word swaps. Keep similar length. Return ONLY the variant text.',
  requiredContext: ['originalBody'],
  tools: [],
  maxTokens: 1000,
  cacheable: false,
  tones: ALL_TONES,
});

register({
  id: 'campaign-update-copy',
  tier: 3,
  label: 'Campaign Update',
  description: 'Generate a campaign progress update',
  polishPrompt:
    'You are a nonprofit communications manager. Write a compelling campaign progress update based on the campaign data. Highlight milestones, momentum, and next goals. Keep it under 200 words. Use markdown formatting.',
  requiredContext: ['campaignId'],
  tools: ['search_campaigns', 'analyze_campaign', 'get_donation_stats'],
  maxTokens: 800,
  cacheable: false,
  tones: ALL_TONES,
});

// ── Public API ───────────────────────────────────────────────────────────────

export function getRecipe(id: string): ContentAssistRecipe | undefined {
  return RECIPES.get(id);
}

export function listRecipes(): ContentAssistRecipe[] {
  return Array.from(RECIPES.values());
}

export function validateContext(
  recipe: ContentAssistRecipe,
  context: Record<string, unknown>
): string[] {
  return recipe.requiredContext.filter((key) => {
    const value = context[key];
    return value === undefined || value === null || value === '';
  });
}
