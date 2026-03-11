'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Shield,
  FileSearch,
  UserX,
  Download,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  ArrowLeft,
  Plus,
  Database,
  ToggleLeft,
  ClipboardList,
} from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';

import { Button } from '@dl/ui/components/ui/button';
import { Input } from '@dl/ui/components/ui/input';
import { Label } from '@dl/ui/components/ui/label';
import { Badge } from '@dl/ui/components/ui/badge';
import { Switch } from '@dl/ui/components/ui/switch';
import { Separator } from '@dl/ui/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@dl/ui/components/ui/tabs';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@dl/ui/components/ui/card';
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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@dl/ui/components/ui/alert-dialog';

import { cn } from '@dl/ui/lib/utils';
import { AgentDots } from '@/components/ui/agent-loader';
import { containerVariants, itemVariants } from '@/lib/motion';
import {
  useDataRequestListQuery,
  useContactConsentsQuery,
  useRetentionPoliciesQuery,
  useComplianceMutations,
} from '@dl/api';
import type {
  DataRequest,
  DataRequestStatus,
  ConsentRecord,
  DataRetentionPolicy,
  RetentionEntityType,
  RetentionAction,
} from '@dl/api';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const STATUS_CONFIG: Record<
  DataRequestStatus,
  { label: string; variant: string; icon: React.ReactNode }
> = {
  pending: {
    label: 'Pending',
    variant: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
    icon: <Clock className="h-3 w-3" />,
  },
  processing: {
    label: 'Processing',
    variant: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
    icon: <Loader2 className="h-3 w-3 animate-spin" />,
  },
  completed: {
    label: 'Completed',
    variant: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
    icon: <CheckCircle2 className="h-3 w-3" />,
  },
  failed: {
    label: 'Failed',
    variant: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
    icon: <AlertTriangle className="h-3 w-3" />,
  },
};

const ENTITY_TYPE_LABELS: Record<RetentionEntityType, { label: string; description: string }> = {
  donations: {
    label: 'Donations',
    description: 'Transaction records, amounts, and payment metadata',
  },
  communications: {
    label: 'Communications',
    description: 'Email logs, message history, and delivery records',
  },
  activity_logs: {
    label: 'Activity Logs',
    description: 'User actions, audit trail entries, and system events',
  },
  form_submissions: {
    label: 'Form Submissions',
    description: 'Collected form data, survey responses, and uploads',
  },
};

const CONSENT_TYPES = ['marketing', 'analytics', 'communications', 'third_party_sharing'] as const;

const CONSENT_TYPE_LABELS: Record<string, string> = {
  marketing: 'Marketing',
  analytics: 'Analytics',
  communications: 'Communications',
  third_party_sharing: 'Third-Party Sharing',
};

// ---------------------------------------------------------------------------
// Status Badge
// ---------------------------------------------------------------------------

function StatusBadge({ status }: { status: DataRequestStatus }) {
  const config = STATUS_CONFIG[status];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium',
        config.variant
      )}
    >
      {config.icon}
      {config.label}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Overview Tab
// ---------------------------------------------------------------------------

function OverviewTab({
  dataRequests,
  retentionPolicies,
  isLoadingRequests,
  isLoadingPolicies,
}: {
  dataRequests: DataRequest[];
  retentionPolicies: DataRetentionPolicy[];
  isLoadingRequests: boolean;
  isLoadingPolicies: boolean;
}) {
  const exportCount = dataRequests.filter((r) => r.type === 'export').length;
  const erasureCount = dataRequests.filter((r) => r.type === 'erasure').length;
  const completedCount = dataRequests.filter((r) => r.status === 'completed').length;
  const pendingCount = dataRequests.filter(
    (r) => r.status === 'pending' || r.status === 'processing'
  ).length;
  const failedCount = dataRequests.filter((r) => r.status === 'failed').length;
  const activePolicies = retentionPolicies.filter((p) => p.enabled).length;

  const cards = [
    {
      title: 'Total Requests',
      value: dataRequests.length,
      description: `${exportCount} exports, ${erasureCount} erasures`,
      icon: <ClipboardList className="h-5 w-5 text-primary" />,
    },
    {
      title: 'Completed',
      value: completedCount,
      description: 'Successfully processed',
      icon: <CheckCircle2 className="h-5 w-5 text-green-600" />,
    },
    {
      title: 'In Progress',
      value: pendingCount,
      description: failedCount > 0 ? `${failedCount} failed` : 'No failures',
      icon: <Clock className="h-5 w-5 text-yellow-600" />,
    },
    {
      title: 'Retention Policies',
      value: `${activePolicies}/${retentionPolicies.length}`,
      description: 'Active policies',
      icon: <Database className="h-5 w-5 text-blue-600" />,
    },
  ];

  if (isLoadingRequests || isLoadingPolicies) {
    return (
      <div className="flex items-center justify-center py-16">
        <AgentDots size="lg" className="text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => (
          <motion.div key={card.title} variants={itemVariants}>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {card.title}
                </CardTitle>
                {card.icon}
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{card.value}</div>
                <p className="text-xs text-muted-foreground mt-1">{card.description}</p>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent Data Requests</CardTitle>
          <CardDescription>Last 5 GDPR data requests</CardDescription>
        </CardHeader>
        <CardContent>
          {dataRequests.length === 0 ? (
            <EmptyState
              icon={<FileSearch className="h-10 w-10 text-muted-foreground/50" />}
              title="No data requests yet"
              description="Data export and erasure requests from contacts will appear here."
            />
          ) : (
            <DataRequestTable requests={dataRequests.slice(0, 5)} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Data Requests Tab
// ---------------------------------------------------------------------------

function DataRequestsTab({ requests, isLoading }: { requests: DataRequest[]; isLoading: boolean }) {
  const [showNewRequest, setShowNewRequest] = useState(false);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <AgentDots size="lg" className="text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Data Requests</h3>
          <p className="text-sm text-muted-foreground">
            GDPR Article 17 (Erasure) and Article 20 (Data Portability) requests
          </p>
        </div>
        <Button onClick={() => setShowNewRequest(true)}>
          <Plus className="h-4 w-4 mr-2" />
          New Request
        </Button>
      </div>

      {showNewRequest && <NewDataRequestForm onClose={() => setShowNewRequest(false)} />}

      {requests.length === 0 ? (
        <Card>
          <CardContent className="py-12">
            <EmptyState
              icon={<FileSearch className="h-10 w-10 text-muted-foreground/50" />}
              title="No data requests"
              description="Create a data export or erasure request to get started."
            />
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <DataRequestTable requests={requests} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Data Request Table
// ---------------------------------------------------------------------------

function DataRequestTable({ requests }: { requests: DataRequest[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Type</TableHead>
          <TableHead>Contact</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Requested</TableHead>
          <TableHead>Processed</TableHead>
          <TableHead className="text-right">Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {requests.map((request) => (
          <TableRow key={request.id}>
            <TableCell>
              <div className="flex items-center gap-2">
                {request.type === 'export' ? (
                  <Download className="h-4 w-4 text-blue-500" />
                ) : (
                  <UserX className="h-4 w-4 text-red-500" />
                )}
                <span className="capitalize font-medium">{request.type}</span>
              </div>
            </TableCell>
            <TableCell>
              <span className="text-sm">
                {request.contactEmail || request.contactId.slice(0, 8)}
              </span>
            </TableCell>
            <TableCell>
              <StatusBadge status={request.status} />
            </TableCell>
            <TableCell className="text-sm text-muted-foreground">
              {new Date(request.createdAt).toLocaleDateString()}
            </TableCell>
            <TableCell className="text-sm text-muted-foreground">
              {request.processedAt ? new Date(request.processedAt).toLocaleDateString() : '\u2014'}
            </TableCell>
            <TableCell className="text-right">
              {request.type === 'export' &&
                request.status === 'completed' &&
                request.downloadUrl && (
                  <Button variant="ghost" size="sm" asChild>
                    <a href={request.downloadUrl} download>
                      <Download className="h-4 w-4" />
                    </a>
                  </Button>
                )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

// ---------------------------------------------------------------------------
// New Data Request Form
// ---------------------------------------------------------------------------

function NewDataRequestForm({ onClose }: { onClose: () => void }) {
  const [contactId, setContactId] = useState('');
  const [requestType, setRequestType] = useState<'export' | 'erasure'>('export');
  const [showErasureConfirm, setShowErasureConfirm] = useState(false);
  const { createExport, createErasure } = useComplianceMutations();

  const isPending = createExport.isPending || createErasure.isPending;

  function handleSubmit() {
    if (!contactId.trim()) {
      toast.error('Contact ID is required');
      return;
    }

    if (requestType === 'erasure') {
      setShowErasureConfirm(true);
      return;
    }

    createExport.mutate(contactId.trim(), {
      onSuccess: () => {
        toast.success('Data export request created');
        onClose();
      },
      onError: (err) => toast.error(err.message || 'Failed to create export request'),
    });
  }

  function handleErasureConfirm() {
    createErasure.mutate(contactId.trim(), {
      onSuccess: () => {
        toast.success('Data erasure request created');
        setShowErasureConfirm(false);
        onClose();
      },
      onError: (err) => {
        toast.error(err.message || 'Failed to create erasure request');
        setShowErasureConfirm(false);
      },
    });
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">New Data Request</CardTitle>
          <CardDescription>
            Initiate a GDPR data export or erasure request for a contact
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="contactId">Contact ID</Label>
              <Input
                id="contactId"
                placeholder="UUID of the contact"
                value={contactId}
                onChange={(e) => setContactId(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Request Type</Label>
              <Select
                value={requestType}
                onValueChange={(v) => setRequestType(v as 'export' | 'erasure')}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="export">
                    <span className="flex items-center gap-2">
                      <Download className="h-3.5 w-3.5" />
                      Data Export
                    </span>
                  </SelectItem>
                  <SelectItem value="erasure">
                    <span className="flex items-center gap-2">
                      <UserX className="h-3.5 w-3.5 text-red-500" />
                      Data Erasure
                    </span>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-end gap-2">
              <Button onClick={handleSubmit} disabled={isPending}>
                {isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Submit Request
              </Button>
              <Button variant="outline" onClick={onClose} disabled={isPending}>
                Cancel
              </Button>
            </div>
          </div>

          {requestType === 'erasure' && (
            <div className="mt-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 dark:border-red-900/50 dark:bg-red-950/20">
              <AlertTriangle className="h-4 w-4 text-red-600 mt-0.5 shrink-0" />
              <p className="text-sm text-red-700 dark:text-red-400">
                Data erasure is irreversible. All personal data for this contact will be permanently
                deleted or anonymized in compliance with GDPR Article 17.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      <AlertDialog open={showErasureConfirm} onOpenChange={setShowErasureConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-red-600">
              <AlertTriangle className="h-5 w-5" />
              Confirm Data Erasure
            </AlertDialogTitle>
            <AlertDialogDescription className="space-y-2">
              <p>
                You are about to permanently erase all personal data for this contact. This action:
              </p>
              <ul className="list-disc pl-5 space-y-1 text-sm">
                <li>Cannot be undone</li>
                <li>Will remove all personal identifiers</li>
                <li>Will anonymize associated transaction records</li>
                <li>Will delete all consent records</li>
                <li>Will be logged in the audit trail</li>
              </ul>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={createErasure.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleErasureConfirm}
              disabled={createErasure.isPending}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {createErasure.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Permanently Erase Data
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

// ---------------------------------------------------------------------------
// Consent Management Tab
// ---------------------------------------------------------------------------

function ConsentTab() {
  const [contactId, setContactId] = useState('');
  const [searchId, setSearchId] = useState('');
  const { data: consents, isLoading } = useContactConsentsQuery(searchId || undefined);
  const { updateConsent } = useComplianceMutations();

  function handleSearch() {
    if (!contactId.trim()) {
      toast.error('Enter a contact ID to look up consent records');
      return;
    }
    setSearchId(contactId.trim());
  }

  function handleToggleConsent(record: ConsentRecord) {
    updateConsent.mutate(
      {
        contactId: record.contactId,
        consentType: record.consentType,
        granted: !record.granted,
        source: 'dashboard',
      },
      {
        onSuccess: () => toast.success(`Consent ${record.granted ? 'revoked' : 'granted'}`),
        onError: (err) => toast.error(err.message || 'Failed to update consent'),
      }
    );
  }

  function handleGrantConsent(consentType: string) {
    if (!searchId) return;
    updateConsent.mutate(
      {
        contactId: searchId,
        consentType,
        granted: true,
        source: 'dashboard',
      },
      {
        onSuccess: () => toast.success('Consent granted'),
        onError: (err) => toast.error(err.message || 'Failed to grant consent'),
      }
    );
  }

  const existingTypes = new Set(consents?.map((c) => c.consentType) ?? []);

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-semibold">Consent Management</h3>
        <p className="text-sm text-muted-foreground">
          View and manage consent records per contact. GDPR Article 7 compliance.
        </p>
      </div>

      <Card>
        <CardContent className="pt-6">
          <div className="flex gap-2">
            <Input
              placeholder="Enter contact ID to look up consent records..."
              value={contactId}
              onChange={(e) => setContactId(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              className="max-w-md"
            />
            <Button onClick={handleSearch} disabled={isLoading}>
              {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Look Up'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {searchId && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Consent Records</CardTitle>
            <CardDescription>Contact: {searchId}</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex justify-center py-8">
                <AgentDots size="lg" className="text-muted-foreground" />
              </div>
            ) : !consents || consents.length === 0 ? (
              <div className="space-y-4">
                <EmptyState
                  icon={<ToggleLeft className="h-10 w-10 text-muted-foreground/50" />}
                  title="No consent records"
                  description="This contact has no consent records. Grant consent below."
                />
                <Separator />
                <div>
                  <p className="text-sm font-medium mb-3">Grant consent for this contact:</p>
                  <div className="flex flex-wrap gap-2">
                    {CONSENT_TYPES.map((type) => (
                      <Button
                        key={type}
                        variant="outline"
                        size="sm"
                        onClick={() => handleGrantConsent(type)}
                        disabled={updateConsent.isPending}
                      >
                        <Plus className="h-3 w-3 mr-1" />
                        {CONSENT_TYPE_LABELS[type] ?? type}
                      </Button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Category</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Granted</TableHead>
                      <TableHead>Revoked</TableHead>
                      <TableHead>Source</TableHead>
                      <TableHead className="text-right">Toggle</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {consents.map((record) => (
                      <TableRow key={record.id}>
                        <TableCell className="font-medium">
                          {CONSENT_TYPE_LABELS[record.consentType] ?? record.consentType}
                        </TableCell>
                        <TableCell>
                          <Badge variant={record.granted ? 'default' : 'secondary'}>
                            {record.granted ? 'Granted' : 'Revoked'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {record.grantedAt
                            ? new Date(record.grantedAt).toLocaleDateString()
                            : '\u2014'}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {record.revokedAt
                            ? new Date(record.revokedAt).toLocaleDateString()
                            : '\u2014'}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground capitalize">
                          {record.source}
                        </TableCell>
                        <TableCell className="text-right">
                          <Switch
                            checked={record.granted}
                            onCheckedChange={() => handleToggleConsent(record)}
                            disabled={updateConsent.isPending}
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>

                {CONSENT_TYPES.filter((t) => !existingTypes.has(t)).length > 0 && (
                  <>
                    <Separator />
                    <div>
                      <p className="text-sm font-medium mb-3">Add consent category:</p>
                      <div className="flex flex-wrap gap-2">
                        {CONSENT_TYPES.filter((t) => !existingTypes.has(t)).map((type) => (
                          <Button
                            key={type}
                            variant="outline"
                            size="sm"
                            onClick={() => handleGrantConsent(type)}
                            disabled={updateConsent.isPending}
                          >
                            <Plus className="h-3 w-3 mr-1" />
                            {CONSENT_TYPE_LABELS[type] ?? type}
                          </Button>
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Retention Policies Tab
// ---------------------------------------------------------------------------

function RetentionPoliciesTab() {
  const { data: policies, isLoading } = useRetentionPoliciesQuery();
  const { upsertRetentionPolicy } = useComplianceMutations();
  const [editingType, setEditingType] = useState<RetentionEntityType | null>(null);
  const [retentionDays, setRetentionDays] = useState(365);
  const [action, setAction] = useState<RetentionAction>('anonymize');
  const [enabled, setEnabled] = useState(true);

  const policyMap = new Map(policies?.map((p) => [p.entityType, p]) ?? []);

  function handleEdit(entityType: RetentionEntityType) {
    const existing = policyMap.get(entityType);
    setEditingType(entityType);
    setRetentionDays(existing?.retentionDays ?? 365);
    setAction(existing?.action ?? 'anonymize');
    setEnabled(existing?.enabled ?? true);
  }

  function handleSave() {
    if (!editingType) return;
    upsertRetentionPolicy.mutate(
      { entityType: editingType, retentionDays, action, enabled },
      {
        onSuccess: () => {
          toast.success('Retention policy updated');
          setEditingType(null);
        },
        onError: (err) => toast.error(err.message || 'Failed to update policy'),
      }
    );
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <AgentDots size="lg" className="text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-semibold">Data Retention Policies</h3>
        <p className="text-sm text-muted-foreground">
          Configure how long data is retained before automatic cleanup. GDPR Article 5(1)(e)
          compliance.
        </p>
      </div>

      <div className="grid gap-4">
        {(Object.keys(ENTITY_TYPE_LABELS) as RetentionEntityType[]).map((entityType) => {
          const config = ENTITY_TYPE_LABELS[entityType];
          const policy = policyMap.get(entityType);
          const isEditing = editingType === entityType;

          return (
            <motion.div key={entityType} variants={itemVariants}>
              <Card className={cn(isEditing && 'ring-2 ring-primary')}>
                <CardContent className="pt-6">
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <Database className="h-4 w-4 text-muted-foreground shrink-0" />
                        <h4 className="font-medium">{config.label}</h4>
                        {policy?.enabled && (
                          <Badge variant="default" className="text-xs">
                            Active
                          </Badge>
                        )}
                        {policy && !policy.enabled && (
                          <Badge variant="secondary" className="text-xs">
                            Disabled
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground">{config.description}</p>

                      {policy && !isEditing && (
                        <div className="flex items-center gap-4 mt-2 text-sm">
                          <span className="text-muted-foreground">
                            Retention: <strong>{policy.retentionDays} days</strong>
                          </span>
                          <span className="text-muted-foreground">
                            Action: <strong className="capitalize">{policy.action}</strong>
                          </span>
                        </div>
                      )}
                    </div>

                    {!isEditing && (
                      <Button variant="outline" size="sm" onClick={() => handleEdit(entityType)}>
                        {policy ? 'Edit' : 'Configure'}
                      </Button>
                    )}
                  </div>

                  {isEditing && (
                    <div className="mt-4 space-y-4 border-t pt-4">
                      <div className="grid gap-4 sm:grid-cols-3">
                        <div className="space-y-2">
                          <Label>Retention Period (days)</Label>
                          <Input
                            type="number"
                            min={30}
                            max={3650}
                            value={retentionDays}
                            onChange={(e) => setRetentionDays(Number(e.target.value))}
                          />
                          <p className="text-xs text-muted-foreground">
                            {retentionDays >= 365
                              ? `~${Math.round(retentionDays / 365)} year${Math.round(retentionDays / 365) !== 1 ? 's' : ''}`
                              : `${retentionDays} days`}
                          </p>
                        </div>
                        <div className="space-y-2">
                          <Label>Expiry Action</Label>
                          <Select
                            value={action}
                            onValueChange={(v) => setAction(v as RetentionAction)}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="anonymize">Anonymize</SelectItem>
                              <SelectItem value="delete">Delete</SelectItem>
                            </SelectContent>
                          </Select>
                          <p className="text-xs text-muted-foreground">
                            {action === 'anonymize'
                              ? 'Personal identifiers removed, aggregate data kept'
                              : 'Records permanently deleted'}
                          </p>
                        </div>
                        <div className="space-y-2">
                          <Label>Enabled</Label>
                          <div className="flex items-center gap-2 pt-1">
                            <Switch checked={enabled} onCheckedChange={setEnabled} />
                            <span className="text-sm text-muted-foreground">
                              {enabled ? 'Policy active' : 'Policy disabled'}
                            </span>
                          </div>
                        </div>
                      </div>

                      {action === 'delete' && (
                        <div className="flex items-start gap-2 rounded-lg border border-yellow-200 bg-yellow-50 p-3 dark:border-yellow-900/50 dark:bg-yellow-950/20">
                          <AlertTriangle className="h-4 w-4 text-yellow-600 mt-0.5 shrink-0" />
                          <p className="text-sm text-yellow-700 dark:text-yellow-400">
                            Deletion is permanent. Consider using &quot;Anonymize&quot; to retain
                            aggregate statistics while removing personal data.
                          </p>
                        </div>
                      )}

                      <div className="flex justify-end gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setEditingType(null)}
                          disabled={upsertRetentionPolicy.isPending}
                        >
                          Cancel
                        </Button>
                        <Button
                          size="sm"
                          onClick={handleSave}
                          disabled={upsertRetentionPolicy.isPending}
                        >
                          {upsertRetentionPolicy.isPending && (
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          )}
                          Save Policy
                        </Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Empty State
// ---------------------------------------------------------------------------

function EmptyState({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-8 text-center">
      {icon}
      <h4 className="mt-3 text-sm font-medium">{title}</h4>
      <p className="mt-1 text-sm text-muted-foreground max-w-sm">{description}</p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main Page
// ---------------------------------------------------------------------------

export default function ComplianceSettingsPage() {
  const { data: requests = [], isLoading: isLoadingRequests } = useDataRequestListQuery({
    limit: 50,
  });
  const { data: policies, isLoading: isLoadingPolicies } = useRetentionPoliciesQuery();
  const retentionPolicies = policies ?? [];

  return (
    <motion.div
      className="p-6 lg:p-8 space-y-6 max-w-5xl"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      <motion.div
        variants={itemVariants}
        className="flex items-start justify-between gap-4 flex-wrap"
      >
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Link
              href="/dashboard/settings"
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              <ArrowLeft className="h-5 w-5" />
            </Link>
            <Shield className="h-5 w-5 text-primary" />
            <h1 className="text-3xl font-bold tracking-tight">Compliance &amp; GDPR</h1>
          </div>
          <p className="text-muted-foreground mt-1">
            Manage data requests, consent records, and retention policies to ensure GDPR compliance.
          </p>
        </div>
      </motion.div>

      <motion.div variants={itemVariants}>
        <Tabs defaultValue="overview" className="space-y-4">
          <TabsList>
            <TabsTrigger value="overview" className="gap-1.5">
              <ClipboardList className="h-4 w-4" />
              <span className="hidden sm:inline">Overview</span>
            </TabsTrigger>
            <TabsTrigger value="requests" className="gap-1.5">
              <FileSearch className="h-4 w-4" />
              <span className="hidden sm:inline">Data Requests</span>
            </TabsTrigger>
            <TabsTrigger value="consent" className="gap-1.5">
              <ToggleLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Consent</span>
            </TabsTrigger>
            <TabsTrigger value="retention" className="gap-1.5">
              <Database className="h-4 w-4" />
              <span className="hidden sm:inline">Retention</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="overview">
            <OverviewTab
              dataRequests={requests}
              retentionPolicies={retentionPolicies}
              isLoadingRequests={isLoadingRequests}
              isLoadingPolicies={isLoadingPolicies}
            />
          </TabsContent>

          <TabsContent value="requests">
            <DataRequestsTab requests={requests} isLoading={isLoadingRequests} />
          </TabsContent>

          <TabsContent value="consent">
            <ConsentTab />
          </TabsContent>

          <TabsContent value="retention">
            <RetentionPoliciesTab />
          </TabsContent>
        </Tabs>
      </motion.div>
    </motion.div>
  );
}
