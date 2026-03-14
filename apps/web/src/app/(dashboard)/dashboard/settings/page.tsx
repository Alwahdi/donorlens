'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  Settings2,
  Users,
  KeyRound,
  Bell,
  AlertTriangle,
  UserPlus,
  Shield,
  Crown,
  Trash2,
  Globe,
  Mail,
  Phone,
  Building2,
  CreditCard,
  CheckCircle2,
  Clock,
  Zap,
  ArrowRight,
  ExternalLink,
  AlertCircle,
  Star,
  ChevronDown,
  Check,
  X as XIcon,
  Palette,
  Fingerprint,
  Monitor,
  FileText,
  Link2,
} from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';
import { Button } from '@dl/ui/components/ui/button';
import { Input } from '@dl/ui/components/ui/input';
import { Label } from '@dl/ui/components/ui/label';
import { Badge } from '@dl/ui/components/ui/badge';
import { Separator } from '@dl/ui/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@dl/ui/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@dl/ui/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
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
  AlertDialogTrigger,
} from '@dl/ui/components/ui/alert-dialog';
import { cn } from '@dl/ui/lib/utils';
import { AgentDots } from '@/components/ui/agent-loader';
import { containerVariants, itemVariants } from '@/lib/motion';
import { formatDate } from '@/lib/format';
import { useCurrentUser } from '@/hooks/useAuth';
import { usePermissions } from '@/hooks/usePermissions';
import { PermissionGate } from '@/components/guards/PermissionGate';
import {
  Permission,
  Role,
  hasPermission,
  ROLE_PERMISSIONS,
  PERMISSION_CATEGORIES,
} from '@/lib/permissions';
import {
  useOrgQuery,
  useUpdateOrg,
  useDeleteOrg,
  useMembersQuery,
  useInviteMember,
  useUpdateMemberRole,
  useRemoveMember,
  useChangePassword,
} from '@/hooks/useSettings';
import { settingsApi } from '@/api/settings';
import { useConnectAccountQuery, useSubscriptionQuery, usePaymentMutations } from '@dl/api';
import {
  useNotificationPreferencesQuery,
  useNotificationMutations,
  type NotificationCategory,
} from '@dl/api';
import { Switch } from '@dl/ui/components/ui/switch';
import { SSOSettingsTab } from '@/components/settings/SSOSettingsTab';
import { LocaleSwitcher } from '@/components/settings/LocaleSwitcher';

// ---------------------------------------------------------------------------
// General Tab
// ---------------------------------------------------------------------------
const SLUG_REGEX = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_FRONTEND_URL || '';

function GeneralTab({ orgId }: { orgId: string }) {
  const { data: org, isLoading } = useOrgQuery(orgId);
  const updateOrg = useUpdateOrg(orgId);

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [website, setWebsite] = useState('');
  const [slugStatus, setSlugStatus] = useState<
    'idle' | 'checking' | 'available' | 'taken' | 'invalid'
  >('idle');
  const slugTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const originalSlugRef = useRef('');

  useEffect(() => {
    if (org) {
      setName(org.name ?? '');
      setSlug(org.slug ?? '');
      setEmail(org.email ?? '');
      setPhone(org.phone ?? '');
      setWebsite(org.website ?? '');
      originalSlugRef.current = org.slug ?? '';
    }
  }, [org]);

  const checkSlug = useCallback((value: string) => {
    if (slugTimerRef.current) clearTimeout(slugTimerRef.current);

    if (!value || value === originalSlugRef.current) {
      setSlugStatus('idle');
      return;
    }
    if (value.length < 3 || !SLUG_REGEX.test(value)) {
      setSlugStatus('invalid');
      return;
    }

    setSlugStatus('checking');
    slugTimerRef.current = setTimeout(async () => {
      try {
        const res = await settingsApi.checkSlug(value);
        setSlugStatus(res.data.available ? 'available' : 'taken');
      } catch {
        setSlugStatus('idle');
      }
    }, 400);
  }, []);

  function handleSlugChange(raw: string) {
    const normalized = raw
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '')
      .replace(/--+/g, '-');
    setSlug(normalized);
    checkSlug(normalized);
  }

  function handleSave() {
    const payload: Record<string, string> = { name, email, phone, website };
    if (slug && slug !== originalSlugRef.current) {
      payload.slug = slug;
    }
    updateOrg.mutate(payload);
  }

  const slugError = slugStatus === 'taken' || slugStatus === 'invalid';
  const canSave = name.trim() && !slugError && slugStatus !== 'checking';

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <AgentDots size="sm" className="text-muted-foreground" />
      </div>
    );
  }

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      <motion.div variants={itemVariants}>
        <div className="flex items-center gap-2 mb-1">
          <Building2 className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-semibold">Organization Profile</h2>
        </div>
        <p className="text-sm text-muted-foreground">
          Update your organization&apos;s public information.
        </p>
      </motion.div>

      <motion.div variants={itemVariants} className="border rounded-xl p-6 bg-card space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="org-name">Organization Name</Label>
            <div className="relative">
              <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="org-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="pl-9"
                placeholder="Your organization"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="org-slug">Organization Slug</Label>
            <div className="relative">
              <Link2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="org-slug"
                value={slug}
                onChange={(e) => handleSlugChange(e.target.value)}
                className={cn(
                  'pl-9 pr-9',
                  slugStatus === 'taken' && 'border-destructive focus-visible:ring-destructive',
                  slugStatus === 'available' && 'border-emerald-500 focus-visible:ring-emerald-500'
                )}
                placeholder="your-org"
              />
              {slugStatus === 'checking' && (
                <AgentDots size="sm" className="absolute right-3 top-1/2 -translate-y-1/2" />
              )}
              {slugStatus === 'available' && (
                <Check className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-emerald-500" />
              )}
              {slugStatus === 'taken' && (
                <XIcon className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-destructive" />
              )}
              {slugStatus === 'invalid' && (
                <AlertCircle className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-destructive" />
              )}
            </div>
            {slugStatus === 'taken' && (
              <p className="text-xs text-destructive">This slug is already taken</p>
            )}
            {slugStatus === 'invalid' && (
              <p className="text-xs text-destructive">
                Min 3 chars, lowercase letters, numbers, and hyphens only
              </p>
            )}
            {slug && slugStatus !== 'invalid' && slugStatus !== 'taken' && (
              <p className="text-xs text-muted-foreground truncate">
                {APP_URL}/c/<span className="font-medium">{slug}</span>/your-campaign
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="org-email">Email</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="org-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="pl-9"
                placeholder="org@example.com"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="org-phone">Phone</Label>
            <div className="relative">
              <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="org-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="pl-9"
                placeholder="+1 (555) 000-0000"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="org-website">Website</Label>
            <div className="relative">
              <Globe className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="org-website"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                className="pl-9"
                placeholder="https://yourorg.org"
              />
            </div>
          </div>
        </div>

        <Separator />

        <div className="space-y-2">
          <Label>Language</Label>
          <p className="text-sm text-muted-foreground mb-2">
            Choose your preferred language for the interface.
          </p>
          <LocaleSwitcher />
        </div>

        <Separator />

        <PermissionGate permission={Permission.ORG_UPDATE}>
          <div className="flex justify-end">
            <Button onClick={handleSave} disabled={updateOrg.isPending || !canSave}>
              {updateOrg.isPending && <AgentDots size="sm" />}
              Save Changes
            </Button>
          </div>
        </PermissionGate>
      </motion.div>
    </motion.div>
  );
}

// ---------------------------------------------------------------------------
// Team Tab
// ---------------------------------------------------------------------------

const ROLE_CONFIG: Record<string, { label: string; color: string }> = {
  owner: {
    label: 'Owner',
    color: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400',
  },
  admin: {
    label: 'Admin',
    color: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400',
  },
  member: {
    label: 'Member',
    color: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400',
  },
  viewer: {
    label: 'Viewer',
    color: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400',
  },
};

function TeamTab({ currentUserId }: { currentUserId: string }) {
  const { data: members, isLoading } = useMembersQuery();
  const inviteMember = useInviteMember();
  const updateRole = useUpdateMemberRole();
  const removeMember = useRemoveMember();
  const { can } = usePermissions();
  const canManageMembers = can(Permission.ORG_MANAGE_MEMBERS);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'admin' | 'member' | 'viewer'>('member');

  function handleInvite() {
    if (!inviteEmail.trim()) return;
    inviteMember.mutate(
      { email: inviteEmail.trim(), role: inviteRole },
      {
        onSuccess: () => {
          setInviteOpen(false);
          setInviteEmail('');
          setInviteRole('member');
        },
      }
    );
  }

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      <motion.div
        variants={itemVariants}
        className="flex items-start justify-between gap-4 flex-wrap"
      >
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Users className="h-5 w-5 text-primary" />
            <h2 className="text-xl font-semibold">Team Members</h2>
          </div>
          <p className="text-sm text-muted-foreground">
            Manage who has access to your organization.
          </p>
        </div>

        <PermissionGate permission={Permission.ORG_MANAGE_MEMBERS}>
          <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <UserPlus className="h-4 w-4 mr-2" />
                Invite Member
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Invite Team Member</DialogTitle>
                <DialogDescription>Send an invitation to join your organization.</DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-2">
                <div className="space-y-2">
                  <Label htmlFor="invite-email">Email address</Label>
                  <Input
                    id="invite-email"
                    type="email"
                    placeholder="colleague@example.com"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleInvite()}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Role</Label>
                  <Select
                    value={inviteRole}
                    onValueChange={(v) => setInviteRole(v as typeof inviteRole)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="admin">Admin — Full management access</SelectItem>
                      <SelectItem value="member">Member — Create and edit content</SelectItem>
                      <SelectItem value="viewer">Viewer — Read-only access</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setInviteOpen(false)}>
                  Cancel
                </Button>
                <Button
                  onClick={handleInvite}
                  disabled={inviteMember.isPending || !inviteEmail.trim()}
                >
                  {inviteMember.isPending && <AgentDots size="sm" />}
                  Send Invite
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </PermissionGate>
      </motion.div>

      <motion.div variants={itemVariants} className="border rounded-xl bg-card overflow-hidden">
        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <AgentDots size="sm" className="text-muted-foreground" />
          </div>
        ) : !members?.length ? (
          <div className="text-center py-16 text-muted-foreground text-sm">
            No team members found.
          </div>
        ) : (
          <div className="divide-y">
            {members.map((m) => {
              const isOwner = m.role === 'owner';
              const isSelf = m.user_id === currentUserId;
              const displayName =
                m.first_name || m.last_name
                  ? `${m.first_name ?? ''} ${m.last_name ?? ''}`.trim()
                  : m.email.split('@')[0];
              const rc = ROLE_CONFIG[m.role] ?? ROLE_CONFIG.member;

              return (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-4 px-6 py-4 flex-wrap"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-medium uppercase">
                      {m.first_name?.[0] ?? m.email[0]}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium truncate">{displayName}</span>
                        {isSelf && (
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                            You
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground truncate">{m.email}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-xs text-muted-foreground hidden sm:inline">
                      Joined {formatDate(m.joined_at)}
                    </span>

                    {isOwner || isSelf || !canManageMembers ? (
                      <Badge className={cn('text-xs font-medium border-0', rc!.color)}>
                        {isOwner && <Crown className="h-3 w-3 mr-1" />}
                        {rc!.label}
                      </Badge>
                    ) : (
                      <Select
                        value={m.role}
                        onValueChange={(role) => updateRole.mutate({ userId: m.user_id, role })}
                      >
                        <SelectTrigger className="w-[120px] h-8 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="admin">Admin</SelectItem>
                          <SelectItem value="member">Member</SelectItem>
                          <SelectItem value="viewer">Viewer</SelectItem>
                        </SelectContent>
                      </Select>
                    )}

                    {!isOwner && !isSelf && canManageMembers && (
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Remove team member?</AlertDialogTitle>
                            <AlertDialogDescription>
                              {displayName} will lose access to this organization. This action can
                              be undone by re-inviting them.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                              onClick={() => removeMember.mutate(m.user_id)}
                            >
                              Remove
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}

// ---------------------------------------------------------------------------
// Notifications Tab
// ---------------------------------------------------------------------------

const NOTIF_CATEGORIES: { key: NotificationCategory; label: string }[] = [
  { key: 'donations', label: 'Donations' },
  { key: 'contacts', label: 'Contacts & Donors' },
  { key: 'campaigns', label: 'Campaigns' },
  { key: 'events', label: 'Events' },
  { key: 'tasks', label: 'Tasks' },
  { key: 'payments', label: 'Payments & Billing' },
  { key: 'communications', label: 'Communications' },
  { key: 'workflows', label: 'Automations' },
  { key: 'ai', label: 'AI Insights' },
  { key: 'members', label: 'Team Members' },
  { key: 'imports', label: 'Data Imports' },
  { key: 'onboarding', label: 'Onboarding' },
  { key: 'system', label: 'System' },
];

function NotificationsTab() {
  const { data: preferences = [], isLoading } = useNotificationPreferencesQuery();
  const { updatePreferences } = useNotificationMutations();

  const prefsMap = new Map(preferences.map((p) => [p.category, p]));

  const handleToggle = (
    category: NotificationCategory,
    field: 'inApp' | 'email',
    value: boolean
  ) => {
    updatePreferences.mutate([{ category, [field]: value }], {
      onSuccess: () => toast.success('Preference updated'),
      onError: () => toast.error('Failed to update preference'),
    });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <AgentDots size="sm" className="text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-[15px] font-semibold">Notification Preferences</h3>
        <p className="text-[13px] text-muted-foreground">Choose how you want to be notified.</p>
      </div>

      <div className="rounded-lg border border-border/60 overflow-hidden">
        <div className="grid grid-cols-[1fr_70px_70px] gap-2 px-4 py-2.5 bg-muted/30 border-b border-border/60">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Category
          </span>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground text-center">
            In-App
          </span>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground text-center">
            Email
          </span>
        </div>
        {NOTIF_CATEGORIES.map(({ key, label }) => {
          const pref = prefsMap.get(key);
          return (
            <div
              key={key}
              className="grid grid-cols-[1fr_70px_70px] gap-2 px-4 py-3 items-center border-b border-border/30 last:border-0"
            >
              <span className="text-[13px] text-foreground">{label}</span>
              <div className="flex justify-center">
                <Switch
                  checked={pref?.inApp ?? true}
                  onCheckedChange={(v) => handleToggle(key, 'inApp', v)}
                  disabled={key === 'system'}
                />
              </div>
              <div className="flex justify-center">
                <Switch
                  checked={pref?.email ?? true}
                  onCheckedChange={(v) => handleToggle(key, 'email', v)}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Account Tab
// ---------------------------------------------------------------------------
function AccountTab() {
  const changePassword = useChangePassword();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const mismatch = confirmPassword.length > 0 && newPassword !== confirmPassword;
  const canSubmit =
    currentPassword.length > 0 &&
    newPassword.length >= 8 &&
    newPassword === confirmPassword &&
    !changePassword.isPending;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    changePassword.mutate(
      { currentPassword, newPassword },
      {
        onSuccess: () => {
          setCurrentPassword('');
          setNewPassword('');
          setConfirmPassword('');
        },
      }
    );
  }

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      <motion.div variants={itemVariants}>
        <div className="flex items-center gap-2 mb-1">
          <KeyRound className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-semibold">Change Password</h2>
        </div>
        <p className="text-sm text-muted-foreground">
          Update your password. All other sessions will be revoked.
        </p>
      </motion.div>

      <motion.div variants={itemVariants}>
        <form onSubmit={handleSubmit} className="border rounded-xl p-6 bg-card space-y-5 max-w-lg">
          <div className="space-y-2">
            <Label htmlFor="current-pw">Current Password</Label>
            <Input
              id="current-pw"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              autoComplete="current-password"
            />
          </div>

          <Separator />

          <div className="space-y-2">
            <Label htmlFor="new-pw">New Password</Label>
            <Input
              id="new-pw"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
            />
            {newPassword.length > 0 && newPassword.length < 8 && (
              <p className="text-xs text-muted-foreground">Must be at least 8 characters</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="confirm-pw">Confirm New Password</Label>
            <Input
              id="confirm-pw"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              className={mismatch ? 'border-destructive focus-visible:ring-destructive' : ''}
            />
            {mismatch && <p className="text-xs text-destructive">Passwords do not match</p>}
          </div>

          <div className="flex justify-end pt-1">
            <Button type="submit" disabled={!canSubmit}>
              {changePassword.isPending && <AgentDots size="sm" />}
              Update Password
            </Button>
          </div>
        </form>
      </motion.div>

      <motion.div variants={itemVariants}>
        <div className="flex items-start gap-3 p-4 rounded-xl border bg-card text-sm text-muted-foreground max-w-lg">
          <Shield className="h-4 w-4 mt-0.5 text-primary shrink-0" />
          <span>
            Passwords are managed securely through{' '}
            <strong className="text-foreground">Supabase Auth</strong>. We never store your password
            in plain text.
          </span>
        </div>
      </motion.div>
    </motion.div>
  );
}

// ---------------------------------------------------------------------------
// Danger Zone Tab
// ---------------------------------------------------------------------------
function DangerZoneTab({ orgId, orgName }: { orgId: string; orgName: string }) {
  const deleteOrg = useDeleteOrg(orgId);
  const [confirmation, setConfirmation] = useState('');
  const confirmed = confirmation === orgName;

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      <motion.div variants={itemVariants}>
        <div className="flex items-center gap-2 mb-1">
          <AlertTriangle className="h-5 w-5 text-destructive" />
          <h2 className="text-xl font-semibold">Danger Zone</h2>
        </div>
        <p className="text-sm text-muted-foreground">Irreversible and destructive actions.</p>
      </motion.div>

      <motion.div
        variants={itemVariants}
        className="border-2 border-destructive/30 rounded-xl p-6 bg-destructive/5 space-y-4"
      >
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h3 className="font-semibold text-destructive">Delete Organization</h3>
            <p className="text-sm text-muted-foreground mt-1">
              Permanently delete <strong className="text-foreground">{orgName}</strong> and all
              associated data including donors, events, campaigns, and payment history.
            </p>
          </div>

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" size="sm">
                <Trash2 className="h-4 w-4 mr-2" />
                Delete Organization
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                <AlertDialogDescription asChild>
                  <div className="space-y-3">
                    <p>
                      This will permanently delete your organization and all its data. This action
                      cannot be undone.
                    </p>
                    <div className="space-y-2">
                      <Label className="text-sm">
                        Type <strong>{orgName}</strong> to confirm:
                      </Label>
                      <Input
                        value={confirmation}
                        onChange={(e) => setConfirmation(e.target.value)}
                        placeholder={orgName}
                      />
                    </div>
                  </div>
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel onClick={() => setConfirmation('')}>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  disabled={!confirmed || deleteOrg.isPending}
                  onClick={() => deleteOrg.mutate()}
                >
                  {deleteOrg.isPending && <AgentDots size="sm" />}
                  Delete Forever
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </motion.div>
    </motion.div>
  );
}

// ---------------------------------------------------------------------------
// Billing Tab
// ---------------------------------------------------------------------------
const PLANS = [
  {
    id: 'free',
    name: 'Free',
    price: 0,
    description: 'Get started with essential tools',
    features: ['Up to 100 donors', '2 campaigns', 'Basic reports', 'Email support'],
    highlighted: false,
  },
  {
    id: 'starter',
    name: 'Starter',
    price: 49,
    description: 'For growing nonprofits',
    features: [
      'Up to 1,000 donors',
      '10 campaigns',
      'Advanced analytics',
      'Priority support',
      'Event ticketing',
      'API access',
    ],
    highlighted: true,
  },
  {
    id: 'growth',
    name: 'Growth',
    price: 149,
    description: 'Scale your fundraising',
    features: [
      'Unlimited donors',
      'Unlimited campaigns',
      'Custom reports',
      'Dedicated support',
      'White-label receipts',
      'Zapier integration',
    ],
    highlighted: false,
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    price: 499,
    description: 'Full-featured for large organizations',
    features: [
      'Everything in Growth',
      'Custom contract',
      'SLA guarantee',
      'Custom integrations',
      'Data export',
      'Onboarding specialist',
    ],
    highlighted: false,
  },
];

function BillingTab() {
  const { data: connectAccount, isLoading: connectLoading } = useConnectAccountQuery();
  const { data: subscription, isLoading: subLoading } = useSubscriptionQuery();
  const { startConnectOnboarding, startSubscriptionCheckout, openBillingPortal } =
    usePaymentMutations();

  const currentPlan = subscription?.plan ?? 'free';

  function handleConnectOnboarding() {
    const origin = window.location.origin;
    startConnectOnboarding.mutate(
      {
        returnUrl: `${origin}/dashboard/settings?tab=billing&connected=true`,
        refreshUrl: `${origin}/dashboard/settings?tab=billing&refresh=true`,
      },
      {
        onError: (err) => toast.error(err.message || 'Failed to start Stripe onboarding'),
      }
    );
  }

  function handleUpgrade(plan: 'starter' | 'growth' | 'enterprise') {
    const origin = window.location.origin;
    startSubscriptionCheckout.mutate(
      {
        plan,
        successUrl: `${origin}/dashboard/settings?tab=billing&upgraded=true`,
        cancelUrl: `${origin}/dashboard/settings?tab=billing`,
      },
      {
        onError: (err) => toast.error(err.message || 'Failed to start checkout'),
      }
    );
  }

  function handlePortal() {
    openBillingPortal.mutate(`${window.location.origin}/dashboard/settings?tab=billing`, {
      onError: (err) => toast.error(err.message || 'Failed to open billing portal'),
    });
  }

  const connectStatus = connectAccount?.chargesEnabled
    ? 'active'
    : connectAccount?.detailsSubmitted
      ? 'pending'
      : connectAccount
        ? 'incomplete'
        : 'not_started';

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-8"
    >
      {/* Stripe Connect */}
      <motion.div variants={itemVariants} className="space-y-4">
        <div className="flex items-center gap-2 mb-1">
          <Building2 className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-semibold">Payment Collection</h2>
        </div>
        <p className="text-sm text-muted-foreground">
          Connect your Stripe account to start collecting donations and event ticket payments.
        </p>

        <div className="border rounded-xl p-6 bg-card space-y-4">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3">
              <div
                className={cn(
                  'flex h-10 w-10 items-center justify-center rounded-full',
                  connectStatus === 'active'
                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
                    : connectStatus === 'pending'
                      ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
                      : 'bg-muted text-muted-foreground'
                )}
              >
                {connectStatus === 'active' ? (
                  <CheckCircle2 className="h-5 w-5" />
                ) : connectStatus === 'pending' ? (
                  <Clock className="h-5 w-5" />
                ) : (
                  <CreditCard className="h-5 w-5" />
                )}
              </div>
              <div>
                <p className="font-medium">
                  {connectStatus === 'active'
                    ? 'Payments Active'
                    : connectStatus === 'pending'
                      ? 'Verification In Progress'
                      : connectStatus === 'incomplete'
                        ? 'Setup Incomplete'
                        : 'Not Connected'}
                </p>
                <p className="text-sm text-muted-foreground">
                  {connectStatus === 'active'
                    ? `Account: ${connectAccount?.stripeAccountId}`
                    : connectStatus === 'pending'
                      ? 'Stripe is verifying your details'
                      : connectStatus === 'incomplete'
                        ? 'Complete your Stripe account setup'
                        : 'Connect Stripe to collect payments'}
                </p>
              </div>
            </div>

            <div className="flex gap-2 flex-wrap">
              {connectStatus === 'active' ? (
                <Badge variant="default" className="bg-emerald-500 hover:bg-emerald-600">
                  Active
                </Badge>
              ) : connectStatus === 'pending' ? (
                <Badge variant="secondary">Pending Review</Badge>
              ) : (
                <Button
                  onClick={handleConnectOnboarding}
                  disabled={startConnectOnboarding.isPending || connectLoading}
                  size="sm"
                >
                  {startConnectOnboarding.isPending ? (
                    <>
                      <AgentDots size="sm" /> Redirecting...
                    </>
                  ) : (
                    <>
                      <ExternalLink className="h-4 w-4 mr-2" />
                      {connectStatus === 'incomplete' ? 'Continue Setup' : 'Connect Stripe'}
                    </>
                  )}
                </Button>
              )}
            </div>
          </div>

          {connectStatus === 'active' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2 border-t">
              {[
                { label: 'Charges', enabled: connectAccount?.chargesEnabled },
                { label: 'Payouts', enabled: connectAccount?.payoutsEnabled },
                { label: 'Details', enabled: connectAccount?.detailsSubmitted },
                { label: 'Onboarding', enabled: connectAccount?.onboardingComplete },
              ].map((item) => (
                <div key={item.label} className="flex items-center gap-2 text-sm">
                  <CheckCircle2
                    className={cn(
                      'h-4 w-4',
                      item.enabled ? 'text-emerald-500' : 'text-muted-foreground'
                    )}
                  />
                  <span className={item.enabled ? 'text-foreground' : 'text-muted-foreground'}>
                    {item.label}
                  </span>
                </div>
              ))}
            </div>
          )}

          {connectStatus !== 'active' && (
            <div className="flex items-start gap-2 p-3 bg-amber-50 dark:bg-amber-900/10 text-amber-800 dark:text-amber-400 rounded-lg text-sm">
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
              <span>
                You need to connect Stripe before you can collect donations or sell event tickets.
                Platform fee: <strong>2.9%</strong> per transaction.
              </span>
            </div>
          )}
        </div>
      </motion.div>

      {/* Subscription Plans */}
      <motion.div variants={itemVariants} className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Zap className="h-5 w-5 text-primary" />
            <h2 className="text-xl font-semibold">DonorLens Plan</h2>
          </div>
          {subscription && currentPlan !== 'free' && (
            <Button
              variant="outline"
              size="sm"
              onClick={handlePortal}
              disabled={openBillingPortal.isPending}
            >
              {openBillingPortal.isPending && <AgentDots size="sm" />}
              Manage Billing
            </Button>
          )}
        </div>

        {!subLoading && subscription && (
          <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground">
            <span>
              Current plan: <strong className="text-foreground capitalize">{currentPlan}</strong>
            </span>
            {subscription.currentPeriodEnd && (
              <span>
                Renews:{' '}
                <strong className="text-foreground">
                  {formatDate(subscription.currentPeriodEnd)}
                </strong>
              </span>
            )}
            <span>
              Status:{' '}
              <strong
                className={cn(
                  'capitalize',
                  subscription.status === 'active'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-foreground'
                )}
              >
                {subscription.status}
              </strong>
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {PLANS.map((plan) => {
            const isCurrent = currentPlan === plan.id;
            return (
              <div
                key={plan.id}
                className={cn(
                  'relative border rounded-xl p-5 flex flex-col gap-4 transition-shadow',
                  plan.highlighted ? 'border-primary shadow-md bg-primary/5' : 'bg-card',
                  isCurrent && 'ring-2 ring-primary'
                )}
              >
                {plan.highlighted && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <Badge className="gap-1 bg-primary text-primary-foreground">
                      <Star className="h-3 w-3" /> Most Popular
                    </Badge>
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <h3 className="font-semibold">{plan.name}</h3>
                    {isCurrent && (
                      <Badge variant="outline" className="text-xs">
                        Current
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-baseline gap-1">
                    <span className="text-2xl font-bold">${plan.price}</span>
                    {plan.price > 0 && <span className="text-muted-foreground text-sm">/mo</span>}
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">{plan.description}</p>
                </div>

                <ul className="space-y-1.5 flex-1">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-center gap-2 text-sm">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                      {f}
                    </li>
                  ))}
                </ul>

                {!isCurrent && plan.id !== 'free' && (
                  <Button
                    size="sm"
                    variant={plan.highlighted ? 'default' : 'outline'}
                    className="w-full"
                    onClick={() => handleUpgrade(plan.id as 'starter' | 'growth' | 'enterprise')}
                    disabled={startSubscriptionCheckout.isPending}
                  >
                    {startSubscriptionCheckout.isPending &&
                    startSubscriptionCheckout.variables?.plan === plan.id ? (
                      <AgentDots size="sm" />
                    ) : null}
                    Upgrade <ArrowRight className="h-3.5 w-3.5 ml-1" />
                  </Button>
                )}
                {isCurrent && (
                  <Button size="sm" variant="outline" className="w-full" disabled>
                    <CheckCircle2 className="h-4 w-4 mr-2 text-emerald-500" /> Active Plan
                  </Button>
                )}
                {!isCurrent && plan.id === 'free' && (
                  <Button size="sm" variant="ghost" className="w-full" disabled>
                    Downgrade
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      </motion.div>

      <motion.div variants={itemVariants}>
        <div className="flex items-start gap-3 p-4 rounded-xl border bg-card text-sm text-muted-foreground">
          <Shield className="h-4 w-4 mt-0.5 text-primary shrink-0" />
          <span>
            Payments are processed securely by <strong className="text-foreground">Stripe</strong>.
            DonorLens never stores your card details.
          </span>
        </div>
      </motion.div>
    </motion.div>
  );
}

// ---------------------------------------------------------------------------
// Role Permissions Panel
// ---------------------------------------------------------------------------
const ROLES: Role[] = [Role.OWNER, Role.ADMIN, Role.MEMBER, Role.VIEWER];
const ROLE_LABELS: Record<Role, string> = {
  [Role.OWNER]: 'Owner',
  [Role.ADMIN]: 'Admin',
  [Role.MEMBER]: 'Member',
  [Role.VIEWER]: 'Viewer',
};

function RolePermissionsPanel() {
  const [expanded, setExpanded] = useState(false);

  return (
    <motion.div variants={itemVariants} className="space-y-3">
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
      >
        <Shield className="h-4 w-4" />
        View role permissions
        <ChevronDown className={cn('h-4 w-4 transition-transform', expanded && 'rotate-180')} />
      </button>

      {expanded && (
        <div className="border rounded-xl bg-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/30">
                  <th className="text-left px-4 py-3 font-semibold text-foreground min-w-[180px]">
                    Permission
                  </th>
                  {ROLES.map((role) => (
                    <th
                      key={role}
                      className="px-4 py-3 text-center font-semibold text-foreground w-24"
                    >
                      <Badge
                        className={cn('text-xs font-medium border-0', ROLE_CONFIG[role]?.color)}
                      >
                        {role === 'owner' && <Crown className="h-3 w-3 mr-1" />}
                        {ROLE_LABELS[role]}
                      </Badge>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {PERMISSION_CATEGORIES.map((category) => (
                  <>
                    <tr key={category.label} className="border-b bg-muted/10">
                      <td
                        colSpan={5}
                        className="px-4 py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
                      >
                        {category.label}
                      </td>
                    </tr>
                    {category.permissions.map((perm) => (
                      <tr
                        key={perm.permission}
                        className="border-b last:border-b-0 hover:bg-muted/20"
                      >
                        <td className="px-4 py-2 text-[13px] text-foreground pl-6">{perm.label}</td>
                        {ROLES.map((role) => (
                          <td key={role} className="px-4 py-2 text-center">
                            {hasPermission(role, perm.permission) ? (
                              <Check className="h-4 w-4 text-emerald-500 mx-auto" />
                            ) : (
                              <XIcon className="h-4 w-4 text-muted-foreground/30 mx-auto" />
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </motion.div>
  );
}

// ---------------------------------------------------------------------------
// Main Settings Page
// ---------------------------------------------------------------------------
export default function SettingsPage() {
  const { data: user, isLoading: userLoading } = useCurrentUser();
  const orgId = user?.organizationId;
  const { data: org } = useOrgQuery(orgId);
  const { can, isAtLeast } = usePermissions();
  const canManageSettings = can(Permission.ORG_MANAGE_SETTINGS);
  const isOwnerRole = isAtLeast(Role.OWNER);

  if (userLoading) {
    return (
      <div className="flex items-center justify-center py-32">
        <AgentDots size="lg" className="text-muted-foreground" />
      </div>
    );
  }

  return (
    <motion.div
      className="p-6 lg:p-8 space-y-8 max-w-5xl"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      <motion.div variants={itemVariants}>
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground mt-1">
          Manage your organization, team, and account preferences.
        </p>
      </motion.div>

      <motion.div variants={itemVariants}>
        <Tabs defaultValue="general" className="space-y-6">
          <TabsList className="flex w-full max-w-2xl">
            <TabsTrigger value="general" className="gap-1.5">
              <Settings2 className="h-3.5 w-3.5 hidden sm:block" />
              General
            </TabsTrigger>
            {canManageSettings && (
              <TabsTrigger value="billing" className="gap-1.5">
                <CreditCard className="h-3.5 w-3.5 hidden sm:block" />
                Billing
              </TabsTrigger>
            )}
            <TabsTrigger value="team" className="gap-1.5">
              <Users className="h-3.5 w-3.5 hidden sm:block" />
              Team
            </TabsTrigger>
            <TabsTrigger value="notifications" className="gap-1.5">
              <Bell className="h-3.5 w-3.5 hidden sm:block" />
              Notifications
            </TabsTrigger>
            <TabsTrigger value="account" className="gap-1.5">
              <KeyRound className="h-3.5 w-3.5 hidden sm:block" />
              Account
            </TabsTrigger>
            {canManageSettings && (
              <TabsTrigger value="sso" className="gap-1.5">
                <Fingerprint className="h-3.5 w-3.5 hidden sm:block" />
                SSO
              </TabsTrigger>
            )}
            {isOwnerRole && (
              <TabsTrigger value="danger" className="gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5 hidden sm:block" />
                Danger
              </TabsTrigger>
            )}
          </TabsList>

          <TabsContent value="general" className="space-y-6">
            {orgId && <GeneralTab orgId={orgId} />}

            {canManageSettings && (
              <motion.div variants={itemVariants}>
                <Link
                  href="/dashboard/settings/branding"
                  className="group flex items-center justify-between border rounded-xl p-6 bg-card hover:border-primary/50 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                      <Palette className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="font-medium">Branding</p>
                      <p className="text-sm text-muted-foreground">
                        Customize colors, logos, fonts, and public page appearance
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors" />
                </Link>
              </motion.div>
            )}

            {canManageSettings && (
              <motion.div variants={itemVariants}>
                <Link
                  href="/dashboard/settings/webhooks"
                  className="group flex items-center justify-between border rounded-xl p-6 bg-card hover:border-primary/50 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                      <Zap className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="font-medium">Webhooks</p>
                      <p className="text-sm text-muted-foreground">
                        Configure HTTP endpoints to receive real-time event notifications
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors" />
                </Link>
              </motion.div>
            )}

            {canManageSettings && (
              <motion.div variants={itemVariants}>
                <Link
                  href="/dashboard/settings/compliance"
                  className="group flex items-center justify-between border rounded-xl p-6 bg-card hover:border-primary/50 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                      <Shield className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="font-medium">Compliance &amp; GDPR</p>
                      <p className="text-sm text-muted-foreground">
                        Manage data requests, consent records, and retention policies
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors" />
                </Link>
              </motion.div>
            )}

            {canManageSettings && (
              <motion.div variants={itemVariants}>
                <Link
                  href="/dashboard/settings/audit-log"
                  className="group flex items-center justify-between border rounded-xl p-6 bg-card hover:border-primary/50 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="font-medium">Audit Log</p>
                      <p className="text-sm text-muted-foreground">
                        Track all actions performed within your organization
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors" />
                </Link>
              </motion.div>
            )}

            <motion.div variants={itemVariants}>
              <Link
                href="/dashboard/settings/sessions"
                className="group flex items-center justify-between border rounded-xl p-6 bg-card hover:border-primary/50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <Monitor className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-medium">Active Sessions</p>
                    <p className="text-sm text-muted-foreground">
                      View and manage your active sessions across devices
                    </p>
                  </div>
                </div>
                <ArrowRight className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors" />
              </Link>
            </motion.div>
          </TabsContent>

          <TabsContent value="billing">
            <BillingTab />
          </TabsContent>

          <TabsContent value="team" className="space-y-6">
            {user?.id && <TeamTab currentUserId={user.id} />}
            <RolePermissionsPanel />
          </TabsContent>

          <TabsContent value="notifications">
            <NotificationsTab />
          </TabsContent>

          <TabsContent value="account">
            <AccountTab />
          </TabsContent>

          <TabsContent value="sso">
            <SSOSettingsTab />
          </TabsContent>

          <TabsContent value="danger">
            {orgId && <DangerZoneTab orgId={orgId} orgName={org?.name ?? ''} />}
          </TabsContent>
        </Tabs>
      </motion.div>
    </motion.div>
  );
}
