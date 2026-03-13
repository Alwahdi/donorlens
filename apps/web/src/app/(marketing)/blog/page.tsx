import { MarketingNav } from '@/components/marketing/MarketingNav';
import { MarketingFooter } from '@/components/marketing/MarketingFooter';

export default function BlogPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <MarketingNav />
      <main className="max-w-3xl mx-auto px-5 sm:px-8 py-24 text-center">
        <h1 className="text-3xl font-bold tracking-tight mb-3">Blog</h1>
        <p className="text-slate-400 text-[15px] max-w-md mx-auto">
          We're working on sharing insights about nonprofit technology, fundraising best practices,
          and product updates. Stay tuned.
        </p>
      </main>
      <MarketingFooter />
    </div>
  );
}
