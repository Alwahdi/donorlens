'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ShieldAlert,
  Key,
  FileCheck2,
  Monitor,
  Ban,
  CheckCircle2,
  Clock,
  XCircle,
  RotateCcw,
} from 'lucide-react';
import { Button } from '@dl/ui/components/ui/button';
import { Badge } from '@dl/ui/components/ui/badge';
import { AgentDots } from '@/components/ui/agent-loader';
import { containerVariants, itemVariants } from '@/lib/motion';
import { formatRelativeDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import {
  useSecuritySessions,
  useAdminApiKeys,
  useRevokeApiKey,
  useComplianceRequests,
  useComplianceStats,
  useApproveComplianceRequest,
  useCompleteComplianceRequest,
  useRejectComplianceRequest,
} from '@/hooks/useAdminQuery';

type Tab = 'sessions' | 'api-keys' | 'compliance';

const TABS: { key: Tab; label: string; icon: typeof Monitor }[] = [
  { key: 'sessions', label: 'Sessions', icon: Monitor },
  { key: 'api-keys', label: 'API Keys', icon: Key },
  { key: 'compliance', label: 'Compliance', icon: FileCheck2 },
];

const STATUS_CONFIG: Record<string, { color: string; icon: typeof Clock }> = {
  pending: {
    color: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
    icon: Clock,
  },
  approved: {
    color: 'bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/20',
    icon: CheckCircle2,
  },
  processing: {
    color: 'bg-violet-500/10 text-violet-700 dark:text-violet-400 border-violet-500/20',
    icon: RotateCcw,
  },
  completed: {
    color: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
    icon: CheckCircle2,
  },
  rejected: {
    color: 'bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20',
    icon: XCircle,
  },
};

const TYPE_LABELS: Record<string, string> = {
  data_export: 'Data Export',
  data_deletion: 'Data Deletion',
  consent_withdrawal: 'Consent Withdrawal',
};

// ---------------------------------------------------------------------------
// Sessions Tab
// ---------------------------------------------------------------------------
function SessionsTab() {
  const { data: sessions, isLoading } = useSecuritySessions();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <AgentDots />
      </div>
    );
  }

  if (!sessions || sessions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
        <Monitor className="h-10 w-10 mb-3 opacity-40" />
        <p className="text-sm">No session data available.</p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-border overflow-hidden">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border bg-muted/50">
            <th className="text-left font-medium text-muted-foreground px-4 py-3">Email</th>
            <th className="text-left font-medium text-muted-foreground px-4 py-3">Last Login</th>
            <th className="text-left font-medium text-muted-foreground px-4 py-3">Created</th>
            <th className="text-center font-medium text-muted-foreground px-4 py-3">Status</th>
          </tr>
        </thead>
        <tbody>
          {sessions.map((s: any) => (
            <tr
              key={s.id}
              className="border-b border-border last:border-0 hover:bg-muted/30 transition-colors"
            >
              <td className="px-4 py-3 font-medium">{s.email}</td>
              <td className="px-4 py-3 text-muted-foreground text-[12px] tabular-nums">
                {s.last_login_at ? formatRelativeDate(s.last_login_at) : '--'}
              </td>
              <td className="px-4 py-3 text-muted-foreground text-[12px] tabular-nums">
                {formatRelativeDate(s.created_at)}
              </td>
              <td className="px-4 py-3 text-center">
                {s.disabled_at ? (
                  <Badge variant="destructive" className="text-[10px]">
                    Disabled
                  </Badge>
                ) : (
                  <Badge variant="default" className="text-[10px]">
                    Active
                  </Badge>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------------------
// API Keys Tab
// ---------------------------------------------------------------------------
function ApiKeysTab() {
  const { data: keys, isLoading } = useAdminApiKeys();
  const revokeMutation = useRevokeApiKey();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <AgentDots />
      </div>
    );
  }

  if (!keys || keys.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
        <Key className="h-10 w-10 mb-3 opacity-40" />
        <p className="text-sm">No API keys found.</p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-border overflow-hidden">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border bg-muted/50">
            <th className="text-left font-medium text-muted-foreground px-4 py-3">Organization</th>
            <th className="text-left font-medium text-muted-foreground px-4 py-3">Name</th>
            <th className="text-left font-medium text-muted-foreground px-4 py-3">Prefix</th>
            <th className="text-left font-medium text-muted-foreground px-4 py-3">Last Used</th>
            <th className="text-center font-medium text-muted-foreground px-4 py-3">Status</th>
            <th className="text-right font-medium text-muted-foreground px-4 py-3 w-28" />
          </tr>
        </thead>
        <tbody>
          {keys.map((k: any) => (
            <tr
              key={k.id}
              className="border-b border-border last:border-0 hover:bg-muted/30 transition-colors"
            >
              <td className="px-4 py-3 font-medium">{k.org_name}</td>
              <td className="px-4 py-3 text-muted-foreground">{k.name}</td>
              <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                {k.key_prefix}...
              </td>
              <td className="px-4 py-3 text-muted-foreground text-[12px] tabular-nums">
                {k.last_used_at ? formatRelativeDate(k.last_used_at) : 'Never'}
              </td>
              <td className="px-4 py-3 text-center">
                {k.revoked_at ? (
                  <Badge variant="destructive" className="text-[10px]">
                    Revoked
                  </Badge>
                ) : (
                  <Badge variant="default" className="text-[10px]">
                    Active
                  </Badge>
                )}
              </td>
              <td className="px-4 py-3 text-right">
                {!k.revoked_at && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs text-destructive hover:text-destructive"
                    disabled={revokeMutation.isPending}
                    onClick={() => revokeMutation.mutate(k.id)}
                  >
                    <Ban className="h-3 w-3 mr-1" />
                    Revoke
                  </Button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Compliance Tab
// ---------------------------------------------------------------------------
function ComplianceTab() {
  const { data: requests, isLoading } = useComplianceRequests();
  const { data: stats } = useComplianceStats();
  const approveMutation = useApproveComplianceRequest();
  const completeMutation = useCompleteComplianceRequest();
  const rejectMutation = useRejectComplianceRequest();

  const anyPending =
    approveMutation.isPending || completeMutation.isPending || rejectMutation.isPending;

  return (
    <div className="space-y-5">
      {/* Stats cards */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {(['pending', 'approved', 'processing', 'completed', 'rejected'] as const).map(
            (status) => {
              const cfg = STATUS_CONFIG[status];
              const Icon = cfg?.icon ?? Clock;
              return (
                <div
                  key={status}
                  className="rounded-lg border border-border bg-card p-4 flex items-center gap-3"
                >
                  <Icon className="h-5 w-5 text-muted-foreground shrink-0" />
                  <div>
                    <p className="text-lg font-semibold tabular-nums">{stats[status] ?? 0}</p>
                    <p className="text-[11px] text-muted-foreground capitalize">{status}</p>
                  </div>
                </div>
              );
            }
          )}
        </div>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <AgentDots />
        </div>
      ) : !requests || requests.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
          <FileCheck2 className="h-10 w-10 mb-3 opacity-40" />
          <p className="text-sm">No compliance requests.</p>
        </div>
      ) : (
        <div className="rounded-lg border border-border overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/50">
                <th className="text-left font-medium text-muted-foreground px-4 py-3">
                  Organization
                </th>
                <th className="text-left font-medium text-muted-foreground px-4 py-3">Requester</th>
                <th className="text-left font-medium text-muted-foreground px-4 py-3">Type</th>
                <th className="text-center font-medium text-muted-foreground px-4 py-3">Status</th>
                <th className="text-left font-medium text-muted-foreground px-4 py-3">Created</th>
                <th className="text-right font-medium text-muted-foreground px-4 py-3 w-52" />
              </tr>
            </thead>
            <tbody>
              {requests.map((r: any) => {
                const cfg = STATUS_CONFIG[r.status] ?? STATUS_CONFIG.pending;
                return (
                  <tr
                    key={r.id}
                    className="border-b border-border last:border-0 hover:bg-muted/30 transition-colors"
                  >
                    <td className="px-4 py-3 font-medium">{r.org_name}</td>
                    <td className="px-4 py-3 text-muted-foreground">
                      <div>{r.requester_name || '--'}</div>
                      <div className="text-[11px]">{r.requester_email}</div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="outline" className="text-[10px]">
                        {TYPE_LABELS[r.type] || r.type}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={cn(
                          'inline-flex items-center rounded-md border px-1.5 py-0.5 text-[11px] font-medium capitalize',
                          cfg.color
                        )}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground text-[12px] tabular-nums">
                      {formatRelativeDate(r.created_at)}
                    </td>
                    <td className="px-4 py-3 text-right space-x-1.5">
                      {r.status === 'pending' && (
                        <>
                          <Button
                            variant="default"
                            size="sm"
                            className="h-7 text-xs"
                            disabled={anyPending}
                            onClick={() => approveMutation.mutate(r.id)}
                          >
                            Approve
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 text-xs text-destructive hover:text-destructive"
                            disabled={anyPending}
                            onClick={() => rejectMutation.mutate(r.id)}
                          >
                            Reject
                          </Button>
                        </>
                      )}
                      {(r.status === 'approved' || r.status === 'processing') && (
                        <Button
                          variant="default"
                          size="sm"
                          className="h-7 text-xs"
                          disabled={anyPending}
                          onClick={() => completeMutation.mutate(r.id)}
                        >
                          <CheckCircle2 className="h-3 w-3 mr-1" />
                          Complete
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------
export default function SecurityPage() {
  const [tab, setTab] = useState<Tab>('sessions');

  return (
    <motion.div
      className="space-y-6"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      <motion.div variants={itemVariants}>
        <h1 className="text-2xl font-bold tracking-tight">Security & Compliance</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Monitor sessions, manage API keys, and handle GDPR compliance requests.
        </p>
      </motion.div>

      {/* Tab bar */}
      <motion.div variants={itemVariants} className="flex gap-1 border-b border-border">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              'flex items-center gap-2 px-4 py-2.5 text-sm font-medium transition-colors border-b-2 -mb-px',
              tab === t.key
                ? 'border-amber-500 text-amber-600 dark:text-amber-400'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            )}
          >
            <t.icon className="h-4 w-4" />
            {t.label}
          </button>
        ))}
      </motion.div>

      {/* Tab content */}
      <motion.div variants={itemVariants}>
        {tab === 'sessions' && <SessionsTab />}
        {tab === 'api-keys' && <ApiKeysTab />}
        {tab === 'compliance' && <ComplianceTab />}
      </motion.div>
    </motion.div>
  );
}
