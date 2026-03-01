'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import Link from 'next/link';
import { ResetPasswordForm } from '../../features/auth/components/ResetPasswordForm';
import { Alert, AlertDescription } from '@dl/ui/components/ui/alert';
import { AuthLayout } from '../../components/auth/AuthLayout';
import { Loader2 } from 'lucide-react';

function ResetPasswordContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token');

  if (!token) {
    return (
      <div className="space-y-5 text-center">
        <div className="w-12 h-12 rounded-2xl bg-red-500/15 border border-red-500/25 flex items-center justify-center mx-auto">
          <svg
            className="w-6 h-6 text-red-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"
            />
          </svg>
        </div>
        <div>
          <h2 className="text-lg font-bold text-white mb-1.5">Invalid reset link</h2>
          <p className="text-slate-400 text-sm leading-relaxed">
            This password reset link is invalid or has expired.
          </p>
        </div>
        <Alert variant="destructive">
          <AlertDescription>
            Please request a new reset link from the forgot password page.
          </AlertDescription>
        </Alert>
        <Link
          href="/forgot-password"
          className="block w-full text-center text-sm text-indigo-400 hover:text-indigo-300 transition-colors mt-2"
        >
          Request a new link →
        </Link>
      </div>
    );
  }

  return <ResetPasswordForm token={token} />;
}

export default function ResetPasswordPage() {
  return (
    <AuthLayout title="Set a new password" subtitle="Choose a strong password for your account.">
      <Suspense
        fallback={
          <div className="flex flex-col items-center gap-3 py-4">
            <Loader2 className="h-6 w-6 animate-spin text-indigo-400" />
            <p className="text-slate-400 text-sm">Loading…</p>
          </div>
        }
      >
        <ResetPasswordContent />
      </Suspense>
    </AuthLayout>
  );
}
