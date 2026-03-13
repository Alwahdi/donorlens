import { MarketingNav } from '@/components/marketing/MarketingNav';
import { MarketingFooter } from '@/components/marketing/MarketingFooter';
import { Mail, MessageSquare, MapPin } from 'lucide-react';

const channels = [
  {
    icon: Mail,
    label: 'General Inquiries',
    value: 'hello@donorlens.ai',
    href: 'mailto:hello@donorlens.ai',
  },
  {
    icon: MessageSquare,
    label: 'Sales',
    value: 'sales@donorlens.ai',
    href: 'mailto:sales@donorlens.ai',
  },
  {
    icon: Mail,
    label: 'Support',
    value: 'support@donorlens.ai',
    href: 'mailto:support@donorlens.ai',
  },
  { icon: MapPin, label: 'Address', value: 'San Francisco, CA', href: null },
];

export default function ContactPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <MarketingNav />
      <main className="max-w-3xl mx-auto px-5 sm:px-8 py-24">
        <h1 className="text-3xl font-bold tracking-tight mb-3">Contact Us</h1>
        <p className="text-slate-400 text-[15px] mb-10">
          We'd love to hear from you. Reach out through any of the channels below.
        </p>
        <div className="grid sm:grid-cols-2 gap-4">
          {channels.map((c) => (
            <div key={c.label} className="border border-white/[0.06] rounded-xl p-5">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-9 h-9 rounded-lg bg-indigo-500/10 flex items-center justify-center">
                  <c.icon className="h-4 w-4 text-indigo-400" />
                </div>
                <span className="text-sm font-medium text-slate-300">{c.label}</span>
              </div>
              {c.href ? (
                <a href={c.href} className="text-indigo-400 hover:underline text-sm">
                  {c.value}
                </a>
              ) : (
                <p className="text-slate-400 text-sm">{c.value}</p>
              )}
            </div>
          ))}
        </div>
      </main>
      <MarketingFooter />
    </div>
  );
}
