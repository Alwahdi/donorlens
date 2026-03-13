import { MarketingNav } from '@/components/marketing/MarketingNav';
import { MarketingFooter } from '@/components/marketing/MarketingFooter';

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <MarketingNav />
      <main className="max-w-3xl mx-auto px-5 sm:px-8 py-24">
        <h1 className="text-3xl font-bold tracking-tight mb-6">About DonorLens</h1>
        <div className="space-y-6 text-slate-400 text-[15px] leading-relaxed">
          <p>
            DonorLens was founded with a simple belief: nonprofits deserve modern tools that match
            the importance of their mission. Too many organizations are held back by outdated
            software, spreadsheets, and disconnected systems.
          </p>
          <p>
            We're a team of engineers and nonprofit professionals based in San Francisco, building
            the donor management platform we wished existed — one that's powerful enough for large
            organizations yet simple enough for a team of one.
          </p>
          <div className="grid sm:grid-cols-3 gap-6 py-6">
            <div className="border border-white/[0.06] rounded-xl p-5 text-center">
              <p className="text-2xl font-bold text-white mb-1">2024</p>
              <p className="text-sm text-slate-500">Founded</p>
            </div>
            <div className="border border-white/[0.06] rounded-xl p-5 text-center">
              <p className="text-2xl font-bold text-white mb-1">SF</p>
              <p className="text-sm text-slate-500">Headquarters</p>
            </div>
            <div className="border border-white/[0.06] rounded-xl p-5 text-center">
              <p className="text-2xl font-bold text-white mb-1">Mission</p>
              <p className="text-sm text-slate-500">Driven</p>
            </div>
          </div>
          <h2 className="text-white text-lg font-semibold pt-4">Our Values</h2>
          <ul className="space-y-3">
            <li>
              <strong className="text-slate-300">Transparency</strong> — Open pricing, clear data
              practices, no surprises.
            </li>
            <li>
              <strong className="text-slate-300">Impact</strong> — Every feature we build should
              help organizations raise more and do more.
            </li>
            <li>
              <strong className="text-slate-300">Simplicity</strong> — Powerful doesn't have to mean
              complicated.
            </li>
          </ul>
          <p className="pt-4">
            Questions? Reach us at{' '}
            <a href="mailto:hello@donorlens.ai" className="text-indigo-400 hover:underline">
              hello@donorlens.ai
            </a>
            .
          </p>
        </div>
      </main>
      <MarketingFooter />
    </div>
  );
}
