'use client';

import { useEffect, useState, useCallback, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle2, XCircle } from 'lucide-react';
import { AuthLayout } from '../../../../components/auth/AuthLayout';
import { AgentDots } from '@/components/ui/agent-loader';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

type Status = 'loading' | 'success' | 'error';

async function verifyOtp(tokenHash: string, type: string): Promise<{ error?: string }> {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/verify`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: SUPABASE_ANON_KEY,
    },
    body: JSON.stringify({ token_hash: tokenHash, type }),
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({ error_description: 'Verification failed' }));
    return { error: body.error_description || body.msg || 'Verification failed' };
  }

  return {};
}

function AuthConfirmContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const tokenHash = searchParams.get('token_hash');
  const type = searchParams.get('type');

  const [status, setStatus] = useState<Status>('loading');
  const [errorMessage, setErrorMessage] = useState('');

  const verify = useCallback(async () => {
    if (!tokenHash || !type) {
      setStatus('error');
      setErrorMessage('Missing confirmation parameters. Please check your email link.');
      return;
    }

    const result = await verifyOtp(tokenHash, type);

    if (result.error) {
      setStatus('error');
      setErrorMessage(result.error);
    } else {
      setStatus('success');
      setTimeout(() => router.push('/login'), 3000);
    }
  }, [tokenHash, type, router]);

  useEffect(() => {
    verify();
  }, [verify]);

  if (status === 'loading') {
    return (
      <div className="space-y-4 text-center py-2">
        <AgentDots size="sm" />
        <div>
          <h2 className="text-lg font-bold text-white mb-1">Confirming your email</h2>
          <p className="text-slate-400 text-sm">Please wait a moment...</p>
        </div>
      </div>
    );
  }

  if (status === 'success') {
    return (
      <div className="space-y-5 text-center">
        <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center mx-auto">
          <CheckCircle2 className="h-6 w-6 text-emerald-400" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-white mb-1">Email confirmed!</h2>
          <p className="text-slate-400 text-sm leading-relaxed">
            Your email has been verified. Redirecting to sign in...
          </p>
        </div>
        <Link
          href="/login"
          className="inline-block text-indigo-400 hover:text-indigo-300 transition-colors text-sm font-medium"
        >
          Go to sign in now
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="text-center space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-red-500/15 border border-red-500/25 flex items-center justify-center mx-auto">
          <XCircle className="h-6 w-6 text-red-400" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-white mb-1">Confirmation failed</h2>
          <p className="text-slate-400 text-sm leading-relaxed">
            {errorMessage || 'This link may have expired or already been used.'}
          </p>
        </div>
      </div>
      <div className="space-y-2.5 text-center">
        <button
          onClick={() => {
            setStatus('loading');
            setErrorMessage('');
            verify();
          }}
          className="w-full rounded-lg border border-white/[0.09] bg-white/[0.04] px-4 py-2.5 text-sm font-medium text-white hover:bg-white/[0.08] transition-colors"
        >
          Try again
        </button>
        <div className="text-sm">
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

export default function AuthConfirmPage() {
  return (
    <AuthLayout title="Email confirmation" subtitle="Verifying your email address">
      <Suspense
        fallback={
          <div className="flex flex-col items-center gap-3 py-6">
            <AgentDots size="sm" />
            <p className="text-slate-400 text-sm">Loading...</p>
          </div>
        }
      >
        <AuthConfirmContent />
      </Suspense>
    </AuthLayout>
  );
}
