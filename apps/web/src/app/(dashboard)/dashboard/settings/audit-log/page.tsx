'use client';

import { useState, useMemo } from 'react';
import {
  FileText,
  Search,
  Filter,
  Download,
  ChevronLeft,
  ChevronRight,
  Plus,
  Pencil,
  Trash2,
  Eye,
  BarChart3,
  Users,
  Clock,
} from 'lucide-react';
import { Button } from '@dl/ui/components/ui/button';
import { Input } from '@dl/ui/components/ui/input';
import { Badge } from '@dl/ui/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@dl/ui/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@dl/ui/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@dl/ui/components/ui/select';
import { useAuditLogListQuery, useActivitySummaryQuery, auditApi } from '@dl/api';
import type { AuditAction, AuditLogFilters } from '@dl/api';

const ACTION_CONFIG: Record<
  AuditAction,
  { label: string; icon: typeof Plus; variant: 'default' | 'secondary' | 'destructive' | 'outline' }
> = {
  create: { label: 'Create', icon: Plus, variant: 'default' },
  update: { label: 'Update', icon: Pencil, variant: 'secondary' },
  delete: { label: 'Delete', icon: Trash2, variant: 'destructive' },
  read: { label: 'Read', icon: Eye, variant: 'outline' },
};

const RESOURCE_TYPES = [
  'contact',
  'donation',
  'campaign',
  'event',
  'workflow',
  'task',
  'segment',
  'form',
  'report',
  'organization',
  'member',
  'webhook',
  'api-key',
];

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatRelative(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatDate(dateStr);
}

export default function AuditLogPage() {
  const [page, setPage] = useState(1);
  const [action, setAction] = useState<string>('all');
  const [resourceType, setResourceType] = useState<string>('all');
  const [searchUserId, setSearchUserId] = useState('');

  const filters: AuditLogFilters = useMemo(
    () => ({
      page,
      limit: 25,
      ...(action !== 'all' ? { action: action as AuditAction } : {}),
      ...(resourceType !== 'all' ? { resourceType } : {}),
      ...(searchUserId.trim() ? { userId: searchUserId.trim() } : {}),
    }),
    [page, action, resourceType, searchUserId]
  );

  const { data: logResult, isLoading } = useAuditLogListQuery(filters);
  const { data: summary } = useActivitySummaryQuery();

  const logs = logResult?.data ?? [];
  const meta = logResult?.meta ?? {};
  const totalPages = meta.totalPages ?? 1;

  const handleExport = () => {
    const url = auditApi.getExportUrl(filters);
    window.open(url, '_blank');
  };

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Audit Log</h1>
          <p className="text-muted-foreground mt-1">
            Track all actions performed within your organization.
          </p>
        </div>
        <Button variant="outline" onClick={handleExport}>
          <Download className="h-4 w-4 mr-2" />
          Export CSV
        </Button>
      </div>

      {/* Summary Cards */}
      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <BarChart3 className="h-4 w-4" />
                Total Actions
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{summary.totalActions.toLocaleString()}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <Plus className="h-4 w-4" />
                Creates
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">
                {(summary.actionBreakdown.create ?? 0).toLocaleString()}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <Pencil className="h-4 w-4" />
                Updates
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">
                {(summary.actionBreakdown.update ?? 0).toLocaleString()}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <Trash2 className="h-4 w-4" />
                Deletes
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">
                {(summary.actionBreakdown.delete ?? 0).toLocaleString()}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-medium text-muted-foreground">Filters:</span>
        </div>
        <Select
          value={action}
          onValueChange={(v) => {
            setAction(v);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-[140px]">
            <SelectValue placeholder="Action" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Actions</SelectItem>
            <SelectItem value="create">Create</SelectItem>
            <SelectItem value="update">Update</SelectItem>
            <SelectItem value="delete">Delete</SelectItem>
            <SelectItem value="read">Read</SelectItem>
          </SelectContent>
        </Select>
        <Select
          value={resourceType}
          onValueChange={(v) => {
            setResourceType(v);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="Resource" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Resources</SelectItem>
            {RESOURCE_TYPES.map((rt) => (
              <SelectItem key={rt} value={rt}>
                {rt.charAt(0).toUpperCase() + rt.slice(1).replace('-', ' ')}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Filter by user ID..."
            value={searchUserId}
            onChange={(e) => {
              setSearchUserId(e.target.value);
              setPage(1);
            }}
            className="pl-9 w-[220px]"
          />
        </div>
      </div>

      {/* Log Table */}
      {isLoading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      ) : logs.length === 0 ? (
        <div className="rounded-lg border border-dashed p-12 text-center">
          <FileText className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
          <h3 className="text-lg font-medium">No audit logs found</h3>
          <p className="text-sm text-muted-foreground mt-1">
            {action !== 'all' || resourceType !== 'all' || searchUserId
              ? 'Try adjusting your filters.'
              : 'Activity will appear here as your team takes actions.'}
          </p>
        </div>
      ) : (
        <>
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[100px]">Action</TableHead>
                  <TableHead>Resource</TableHead>
                  <TableHead>Details</TableHead>
                  <TableHead>IP Address</TableHead>
                  <TableHead className="text-right">When</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.map((log) => {
                  const config = ACTION_CONFIG[log.action];
                  const Icon = config.icon;
                  return (
                    <TableRow key={log.id}>
                      <TableCell>
                        <Badge variant={config.variant} className="gap-1">
                          <Icon className="h-3 w-3" />
                          {config.label}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div>
                          <span className="font-medium text-sm capitalize">
                            {log.resourceType.replace(/-/g, ' ')}
                          </span>
                          {log.resourceId && (
                            <span className="text-xs text-muted-foreground ml-1.5 font-mono">
                              {log.resourceId.slice(0, 8)}...
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="max-w-[300px]">
                        {log.changes ? (
                          <ChangeSummary changes={log.changes} />
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {log.ipAddress ?? '—'}
                      </TableCell>
                      <TableCell className="text-right text-sm text-muted-foreground">
                        <span title={formatDate(log.createdAt)}>
                          {formatRelative(log.createdAt)}
                        </span>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                Page {page} of {totalPages}
                {meta.total != null && ` (${meta.total.toLocaleString()} total)`}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function ChangeSummary({
  changes,
}: {
  changes: { before?: Record<string, any>; after?: Record<string, any> };
}) {
  const changedFields = useMemo(() => {
    if (!changes.after) return [];
    return Object.keys(changes.after).slice(0, 3);
  }, [changes]);

  if (changedFields.length === 0) return <span className="text-xs text-muted-foreground">—</span>;

  return (
    <div className="flex flex-wrap gap-1">
      {changedFields.map((field) => (
        <Badge key={field} variant="outline" className="text-xs font-normal">
          {field.replace(/_/g, ' ')}
        </Badge>
      ))}
      {changes.after && Object.keys(changes.after).length > 3 && (
        <Badge variant="outline" className="text-xs font-normal">
          +{Object.keys(changes.after).length - 3} more
        </Badge>
      )}
    </div>
  );
}
