import { MarketingNav } from '@/components/marketing/MarketingNav';
import { MarketingFooter } from '@/components/marketing/MarketingFooter';

export default function CareersPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <MarketingNav />
      <main className="max-w-3xl mx-auto px-5 sm:px-8 py-24 text-center">
        <h1 className="text-3xl font-bold tracking-tight mb-3">Careers</h1>
        <p className="text-slate-400 text-[15px] max-w-md mx-auto mb-6">
          We're building the future of nonprofit technology. No open positions right now, but we're
          always looking for talented people.
        </p>
        <a
          href="mailto:careers@donorlens.ai"
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-500 transition-colors"
        >
          Get in touch
        </a>
      </main>
      <MarketingFooter />
    </div>
  );
}
