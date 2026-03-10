import Link from 'next/link';
import {
  ArrowRight,
  Users,
  CalendarDays,
  BarChart3,
  ShieldCheck,
  Zap,
  Mail,
  FileText,
  Globe,
  Search,
  Bell,
  Lock,
  Workflow,
  PieChart,
  Tags,
} from 'lucide-react';
import { MarketingNav } from '@/components/marketing/MarketingNav';
import { MarketingFooter } from '@/components/marketing/MarketingFooter';

/* ── SVG mockups for alternating sections ──── */

function DonorCRMIllustration() {
  return (
    <svg viewBox="0 0 480 340" className="w-full" fill="none">
      {/* Card bg */}
      <rect
        width="480"
        height="340"
        rx="16"
        fill="white"
        fillOpacity="0.03"
        stroke="white"
        strokeOpacity="0.08"
      />
      {/* Left sidebar */}
      <rect x="0" y="0" width="140" height="340" rx="16" fill="white" fillOpacity="0.03" />
      {/* Sidebar items */}
      {[60, 96, 132, 168, 204].map((y, i) => (
        <g key={y}>
          <rect
            x="16"
            y={y}
            width="108"
            height="28"
            rx="8"
            fill={i === 0 ? '#6366f1' : 'white'}
            fillOpacity={i === 0 ? '0.2' : '0.04'}
          />
          <circle
            cx="30"
            cy={y + 14}
            r="6"
            fill={i === 0 ? '#6366f1' : 'white'}
            fillOpacity={i === 0 ? '0.6' : '0.2'}
          />
          <rect
            x="44"
            y={y + 9}
            width={[50, 40, 55, 35, 45][i]}
            height="10"
            rx="5"
            fill="white"
            fillOpacity={i === 0 ? '0.6' : '0.2'}
          />
        </g>
      ))}
      {/* Main area */}
      {/* Donor card header */}
      <circle
        cx="192"
        cy="56"
        r="28"
        fill="#6366f1"
        fillOpacity="0.2"
        stroke="#6366f1"
        strokeOpacity="0.4"
      />
      <text x="192" y="62" textAnchor="middle" fill="#818cf8" fontSize="18" fontWeight="700">
        PM
      </text>
      <rect x="232" y="38" width="120" height="12" rx="6" fill="white" fillOpacity="0.5" />
      <rect x="232" y="56" width="80" height="10" rx="5" fill="white" fillOpacity="0.2" />
      <rect x="232" y="70" width="95" height="10" rx="5" fill="#10b981" fillOpacity="0.4" />
      {/* Stat badges */}
      {[
        { x: 162, label: 'Total given', val: '$42,000', c: '#6366f1' },
        { x: 282, label: 'Gifts', val: '18', c: '#10b981' },
        { x: 370, label: 'Last gift', val: '12 days ago', c: '#f59e0b' },
      ].map((s) => (
        <g key={s.label}>
          <rect
            x={s.x}
            y="104"
            width="82"
            height="52"
            rx="10"
            fill="white"
            fillOpacity="0.03"
            stroke="white"
            strokeOpacity="0.07"
          />
          <rect x={s.x + 8} y="114" width="40" height="8" rx="4" fill="white" fillOpacity="0.2" />
          <text x={s.x + 8} y="148" fill={s.c} fontSize="13" fontWeight="700">
            {s.val}
          </text>
        </g>
      ))}
      {/* Timeline */}
      <rect
        x="162"
        y="172"
        width="290"
        height="148"
        rx="12"
        fill="white"
        fillOpacity="0.02"
        stroke="white"
        strokeOpacity="0.06"
      />
      <rect x="178" y="184" width="80" height="10" rx="5" fill="white" fillOpacity="0.3" />
      {[0, 1, 2, 3].map((i) => (
        <g key={i}>
          <circle
            cx="186"
            cy={214 + i * 28}
            r="5"
            fill={['#6366f1', '#10b981', '#6366f1', '#f59e0b'][i]}
            fillOpacity="0.7"
          />
          <rect
            x="198"
            y={207 + i * 28}
            width={[110, 80, 130, 90][i]}
            height="10"
            rx="5"
            fill="white"
            fillOpacity="0.25"
          />
          <rect
            x="198"
            y={220 + i * 28}
            width={[70, 55, 90, 60][i]}
            height="8"
            rx="4"
            fill="white"
            fillOpacity="0.1"
          />
        </g>
      ))}
    </svg>
  );
}

function EventsIllustration() {
  const events = [
    { title: 'Spring Gala', date: 'Mar 15', tickets: '340/400', color: '#6366f1' },
    { title: 'Golf Tournament', date: 'Apr 2', tickets: '88/120', color: '#10b981' },
    { title: 'Donor Luncheon', date: 'Apr 18', tickets: '45/60', color: '#f59e0b' },
  ];
  return (
    <svg viewBox="0 0 480 340" className="w-full" fill="none">
      <rect
        width="480"
        height="340"
        rx="16"
        fill="white"
        fillOpacity="0.03"
        stroke="white"
        strokeOpacity="0.08"
      />
      {/* Calendar grid header */}
      {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d, i) => (
        <text
          key={d}
          x={24 + i * 62}
          y="36"
          fill="white"
          fillOpacity="0.3"
          fontSize="10"
          fontWeight="600"
        >
          {d}
        </text>
      ))}
      {/* Calendar rows */}
      {[1, 2, 3, 4].map((row) =>
        [1, 2, 3, 4, 5, 6, 7].map((col, ci) => {
          const day = (row - 1) * 7 + ci + 1;
          const isEvent = [15, 17, 18].includes(day);
          return (
            <g key={`${row}-${col}`}>
              <rect
                x={16 + ci * 62}
                y={44 + (row - 1) * 52}
                width="54"
                height="42"
                rx="8"
                fill={isEvent ? '#6366f1' : 'white'}
                fillOpacity={isEvent ? '0.15' : '0.03'}
                stroke={isEvent ? '#6366f1' : 'white'}
                strokeOpacity={isEvent ? '0.4' : '0.06'}
              />
              <text
                x={16 + ci * 62 + 27}
                y={44 + (row - 1) * 52 + 26}
                textAnchor="middle"
                fill="white"
                fillOpacity={isEvent ? '0.9' : '0.35'}
                fontSize="13"
                fontWeight={isEvent ? '700' : '400'}
              >
                {day <= 31 ? day : ''}
              </text>
            </g>
          );
        })
      )}
      {/* Event list panel overlay */}
      <rect
        x="280"
        y="44"
        width="184"
        height="250"
        rx="12"
        fill="#0f172a"
        fillOpacity="0.95"
        stroke="white"
        strokeOpacity="0.10"
      />
      <rect x="296" y="60" width="80" height="10" rx="5" fill="white" fillOpacity="0.3" />
      {events.map((ev, i) => (
        <g key={ev.title}>
          <rect
            x="296"
            y={86 + i * 66}
            width="152"
            height="52"
            rx="10"
            fill={ev.color}
            fillOpacity="0.08"
            stroke={ev.color}
            strokeOpacity="0.25"
          />
          <rect
            x="300"
            y={90 + i * 66}
            width="4"
            height="44"
            rx="2"
            fill={ev.color}
            fillOpacity="0.8"
          />
          <text
            x="314"
            y={108 + i * 66}
            fill="white"
            fillOpacity="0.8"
            fontSize="11"
            fontWeight="600"
          >
            {ev.title}
          </text>
          <text x="314" y={122 + i * 66} fill="white" fillOpacity="0.4" fontSize="10">
            {ev.date}
          </text>
          <rect
            x="380"
            y={90 + i * 66}
            width="62"
            height="20"
            rx="6"
            fill={ev.color}
            fillOpacity="0.15"
          />
          <text
            x="411"
            y={104 + i * 66}
            fill={ev.color}
            fontSize="9"
            fontWeight="600"
            textAnchor="middle"
          >
            {ev.tickets}
          </text>
        </g>
      ))}
    </svg>
  );
}

function AnalyticsIllustration() {
  const bars = [40, 65, 52, 80, 68, 90, 75];
  const bw = 38;
  return (
    <svg viewBox="0 0 480 340" className="w-full" fill="none">
      <defs>
        <linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#6366f1" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#6366f1" stopOpacity="0.3" />
        </linearGradient>
        <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#10b981" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect
        width="480"
        height="340"
        rx="16"
        fill="white"
        fillOpacity="0.03"
        stroke="white"
        strokeOpacity="0.08"
      />
      {/* Stats top row */}
      {[
        { label: 'YTD Raised', val: '$1.24M', delta: '+22%' },
        { label: 'Donors', val: '8,249', delta: '+340' },
        { label: 'Retention', val: '94.2%', delta: '+3.1%' },
      ].map((s, i) => (
        <g key={s.label}>
          <rect
            x={16 + i * 150}
            y="16"
            width="138"
            height="60"
            rx="10"
            fill="white"
            fillOpacity="0.04"
            stroke="white"
            strokeOpacity="0.07"
          />
          <rect
            x={28 + i * 150}
            y="28"
            width="80"
            height="9"
            rx="4"
            fill="white"
            fillOpacity="0.2"
          />
          <text
            x={28 + i * 150}
            y="60"
            fill="white"
            fillOpacity="0.8"
            fontSize="16"
            fontWeight="700"
          >
            {s.val}
          </text>
          <text x={100 + i * 150} y="60" fill="#10b981" fontSize="10" fontWeight="600">
            {s.delta}
          </text>
        </g>
      ))}
      {/* Bar chart */}
      {bars.map((h, i) => (
        <g key={i}>
          <rect
            x={20 + i * 54}
            y={100 + (100 - h)}
            width={bw}
            height={h}
            rx="6"
            fill="url(#barGrad)"
          />
          <rect
            x={20 + i * 54}
            y={100 + (100 - h)}
            width={bw}
            height="4"
            rx="3"
            fill="#818cf8"
            fillOpacity="0.8"
          />
        </g>
      ))}
      {/* Horizontal lines */}
      {[25, 50, 75, 100].map((pct) => (
        <line
          key={pct}
          x1="20"
          y1={200 - pct}
          x2="460"
          y2={200 - pct}
          stroke="white"
          strokeOpacity="0.06"
          strokeWidth="1"
        />
      ))}
      {/* Line chart overlay */}
      <path
        d="M39,260 C80,250 120,240 160,235 C200,230 240,238 280,225 C320,212 360,200 400,190 C430,183 455,188 460,185"
        fill="none"
        stroke="#10b981"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M39,260 C80,250 120,240 160,235 C200,230 240,238 280,225 C320,212 360,200 400,190 C430,183 455,188 460,185 L460,290 L39,290 Z"
        fill="url(#areaGrad)"
      />
      {/* Donut chart bottom right */}
      <circle
        cx="420"
        cy="260"
        r="50"
        fill="none"
        stroke="white"
        strokeOpacity="0.05"
        strokeWidth="20"
      />
      <circle
        cx="420"
        cy="260"
        r="50"
        fill="none"
        stroke="#6366f1"
        strokeOpacity="0.5"
        strokeWidth="20"
        strokeDasharray="188 126"
        strokeDashoffset="47"
        strokeLinecap="round"
      />
      <circle
        cx="420"
        cy="260"
        r="50"
        fill="none"
        stroke="#10b981"
        strokeOpacity="0.5"
        strokeWidth="20"
        strokeDasharray="70 244"
        strokeDashoffset="-141"
        strokeLinecap="round"
      />
      <text x="420" y="255" textAnchor="middle" fill="white" fillOpacity="0.6" fontSize="10">
        Channels
      </text>
      <text
        x="420"
        y="270"
        textAnchor="middle"
        fill="white"
        fillOpacity="0.8"
        fontSize="13"
        fontWeight="700"
      >
        6 types
      </text>
    </svg>
  );
}

/* ── Core feature sections (alternating) ────── */
const mainFeatures = [
  {
    tag: 'Donor CRM',
    icon: Users,
    iconColor: 'text-indigo-400',
    iconBg: 'bg-indigo-500/15',
    headline: 'Know every donor. Build every relationship.',
    body: 'DonorLens gives you a complete, real-time view of every person who has ever given to your cause. Track giving history, communication logs, wealth signals, and personal preferences — all in one clean, searchable profile.',
    points: [
      'Timeline of every gift, communication, and interaction',
      'Smart segments based on giving behavior and capacity',
      'Relationship mapping across family and board members',
      'AI-powered gift capacity scoring',
    ],
    illustration: <DonorCRMIllustration />,
    imgRight: false,
    tagColor: 'text-indigo-400 bg-indigo-500/15 border-indigo-500/25',
  },
  {
    tag: 'Events',
    icon: CalendarDays,
    iconColor: 'text-emerald-400',
    iconBg: 'bg-emerald-500/15',
    headline: 'Run events that fill seats and raise more.',
    body: 'From intimate donor luncheons to thousand-person galas, DonorLens handles every detail. Sell tickets, manage attendees, track check-ins, and tie every event directly back to your donor CRM — automatically.',
    points: [
      'Multi-tier ticketing with Stripe-powered checkout',
      'Real-time attendee list and QR check-in',
      'Auto-tag event attendees to donor profiles',
      'Post-event analytics and follow-up automation',
    ],
    illustration: <EventsIllustration />,
    imgRight: true,
    tagColor: 'text-emerald-400 bg-emerald-500/15 border-emerald-500/25',
  },
  {
    tag: 'Analytics',
    icon: BarChart3,
    iconColor: 'text-violet-400',
    iconBg: 'bg-violet-500/15',
    headline: 'Surface the insights that actually matter.',
    body: "Stop guessing and start knowing. DonorLens's analytics engine surfaces retention risks, forecasts year-end giving, and benchmarks your performance — so you can make data-driven decisions, not gut-feel ones.",
    points: [
      'Retention cohort analysis and at-risk alerts',
      'Campaign performance vs. goal tracking',
      'Giving channel attribution (online, events, mail)',
      'Year-over-year donor trends and projections',
    ],
    illustration: <AnalyticsIllustration />,
    imgRight: false,
    tagColor: 'text-violet-400 bg-violet-500/15 border-violet-500/25',
  },
];

/* ── Supporting features grid ───────────────── */
const supportingFeatures = [
  {
    icon: Workflow,
    title: 'Automation',
    desc: 'Trigger personalized thank-you emails, reminders, and follow-ups without lifting a finger.',
    color: 'text-indigo-400',
    bg: 'bg-indigo-500/10',
  },
  {
    icon: Mail,
    title: 'Email tools',
    desc: 'Beautiful, branded email campaigns with open/click tracking built right in.',
    color: 'text-sky-400',
    bg: 'bg-sky-500/10',
  },
  {
    icon: FileText,
    title: 'Gift receipts',
    desc: 'IRS-compliant tax receipts generated and delivered instantly for every donation.',
    color: 'text-emerald-400',
    bg: 'bg-emerald-500/10',
  },
  {
    icon: Tags,
    title: 'Campaigns',
    desc: 'Launch unlimited campaigns with custom pages, goals, and donor targeting.',
    color: 'text-violet-400',
    bg: 'bg-violet-500/10',
  },
  {
    icon: PieChart,
    title: 'Reporting',
    desc: 'Board-ready reports with one click — export to PDF or share a live link.',
    color: 'text-orange-400',
    bg: 'bg-orange-500/10',
  },
  {
    icon: Search,
    title: 'Prospect research',
    desc: 'AI-assisted wealth screening helps you identify and prioritize major gift prospects.',
    color: 'text-yellow-400',
    bg: 'bg-yellow-500/10',
  },
  {
    icon: Bell,
    title: 'Smart alerts',
    desc: 'Get notified when a major donor goes quiet, a campaign lags, or a gift is disputed.',
    color: 'text-red-400',
    bg: 'bg-red-500/10',
  },
  {
    icon: Lock,
    title: 'Role-based access',
    desc: 'Granular permissions so every team member sees exactly what they need — nothing more.',
    color: 'text-slate-400',
    bg: 'bg-slate-500/10',
  },
  {
    icon: Globe,
    title: 'Public campaign pages',
    desc: 'Shareable, branded donation pages with custom URLs your donors will trust.',
    color: 'text-teal-400',
    bg: 'bg-teal-500/10',
  },
  {
    icon: ShieldCheck,
    title: 'Compliance',
    desc: 'SOC 2 Type II. HIPAA. Full audit logs. Designed for regulated organizations.',
    color: 'text-indigo-400',
    bg: 'bg-indigo-500/10',
  },
  {
    icon: Zap,
    title: 'AI-powered Stream',
    desc: 'Ask questions in plain English — get answers about your donors, campaigns, and performance instantly.',
    color: 'text-amber-400',
    bg: 'bg-amber-500/10',
  },
  {
    icon: Users,
    title: 'Team management',
    desc: 'Invite your whole development team, set roles, and collaborate on donors together.',
    color: 'text-emerald-400',
    bg: 'bg-emerald-500/10',
  },
];

export default function FeaturesPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <MarketingNav />
      {/* ── Header ───────────────────────────────── */}
      <section className="relative pt-32 pb-24 px-5 sm:px-8 text-center overflow-hidden">
        <div className="absolute inset-0 pointer-events-none">
          <div
            className="absolute inset-0 opacity-[0.12]"
            style={{
              backgroundImage: 'radial-gradient(circle, #ffffff 1px, transparent 1px)',
              backgroundSize: '28px 28px',
            }}
          />
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[700px] h-[400px] bg-indigo-600/10 rounded-full blur-3xl" />
          <div className="absolute bottom-0 inset-x-0 h-24 bg-gradient-to-t from-slate-950 to-transparent" />
        </div>
        <div className="relative max-w-3xl mx-auto">
          <p className="text-indigo-400 text-sm font-semibold uppercase tracking-widest mb-4">
            Features
          </p>
          <h1 className="text-5xl sm:text-6xl xl:text-7xl font-bold tracking-[-0.04em] leading-[0.95] mb-6">
            Built for the entire
            <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-violet-400 to-emerald-400">
              donor lifecycle
            </span>
          </h1>
          <p className="text-slate-400 text-xl leading-relaxed mb-10">
            DonorLens replaces a dozen disconnected tools with one cohesive platform — from first
            touch to major gift.
          </p>
          <div className="flex flex-wrap gap-3 justify-center">
            <Link
              href="/register"
              className="inline-flex items-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-white font-semibold px-6 py-3.5 rounded-xl transition-all shadow-xl shadow-emerald-500/25 hover:-translate-y-0.5"
            >
              Start free <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/pricing"
              className="inline-flex items-center gap-2 bg-white/[0.05] hover:bg-white/[0.08] border border-white/[0.10] text-white font-medium px-6 py-3.5 rounded-xl transition-all"
            >
              See pricing
            </Link>
          </div>
        </div>
      </section>

      {/* ── Alternating feature sections ─────────── */}
      <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-32 pb-32">
        {mainFeatures.map((feat, idx) => (
          <section
            key={feat.tag}
            className={`grid lg:grid-cols-2 gap-16 items-center ${feat.imgRight ? '' : 'lg:grid-flow-dense'}`}
          >
            {/* Copy */}
            <div className={feat.imgRight ? 'order-1' : 'lg:col-start-2 order-1 lg:order-none'}>
              <div
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-semibold mb-5 ${feat.tagColor}`}
              >
                <feat.icon className="w-3.5 h-3.5" />
                {feat.tag}
              </div>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-[-0.03em] leading-tight mb-5">
                {feat.headline}
              </h2>
              <p className="text-slate-400 text-lg leading-relaxed mb-8">{feat.body}</p>
              <ul className="space-y-3 mb-8">
                {feat.points.map((pt) => (
                  <li key={pt} className="flex items-start gap-3">
                    <div
                      className={`w-5 h-5 rounded-full ${feat.iconBg} flex items-center justify-center flex-shrink-0 mt-0.5`}
                    >
                      <div className={`w-1.5 h-1.5 rounded-full ${feat.iconColor} opacity-70`} />
                    </div>
                    <span className="text-slate-300 text-[15px]">{pt}</span>
                  </li>
                ))}
              </ul>
              <Link
                href="/register"
                className={`inline-flex items-center gap-1.5 text-sm font-medium transition-colors group ${feat.iconColor}`}
              >
                Try it free{' '}
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </Link>
            </div>

            {/* Illustration */}
            <div
              className={`relative ${feat.imgRight ? 'order-2' : 'lg:col-start-1 order-2 lg:order-none'}`}
            >
              <div className="absolute inset-0 bg-indigo-500/5 rounded-3xl blur-3xl" />
              <div className="relative rounded-2xl border border-white/[0.08] bg-white/[0.02] overflow-hidden p-2">
                {feat.illustration}
              </div>
            </div>
          </section>
        ))}
      </div>

      {/* ── Supporting features grid ─────────────── */}
      <section className="border-t border-white/[0.06] py-24 px-5 sm:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-14">
            <p className="text-slate-500 text-sm font-semibold uppercase tracking-widest mb-3">
              And so much more
            </p>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-[-0.03em]">
              Every tool your team needs
            </h2>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {supportingFeatures.map((f) => (
              <div
                key={f.title}
                className="group rounded-xl border border-white/[0.06] bg-white/[0.02] hover:bg-white/[0.04] hover:border-white/[0.10] p-5 flex items-start gap-4 transition-all duration-200"
              >
                <div
                  className={`w-9 h-9 rounded-lg ${f.bg} flex items-center justify-center flex-shrink-0`}
                >
                  <f.icon className={`w-4 h-4 ${f.color}`} />
                </div>
                <div>
                  <h3 className="text-white font-semibold text-sm mb-1">{f.title}</h3>
                  <p className="text-slate-500 text-sm leading-relaxed">{f.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Bottom CTA ───────────────────────────── */}
      <section className="py-24 px-5 sm:px-8">
        <div className="max-w-4xl mx-auto">
          <div className="relative rounded-3xl border border-white/[0.08] overflow-hidden text-center">
            <div className="absolute inset-0 bg-gradient-to-br from-indigo-950/60 via-slate-950 to-slate-950" />
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-indigo-600/[0.12] rounded-full blur-3xl" />
            <div className="relative px-8 sm:px-16 py-16">
              <h2 className="text-4xl sm:text-5xl font-bold tracking-[-0.04em] mb-4">
                See it in action
              </h2>
              <p className="text-slate-400 text-lg mb-8 max-w-xl mx-auto">
                Start a free account and explore every feature — no demo call required.
              </p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <Link
                  href="/register"
                  className="inline-flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-white font-semibold px-8 py-4 rounded-xl text-lg transition-all shadow-xl shadow-emerald-500/25 hover:-translate-y-0.5"
                >
                  Start for free <ArrowRight className="w-5 h-5" />
                </Link>
                <Link
                  href="/pricing"
                  className="inline-flex items-center justify-center gap-2 bg-white/[0.06] hover:bg-white/[0.10] border border-white/[0.10] text-white font-medium px-8 py-4 rounded-xl text-lg transition-all"
                >
                  Compare plans
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
      <MarketingFooter />
    </div>
  );
}
