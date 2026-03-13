import { MarketingNav } from '@/components/marketing/MarketingNav';
import { MarketingFooter } from '@/components/marketing/MarketingFooter';

const phases = [
  {
    label: 'Now',
    badge: 'bg-emerald-500/10 text-emerald-400',
    items: [
      'Advanced reporting & analytics',
      'Email campaign builder',
      'Data import/export tools',
      'Workflow automation',
    ],
  },
  {
    label: 'Next',
    badge: 'bg-amber-500/10 text-amber-400',
    items: ['Mobile app', 'Grant management', 'Peer-to-peer fundraising', 'Custom forms builder'],
  },
  {
    label: 'Later',
    badge: 'bg-slate-500/10 text-slate-400',
    items: [
      'Marketplace integrations',
      'Advanced AI predictions',
      'Multi-currency support',
      'White-label options',
    ],
  },
];

export default function RoadmapPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <MarketingNav />
      <main className="max-w-3xl mx-auto px-5 sm:px-8 py-24">
        <h1 className="text-3xl font-bold tracking-tight mb-3">Roadmap</h1>
        <p className="text-slate-400 text-[15px] mb-10">
          Here's what we're working on and what's coming next.
        </p>
        <div className="space-y-6">
          {phases.map((p) => (
            <div key={p.label} className="border border-white/[0.06] rounded-xl p-6">
              <span
                className={`inline-block text-xs font-semibold px-2.5 py-1 rounded-md mb-4 ${p.badge}`}
              >
                {p.label}
              </span>
              <ul className="space-y-2.5">
                {p.items.map((item) => (
                  <li key={item} className="flex items-center gap-2.5 text-slate-400 text-sm">
                    <span className="h-1.5 w-1.5 rounded-full bg-indigo-500/60 shrink-0" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </main>
      <MarketingFooter />
    </div>
  );
}
