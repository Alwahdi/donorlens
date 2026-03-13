'use client';

import { ReactNode } from 'react';
import { motion } from 'framer-motion';
import Link from 'next/link';

interface AuthLayoutProps {
  children: ReactNode;
  title?: string;
  subtitle?: string;
}

export function AuthLayout({ children, title, subtitle }: AuthLayoutProps) {
  return (
    <div className="dark min-h-screen bg-slate-950 text-white flex">
      {/* ── Background decoration ───────────────── */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div
          className="absolute inset-0 opacity-[0.10]"
          style={{
            backgroundImage: 'radial-gradient(circle, #ffffff 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        />
        <div className="absolute -top-40 -left-40 w-[700px] h-[700px] bg-indigo-600/[0.08] rounded-full blur-3xl" />
        <div className="absolute -bottom-40 -right-40 w-[600px] h-[600px] bg-emerald-500/[0.05] rounded-full blur-3xl" />
      </div>

      {/* ── Centered form ───────────────────────── */}
      <div className="flex-1 relative flex flex-col items-center justify-center px-5 py-12 sm:px-8 min-h-screen">
        {/* Logo */}
        <div className="absolute top-6 left-5 sm:left-8">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-400 to-indigo-600 flex items-center justify-center">
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none">
                <circle cx="8" cy="8" r="3" fill="white" />
                <path d="M8 2L8 5" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
                <path d="M8 11L8 14" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
                <path d="M2 8L5 8" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
                <path d="M11 8L14 8" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </div>
            <span className="text-white font-bold tracking-tight text-sm">DonorLens</span>
          </Link>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.25, 0.1, 0.25, 1] }}
          className="w-full max-w-[360px]"
        >
          {/* Header */}
          {title && (
            <div className="mb-7">
              <h1 className="text-2xl font-bold text-white tracking-[-0.03em]">{title}</h1>
              {subtitle && (
                <p className="text-slate-400 text-sm mt-1.5 leading-relaxed">{subtitle}</p>
              )}
            </div>
          )}

          {/* Form card */}
          <div className="rounded-2xl border border-white/[0.09] bg-white/[0.03] backdrop-blur-xl p-6 shadow-2xl shadow-black/40">
            {children}
          </div>

          {/* Back to marketing link */}
          <p className="text-center text-slate-600 text-xs mt-6">
            <Link href="/" className="hover:text-slate-400 transition-colors">
              ← Back to donorLens.io
            </Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
}
