'use client';

import { Brain, TrendingUp, AlertTriangle, Sparkles } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@dl/ui/components/ui/card';
import { Progress } from '@dl/ui/components/ui/progress';
import { Badge } from '@dl/ui/components/ui/badge';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@dl/ui/components/ui/tooltip';
import { useDonorScoreQuery } from '@dl/api';
import { AgentDots } from '@/components/ui/agent-loader';

function ScoreBar({
  label,
  value,
  color,
  icon: Icon,
  tooltip,
}: {
  label: string;
  value: number;
  color: string;
  icon: React.ElementType;
  tooltip: string;
}) {
  const percentage = Math.round(value * 100);
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[12px] text-muted-foreground flex items-center gap-1.5">
                <Icon className="h-3 w-3" />
                {label}
              </span>
              <span className={`text-[12px] font-semibold ${color}`}>{percentage}%</span>
            </div>
            <Progress value={percentage} className="h-1.5" />
          </div>
        </TooltipTrigger>
        <TooltipContent side="left" className="text-xs max-w-[200px]">
          {tooltip}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

export function DonorScoreCard({ contactId }: { contactId: string }) {
  const { data: score, isLoading, isError } = useDonorScoreQuery(contactId);

  if (isLoading) {
    return (
      <Card className="border-border/60 shadow-none">
        <CardContent className="flex items-center justify-center py-8">
          <AgentDots size="sm" className="text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  if (isError || !score) return null;

  const overallScore = Math.round(score.engagementScore * 100);

  return (
    <Card className="border-border/60 shadow-none">
      <CardHeader className="pb-3">
        <CardTitle className="text-[13px] font-semibold flex items-center gap-2">
          <Brain className="h-3.5 w-3.5 text-violet-500" />
          AI Donor Score
          <Badge variant="outline" className="text-[10px] ml-auto font-normal">
            {overallScore}/100
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <ScoreBar
          label="Engagement"
          value={score.engagementScore}
          color={score.engagementScore > 0.6 ? 'text-emerald-600' : 'text-amber-600'}
          icon={Sparkles}
          tooltip="How actively engaged this donor is based on interaction history"
        />
        <ScoreBar
          label="Giving Capacity"
          value={score.givingCapacity}
          color={score.givingCapacity > 0.6 ? 'text-blue-600' : 'text-slate-600'}
          icon={TrendingUp}
          tooltip="Estimated capacity for increased giving based on patterns"
        />
        <ScoreBar
          label="Upgrade Likelihood"
          value={score.upgradeLikelihood}
          color={score.upgradeLikelihood > 0.5 ? 'text-emerald-600' : 'text-slate-600'}
          icon={TrendingUp}
          tooltip="Probability of increasing their donation amount"
        />
        <ScoreBar
          label="Churn Risk"
          value={score.churnRisk}
          color={
            score.churnRisk > 0.6
              ? 'text-red-600'
              : score.churnRisk > 0.3
                ? 'text-amber-600'
                : 'text-emerald-600'
          }
          icon={AlertTriangle}
          tooltip="Risk of this donor becoming inactive or stopping donations"
        />
        {score.churnRisk > 0.7 && (
          <div className="flex items-center gap-2 rounded-lg bg-red-50 dark:bg-red-950/20 px-3 py-2 text-[11px] text-red-700 dark:text-red-400">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            High churn risk — consider outreach
          </div>
        )}
      </CardContent>
    </Card>
  );
}
