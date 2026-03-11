'use client';

import { useState } from 'react';
import {
  Key,
  Plus,
  Copy,
  Check,
  RotateCw,
  Trash2,
  AlertTriangle,
  ShieldCheck,
  Clock,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@dl/ui/components/ui/button';
import { Input } from '@dl/ui/components/ui/input';
import { Label } from '@dl/ui/components/ui/label';
import { Badge } from '@dl/ui/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@dl/ui/components/ui/dialog';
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@dl/ui/components/ui/table';
import { cn } from '@dl/ui/lib/utils';
import { useApiKeyListQuery, useApiKeyMutations, API_KEY_SCOPES } from '@dl/api';
import type { ApiKey, ApiKeyScope } from '@dl/api';

const SCOPE_GROUPS: { label: string; scopes: { value: ApiKeyScope; label: string }[] }[] = [
  {
    label: 'Contacts',
    scopes: [
      { value: 'contacts:read', label: 'Read' },
      { value: 'contacts:write', label: 'Write' },
    ],
  },
  {
    label: 'Donations',
    scopes: [
      { value: 'donations:read', label: 'Read' },
      { value: 'donations:write', label: 'Write' },
    ],
  },
  {
    label: 'Campaigns',
    scopes: [
      { value: 'campaigns:read', label: 'Read' },
      { value: 'campaigns:write', label: 'Write' },
    ],
  },
  {
    label: 'Events',
    scopes: [
      { value: 'events:read', label: 'Read' },
      { value: 'events:write', label: 'Write' },
    ],
  },
  {
    label: 'Reports',
    scopes: [{ value: 'reports:read', label: 'Read' }],
  },
];

function getKeyStatus(key: ApiKey): {
  label: string;
  variant: 'default' | 'destructive' | 'secondary';
} {
  if (key.revokedAt) return { label: 'Revoked', variant: 'destructive' };
  if (key.expiresAt && new Date(key.expiresAt) < new Date())
    return { label: 'Expired', variant: 'secondary' };
  return { label: 'Active', variant: 'default' };
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return '--';
  return new Date(dateStr).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatRelative(dateStr: string | null): string {
  if (!dateStr) return 'Never';
  const diff = Date.now() - new Date(dateStr).getTime();
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(dateStr);
}

export default function ApiKeysPage() {
  const { data: keys = [], isLoading } = useApiKeyListQuery();
  const { create, revoke, rotate } = useApiKeyMutations();

  const [showCreate, setShowCreate] = useState(false);
  const [showReveal, setShowReveal] = useState(false);
  const [revealedKey, setRevealedKey] = useState('');
  const [copied, setCopied] = useState(false);

  const [revokeTarget, setRevokeTarget] = useState<ApiKey | null>(null);
  const [rotateTarget, setRotateTarget] = useState<ApiKey | null>(null);

  // Create form state
  const [name, setName] = useState('');
  const [selectedScopes, setSelectedScopes] = useState<Set<ApiKeyScope>>(new Set());
  const [expiresAt, setExpiresAt] = useState('');

  const resetForm = () => {
    setName('');
    setSelectedScopes(new Set());
    setExpiresAt('');
  };

  const handleCreate = async () => {
    if (!name.trim() || selectedScopes.size === 0) return;
    try {
      const result = await create.mutateAsync({
        name: name.trim(),
        scopes: Array.from(selectedScopes),
        expiresAt: expiresAt ? `${expiresAt}T23:59:59.999Z` : null,
      });
      setShowCreate(false);
      resetForm();
      setRevealedKey(result.plainTextKey);
      setShowReveal(true);
      toast.success('API key created');
    } catch (err: any) {
      toast.error(err.message || 'Failed to create API key');
    }
  };

  const handleRevoke = async () => {
    if (!revokeTarget) return;
    try {
      await revoke.mutateAsync(revokeTarget.id);
      setRevokeTarget(null);
      toast.success('API key revoked');
    } catch (err: any) {
      toast.error(err.message || 'Failed to revoke API key');
    }
  };

  const handleRotate = async () => {
    if (!rotateTarget) return;
    try {
      const result = await rotate.mutateAsync(rotateTarget.id);
      setRotateTarget(null);
      setRevealedKey(result.plainTextKey);
      setShowReveal(true);
      toast.success('API key rotated');
    } catch (err: any) {
      toast.error(err.message || 'Failed to rotate API key');
    }
  };

  const copyToClipboard = async () => {
    await navigator.clipboard.writeText(revealedKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast.success('Copied to clipboard');
  };

  const toggleScope = (scope: ApiKeyScope) => {
    setSelectedScopes((prev) => {
      const next = new Set(prev);
      if (next.has(scope)) next.delete(scope);
      else next.add(scope);
      return next;
    });
  };

  const activeKeys = keys.filter((k) => !k.revokedAt);
  const revokedKeys = keys.filter((k) => k.revokedAt);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">API Keys</h1>
          <p className="text-muted-foreground mt-1">
            Manage API keys for programmatic access to the DonorLens API.
          </p>
        </div>
        <Button onClick={() => setShowCreate(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Create API Key
        </Button>
      </div>

      {/* Empty State */}
      {keys.length === 0 && (
        <div className="rounded-lg border border-dashed p-12 text-center">
          <Key className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
          <h3 className="text-lg font-medium">No API keys yet</h3>
          <p className="text-sm text-muted-foreground mt-1 mb-4">
            Create an API key to access the DonorLens API programmatically.
          </p>
          <Button onClick={() => setShowCreate(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Create your first API key
          </Button>
        </div>
      )}

      {/* Active Keys */}
      {activeKeys.length > 0 && (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Key</TableHead>
                <TableHead>Scopes</TableHead>
                <TableHead>Created</TableHead>
                <TableHead>Last Used</TableHead>
                <TableHead>Expires</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {activeKeys.map((key) => {
                const status = getKeyStatus(key);
                return (
                  <TableRow key={key.id}>
                    <TableCell className="font-medium">{key.name}</TableCell>
                    <TableCell>
                      <code className="text-xs bg-muted px-2 py-1 rounded font-mono">
                        {key.keyPrefix}...
                      </code>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {key.scopes.slice(0, 3).map((s) => (
                          <Badge key={s} variant="outline" className="text-xs">
                            {s}
                          </Badge>
                        ))}
                        {key.scopes.length > 3 && (
                          <Badge variant="outline" className="text-xs">
                            +{key.scopes.length - 3}
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDate(key.createdAt)}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatRelative(key.lastUsedAt)}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {key.expiresAt ? formatDate(key.expiresAt) : 'Never'}
                    </TableCell>
                    <TableCell>
                      <Badge variant={status.variant}>{status.label}</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setRotateTarget(key)}
                          title="Rotate key"
                        >
                          <RotateCw className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setRevokeTarget(key)}
                          title="Revoke key"
                          className="text-destructive hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Revoked Keys */}
      {revokedKeys.length > 0 && (
        <div>
          <h2 className="text-sm font-medium text-muted-foreground mb-3">Revoked Keys</h2>
          <div className="rounded-lg border opacity-60">
            <Table>
              <TableBody>
                {revokedKeys.map((key) => (
                  <TableRow key={key.id}>
                    <TableCell className="font-medium">{key.name}</TableCell>
                    <TableCell>
                      <code className="text-xs bg-muted px-2 py-1 rounded font-mono">
                        {key.keyPrefix}...
                      </code>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      Revoked {formatDate(key.revokedAt)}
                    </TableCell>
                    <TableCell>
                      <Badge variant="destructive">Revoked</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      {/* Create Dialog */}
      <Dialog
        open={showCreate}
        onOpenChange={(open) => {
          setShowCreate(open);
          if (!open) resetForm();
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Create API Key</DialogTitle>
            <DialogDescription>Generate a new API key with specific permissions.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="key-name">Name</Label>
              <Input
                id="key-name"
                placeholder="e.g., Production Integration"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1.5"
              />
            </div>

            <div>
              <Label>Scopes</Label>
              <div className="mt-1.5 space-y-3">
                {SCOPE_GROUPS.map((group) => (
                  <div key={group.label} className="flex items-center gap-3">
                    <span className="text-sm font-medium w-20">{group.label}</span>
                    <div className="flex gap-2">
                      {group.scopes.map((scope) => (
                        <button
                          key={scope.value}
                          type="button"
                          onClick={() => toggleScope(scope.value)}
                          className={cn(
                            'px-3 py-1.5 text-xs rounded-md border transition-colors',
                            selectedScopes.has(scope.value)
                              ? 'bg-primary text-primary-foreground border-primary'
                              : 'bg-background hover:bg-muted border-input'
                          )}
                        >
                          {scope.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <Label htmlFor="expires-at">
                Expiration <span className="text-muted-foreground font-normal">(optional)</span>
              </Label>
              <Input
                id="expires-at"
                type="date"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                min={new Date().toISOString().split('T')[0]}
                className="mt-1.5"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowCreate(false);
                resetForm();
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={handleCreate}
              disabled={!name.trim() || selectedScopes.size === 0 || create.isPending}
            >
              {create.isPending ? 'Creating...' : 'Create Key'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Key Reveal Dialog */}
      <Dialog
        open={showReveal}
        onOpenChange={(open) => {
          if (!open) {
            setShowReveal(false);
            setRevealedKey('');
            setCopied(false);
          }
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-green-500" />
              API Key Created
            </DialogTitle>
            <DialogDescription>
              Copy your API key now. You will not be able to see it again.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="relative">
              <code className="block w-full p-3 bg-muted rounded-lg text-sm font-mono break-all select-all">
                {revealedKey}
              </code>
              <Button
                variant="outline"
                size="sm"
                className="absolute top-2 right-2"
                onClick={copyToClipboard}
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              </Button>
            </div>
            <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800">
              <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
              <p className="text-sm text-amber-800 dark:text-amber-200">
                This key will not be shown again. Store it securely. If lost, you can rotate the key
                to generate a new one.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button
              onClick={() => {
                setShowReveal(false);
                setRevealedKey('');
                setCopied(false);
              }}
            >
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Revoke Confirmation */}
      <AlertDialog
        open={!!revokeTarget}
        onOpenChange={(open) => {
          if (!open) setRevokeTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Revoke API Key</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to revoke <strong>{revokeTarget?.name}</strong>? Any
              applications using this key will immediately lose access. This action cannot be
              undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleRevoke}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {revoke.isPending ? 'Revoking...' : 'Revoke Key'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Rotate Confirmation */}
      <AlertDialog
        open={!!rotateTarget}
        onOpenChange={(open) => {
          if (!open) setRotateTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Rotate API Key</AlertDialogTitle>
            <AlertDialogDescription>
              This will revoke <strong>{rotateTarget?.name}</strong> and create a new key with the
              same name and scopes. Any applications using the old key will need to be updated.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleRotate}>
              {rotate.isPending ? 'Rotating...' : 'Rotate Key'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
