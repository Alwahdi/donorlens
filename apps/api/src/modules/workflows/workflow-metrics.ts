import client from 'prom-client';
import { register } from '../../infrastructure/observability/metrics.js';

const stepDuration = new client.Histogram({
  name: 'donorlens_workflow_step_duration_seconds',
  help: 'Workflow step execution duration in seconds',
  labelNames: ['step_type', 'workflow_id'] as const,
  buckets: [0.01, 0.05, 0.1, 0.5, 1, 2.5, 5, 10, 30, 60],
  registers: [register],
});

const stepOutcome = new client.Counter({
  name: 'donorlens_workflow_step_outcome_total',
  help: 'Total workflow step outcomes',
  labelNames: ['step_type', 'outcome'] as const,
  registers: [register],
});

const activeRuns = new client.Gauge({
  name: 'donorlens_workflow_active_runs',
  help: 'Currently active workflow runs',
  labelNames: ['organization_id'] as const,
  registers: [register],
});

const runDuration = new client.Histogram({
  name: 'donorlens_workflow_run_duration_seconds',
  help: 'Workflow run total duration from trigger to completion',
  buckets: [1, 5, 10, 30, 60, 300, 600, 1800, 3600],
  registers: [register],
});

const retriesTotal = new client.Counter({
  name: 'donorlens_workflow_retries_total',
  help: 'Total workflow step retries',
  labelNames: ['step_type'] as const,
  registers: [register],
});

const batchesTotal = new client.Counter({
  name: 'donorlens_workflow_batches_total',
  help: 'Total workflow batch triggers',
  registers: [register],
});

export const workflowMetrics = {
  startStepTimer(stepType: string, workflowId: string): (outcome: string) => void {
    const start = process.hrtime.bigint();
    return (outcome: string) => {
      const durationSec = Number(process.hrtime.bigint() - start) / 1e9;
      stepDuration.observe({ step_type: stepType, workflow_id: workflowId }, durationSec);
      stepOutcome.inc({ step_type: stepType, outcome });
    };
  },

  recordStepOutcome(stepType: string, outcome: string) {
    stepOutcome.inc({ step_type: stepType, outcome });
  },

  incActiveRuns(organizationId: string, count = 1) {
    activeRuns.inc({ organization_id: organizationId }, count);
  },

  decActiveRuns(organizationId: string, count = 1) {
    activeRuns.dec({ organization_id: organizationId }, count);
  },

  recordRunCompletion(run: any) {
    const orgId = run.organizationId ?? run.organization_id;
    if (orgId) activeRuns.dec({ organization_id: orgId });

    const started = new Date(run.startedAt ?? run.started_at ?? run.createdAt ?? run.created_at);
    const durationSec = (Date.now() - started.getTime()) / 1000;
    runDuration.observe(durationSec);
  },

  recordRunFailure(run: any) {
    const orgId = run.organizationId ?? run.organization_id;
    if (orgId) activeRuns.dec({ organization_id: orgId });

    const started = new Date(run.startedAt ?? run.started_at ?? run.createdAt ?? run.created_at);
    const durationSec = (Date.now() - started.getTime()) / 1000;
    runDuration.observe(durationSec);
  },

  incRetries(stepType: string) {
    retriesTotal.inc({ step_type: stepType });
  },

  incBatches() {
    batchesTotal.inc();
  },
};
