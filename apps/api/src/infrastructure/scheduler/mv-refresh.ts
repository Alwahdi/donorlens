import { sql } from 'kysely';
import { db } from '../database/kysely.js';
import { createServiceLogger } from '../observability/logger.js';

const logger = createServiceLogger('scheduler:mv-refresh');

interface MVConfig {
  name: string;
  intervalMs: number;
  concurrent: boolean;
}

const ONE_HOUR = 60 * 60 * 1000;
const SIX_HOURS = 6 * ONE_HOUR;

const MATERIALIZED_VIEWS: MVConfig[] = [
  { name: 'mv_donor_ytd', intervalMs: ONE_HOUR, concurrent: true },
  { name: 'mv_lybunt', intervalMs: SIX_HOURS, concurrent: true },
  { name: 'mv_sybunt', intervalMs: SIX_HOURS, concurrent: true },
  { name: 'mv_donor_retention', intervalMs: SIX_HOURS, concurrent: true },
  { name: 'mv_campaign_roi', intervalMs: ONE_HOUR, concurrent: true },
  { name: 'mv_giving_frequency', intervalMs: SIX_HOURS, concurrent: true },
];

let timers: ReturnType<typeof setInterval>[] = [];

export async function refreshView(name: string, concurrent: boolean = true): Promise<void> {
  const start = Date.now();
  try {
    const keyword = concurrent ? 'CONCURRENTLY' : '';
    await sql.raw(`REFRESH MATERIALIZED VIEW ${keyword} ${name}`).execute(db);
    const duration = Date.now() - start;
    logger.info({ view: name, durationMs: duration }, 'Materialized view refreshed');
  } catch (err) {
    const duration = Date.now() - start;
    logger.error({ err, view: name, durationMs: duration }, 'Failed to refresh materialized view');
  }
}

export function startMVRefreshScheduler(): void {
  for (const mv of MATERIALIZED_VIEWS) {
    setTimeout(() => refreshView(mv.name, mv.concurrent), 30_000);

    const timer = setInterval(() => refreshView(mv.name, mv.concurrent), mv.intervalMs);
    timer.unref();
    timers.push(timer);
    logger.info({ view: mv.name, intervalMs: mv.intervalMs }, 'MV refresh scheduled');
  }
}

export function stopMVRefreshScheduler(): void {
  for (const timer of timers) {
    clearInterval(timer);
  }
  timers = [];
}
