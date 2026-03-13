import { FastifyInstance } from 'fastify';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { z } from 'zod';
import { sendSuccess } from '../../infrastructure/http/response.js';
import { generateBriefing } from './briefing-generator.js';
import { getDonorInsights, getCampaignInsights } from './contextual-insights.js';
import {
  getSegmentSuggestions,
  getEmailSuggestions,
  getCampaignGoalSuggestion,
} from './smart-suggestions.js';
import { getPromptPersonalization } from './prompt-personalizer.js';
import { learnPreferences } from './preference-learner.js';
import * as prefRepo from './repositories/preference.repository.js';

export async function aiIntelligenceRoutes(app: FastifyInstance) {
  const pre = [requireAuth, requireTenantContext()];

  // Daily briefing
  app.get('/api/ai/briefing', { preHandler: pre }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const userId = request.user!.id;
    const briefing = await generateBriefing(organizationId, userId);
    return sendSuccess(reply, briefing);
  });

  // Contextual insights for entity pages
  app.get('/api/ai/insights/donor/:donorId', { preHandler: pre }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const { donorId } = request.params as { donorId: string };
    const insights = await getDonorInsights(organizationId, donorId);
    return sendSuccess(reply, insights);
  });

  app.get('/api/ai/insights/campaign/:campaignId', { preHandler: pre }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const { campaignId } = request.params as { campaignId: string };
    const insights = await getCampaignInsights(organizationId, campaignId);
    return sendSuccess(reply, insights);
  });

  // Smart suggestions
  app.get('/api/ai/suggest/segments', { preHandler: pre }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const suggestions = await getSegmentSuggestions(organizationId);
    return sendSuccess(reply, suggestions);
  });

  app.get('/api/ai/suggest/email', { preHandler: pre }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const { campaignId, segmentId } = request.query as any;
    const suggestions = await getEmailSuggestions(organizationId, { campaignId, segmentId });
    return sendSuccess(reply, suggestions);
  });

  app.get('/api/ai/suggest/campaign-goal', { preHandler: pre }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const suggestion = await getCampaignGoalSuggestion(organizationId);
    return sendSuccess(reply, suggestion);
  });

  // Preferences
  app.get('/api/ai/preferences', { preHandler: pre }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const prefs = await prefRepo.getPreferences(organizationId);
    return sendSuccess(reply, prefs);
  });

  app.put('/api/ai/preferences/:key', { preHandler: pre }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const { key } = request.params as { key: string };
    const { value } = z.object({ value: z.record(z.unknown()) }).parse(request.body);
    const pref = await prefRepo.upsertPreference(organizationId, key, value, 'manual', 1.0);
    return sendSuccess(reply, pref);
  });

  app.delete('/api/ai/preferences/:key', { preHandler: pre }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const { key } = request.params as { key: string };
    await prefRepo.deletePreference(organizationId, key);
    return reply.status(204).send();
  });

  // Trigger preference learning (normally scheduled, but can be manual)
  app.post('/api/ai/preferences/learn', { preHandler: pre }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const result = await learnPreferences(organizationId);
    return sendSuccess(reply, result);
  });

  // Get prompt personalization (for debugging)
  app.get('/api/ai/personalization', { preHandler: pre }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const personalization = await getPromptPersonalization(organizationId);
    return sendSuccess(reply, { personalization });
  });
}
