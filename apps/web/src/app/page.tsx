'use client';

import { useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';

export default function HomePage() {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);

    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';
      await fetch(`${apiBase}/api/early-access`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      setSubmitted(true);
    } catch {
      // Silently handle — user sees no error, form stays
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center relative overflow-hidden">
      {/* Background effects */}
      <div className="absolute inset-0 pointer-events-none">
        <div
          className="absolute inset-0 opacity-[0.12]"
          style={{
            backgroundImage: 'radial-gradient(circle, #ffffff 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        />
        <div className="absolute top-1/4 left-1/3 w-[500px] h-[500px] bg-indigo-600/10 rounded-full blur-3xl" />
        <div className="absolute bottom-1/3 right-1/3 w-[400px] h-[400px] bg-emerald-500/[0.07] rounded-full blur-3xl" />
      </div>

      <div className="relative w-full max-w-lg mx-auto px-5 sm:px-8 text-center">
        {/* Logo */}
        <div className="inline-flex items-center gap-2.5 mb-12">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-emerald-500 flex items-center justify-center">
            <span className="text-white font-bold text-sm tracking-tight">DL</span>
          </div>
          <span className="text-xl font-bold tracking-tight text-white">DonorLens</span>
        </div>

        {/* Heading */}
        <h1 className="text-4xl sm:text-5xl xl:text-6xl font-bold tracking-[-0.04em] leading-[1.05] mb-5">
          Modern fundraising.
          <br />
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-violet-400 to-indigo-300">
            Coming soon.
          </span>
        </h1>

        <p className="text-slate-400 text-lg leading-relaxed max-w-md mx-auto mb-10">
          The nonprofit CRM built for mission-driven teams. Get early access and be the first to
          know when we launch.
        </p>

        {/* Form / Success */}
        {!submitted ? (
          <form
            onSubmit={handleSubmit}
            className="flex flex-col sm:flex-row gap-3 max-w-md mx-auto"
          >
            <input
              type="email"
              required
              placeholder="you@nonprofit.org"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="flex-1 bg-white/[0.05] border border-white/[0.10] rounded-xl px-4 py-3.5 text-white placeholder-slate-500 text-sm outline-none focus:border-indigo-500/50 focus:ring-1 focus:ring-indigo-500/30 transition-all"
            />
            <button
              type="submit"
              disabled={loading}
              className="group inline-flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-white font-semibold px-6 py-3.5 rounded-xl transition-all duration-200 shadow-xl shadow-emerald-500/25 hover:shadow-emerald-500/40 hover:-translate-y-0.5 disabled:hover:translate-y-0 whitespace-nowrap"
            >
              {loading ? 'Submitting...' : 'Get early access'}
              {!loading && (
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              )}
            </button>
          </form>
        ) : (
          <div className="inline-flex items-center gap-3 px-5 py-3.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10">
            <div className="w-7 h-7 rounded-full bg-emerald-500/20 flex items-center justify-center flex-shrink-0">
              <Check className="w-4 h-4 text-emerald-400" />
            </div>
            <p className="text-emerald-300 text-sm font-medium">
              You&apos;re on the list. We&apos;ll be in touch soon.
            </p>
          </div>
        )}

        <p className="mt-8 text-slate-600 text-xs">No spam. Unsubscribe anytime.</p>
      </div>
    </div>
  );
}
