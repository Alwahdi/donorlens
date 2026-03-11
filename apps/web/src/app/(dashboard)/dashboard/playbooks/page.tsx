'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@dl/api';
import { Button } from '@dl/ui/components/ui/button';
import { Play, CheckCircle, Clock, XCircle, ChevronRight, Users, RefreshCw } from 'lucide-react';

interface Playbook {
  id: string;
  name: string;
  description: string;
  category: string;
  isTemplate: boolean;
  approvalRequired: boolean;
  runCount: number;
  successCount: number;
  steps: Array<{ type: string; config: Record<string, unknown> }>;
}

interface PlaybookRun {
  id: string;
  playbookId: string;
  status: string;
  contactIds: string[];
  currentStep: number;
  stepResults: unknown[];
  createdAt: string;
}

const CATEGORY_COLORS: Record<string, string> = {
  retention: 'bg-orange-100 text-orange-700',
  acquisition: 'bg-green-100 text-green-700',
  engagement: 'bg-blue-100 text-blue-700',
  campaign: 'bg-purple-100 text-purple-700',
  event: 'bg-pink-100 text-pink-700',
};

const STATUS_ICONS: Record<string, React.ReactNode> = {
  pending_approval: <Clock className="h-4 w-4 text-yellow-500" />,
  approved: <CheckCircle className="h-4 w-4 text-blue-500" />,
  running: <RefreshCw className="h-4 w-4 text-blue-500 animate-spin" />,
  completed: <CheckCircle className="h-4 w-4 text-green-500" />,
  failed: <XCircle className="h-4 w-4 text-red-500" />,
  rejected: <XCircle className="h-4 w-4 text-gray-500" />,
};

export default function PlaybooksPage() {
  const queryClient = useQueryClient();
  const [selectedPlaybook, setSelectedPlaybook] = useState<Playbook | null>(null);

  const { data: playbooksRes } = useQuery({
    queryKey: ['playbooks'],
    queryFn: () => apiClient.get('/api/ai/playbooks?includeTemplates=true').then((r) => r.data),
  });

  const { data: pendingRes } = useQuery({
    queryKey: ['playbook-runs-pending'],
    queryFn: () => apiClient.get('/api/ai/playbooks/runs/pending').then((r) => r.data),
    refetchInterval: 15000,
  });

  const startRun = useMutation({
    mutationFn: (playbookId: string) =>
      apiClient.post(`/api/ai/playbooks/${playbookId}/run`, { contactIds: [] }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['playbook-runs-pending'] });
      queryClient.invalidateQueries({ queryKey: ['playbooks'] });
    },
  });

  const approveRun = useMutation({
    mutationFn: (runId: string) => apiClient.patch(`/api/ai/playbooks/runs/${runId}/approve`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['playbook-runs-pending'] }),
  });

  const rejectRun = useMutation({
    mutationFn: (runId: string) => apiClient.patch(`/api/ai/playbooks/runs/${runId}/reject`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['playbook-runs-pending'] }),
  });

  const playbooks: Playbook[] = playbooksRes?.data ?? [];
  const pendingRuns: PlaybookRun[] = pendingRes?.data ?? [];

  return (
    <div className="flex flex-col gap-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Playbooks</h1>
          <p className="text-muted-foreground text-sm">
            Automated multi-step workflows for donor engagement
          </p>
        </div>
      </div>

      {pendingRuns.length > 0 && (
        <div className="rounded-lg border border-yellow-200 bg-yellow-50 p-4">
          <h2 className="mb-3 text-sm font-semibold text-yellow-800">
            Pending Approval ({pendingRuns.length})
          </h2>
          <div className="flex flex-col gap-2">
            {pendingRuns.map((run) => {
              const pb = playbooks.find((p) => p.id === run.playbookId);
              return (
                <div
                  key={run.id}
                  className="flex items-center justify-between rounded-md bg-white p-3 shadow-sm"
                >
                  <div className="flex items-center gap-2">
                    {STATUS_ICONS[run.status]}
                    <span className="text-sm font-medium">{pb?.name ?? 'Unknown'}</span>
                    <span className="text-muted-foreground text-xs">
                      {run.contactIds.length > 0 && (
                        <>
                          <Users className="mr-1 inline h-3 w-3" />
                          {run.contactIds.length} contacts
                        </>
                      )}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => rejectRun.mutate(run.id)}
                      disabled={rejectRun.isPending}
                    >
                      Reject
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => approveRun.mutate(run.id)}
                      disabled={approveRun.isPending}
                    >
                      Approve
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {playbooks.map((pb) => (
          <div
            key={pb.id}
            className="group cursor-pointer rounded-lg border p-4 transition-shadow hover:shadow-md"
            onClick={() => setSelectedPlaybook(pb)}
          >
            <div className="mb-2 flex items-center justify-between">
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-medium ${CATEGORY_COLORS[pb.category] ?? 'bg-gray-100 text-gray-700'}`}
              >
                {pb.category}
              </span>
              {pb.isTemplate && <span className="text-muted-foreground text-xs">Template</span>}
            </div>
            <h3 className="mb-1 font-semibold">{pb.name}</h3>
            <p className="text-muted-foreground mb-3 text-sm line-clamp-2">{pb.description}</p>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground text-xs">
                {pb.steps.length} steps · {pb.runCount} runs
              </span>
              <Button
                size="sm"
                variant="ghost"
                className="opacity-0 group-hover:opacity-100"
                onClick={(e) => {
                  e.stopPropagation();
                  startRun.mutate(pb.id);
                }}
              >
                <Play className="mr-1 h-3 w-3" /> Run
              </Button>
            </div>
          </div>
        ))}
      </div>

      {selectedPlaybook && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="relative w-full max-w-lg rounded-lg bg-white p-6 shadow-xl">
            <button
              className="absolute right-4 top-4 text-gray-400 hover:text-gray-600"
              onClick={() => setSelectedPlaybook(null)}
            >
              ×
            </button>
            <h2 className="mb-1 text-lg font-semibold">{selectedPlaybook.name}</h2>
            <p className="text-muted-foreground mb-4 text-sm">{selectedPlaybook.description}</p>
            <div className="mb-4">
              <h3 className="mb-2 text-sm font-medium">Steps</h3>
              <div className="flex flex-col gap-2">
                {selectedPlaybook.steps.map((step, i) => (
                  <div key={i} className="flex items-center gap-2 rounded border p-2 text-sm">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gray-100 text-xs font-medium">
                      {i + 1}
                    </span>
                    <span className="capitalize">{step.type}</span>
                    <ChevronRight className="text-muted-foreground h-3 w-3" />
                    <span className="text-muted-foreground text-xs">
                      {JSON.stringify(step.config).slice(0, 60)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setSelectedPlaybook(null)}>
                Close
              </Button>
              <Button
                onClick={() => {
                  startRun.mutate(selectedPlaybook.id);
                  setSelectedPlaybook(null);
                }}
              >
                <Play className="mr-1 h-4 w-4" /> Start Run
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
