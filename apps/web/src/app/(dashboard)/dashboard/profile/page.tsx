'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  User,
  Mail,
  Shield,
  KeyRound,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Pencil,
  Loader2,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@dl/ui/components/ui/button';
import { Input } from '@dl/ui/components/ui/input';
import { Label } from '@dl/ui/components/ui/label';
import { Badge } from '@dl/ui/components/ui/badge';
import { Separator } from '@dl/ui/components/ui/separator';
import { containerVariants, itemVariants } from '@/lib/motion';
import { useAuth } from '@/providers/AuthProvider';
import { useChangePassword, useUpdateProfile, useResendVerification } from '@/hooks/useSettings';
import Avatar from 'boring-avatars';
import Link from 'next/link';

const AVATAR_PALETTE = ['#059669', '#34d399', '#6366f1', '#818cf8', '#f59e0b'];

export default function ProfilePage() {
  const { user } = useAuth();
  const changePassword = useChangePassword();
  const updateProfile = useUpdateProfile();
  const resendVerification = useResendVerification();

  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);

  const displayName = user?.name || user?.email?.split('@')[0] || 'User';

  const handleEditName = () => {
    setNameInput(displayName);
    setEditingName(true);
  };

  const handleSaveName = async () => {
    const trimmed = nameInput.trim();
    if (!trimmed) return;
    try {
      await updateProfile.mutateAsync({ name: trimmed });
      setEditingName(false);
    } catch {}
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }
    if (newPassword.length < 8) {
      toast.error('Password must be at least 8 characters');
      return;
    }
    try {
      await changePassword.mutateAsync({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch {}
  };

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="mx-auto max-w-2xl space-y-6 p-6"
    >
      {/* Profile Header */}
      <motion.div variants={itemVariants} className="flex items-center gap-4">
        <div className="overflow-hidden rounded-full ring-2 ring-primary/20">
          <Avatar size={64} name={displayName} variant="beam" colors={AVATAR_PALETTE} />
        </div>
        <div className="flex-1">
          {editingName ? (
            <div className="flex items-center gap-2">
              <Input
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                className="h-8 max-w-[240px] text-base font-semibold"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveName();
                  if (e.key === 'Escape') setEditingName(false);
                }}
              />
              <Button
                size="sm"
                onClick={handleSaveName}
                disabled={updateProfile.isPending || !nameInput.trim()}
                className="h-8"
              >
                {updateProfile.isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  'Save'
                )}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setEditingName(false)}
                className="h-8"
              >
                Cancel
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-semibold">{displayName}</h1>
              <button
                onClick={handleEditName}
                className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                title="Edit name"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
          <p className="text-sm text-muted-foreground">{user?.email}</p>
        </div>
      </motion.div>

      <Separator />

      {/* Account Info */}
      <motion.div variants={itemVariants} className="space-y-4">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <User className="h-4 w-4" />
          Account Information
        </h2>
        <div className="rounded-lg border bg-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Email</span>
            </div>
            <span className="text-sm font-medium">{user?.email}</span>
          </div>
          <Separator />
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Role</span>
            </div>
            <Badge variant="secondary" className="text-xs capitalize">
              {user?.role || 'Member'}
            </Badge>
          </div>
          <Separator />
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Email verified</span>
            </div>
            <div className="flex items-center gap-2">
              {user?.emailVerified ? (
                <Badge variant="default" className="gap-1 bg-emerald-600 text-xs">
                  <CheckCircle2 className="h-3 w-3" />
                  Verified
                </Badge>
              ) : (
                <>
                  <Badge variant="destructive" className="gap-1 text-xs">
                    <AlertCircle className="h-3 w-3" />
                    Not verified
                  </Badge>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 gap-1 text-xs"
                    onClick={() => resendVerification.mutate()}
                    disabled={resendVerification.isPending}
                  >
                    {resendVerification.isPending ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Send className="h-3 w-3" />
                    )}
                    Verify
                  </Button>
                </>
              )}
            </div>
          </div>
          <Separator />
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Two-factor auth</span>
            </div>
            <div className="flex items-center gap-2">
              {user?.mfaEnabled ? (
                <Badge variant="default" className="gap-1 bg-emerald-600 text-xs">
                  <CheckCircle2 className="h-3 w-3" />
                  Enabled
                </Badge>
              ) : (
                <>
                  <Badge variant="outline" className="text-xs">
                    Disabled
                  </Badge>
                  <Button size="sm" variant="outline" className="h-7 gap-1 text-xs" asChild>
                    <Link href="/dashboard/settings/security">
                      <ShieldCheck className="h-3 w-3" />
                      Enable
                    </Link>
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      </motion.div>

      {/* Change Password */}
      <motion.div variants={itemVariants} className="space-y-4">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <KeyRound className="h-4 w-4" />
          Change Password
        </h2>
        <form onSubmit={handleChangePassword} className="rounded-lg border bg-card p-4 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="currentPassword" className="text-xs">
              Current Password
            </Label>
            <div className="relative">
              <Input
                id="currentPassword"
                type={showCurrentPassword ? 'text' : 'password'}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
                className="pr-10"
              />
              <button
                type="button"
                onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {showCurrentPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="newPassword" className="text-xs">
              New Password
            </Label>
            <div className="relative">
              <Input
                id="newPassword"
                type={showNewPassword ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                minLength={8}
                className="pr-10"
              />
              <button
                type="button"
                onClick={() => setShowNewPassword(!showNewPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="confirmPassword" className="text-xs">
              Confirm New Password
            </Label>
            <Input
              id="confirmPassword"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              minLength={8}
            />
          </div>
          <Button
            type="submit"
            size="sm"
            disabled={
              changePassword.isPending || !currentPassword || !newPassword || !confirmPassword
            }
          >
            {changePassword.isPending ? 'Updating...' : 'Update Password'}
          </Button>
        </form>
      </motion.div>
    </motion.div>
  );
}
