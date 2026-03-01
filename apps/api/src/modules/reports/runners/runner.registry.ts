import { LybuntRunner } from './lybunt.runner.js';
import { SybuntRunner } from './sybunt.runner.js';
import { DonorRetentionRunner } from './donor-retention.runner.js';
import { TopDonorsRunner } from './top-donors.runner.js';
import { CampaignRoiRunner } from './campaign-roi.runner.js';
import { GivingFrequencyRunner } from './giving-frequency.runner.js';
import { RecurringDonorsRunner } from './recurring-donors.runner.js';
import { YearOverYearRunner } from './year-over-year.runner.js';
import { DonorAcquisitionRunner } from './donor-acquisition.runner.js';
import { EventRoiRunner } from './event-roi.runner.js';
import type { BaseRunner } from './base-runner.js';

type RunnerCtor = new (...args: any[]) => BaseRunner;

export const runnerRegistry = new Map<string, RunnerCtor>([
  ['lybunt', LybuntRunner],
  ['sybunt', SybuntRunner],
  ['donor_retention', DonorRetentionRunner],
  ['top_donors', TopDonorsRunner],
  ['campaign_roi', CampaignRoiRunner],
  ['giving_frequency', GivingFrequencyRunner],
  ['recurring_donors', RecurringDonorsRunner],
  ['year_over_year', YearOverYearRunner],
  ['donor_acquisition', DonorAcquisitionRunner],
  ['event_roi', EventRoiRunner],
]);
