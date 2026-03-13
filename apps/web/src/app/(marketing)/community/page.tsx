import { MarketingNav } from '@/components/marketing/MarketingNav';
import { MarketingFooter } from '@/components/marketing/MarketingFooter';

export default function CommunityPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <MarketingNav />
      <main className="max-w-3xl mx-auto px-5 sm:px-8 py-24 text-center">
        <h1 className="text-3xl font-bold tracking-tight mb-3">Community</h1>
        <p className="text-slate-400 text-[15px] max-w-md mx-auto mb-6">
          We're building a community for nonprofit professionals using DonorLens. Forums and
          discussion channels are coming soon.
        </p>
        <a
          href="mailto:community@donorlens.ai"
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-500 transition-colors"
        >
          Join the waitlist
        </a>
      </main>
      <MarketingFooter />
    </div>
  );
}
