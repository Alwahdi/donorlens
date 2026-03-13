import { MarketingNav } from '@/components/marketing/MarketingNav';
import { MarketingFooter } from '@/components/marketing/MarketingFooter';

const entries = [
  {
    date: 'March 2025',
    title: 'AI-Powered Donor Insights',
    desc: 'Content assist, smart segments, donor intelligence briefings, and AI-generated recommendations.',
  },
  {
    date: 'February 2025',
    title: 'Event Management',
    desc: 'Full event lifecycle — create events, manage tickets, track attendees, and handle check-ins.',
  },
  {
    date: 'January 2025',
    title: 'Stripe Connect Integration',
    desc: 'Accept donations directly through Stripe Connect with automatic platform fees and payouts.',
  },
  {
    date: 'December 2024',
    title: 'Platform Launch',
    desc: 'DonorLens v2 launched with donor CRM, campaign management, dashboards, and org onboarding.',
  },
];

export default function ChangelogPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <MarketingNav />
      <main className="max-w-3xl mx-auto px-5 sm:px-8 py-24">
        <h1 className="text-3xl font-bold tracking-tight mb-10">Changelog</h1>
        <div className="space-y-0">
          {entries.map((e, i) => (
            <div
              key={e.date}
              className="relative pl-8 pb-10 border-l border-white/[0.06] last:pb-0"
            >
              <div className="absolute -left-[5px] top-1 h-2.5 w-2.5 rounded-full bg-indigo-500" />
              <p className="text-indigo-400 text-xs font-medium mb-1">{e.date}</p>
              <h3 className="text-lg font-semibold mb-1">{e.title}</h3>
              <p className="text-slate-400 text-sm">{e.desc}</p>
            </div>
          ))}
        </div>
      </main>
      <MarketingFooter />
    </div>
  );
}
