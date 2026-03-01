import Link from 'next/link';
import {
  ArrowRight,
  Users,
  CalendarDays,
  BarChart3,
  ShieldCheck,
  Star,
  TrendingUp,
  Zap,
  Globe,
  ChevronRight,
} from 'lucide-react';
import { MarketingNav } from '@/components/marketing/MarketingNav';
import { MarketingFooter } from '@/components/marketing/MarketingFooter';

/* ─────────────────────────────────────────────
   Hero illustration — abstract SVG dashboard
───────────────────────────────────────────── */
function DashboardIllustration() {
  return (
    <div className="relative w-full max-w-2xl mx-auto">
      {/* Glow halos */}
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-indigo-500/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute top-2/3 right-0 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Main card */}
      <div className="relative rounded-2xl border border-white/[0.10] bg-white/[0.03] backdrop-blur-xl overflow-hidden shadow-2xl shadow-black/60">
        {/* Titlebar */}
        <div className="flex items-center gap-2 px-5 py-3.5 border-b border-white/[0.06] bg-white/[0.02]">
          <div className="flex gap-1.5">
            <div className="w-3 h-3 rounded-full bg-red-500/70" />
            <div className="w-3 h-3 rounded-full bg-yellow-500/70" />
            <div className="w-3 h-3 rounded-full bg-emerald-500/70" />
          </div>
          <div className="flex-1 mx-4">
            <div className="h-5 rounded-md bg-white/[0.05] mx-auto max-w-[200px] flex items-center justify-center">
              <span className="text-slate-500 text-[10px]">donorLens.app/dashboard</span>
            </div>
          </div>
        </div>

        {/* Dashboard body */}
        <div className="p-5 space-y-4">
          {/* Stats row */}
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: 'Total Raised', value: '$2.4M', delta: '+12.5%', color: 'text-emerald-400' },
              { label: 'Active Donors', value: '8,249', delta: '+340', color: 'text-indigo-400' },
              { label: 'Avg. Gift', value: '$291', delta: '+8.2%', color: 'text-emerald-400' },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-xl bg-white/[0.04] border border-white/[0.07] p-3.5"
              >
                <p className="text-[10px] text-slate-500 mb-1.5">{stat.label}</p>
                <p className="text-lg font-bold text-white tracking-tight">{stat.value}</p>
                <p className={`text-[10px] font-medium mt-0.5 ${stat.color}`}>{stat.delta}</p>
              </div>
            ))}
          </div>

          {/* Chart area */}
          <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-4">
            <div className="flex justify-between items-center mb-4">
              <span className="text-xs font-medium text-slate-400">Donation trends</span>
              <div className="flex gap-2">
                {['1M', '3M', '6M', '1Y'].map((t, i) => (
                  <span
                    key={t}
                    className={`text-[10px] px-2 py-0.5 rounded-md ${
                      i === 2 ? 'bg-indigo-500/20 text-indigo-400' : 'text-slate-600'
                    }`}
                  >
                    {t}
                  </span>
                ))}
              </div>
            </div>
            {/* SVG line chart */}
            <svg viewBox="0 0 400 80" className="w-full h-16" preserveAspectRatio="none">
              <defs>
                <linearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#6366f1" stopOpacity="0.3" />
                  <stop offset="100%" stopColor="#6366f1" stopOpacity="0" />
                </linearGradient>
                <linearGradient id="emeraldGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10b981" stopOpacity="0.25" />
                  <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
                </linearGradient>
              </defs>
              {/* Area fill */}
              <path
                d="M0,65 C30,55 60,40 100,35 C140,30 160,45 200,38 C240,31 270,20 300,18 C330,16 360,25 400,15 L400,80 L0,80 Z"
                fill="url(#chartGrad)"
              />
              <path
                d="M0,72 C40,68 80,60 120,55 C160,50 180,58 220,52 C260,46 300,35 340,32 C360,30 380,38 400,35 L400,80 L0,80 Z"
                fill="url(#emeraldGrad)"
              />
              {/* Lines */}
              <path
                d="M0,65 C30,55 60,40 100,35 C140,30 160,45 200,38 C240,31 270,20 300,18 C330,16 360,25 400,15"
                fill="none"
                stroke="#6366f1"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
              <path
                d="M0,72 C40,68 80,60 120,55 C160,50 180,58 220,52 C260,46 300,35 340,32 C360,30 380,38 400,35"
                fill="none"
                stroke="#10b981"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeDasharray="4 3"
              />
              {/* Data point */}
              <circle cx="300" cy="18" r="3" fill="#6366f1" />
              <circle cx="300" cy="18" r="5" fill="#6366f1" fillOpacity="0.2" />
            </svg>
          </div>

          {/* Recent donors list */}
          <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] overflow-hidden">
            <div className="px-4 py-2.5 border-b border-white/[0.06]">
              <span className="text-[11px] font-medium text-slate-400">Recent donors</span>
            </div>
            {[
              { name: 'Sarah Mitchell', amount: '$5,000', hue: '239 68 68' },
              { name: 'James Okonkwo', amount: '$1,200', hue: '234 179 8' },
              { name: 'Elena Vasquez', amount: '$800', hue: '16 185 129' },
            ].map((donor, i) => (
              <div
                key={donor.name}
                className="flex items-center gap-3 px-4 py-2.5 border-b border-white/[0.04] last:border-0"
              >
                <div
                  className="w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-bold text-white flex-shrink-0"
                  style={{
                    background: `rgb(${donor.hue} / 0.3)`,
                    border: `1px solid rgb(${donor.hue} / 0.4)`,
                  }}
                >
                  {donor.name[0]}
                </div>
                <span className="text-[11px] text-slate-300 flex-1 truncate">{donor.name}</span>
                <span className="text-[11px] font-semibold text-emerald-400">{donor.amount}</span>
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Floating badge cards */}
      <div className="absolute -left-8 top-1/3 hidden lg:block">
        <div className="rounded-xl bg-slate-900/90 border border-white/[0.10] backdrop-blur-xl p-3.5 shadow-xl w-44">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-6 h-6 rounded-lg bg-emerald-500/20 flex items-center justify-center">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
            </div>
            <span className="text-[11px] font-semibold text-white">Retention</span>
          </div>
          <p className="text-2xl font-bold text-white tracking-tight">94.2%</p>
          <p className="text-[10px] text-emerald-400 mt-0.5">+3.1% vs last year</p>
        </div>
      </div>

      <div className="absolute -right-8 bottom-1/4 hidden lg:block">
        <div className="rounded-xl bg-slate-900/90 border border-white/[0.10] backdrop-blur-xl p-3.5 shadow-xl w-44">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-6 h-6 rounded-lg bg-indigo-500/20 flex items-center justify-center">
              <Zap className="w-3.5 h-3.5 text-indigo-400" />
            </div>
            <span className="text-[11px] font-semibold text-white">AI Insights</span>
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            3 donors likely to lapse this month
          </p>
          <div className="mt-2 flex gap-1">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="w-6 h-6 rounded-full bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-[8px] font-bold text-indigo-400"
              >
                {n}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────
   Feature cards
───────────────────────────────────────────── */
const features = [
  {
    icon: Users,
    title: 'Donor CRM',
    desc: 'A 360° view of every relationship. Track giving history, communications, and engagement in one place.',
    color: 'from-indigo-500/20 to-indigo-500/5',
    iconColor: 'text-indigo-400',
    iconBg: 'bg-indigo-500/15',
  },
  {
    icon: CalendarDays,
    title: 'Event Management',
    desc: 'Plan galas, drives, and fundraisers. Manage attendees, tickets, and check-in with a click.',
    color: 'from-emerald-500/20 to-emerald-500/5',
    iconColor: 'text-emerald-400',
    iconBg: 'bg-emerald-500/15',
  },
  {
    icon: BarChart3,
    title: 'Analytics',
    desc: 'Surface trends, forecast giving, and benchmark performance across campaigns automatically.',
    color: 'from-violet-500/20 to-violet-500/5',
    iconColor: 'text-violet-400',
    iconBg: 'bg-violet-500/15',
  },
  {
    icon: ShieldCheck,
    title: 'Compliance Ready',
    desc: 'Built-in verification workflows, audit logs, and role-based access for peace of mind.',
    color: 'from-sky-500/20 to-sky-500/5',
    iconColor: 'text-sky-400',
    iconBg: 'bg-sky-500/15',
  },
];

/* ─────────────────────────────────────────────
   Testimonials
───────────────────────────────────────────── */
const testimonials = [
  {
    quote:
      'DonorLens cut our reporting time by 70%. Our major gift officers spend time with donors, not spreadsheets.',
    name: 'Priya Mehta',
    role: 'Director of Development',
    org: 'Hope Foundation',
    hue: '99 102 241',
  },
  {
    quote:
      'The event tools alone are worth it. We ran our largest gala ever and sold out in 48 hours.',
    name: 'Marcus DeLeon',
    role: 'Executive Director',
    org: 'Coastal Community Fund',
    hue: '16 185 129',
  },
  {
    quote:
      'Finally a CRM built for nonprofits, not cobbled together from Salesforce. Night and day.',
    name: 'Amara Osei',
    role: 'VP of Philanthropy',
    org: 'Urban Futures Institute',
    hue: '139 92 246',
  },
];

/* ─────────────────────────────────────────────
   Page
───────────────────────────────────────────── */
export default function HomePage() {
  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <MarketingNav />

      {/* ── HERO ─────────────────────────────────── */}
      <section className="relative min-h-screen flex items-center overflow-hidden">
        {/* Background decoration */}
        <div className="absolute inset-0 pointer-events-none">
          {/* Dot grid */}
          <div
            className="absolute inset-0 opacity-[0.15]"
            style={{
              backgroundImage: 'radial-gradient(circle, #ffffff 1px, transparent 1px)',
              backgroundSize: '28px 28px',
            }}
          />
          {/* Gradient halos */}
          <div className="absolute top-1/4 left-1/4 w-[600px] h-[600px] bg-indigo-600/10 rounded-full blur-3xl" />
          <div className="absolute bottom-1/4 right-1/4 w-[400px] h-[400px] bg-emerald-500/[0.08] rounded-full blur-3xl" />
          {/* Top fade */}
          <div className="absolute top-0 inset-x-0 h-20 bg-gradient-to-b from-slate-950 to-transparent" />
          {/* Bottom fade */}
          <div className="absolute bottom-0 inset-x-0 h-32 bg-gradient-to-t from-slate-950 to-transparent" />
        </div>

        <div className="relative max-w-7xl mx-auto px-5 sm:px-8 pt-24 pb-16">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            {/* Left: copy */}
            <div>
              {/* Badge */}
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-indigo-500/30 bg-indigo-500/10 text-indigo-300 text-xs font-medium mb-8">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-pulse" />
                Trusted by 1,200+ nonprofits worldwide
              </div>

              <h1 className="text-5xl sm:text-6xl xl:text-7xl font-bold tracking-[-0.04em] leading-[0.95] mb-6">
                Modern fundraising.
                <br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-violet-400 to-indigo-300">
                  Unmatched impact.
                </span>
              </h1>

              <p className="text-slate-400 text-lg sm:text-xl leading-relaxed max-w-lg mb-10">
                DonorLens gives your team a complete picture of every donor relationship — from
                first gift to lifelong champion. Built exclusively for mission-driven organizations.
              </p>

              <div className="flex flex-wrap gap-3">
                <Link
                  href="/register"
                  className="group inline-flex items-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-white font-semibold px-6 py-3.5 rounded-xl transition-all duration-200 shadow-xl shadow-emerald-500/25 hover:shadow-emerald-500/40 hover:-translate-y-0.5"
                >
                  Start free — no card required
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                </Link>
                <Link
                  href="/features"
                  className="inline-flex items-center gap-2 bg-white/[0.05] hover:bg-white/[0.08] border border-white/[0.10] text-white font-medium px-6 py-3.5 rounded-xl transition-all duration-200"
                >
                  See all features
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </Link>
              </div>

              {/* Social proof avatars */}
              <div className="flex items-center gap-3 mt-10">
                <div className="flex -space-x-2.5">
                  {['ED', 'PM', 'AO', 'JK', 'SR'].map((initials, i) => {
                    const hues = [
                      '99 102 241',
                      '16 185 129',
                      '139 92 246',
                      '234 179 8',
                      '239 68 68',
                    ];
                    return (
                      <div
                        key={initials}
                        className="w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-bold text-white ring-2 ring-slate-950"
                        style={{
                          background: `rgb(${hues[i]} / 0.4)`,
                          border: `1px solid rgb(${hues[i]} / 0.5)`,
                        }}
                      >
                        {initials}
                      </div>
                    );
                  })}
                </div>
                <div>
                  <div className="flex items-center gap-0.5 mb-0.5">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star key={s} className="w-3 h-3 text-yellow-400 fill-yellow-400" />
                    ))}
                  </div>
                  <p className="text-slate-500 text-xs">Loved by 1,200+ organizations</p>
                </div>
              </div>
            </div>

            {/* Right: illustration */}
            <div className="relative">
              <DashboardIllustration />
            </div>
          </div>
        </div>
      </section>

      {/* ── STATS BAR ────────────────────────────── */}
      <section className="border-y border-white/[0.06] bg-white/[0.02]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-10">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-8">
            {[
              { value: '1,200+', label: 'Organizations' },
              { value: '$4.8B+', label: 'Donations tracked' },
              { value: '18M+', label: 'Donor records' },
              { value: '99.9%', label: 'Uptime SLA' },
            ].map((stat) => (
              <div key={stat.label} className="text-center">
                <p className="text-3xl sm:text-4xl font-bold tracking-tight text-white mb-1">
                  {stat.value}
                </p>
                <p className="text-slate-500 text-sm">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── FEATURES ─────────────────────────────── */}
      <section className="py-28 px-5 sm:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <p className="text-indigo-400 text-sm font-semibold uppercase tracking-widest mb-3">
              Platform
            </p>
            <h2 className="text-4xl sm:text-5xl font-bold tracking-[-0.03em] mb-4">
              Everything your team needs
            </h2>
            <p className="text-slate-400 text-lg max-w-2xl mx-auto">
              One platform. Zero spreadsheets. Infinite impact.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {features.map((f) => (
              <div
                key={f.title}
                className="group relative rounded-2xl border border-white/[0.07] bg-white/[0.02] hover:bg-white/[0.04] p-6 transition-all duration-300 hover:border-white/[0.12] overflow-hidden"
              >
                {/* gradient bg on hover */}
                <div
                  className={`absolute inset-0 bg-gradient-to-br ${f.color} opacity-0 group-hover:opacity-100 transition-opacity duration-300`}
                />

                <div className="relative">
                  <div
                    className={`w-10 h-10 rounded-xl ${f.iconBg} flex items-center justify-center mb-5`}
                  >
                    <f.icon className={`w-5 h-5 ${f.iconColor}`} />
                  </div>
                  <h3 className="text-white font-semibold text-lg mb-2 tracking-tight">
                    {f.title}
                  </h3>
                  <p className="text-slate-500 text-sm leading-relaxed">{f.desc}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="text-center mt-8">
            <Link
              href="/features"
              className="inline-flex items-center gap-1.5 text-indigo-400 hover:text-indigo-300 text-sm font-medium transition-colors"
            >
              Explore all features <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* ── HOW IT WORKS ─────────────────────────── */}
      <section className="py-24 px-5 sm:px-8 border-y border-white/[0.06] bg-white/[0.015]">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-16">
            <p className="text-emerald-400 text-sm font-semibold uppercase tracking-widest mb-3">
              How it works
            </p>
            <h2 className="text-4xl sm:text-5xl font-bold tracking-[-0.03em]">
              Up and running in minutes
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-8 relative">
            {/* connecting line */}
            <div className="hidden md:block absolute top-8 left-[16.5%] right-[16.5%] h-px bg-gradient-to-r from-indigo-500/40 via-violet-500/40 to-emerald-500/40" />

            {[
              {
                step: '01',
                title: 'Connect your data',
                desc: 'Import from any existing CRM or spreadsheet. We handle the heavy lifting.',
                color: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30',
              },
              {
                step: '02',
                title: 'Configure your workspace',
                desc: 'Set up your team, roles, and campaigns in minutes using our guided onboarding.',
                color: 'bg-violet-500/20 text-violet-300 border-violet-500/30',
              },
              {
                step: '03',
                title: 'Grow your mission',
                desc: 'Use AI-powered insights and automation to engage donors and increase retention.',
                color: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
              },
            ].map((item) => (
              <div key={item.step} className="flex flex-col items-center text-center">
                <div
                  className={`w-16 h-16 rounded-2xl border ${item.color} flex items-center justify-center mb-6 text-xl font-bold`}
                >
                  {item.step}
                </div>
                <h3 className="text-white font-semibold text-lg mb-2 tracking-tight">
                  {item.title}
                </h3>
                <p className="text-slate-400 text-sm leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── TESTIMONIALS ─────────────────────────── */}
      <section className="py-28 px-5 sm:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <p className="text-violet-400 text-sm font-semibold uppercase tracking-widest mb-3">
              Social proof
            </p>
            <h2 className="text-4xl sm:text-5xl font-bold tracking-[-0.03em]">
              Trusted by people who care
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-5">
            {testimonials.map((t) => (
              <div
                key={t.name}
                className="relative rounded-2xl border border-white/[0.07] bg-white/[0.02] p-7 hover:border-white/[0.12] hover:bg-white/[0.04] transition-all duration-300"
              >
                {/* quote mark */}
                <div className="text-5xl font-serif leading-none text-white/10 mb-4 select-none">
                  "
                </div>
                <p className="text-slate-300 text-[15px] leading-relaxed mb-6">{t.quote}</p>
                <div className="flex items-center gap-3 pt-4 border-t border-white/[0.06]">
                  <div
                    className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold text-white flex-shrink-0"
                    style={{
                      background: `rgb(${t.hue} / 0.25)`,
                      border: `1px solid rgb(${t.hue} / 0.4)`,
                    }}
                  >
                    {t.name
                      .split(' ')
                      .map((w) => w[0])
                      .join('')}
                  </div>
                  <div>
                    <p className="text-white text-sm font-semibold">{t.name}</p>
                    <p className="text-slate-500 text-xs">
                      {t.role} · {t.org}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── INTEGRATIONS ─────────────────────────── */}
      <section className="py-16 px-5 sm:px-8 border-y border-white/[0.06] bg-white/[0.015]">
        <div className="max-w-4xl mx-auto text-center">
          <p className="text-slate-500 text-sm mb-8">Integrates with the tools you already use</p>
          <div className="flex flex-wrap justify-center items-center gap-6 sm:gap-10">
            {['Stripe', 'Salesforce', 'Mailchimp', 'QuickBooks', 'Zapier', 'Slack'].map((brand) => (
              <div
                key={brand}
                className="text-slate-600 hover:text-slate-400 text-sm font-semibold tracking-wide transition-colors"
              >
                {brand}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── FINAL CTA ────────────────────────────── */}
      <section className="py-28 px-5 sm:px-8">
        <div className="max-w-4xl mx-auto">
          <div className="relative rounded-3xl border border-white/[0.08] overflow-hidden">
            {/* BG gradient */}
            <div className="absolute inset-0 bg-gradient-to-br from-indigo-950/80 via-slate-950 to-slate-950" />
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-indigo-600/15 rounded-full blur-3xl" />

            <div className="relative px-8 sm:px-16 py-16 sm:py-20 text-center">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-indigo-500/15 border border-indigo-500/25 text-indigo-300 text-xs font-medium mb-6">
                <Globe className="w-3 h-3" />
                Free for organizations under $500K ARR
              </div>
              <h2 className="text-4xl sm:text-5xl xl:text-6xl font-bold tracking-[-0.04em] mb-5">
                Ready to grow
                <br />
                your mission?
              </h2>
              <p className="text-slate-400 text-lg mb-10 max-w-xl mx-auto">
                Join 1,200+ nonprofits who have modernized their fundraising with DonorLens. No
                contracts. Cancel anytime.
              </p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <Link
                  href="/register"
                  className="group inline-flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-white font-semibold px-8 py-4 rounded-xl text-lg transition-all duration-200 shadow-xl shadow-emerald-500/25 hover:shadow-emerald-500/40 hover:-translate-y-0.5"
                >
                  Start for free
                  <ArrowRight className="w-5 h-5 group-hover:translate-x-0.5 transition-transform" />
                </Link>
                <Link
                  href="/pricing"
                  className="inline-flex items-center justify-center gap-2 bg-white/[0.06] hover:bg-white/[0.10] border border-white/[0.10] text-white font-medium px-8 py-4 rounded-xl text-lg transition-all duration-200"
                >
                  View pricing
                </Link>
              </div>
              <p className="mt-6 text-slate-600 text-sm">
                No credit card required · SOC 2 certified · HIPAA compliant
              </p>
            </div>
          </div>
        </div>
      </section>
      <MarketingFooter />
    </div>
  );
}
