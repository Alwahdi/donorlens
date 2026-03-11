'use client';

import { useState } from 'react';
import {
  Monitor,
  Smartphone,
  Tablet,
  Globe,
  Clock,
  Trash2,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@dl/ui/components/ui/button';
import { Badge } from '@dl/ui/components/ui/badge';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@dl/ui/components/ui/card';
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
import { useSessionListQuery, useSessionMutations } from '@dl/api';
import type { ActiveSession } from '@dl/api';

function getDeviceIcon(deviceType: string | null) {
  switch (deviceType) {
    case 'mobile':
      return <Smartphone className="h-5 w-5" />;
    case 'tablet':
      return <Tablet className="h-5 w-5" />;
    default:
      return <Monitor className="h-5 w-5" />;
  }
}

function formatRelative(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function isCurrentSession(session: ActiveSession): boolean {
  const fiveMinutes = 5 * 60 * 1000;
  return Date.now() - new Date(session.lastActiveAt).getTime() < fiveMinutes;
}

export default function SessionsPage() {
  const { data: sessions = [], isLoading } = useSessionListQuery();
  const { revoke, revokeOthers } = useSessionMutations();

  const [revokeTarget, setRevokeTarget] = useState<ActiveSession | null>(null);
  const [showRevokeAll, setShowRevokeAll] = useState(false);

  const currentSession = sessions.find(isCurrentSession);
  const otherSessions = sessions.filter((s) => s.id !== currentSession?.id);

  const handleRevoke = async () => {
    if (!revokeTarget) return;
    try {
      await revoke.mutateAsync(revokeTarget.id);
      setRevokeTarget(null);
      toast.success('Session revoked');
    } catch (err: any) {
      toast.error(err.message || 'Failed to revoke session');
    }
  };

  const handleRevokeAll = async () => {
    try {
      const result = await revokeOthers.mutateAsync(currentSession?.id);
      setShowRevokeAll(false);
      toast.success(`${result.revokedCount} session(s) revoked`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to revoke sessions');
    }
  };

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
          <h1 className="text-2xl font-semibold tracking-tight">Active Sessions</h1>
          <p className="text-muted-foreground mt-1">
            Manage your active sessions across devices. Revoke access to sessions you don&apos;t
            recognize.
          </p>
        </div>
        {otherSessions.length > 0 && (
          <Button
            variant="outline"
            onClick={() => setShowRevokeAll(true)}
            className="text-destructive hover:text-destructive"
          >
            <ShieldAlert className="h-4 w-4 mr-2" />
            Revoke All Others
          </Button>
        )}
      </div>

      {/* Current Session */}
      {currentSession && (
        <Card className="border-primary/30">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-green-500" />
              <CardTitle className="text-base">Current Session</CardTitle>
            </div>
            <CardDescription>This is the session you&apos;re using right now</CardDescription>
          </CardHeader>
          <CardContent>
            <SessionRow session={currentSession} isCurrent />
          </CardContent>
        </Card>
      )}

      {/* Other Sessions */}
      {otherSessions.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-medium text-muted-foreground">
            Other Sessions ({otherSessions.length})
          </h2>
          <div className="space-y-2">
            {otherSessions.map((session) => (
              <Card key={session.id}>
                <CardContent className="py-4">
                  <div className="flex items-center justify-between">
                    <SessionRow session={session} />
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setRevokeTarget(session)}
                      className="text-destructive hover:text-destructive shrink-0 ml-4"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Empty State */}
      {sessions.length === 0 && (
        <div className="rounded-lg border border-dashed p-12 text-center">
          <Monitor className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
          <h3 className="text-lg font-medium">No active sessions</h3>
          <p className="text-sm text-muted-foreground mt-1">
            Your session information will appear here.
          </p>
        </div>
      )}

      {sessions.length <= 1 && sessions.length > 0 && (
        <div className="flex items-start gap-2 p-4 rounded-lg bg-muted/50 border">
          <CheckCircle2 className="h-4 w-4 text-green-500 mt-0.5 shrink-0" />
          <p className="text-sm text-muted-foreground">
            You only have one active session. If you see sessions you don&apos;t recognize, revoke
            them immediately and change your password.
          </p>
        </div>
      )}

      {/* Revoke Single */}
      <AlertDialog
        open={!!revokeTarget}
        onOpenChange={(open) => {
          if (!open) setRevokeTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Revoke Session</AlertDialogTitle>
            <AlertDialogDescription>
              This will immediately sign out the session on{' '}
              <strong>
                {revokeTarget?.browser ?? 'Unknown browser'} on {revokeTarget?.os ?? 'Unknown OS'}
              </strong>
              {revokeTarget?.ipAddress && ` (${revokeTarget.ipAddress})`}. The user will need to
              sign in again.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleRevoke}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {revoke.isPending ? 'Revoking...' : 'Revoke Session'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Revoke All Others */}
      <AlertDialog open={showRevokeAll} onOpenChange={setShowRevokeAll}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              Revoke All Other Sessions
            </AlertDialogTitle>
            <AlertDialogDescription>
              This will immediately sign out all {otherSessions.length} other session(s). Only your
              current session will remain active.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleRevokeAll}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {revokeOthers.isPending ? 'Revoking...' : 'Revoke All Others'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function SessionRow({ session, isCurrent }: { session: ActiveSession; isCurrent?: boolean }) {
  const location = [session.city, session.country].filter(Boolean).join(', ');

  return (
    <div className="flex items-center gap-4 flex-1 min-w-0">
      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted text-muted-foreground shrink-0">
        {getDeviceIcon(session.deviceType)}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="font-medium text-sm truncate">
            {session.browser ?? 'Unknown Browser'}{' '}
            <span className="text-muted-foreground font-normal">on</span>{' '}
            {session.os ?? 'Unknown OS'}
          </p>
          {isCurrent && (
            <Badge variant="default" className="shrink-0 text-xs">
              Current
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5">
          {session.ipAddress && (
            <span className="flex items-center gap-1">
              <Globe className="h-3 w-3" />
              {session.ipAddress}
            </span>
          )}
          {location && <span>{location}</span>}
          <span className="flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {formatRelative(session.lastActiveAt)}
          </span>
        </div>
      </div>
    </div>
  );
}
