import { db } from '../../../infrastructure/database/kysely.js';
import { sql } from 'kysely';
import { logger } from '../../../infrastructure/observability/logger.js';
import { computeChurnRisk } from './churn-model.js';
import { computeGivingCapacity } from './capacity-model.js';
import { computeOptimalTiming } from './timing-model.js';
import { computeCampaignPredictions } from './campaign-predictor.js';

export async function runScoringPipeline(orgId: string) {
  const start = Date.now();

  const [churnResults, capacityResults, timingResults, campaignResults] = await Promise.all([
    computeChurnRisk(orgId),
    computeGivingCapacity(orgId),
    computeOptimalTiming(orgId),
    computeCampaignPredictions(orgId),
  ]);

  const capacityMap = new Map(capacityResults.map((r) => [r.contactId, r]));
  const timingMap = new Map(timingResults.map((r) => [r.contactId, r]));

  if (churnResults.length > 0) {
    const values = churnResults.map((churn) => {
      const capacity = capacityMap.get(churn.contactId);
      const timing = timingMap.get(churn.contactId);
      return {
        organization_id: orgId,
        contact_id: churn.contactId,
        churn_risk: churn.churnRisk,
        giving_capacity: capacity?.givingCapacity ?? 0,
        upgrade_likelihood: capacity?.upgradeLikelihood ?? 0,
        optimal_contact_day: timing?.optimalDay ?? null,
        optimal_contact_hour: timing?.optimalHour ?? null,
        score_factors: JSON.stringify({
          churn: churn.factors,
          capacity: capacity?.factors ?? {},
        }),
        computed_at: new Date(),
      };
    });

    for (const v of values) {
      await (db as any)
        .insertInto('donor_scores')
        .values(v)
        .onConflict((oc: any) =>
          oc.columns(['organization_id', 'contact_id']).doUpdateSet({
            churn_risk: v.churn_risk,
            giving_capacity: v.giving_capacity,
            upgrade_likelihood: v.upgrade_likelihood,
            optimal_contact_day: v.optimal_contact_day,
            optimal_contact_hour: v.optimal_contact_hour,
            score_factors: v.score_factors,
            computed_at: v.computed_at,
          })
        )
        .execute();
    }
  }

  if (campaignResults.length > 0) {
    for (const cp of campaignResults) {
      await (db as any)
        .insertInto('campaign_predictions')
        .values({
          organization_id: orgId,
          campaign_id: cp.campaignId,
          predicted_total: cp.predictedTotal,
          success_probability: cp.successProbability,
          pace_score: cp.paceScore,
          risk_factors: JSON.stringify(cp.riskFactors),
          computed_at: new Date(),
        })
        .onConflict((oc: any) =>
          oc.columns(['organization_id', 'campaign_id']).doUpdateSet({
            predicted_total: cp.predictedTotal,
            success_probability: cp.successProbability,
            pace_score: cp.paceScore,
            risk_factors: JSON.stringify(cp.riskFactors),
            computed_at: new Date(),
          })
        )
        .execute();
    }
  }

  const duration = Date.now() - start;
  logger.info(
    { orgId, donors: churnResults.length, campaigns: campaignResults.length, duration },
    'Scoring pipeline complete'
  );

  return {
    donorsScored: churnResults.length,
    campaignsPredicted: campaignResults.length,
    durationMs: duration,
  };
}
