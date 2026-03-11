import { db } from '../../infrastructure/database/kysely.js';
import { sql } from 'kysely';
import * as prefRepo from './repositories/preference.repository.js';
import { logger } from '../../infrastructure/observability/logger.js';
import type { PreferenceMap } from './types.js';
import { analyzeOrgVoice } from './voice-analyzer.js';

/**
 * Analyze feedback patterns for an org and derive AI preferences.
 * Called periodically or after a threshold of new feedback.
 */
export async function learnPreferences(organizationId: string): Promise<PreferenceMap> {
  const learned: PreferenceMap = {};

  // 1. Analyze negative feedback tags
  const tagCounts = await (db.selectFrom('ai_message_feedback' as any) as any)
    .where('organization_id', '=', organizationId)
    .where('rating', '=', -1)
    .where('tags', 'is not', null)
    .select(sql`unnest(tags)`.as('tag'))
    .select(sql`count(*)`.as('count'))
    .groupBy('tag')
    .orderBy('count', 'desc')
    .limit(20)
    .execute()
    .catch(() => []);

  const tags = new Map((tagCounts as any[]).map((r: any) => [r.tag, Number(r.count)]));

  // If "too verbose" or "too long" complaints
  const verboseComplaints = (tags.get('Unhelpful') ?? 0) + (tags.get('too_verbose') ?? 0);
  if (verboseComplaints >= 3) {
    learned.verbosity = 'brief';
    await prefRepo.upsertPreference(
      organizationId,
      'verbosity',
      { value: 'brief' },
      'feedback',
      0.7
    );
  }

  // If "inaccurate" complaints
  const inaccurateCount = tags.get('Inaccurate') ?? 0;
  if (inaccurateCount >= 3) {
    // Strengthen the no-hallucination prompt
    await prefRepo.upsertPreference(
      organizationId,
      'prompt_modifier_accuracy',
      {
        value:
          'Be extra cautious about data accuracy. Double-check all numbers by calling tools. If uncertain, say so explicitly.',
      },
      'feedback',
      0.8
    );
  }

  // 2. Analyze which tools get poor feedback
  const toolFeedback = await (
    db
      .selectFrom('ai_tool_telemetry as t' as any)
      .innerJoin('ai_message_feedback as f' as any, (join: any) =>
        join.onRef('f.message_id', '=', 't.message_id')
      ) as any
  )
    .where('t.organization_id', '=', organizationId)
    .select(['t.tool_name'])
    .select(sql`avg(f.rating)`.as('avgRating'))
    .select(sql`count(*)`.as('feedbackCount'))
    .groupBy('t.tool_name')
    .having(sql`count(*)`, '>=', 3)
    .execute()
    .catch(() => []);

  const poorTools = (toolFeedback as any[])
    .filter((t: any) => Number(t.avgRating ?? t.avg_rating) < -0.3)
    .map((t: any) => t.toolName ?? t.tool_name);

  if (poorTools.length > 0) {
    learned.toolBlacklist = poorTools;
    await prefRepo.upsertPreference(
      organizationId,
      'tool_deprioritize',
      { tools: poorTools },
      'feedback',
      0.6
    );
  }

  // 3. Analyze which tools get positive feedback → preferred tools
  const goodTools = (toolFeedback as any[])
    .filter((t: any) => Number(t.avgRating ?? t.avg_rating) > 0.5)
    .map((t: any) => t.toolName ?? t.tool_name);

  if (goodTools.length > 0) {
    learned.preferredTools = goodTools;
    await prefRepo.upsertPreference(
      organizationId,
      'tool_prioritize',
      { tools: goodTools },
      'feedback',
      0.6
    );
  }

  // 4. Overall feedback score → tone adjustment
  const overallScore = await (db.selectFrom('ai_message_feedback' as any) as any)
    .where('organization_id', '=', organizationId)
    .select(sql`avg(rating)`.as('avg'))
    .select(sql`count(*)`.as('total'))
    .executeTakeFirst();

  const avg = Number((overallScore as any)?.avg ?? 0);
  const total = Number((overallScore as any)?.total ?? 0);

  if (total >= 10 && avg < -0.2) {
    // Users are generally unhappy, add a helpfulness modifier
    await prefRepo.upsertPreference(
      organizationId,
      'prompt_modifier_helpful',
      {
        value:
          'Users have indicated your responses could be more helpful. Focus on actionable, specific answers. Provide concrete next steps.',
      },
      'feedback',
      0.7
    );
  }

  try {
    await analyzeOrgVoice(organizationId);
  } catch (err) {
    logger.warn({ err, organizationId }, 'Voice analysis failed during preference learning');
  }

  logger.info({ organizationId, learned }, 'Preferences learned from feedback');
  return learned;
}
