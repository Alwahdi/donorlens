'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { ToggleLeft, ChevronDown, ChevronRight, Building2, Trash2, X } from 'lucide-react';
import { Button } from '@dl/ui/components/ui/button';
import { Badge } from '@dl/ui/components/ui/badge';
import { AgentDots } from '@/components/ui/agent-loader';
import { containerVariants, itemVariants } from '@/lib/motion';
import {
  useAdminFeatureFlags,
  useAdminFeatureFlagOrgs,
  useToggleFeatureFlag,
  useRemoveFeatureFlagOrg,
} from '@/hooks/useAdminQuery';

function FlagOrgOverrides({ flagKey }: { flagKey: string }) {
  const { data: orgs, isLoading } = useAdminFeatureFlagOrgs(flagKey);
  const removeMutation = useRemoveFeatureFlagOrg();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-4">
        <AgentDots />
      </div>
    );
  }

  if (!orgs || orgs.length === 0) {
    return <p className="px-4 py-3 text-sm text-muted-foreground">No organization overrides.</p>;
  }

  return (
    <div className="divide-y divide-border">
      {orgs.map((org: any) => (
        <div
          key={org.organization_id}
          className="flex items-center justify-between px-4 py-2.5 text-sm"
        >
          <div className="flex items-center gap-2">
            <Building2 className="h-3.5 w-3.5 text-muted-foreground" />
            <span>{org.org_name}</span>
            <Badge
              variant={org.enabled ? 'default' : 'secondary'}
              className="text-[10px] px-1.5 py-0"
            >
              {org.enabled ? 'Enabled' : 'Disabled'}
            </Badge>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
            onClick={() => removeMutation.mutate({ key: flagKey, orgId: org.organization_id })}
            disabled={removeMutation.isPending}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      ))}
    </div>
  );
}

export default function FeatureFlagsPage() {
  const { data: flags, isLoading } = useAdminFeatureFlags();
  const toggleMutation = useToggleFeatureFlag();
  const [expandedFlag, setExpandedFlag] = useState<string | null>(null);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Feature Flags</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Manage global feature flags and per-organization overrides.
        </p>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <AgentDots />
        </div>
      ) : !flags || flags.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
          <ToggleLeft className="h-10 w-10 mb-3 opacity-40" />
          <p className="text-sm">No feature flags configured.</p>
        </div>
      ) : (
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="rounded-lg border border-border overflow-hidden"
        >
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/50">
                <th className="text-left font-medium text-muted-foreground px-4 py-3 w-8" />
                <th className="text-left font-medium text-muted-foreground px-4 py-3">Flag</th>
                <th className="text-left font-medium text-muted-foreground px-4 py-3">Key</th>
                <th className="text-left font-medium text-muted-foreground px-4 py-3">
                  Description
                </th>
                <th className="text-center font-medium text-muted-foreground px-4 py-3">
                  Overrides
                </th>
                <th className="text-center font-medium text-muted-foreground px-4 py-3">Status</th>
                <th className="text-right font-medium text-muted-foreground px-4 py-3 w-28" />
              </tr>
            </thead>
            <tbody>
              {flags.map((flag: any) => {
                const isExpanded = expandedFlag === flag.key;
                return (
                  <motion.tr
                    key={flag.key}
                    variants={itemVariants}
                    className="border-b border-border last:border-0 group"
                  >
                    <td colSpan={7} className="p-0">
                      <div>
                        <div
                          className="flex items-center hover:bg-muted/30 transition-colors cursor-pointer"
                          onClick={() => setExpandedFlag(isExpanded ? null : flag.key)}
                        >
                          <div className="px-4 py-3 w-8">
                            {isExpanded ? (
                              <ChevronDown className="h-4 w-4 text-muted-foreground" />
                            ) : (
                              <ChevronRight className="h-4 w-4 text-muted-foreground" />
                            )}
                          </div>
                          <div className="px-4 py-3 font-medium flex-1">{flag.name}</div>
                          <div className="px-4 py-3 text-muted-foreground font-mono text-xs flex-1">
                            {flag.key}
                          </div>
                          <div className="px-4 py-3 text-muted-foreground flex-1 truncate">
                            {flag.description || '--'}
                          </div>
                          <div className="px-4 py-3 text-center w-24">
                            {Number(flag.override_count) > 0 ? (
                              <Badge variant="outline" className="text-[10px]">
                                {flag.override_count}
                              </Badge>
                            ) : (
                              <span className="text-muted-foreground">--</span>
                            )}
                          </div>
                          <div className="px-4 py-3 text-center w-24">
                            <Badge
                              variant={flag.enabled_globally ? 'default' : 'secondary'}
                              className="text-[10px]"
                            >
                              {flag.enabled_globally ? 'Enabled' : 'Disabled'}
                            </Badge>
                          </div>
                          <div className="px-4 py-3 text-right w-28">
                            <Button
                              variant={flag.enabled_globally ? 'outline' : 'default'}
                              size="sm"
                              className="h-7 text-xs"
                              disabled={toggleMutation.isPending}
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleMutation.mutate({
                                  key: flag.key,
                                  enabled: !flag.enabled_globally,
                                });
                              }}
                            >
                              {flag.enabled_globally ? 'Disable' : 'Enable'}
                            </Button>
                          </div>
                        </div>
                        {isExpanded && (
                          <div className="border-t border-border bg-muted/20">
                            <div className="px-4 py-2 text-xs font-medium text-muted-foreground uppercase tracking-wider">
                              Organization Overrides
                            </div>
                            <FlagOrgOverrides flagKey={flag.key} />
                          </div>
                        )}
                      </div>
                    </td>
                  </motion.tr>
                );
              })}
            </tbody>
          </table>
        </motion.div>
      )}
    </div>
  );
}
