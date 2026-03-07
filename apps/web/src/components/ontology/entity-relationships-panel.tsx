'use client';

import {
  DollarSign,
  Heart,
  Calendar,
  Link,
  UserCheck,
  Users,
  Shield,
  ArrowRight,
  Network,
  Activity,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@dl/ui/components/ui/card';
import { cn } from '@dl/ui/lib/utils';
import {
  useEntityRelationshipsQuery,
  useEntitySignalsQuery,
  type EntityRelationship,
  type EntitySignal,
  type RelationshipType,
  type SignalName,
} from '@dl/api';

const REL_CONFIG: Record<RelationshipType, { icon: typeof DollarSign; label: string }> = {
  GAVE: { icon: DollarSign, label: 'Donated' },
  SUPPORTS: { icon: Heart, label: 'Supports' },
  ATTENDED: { icon: Calendar, label: 'Attended' },
  LINKED_TO: { icon: Link, label: 'Linked' },
  ASSIGNED_TO: { icon: UserCheck, label: 'Assigned' },
  MEMBER_OF: { icon: Users, label: 'Member' },
  MANAGED_BY: { icon: Shield, label: 'Managed by' },
  REFERRED_BY: { icon: ArrowRight, label: 'Referred by' },
};

const SIGNAL_CONFIG: Record<SignalName, { label: string; color: string }> = {
  giving_score: { label: 'Giving', color: 'bg-emerald-500' },
  churn_risk: { label: 'Churn Risk', color: 'bg-red-500' },
  engagement_score: { label: 'Engagement', color: 'bg-blue-500' },
  campaign_velocity: { label: 'Velocity', color: 'bg-amber-500' },
  upgrade_potential: { label: 'Upgrade', color: 'bg-violet-500' },
};

interface EntityRelationshipsPanelProps {
  entityType: string;
  entityId: string;
  className?: string;
}

export function EntityRelationshipsPanel({
  entityType,
  entityId,
  className,
}: EntityRelationshipsPanelProps) {
  const { data: relationships = [], isLoading: relLoading } = useEntityRelationshipsQuery(
    entityType,
    entityId,
    { limit: 10, activeOnly: true }
  );
  const { data: signals = [], isLoading: sigLoading } = useEntitySignalsQuery(entityType, entityId);

  const isLoading = relLoading || sigLoading;
  const isEmpty = relationships.length === 0 && signals.length === 0;

  if (isLoading) {
    return (
      <Card className={cn('border-border/70 shadow-none', className)}>
        <CardHeader className="pb-2">
          <CardTitle className="text-[13px] font-semibold flex items-center gap-1.5">
            <Network className="h-3.5 w-3.5" />
            Connections
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0 space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex items-center gap-2 animate-pulse">
              <div className="h-5 w-5 rounded-full bg-muted" />
              <div className="h-3 w-24 bg-muted rounded" />
            </div>
          ))}
        </CardContent>
      </Card>
    );
  }

  if (isEmpty) {
    return (
      <Card className={cn('border-border/70 shadow-none', className)}>
        <CardHeader className="pb-2">
          <CardTitle className="text-[13px] font-semibold flex items-center gap-1.5">
            <Network className="h-3.5 w-3.5" />
            Connections
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <p className="text-[11px] text-muted-foreground">No connections found yet.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={cn('border-border/70 shadow-none', className)}>
      <CardHeader className="pb-2">
        <CardTitle className="text-[13px] font-semibold flex items-center gap-1.5">
          <Network className="h-3.5 w-3.5" />
          Connections
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0 space-y-0">
        {relationships.map((rel) => {
          const cfg = REL_CONFIG[rel.relationshipType] ?? REL_CONFIG.LINKED_TO;
          const Icon = cfg.icon;
          return (
            <div
              key={rel.id}
              className="flex items-center justify-between py-1.5 border-b border-border/40 last:border-0"
            >
              <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <Icon className="h-3 w-3" />
                {cfg.label}
              </span>
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-foreground capitalize">
                  {rel.targetType}
                </span>
                <div className="w-12 h-1.5 rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full rounded-full bg-primary/60"
                    style={{ width: `${Math.min(100, rel.strength * 100)}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })}

        {signals.length > 0 && (
          <>
            <div className="pt-2 pb-1">
              <span className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                <Activity className="h-3 w-3" />
                Signals
              </span>
            </div>
            {signals.map((signal) => {
              const cfg = SIGNAL_CONFIG[signal.signalName] ?? {
                label: signal.signalName,
                color: 'bg-slate-500',
              };
              return (
                <div
                  key={signal.id}
                  className="flex items-center justify-between py-1.5 border-b border-border/40 last:border-0"
                >
                  <span className="text-[11px] text-muted-foreground">{cfg.label}</span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-mono text-foreground">
                      {Math.round(signal.signalValue)}
                    </span>
                    <div className="w-12 h-1.5 rounded-full bg-muted overflow-hidden">
                      <div
                        className={cn('h-full rounded-full', cfg.color)}
                        style={{ width: `${Math.min(100, signal.signalValue)}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </>
        )}
      </CardContent>
    </Card>
  );
}
