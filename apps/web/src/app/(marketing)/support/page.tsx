import { MarketingNav } from '@/components/marketing/MarketingNav';
import { MarketingFooter } from '@/components/marketing/MarketingFooter';
import { Mail, MessageSquare, Clock, BookOpen } from 'lucide-react';

export default function SupportPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <MarketingNav />
      <main className="max-w-3xl mx-auto px-5 sm:px-8 py-24">
        <h1 className="text-3xl font-bold tracking-tight mb-3">Support</h1>
        <p className="text-slate-400 text-[15px] mb-10">
          We're here to help. Choose the best way to reach us.
        </p>
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="border border-white/[0.06] rounded-xl p-6">
            <Mail className="h-5 w-5 text-indigo-400 mb-3" />
            <h3 className="font-semibold mb-1">Email Support</h3>
            <p className="text-slate-400 text-sm mb-3">For all questions and issues.</p>
            <a
              href="mailto:support@donorlens.ai"
              className="text-indigo-400 hover:underline text-sm"
            >
              support@donorlens.ai
            </a>
          </div>
          <div className="border border-white/[0.06] rounded-xl p-6">
            <MessageSquare className="h-5 w-5 text-indigo-400 mb-3" />
            <h3 className="font-semibold mb-1">In-App Chat</h3>
            <p className="text-slate-400 text-sm mb-3">Live help from within the platform.</p>
            <p className="text-slate-500 text-sm">Available in your dashboard</p>
          </div>
          <div className="border border-white/[0.06] rounded-xl p-6">
            <Clock className="h-5 w-5 text-indigo-400 mb-3" />
            <h3 className="font-semibold mb-1">Business Hours</h3>
            <p className="text-slate-400 text-sm mb-3">We respond within one business day.</p>
            <p className="text-slate-500 text-sm">Mon — Fri, 9 AM — 6 PM PT</p>
          </div>
          <div className="border border-white/[0.06] rounded-xl p-6">
            <BookOpen className="h-5 w-5 text-indigo-400 mb-3" />
            <h3 className="font-semibold mb-1">Knowledge Base</h3>
            <p className="text-slate-400 text-sm mb-3">Guides and tutorials.</p>
            <p className="text-slate-500 text-sm">Coming soon</p>
          </div>
        </div>
      </main>
      <MarketingFooter />
    </div>
  );
}
