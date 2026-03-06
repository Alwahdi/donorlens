'use client';

import { useEffect, useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@dl/ui/components/ui/button';
import { Input } from '@dl/ui/components/ui/input';
import { Alert, AlertDescription } from '@dl/ui/components/ui/alert';
import { useVerifyEmail, useResendVerification } from '../../hooks/useAuth';
import { Loader2, CheckCircle2, XCircle } from 'lucide-react';
import { AuthLayout } from '../../components/auth/AuthLayout';

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  // Supabase sends token_hash; our own links may send token
  const token = searchParams.get('token_hash') || searchParams.get('token');
  const [hasAttemptedVerification, setHasAttemptedVerification] = useState(false);
  const [resendEmail, setResendEmail] = useState('');

  const verifyEmail = useVerifyEmail();
  const resendVerification = useResendVerification();

  useEffect(() => {
    if (token && !hasAttemptedVerification) {
      setHasAttemptedVerification(true);
      verifyEmail.mutate(token);
    }
  }, [token, hasAttemptedVerification, verifyEmail]);

  // Email verification in progress
  if (token && verifyEmail.isPending) {
    return (
      <div className="space-y-4 text-center py-2">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-400 mx-auto" />
        <div>
          <h2 className="text-lg font-bold text-white mb-1">Verifying your email</h2>
          <p className="text-slate-400 text-sm">Please wait a moment…</p>
        </div>
      </div>
    );
  }

  // Email verification failed
  if (token && verifyEmail.isError) {
    return (
      <div className="space-y-5">
        <div className="text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-red-500/15 border border-red-500/25 flex items-center justify-center mx-auto">
            <XCircle className="h-6 w-6 text-red-400" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white mb-1">Verification failed</h2>
            <p className="text-slate-400 text-sm leading-relaxed">
              This link may have expired or already been used.
            </p>
          </div>
        </div>
        <Alert variant="destructive">
          <AlertDescription>
            {verifyEmail.error?.message || 'Email verification failed'}
          </AlertDescription>
        </Alert>
        <div className="space-y-2.5">
          <Button
            variant="outline"
            className="w-full"
            onClick={() => resendVerification.mutate(undefined)}
            disabled={resendVerification.isPending}
          >
            {resendVerification.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Resend verification email
          </Button>
          <div className="text-center text-sm">
            <Link
              href="/login"
              className="text-indigo-400 hover:text-indigo-300 transition-colors font-medium"
            >
              Back to sign in
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Email verification successful
  if (token && verifyEmail.isSuccess) {
    return (
      <div className="space-y-5 text-center">
        <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center mx-auto">
          <CheckCircle2 className="h-6 w-6 text-emerald-400" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-white mb-1">Email verified!</h2>
          <p className="text-slate-400 text-sm leading-relaxed">
            Your account is ready. Welcome to DonorLens.
          </p>
        </div>
        <Button
          asChild
          className="w-full bg-emerald-500 hover:bg-emerald-400 text-white font-semibold"
        >
          <Link href="/dashboard">Go to dashboard →</Link>
        </Button>
      </div>
    );
  }

  // No token — show resend form
  return (
    <div className="space-y-5">
      <div className="text-center space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-indigo-500/15 border border-indigo-500/25 flex items-center justify-center mx-auto">
          <svg
            className="w-6 h-6 text-indigo-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
            />
          </svg>
        </div>
        <div>
          <h2 className="text-lg font-bold text-white mb-1">Check your inbox</h2>
          <p className="text-slate-400 text-sm leading-relaxed">
            We sent a verification link to your email. Click it to activate your account.
          </p>
        </div>
      </div>

      {resendVerification.isSuccess && (
        <Alert>
          <AlertDescription>Verification email sent! Check your inbox.</AlertDescription>
        </Alert>
      )}
      {resendVerification.isError && (
        <Alert variant="destructive">
          <AlertDescription>
            {resendVerification.error?.message || 'Failed to resend verification email'}
          </AlertDescription>
        </Alert>
      )}

      <div className="space-y-3">
        <Input
          type="email"
          placeholder="Enter your email address"
          value={resendEmail}
          onChange={(e) => setResendEmail(e.target.value)}
          className="w-full"
        />
        <Button
          variant="outline"
          className="w-full"
          onClick={() => resendVerification.mutate(resendEmail || undefined)}
          disabled={resendVerification.isPending || !resendEmail}
        >
          {resendVerification.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Resend verification email
        </Button>
        <div className="text-center text-sm">
          <Link
            href="/login"
            className="text-indigo-400 hover:text-indigo-300 transition-colors font-medium"
          >
            Back to sign in
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <AuthLayout>
      <Suspense
        fallback={
          <div className="flex flex-col items-center gap-3 py-6">
            <Loader2 className="h-6 w-6 animate-spin text-indigo-400" />
            <p className="text-slate-400 text-sm">Loading…</p>
          </div>
        }
      >
        <VerifyEmailContent />
      </Suspense>
    </AuthLayout>
  );
}
