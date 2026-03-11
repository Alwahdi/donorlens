export interface OrgPreference {
  id: string;
  organizationId: string;
  preferenceKey: string;
  preferenceValue: Record<string, any>;
  source: 'feedback' | 'manual' | 'experiment';
  confidence: number;
  createdAt: string;
  updatedAt: string;
}

export interface PreferenceMap {
  tone?: 'formal' | 'casual' | 'concise';
  verbosity?: 'brief' | 'normal' | 'detailed';
  toolBlacklist?: string[];
  promptModifiers?: string[];
  preferredTools?: string[];
}

export interface SmartSuggestion {
  id: string;
  type: string;
  title: string;
  description: string;
  data: Record<string, any>;
  confidence: number;
  context: string;
}

export interface DailyBriefing {
  greeting: string;
  highlights: BriefingHighlight[];
  nudges: BriefingNudge[];
  generatedAt: string;
}

export interface BriefingHighlight {
  icon: string;
  label: string;
  value: string;
  trend?: 'up' | 'down' | 'flat';
  changePercent?: number;
}

export interface BriefingNudge {
  id: string;
  type:
    | 'lapsing_donor'
    | 'overdue_thankyou'
    | 'campaign_ending'
    | 'giving_spike'
    | 'milestone'
    | 'segment_opportunity'
    | 'high_churn_risk'
    | 'campaign_at_risk'
    | 'upgrade_opportunity';
  severity: 'info' | 'warning' | 'opportunity';
  title: string;
  description: string;
  entityType?: string;
  entityId?: string;
  suggestedAction?: {
    label: string;
    action: string;
    params: Record<string, any>;
  };
}

export interface ContextualInsight {
  type: string;
  title: string;
  description: string;
  severity: 'info' | 'warning' | 'opportunity';
  suggestedAction?: {
    label: string;
    action: string;
    params: Record<string, any>;
  };
  confidence: number;
}
