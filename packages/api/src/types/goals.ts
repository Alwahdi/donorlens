export type GoalType = 'annual' | 'quarterly' | 'campaign' | 'custom';
export type GoalMetric =
  | 'total_raised'
  | 'donor_count'
  | 'new_donors'
  | 'recurring_donors'
  | 'avg_gift';
export type GoalStatus = 'active' | 'completed' | 'missed' | 'paused';

export interface GoalMilestone {
  percent: number;
  reached: boolean;
  reachedAt: string | null;
}

export interface FundraisingGoal {
  id: string;
  organizationId: string;
  name: string;
  goalType: GoalType;
  metric: GoalMetric;
  targetValue: number;
  currentValue: number;
  startDate: string;
  endDate: string;
  campaignId: string | null;
  milestones: GoalMilestone[];
  status: GoalStatus;
  createdAt: string;
  updatedAt: string;
}

export interface GoalSnapshot {
  id: string;
  goalId: string;
  organizationId: string;
  currentValue: number;
  paceScore: number;
  projectedValue: number;
  aiCommentary: string | null;
  snapshotDate: string;
  createdAt: string;
}

export interface GoalWithSnapshot extends FundraisingGoal {
  latestSnapshot: GoalSnapshot | null;
}

export interface CreateGoalInput {
  name: string;
  goalType: GoalType;
  metric: GoalMetric;
  targetValue: number;
  startDate: string;
  endDate: string;
  campaignId?: string;
  milestones?: number[];
}

export interface UpdateGoalInput {
  name?: string;
  targetValue?: number;
  endDate?: string;
  status?: GoalStatus;
  milestones?: number[];
}

export interface WhatIfInput {
  adjustedDailyRate?: number;
  additionalDays?: number;
}

export interface WhatIfResult {
  currentValue: number;
  targetValue: number;
  baseDailyRate: number;
  adjustedDailyRate: number;
  remainingDays: number;
  projectedValue: number;
  willMeetGoal: boolean;
  gapOrSurplus: number;
  requiredDailyRate: number | null;
}
