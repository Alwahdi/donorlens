import { MarketingNav } from '@/components/marketing/MarketingNav';
import { MarketingFooter } from '@/components/marketing/MarketingFooter';

export default function ApiReferencePage() {
  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <MarketingNav />
      <main className="max-w-3xl mx-auto px-5 sm:px-8 py-24 text-center">
        <h1 className="text-3xl font-bold tracking-tight mb-3">API Reference</h1>
        <p className="text-slate-400 text-[15px] max-w-md mx-auto mb-6">
          The DonorLens REST API is currently in beta. Reach out for early access and documentation.
        </p>
        <a
          href="mailto:api@donorlens.ai"
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-500 transition-colors"
        >
          Request API access
        </a>
      </main>
      <MarketingFooter />
    </div>
  );
}
