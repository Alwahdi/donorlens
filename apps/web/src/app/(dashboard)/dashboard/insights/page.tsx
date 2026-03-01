'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { Lightbulb, Filter } from 'lucide-react';
import { InsightFeed } from '@/components/insights/InsightFeed';
import type { InsightListFilters } from '@dl/api';
import { containerVariants, itemVariants } from '@/lib/motion';

const SEVERITY_OPTIONS = [
  { value: '', label: 'All' },
  { value: 'info', label: 'Info' },
  { value: 'positive', label: 'Positive' },
  { value: 'warning', label: 'Warning' },
  { value: 'critical', label: 'Critical' },
];

const TYPE_OPTIONS = [
  { value: '', label: 'All Types' },
  { value: 'lapsed_donor', label: 'Lapsed Donor' },
  { value: 'upgrade_candidate', label: 'Upgrade Candidate' },
  { value: 'anomaly', label: 'Anomaly' },
  { value: 'engagement_drop', label: 'Engagement Drop' },
  { value: 'milestone', label: 'Milestone' },
  { value: 'trend', label: 'Trend' },
  { value: 'recommendation', label: 'Recommendation' },
];

export default function InsightsPage() {
  const [severity, setSeverity] = useState('');
  const [type, setType] = useState('');

  const filters: InsightListFilters = {
    ...(severity ? { severity: severity as InsightListFilters['severity'] } : {}),
    ...(type ? { type: type as InsightListFilters['type'] } : {}),
  };

  return (
    <motion.div
      className="p-6 space-y-6"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      <motion.div variants={itemVariants} className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-violet-600/15">
            <Lightbulb className="h-5 w-5 text-violet-500" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold text-foreground">Insights</h1>
            <p className="text-sm text-muted-foreground">
              AI-generated insights about your donors, campaigns, and trends.
            </p>
          </div>
        </div>
      </motion.div>

      <motion.div variants={itemVariants} className="flex items-center gap-3">
        <Filter className="h-4 w-4 text-muted-foreground" />
        <select
          value={severity}
          onChange={(e) => setSeverity(e.target.value)}
          className="rounded-md border border-border bg-background px-3 py-1.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
        >
          {SEVERITY_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
        <select
          value={type}
          onChange={(e) => setType(e.target.value)}
          className="rounded-md border border-border bg-background px-3 py-1.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
        >
          {TYPE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </motion.div>

      <motion.div variants={itemVariants}>
        <InsightFeed filters={filters} />
      </motion.div>
    </motion.div>
  );
}
