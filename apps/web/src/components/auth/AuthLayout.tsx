'use client';

import { ReactNode } from 'react';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { CheckCircle2, BarChart3, Users, ShieldCheck } from 'lucide-react';

interface AuthLayoutProps {
  children: ReactNode;
  title?: string;
  subtitle?: string;
}

const features = [
  {
    icon: Users,
    label: 'Complete Donor CRM',
    desc: '360° view of every relationship and giving history',
  },
  {
    icon: BarChart3,
    label: 'AI-Powered Analytics',
    desc: 'Surface trends and forecast giving automatically',
  },
  {
    icon: ShieldCheck,
    label: 'Enterprise Security',
    desc: 'SOC 2 Type II certified, HIPAA compliant',
  },
];

function MiniChartIllustration() {
  const bars = [45, 62, 51, 80, 70, 92, 78];
  return (
    <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-4 backdrop-blur-sm">
      <div className="flex items-center justify-between mb-3">
        <div>
          <p className="text-[10px] text-slate-500 uppercase tracking-wider">Donations YTD</p>
          <p className="text-white font-bold text-lg tracking-tight">$1.24M</p>
        </div>
        <div className="flex items-center gap-1.5 bg-emerald-500/15 border border-emerald-500/25 rounded-full px-2.5 py-1">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
          <span className="text-emerald-400 text-[10px] font-semibold">+22.4%</span>
        </div>
      </div>
      <svg viewBox="0 0 220 60" className="w-full h-12" preserveAspectRatio="none">
        <defs>
          <linearGradient id="authBarGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6366f1" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#6366f1" stopOpacity="0.2" />
          </linearGradient>
          <linearGradient id="authLineGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
          </linearGradient>
        </defs>
        {bars.map((h, i) => (
          <rect
            key={i}
            x={i * 32}
            y={60 - h * 0.58}
            width="24"
            height={h * 0.58}
            rx="4"
            fill="url(#authBarGrad)"
          />
        ))}
        <path
          d="M12,52 C44,44 76,36 108,30 C140,24 172,18 204,10"
          fill="none"
          stroke="#10b981"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M12,52 C44,44 76,36 108,30 C140,24 172,18 204,10 L204,60 L12,60 Z"
          fill="url(#authLineGrad)"
        />
        <circle cx="204" cy="10" r="3" fill="#10b981" />
        <circle cx="204" cy="10" r="5.5" fill="#10b981" fillOpacity="0.2" />
      </svg>
      <div className="flex justify-between mt-2">
        {['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul'].map((m) => (
          <span key={m} className="text-[9px] text-slate-600">
            {m}
          </span>
        ))}
      </div>
    </div>
  );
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

      {/* ── Left panel ──────────────────────────── */}
      <div className="hidden lg:flex lg:w-[54%] xl:w-[52%] relative overflow-hidden flex-shrink-0">
        {/* Panel bg */}
        <div className="absolute inset-0 bg-gradient-to-br from-indigo-950/70 via-slate-950 to-slate-950" />
        {/* Right edge gradient separator */}
        <div className="absolute right-0 inset-y-0 w-px bg-gradient-to-b from-transparent via-indigo-500/20 to-transparent" />
        {/* Inner glow */}
        <div className="absolute top-1/3 left-1/4 w-[400px] h-[400px] bg-indigo-600/[0.07] rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col justify-between p-10 xl:p-14 w-full">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-3 group w-fit">
            <div className="relative w-8 h-8">
              <div className="absolute inset-0 rounded-lg bg-indigo-500 opacity-20 blur-md group-hover:opacity-40 transition-opacity" />
              <div className="relative w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-400 to-indigo-600 flex items-center justify-center shadow-lg">
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                  <circle cx="8" cy="8" r="3" fill="white" />
                  <path d="M8 2L8 5" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
                  <path d="M8 11L8 14" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
                  <path d="M2 8L5 8" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
                  <path d="M11 8L14 8" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
              </div>
            </div>
            <span className="text-white font-bold tracking-[-0.03em] text-[15px]">DonorLens</span>
          </Link>

          {/* Main copy */}
          <div className="space-y-6">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-indigo-500/25 bg-indigo-500/10 text-indigo-300 text-[11px] font-medium mb-5">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-pulse" />
                Trusted by 1,200+ nonprofits worldwide
              </div>
              <h2 className="text-3xl xl:text-4xl font-bold tracking-[-0.04em] leading-[1.05] mb-3">
                Modern fundraising.
                <br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-violet-400 to-indigo-300">
                  Unmatched impact.
                </span>
              </h2>
              <p className="text-slate-400 text-[15px] leading-relaxed max-w-sm">
                The complete platform for donor management, events, and analytics — built
                exclusively for mission-driven organizations.
              </p>
            </div>

            {/* Mini chart */}
            <MiniChartIllustration />

            {/* Feature bullets */}
            <ul className="space-y-3">
              {features.map((f) => (
                <li key={f.label} className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-indigo-500/15 border border-indigo-500/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <f.icon className="w-4 h-4 text-indigo-400" />
                  </div>
                  <div>
                    <p className="text-white text-sm font-medium">{f.label}</p>
                    <p className="text-slate-500 text-xs leading-snug mt-0.5">{f.desc}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {/* Testimonial */}
          <div className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-5 backdrop-blur-sm">
            <div className="text-3xl leading-none text-white/10 font-serif mb-2 select-none">"</div>
            <p className="text-slate-300 text-sm leading-relaxed italic">
              DonorLens cut our reporting time by 70%. Our major gift officers spend time with
              donors, not spreadsheets.
            </p>
            <div className="flex items-center gap-2.5 mt-4 pt-3 border-t border-white/[0.06]">
              <div className="w-8 h-8 rounded-full bg-indigo-500/25 border border-indigo-500/35 flex items-center justify-center text-[11px] font-bold text-indigo-300 flex-shrink-0">
                PM
              </div>
              <div>
                <p className="text-white text-xs font-semibold">Priya Mehta</p>
                <p className="text-slate-500 text-[11px]">
                  Director of Development · Hope Foundation
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Right panel (form) ───────────────────── */}
      <div className="flex-1 relative flex flex-col items-center justify-center px-5 py-12 sm:px-8 min-h-screen">
        {/* Mobile logo */}
        <div className="absolute top-6 left-5 lg:hidden">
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
