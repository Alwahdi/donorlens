'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Check, Minus, ArrowRight, Zap, Building2, Sparkles, ChevronDown } from 'lucide-react';
import { MarketingNav } from '@/components/marketing/MarketingNav';
import { MarketingFooter } from '@/components/marketing/MarketingFooter';

/* ── Pricing tiers ─────────────────────────── */
const tiers = [
  {
    name: 'Starter',
    icon: Zap,
    iconBg: 'bg-slate-700/50',
    iconColor: 'text-slate-300',
    price: { monthly: 0, annual: 0 },
    priceLabel: 'Free forever',
    desc: 'Perfect for small organizations just getting started.',
    cta: 'Get started free',
    ctaHref: '/register',
    ctaStyle: 'border border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.08] text-white',
    highlight: false,
    badge: null,
    features: [
      'Up to 500 donor records',
      'Basic CRM & contact management',
      '1 active campaign',
      'Email donation receipts',
      'Standard reporting',
      'Community support',
    ],
  },
  {
    name: 'Growth',
    icon: Sparkles,
    iconBg: 'bg-indigo-500/20',
    iconColor: 'text-indigo-300',
    price: { monthly: 49, annual: 39 },
    priceLabel: null,
    desc: 'For growing organizations that need the full platform.',
    cta: 'Start 14-day trial',
    ctaHref: '/register?plan=growth',
    ctaStyle: 'bg-indigo-500 hover:bg-indigo-400 text-white shadow-xl shadow-indigo-500/25',
    highlight: true,
    badge: 'Most popular',
    features: [
      'Up to 25,000 donor records',
      'Full CRM with custom fields',
      'Unlimited campaigns',
      'Event management & ticketing',
      'Advanced analytics & reporting',
      'AI-powered donor insights',
      'Email automation',
      'Stripe payment processing',
      'Priority email support',
    ],
  },
  {
    name: 'Enterprise',
    icon: Building2,
    iconBg: 'bg-emerald-500/15',
    iconColor: 'text-emerald-400',
    price: { monthly: null, annual: null },
    priceLabel: 'Custom pricing',
    desc: 'For large organizations with complex requirements.',
    cta: 'Talk to sales',
    ctaHref: '/contact?intent=enterprise',
    ctaStyle:
      'border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300',
    highlight: false,
    badge: null,
    features: [
      'Unlimited donor records',
      'Everything in Growth',
      'Dedicated account manager',
      'Custom integrations & API access',
      'SSO & advanced security',
      'Custom reporting & BI export',
      'SLA guarantee (99.99%)',
      'White-glove onboarding',
      'On-premise deployment option',
    ],
  },
];

/* ── Comparison table ──────────────────────── */
const comparisonGroups = [
  {
    label: 'CRM & Contacts',
    rows: [
      { feature: 'Donor records', starter: '500', growth: '25,000', enterprise: 'Unlimited' },
      { feature: 'Custom fields', starter: false, growth: true, enterprise: true },
      { feature: 'Contact segments', starter: false, growth: true, enterprise: true },
      { feature: 'Import / export', starter: true, growth: true, enterprise: true },
    ],
  },
  {
    label: 'Fundraising',
    rows: [
      { feature: 'Campaigns', starter: '1', growth: 'Unlimited', enterprise: 'Unlimited' },
      { feature: 'Online donations (Stripe)', starter: false, growth: true, enterprise: true },
      { feature: 'Recurring giving', starter: false, growth: true, enterprise: true },
      { feature: 'Pledge tracking', starter: false, growth: true, enterprise: true },
    ],
  },
  {
    label: 'Events',
    rows: [
      { feature: 'Events per year', starter: false, growth: 'Unlimited', enterprise: 'Unlimited' },
      { feature: 'Ticket sales', starter: false, growth: true, enterprise: true },
      { feature: 'Check-in tools', starter: false, growth: true, enterprise: true },
    ],
  },
  {
    label: 'Analytics & AI',
    rows: [
      { feature: 'Standard reports', starter: true, growth: true, enterprise: true },
      { feature: 'Custom dashboards', starter: false, growth: true, enterprise: true },
      { feature: 'AI donor insights', starter: false, growth: true, enterprise: true },
      { feature: 'BI / data export', starter: false, growth: false, enterprise: true },
    ],
  },
  {
    label: 'Support & Security',
    rows: [
      { feature: 'Community support', starter: true, growth: true, enterprise: true },
      { feature: 'Priority email', starter: false, growth: true, enterprise: true },
      { feature: 'Dedicated manager', starter: false, growth: false, enterprise: true },
      { feature: 'SSO / SAML', starter: false, growth: false, enterprise: true },
      { feature: 'Audit logs', starter: false, growth: true, enterprise: true },
    ],
  },
];

/* ── FAQ ────────────────────────────────────── */
const faqs = [
  {
    q: 'Is there a free trial?',
    a: 'Yes — Growth comes with a 14-day free trial, no credit card required. Start exploring the full platform immediately.',
  },
  {
    q: 'Can I switch plans at any time?',
    a: 'Absolutely. Upgrade, downgrade, or cancel anytime. If you downgrade mid-cycle, we prorate your bill.',
  },
  {
    q: 'What payment methods do you accept?',
    a: 'We accept all major credit cards via Stripe. Enterprise customers can also pay via ACH or invoice.',
  },
  {
    q: 'Is my donor data secure?',
    a: 'Yes. DonorLens is SOC 2 Type II certified, HIPAA compliant, and uses bank-grade encryption for all data at rest and in transit.',
  },
  {
    q: 'Do you offer nonprofit discounts?',
    a: '501(c)(3) verified organizations receive a 30% discount on Growth plans. Contact us to apply.',
  },
  {
    q: 'Can I migrate from another CRM?',
    a: 'Yes. Our team offers free migration assistance for Growth and Enterprise customers. We support imports from Bloomerang, Salesforce, DonorPerfect, and more.',
  },
];

function CellValue({ val }: { val: string | boolean }) {
  if (typeof val === 'boolean') {
    return val ? (
      <Check className="w-4 h-4 text-emerald-400 mx-auto" />
    ) : (
      <Minus className="w-4 h-4 text-slate-700 mx-auto" />
    );
  }
  return <span className="text-slate-300 text-sm">{val}</span>;
}

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-white/[0.06]">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex justify-between items-center py-5 text-left group"
      >
        <span className="text-white font-medium group-hover:text-slate-200 transition-colors pr-4">
          {q}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-slate-500 flex-shrink-0 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        />
      </button>
      <div
        className={`overflow-hidden transition-all duration-300 ${open ? 'max-h-48 pb-5' : 'max-h-0'}`}
      >
        <p className="text-slate-400 text-sm leading-relaxed">{a}</p>
      </div>
    </div>
  );
}

export default function PricingPage() {
  const [annual, setAnnual] = useState(false);

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <MarketingNav />
      {/* ── Header ───────────────────────────────── */}
      <section className="relative pt-32 pb-16 px-5 sm:px-8 text-center overflow-hidden">
        <div className="absolute inset-0 pointer-events-none">
          <div
            className="absolute inset-0 opacity-[0.12]"
            style={{
              backgroundImage: 'radial-gradient(circle, #ffffff 1px, transparent 1px)',
              backgroundSize: '28px 28px',
            }}
          />
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[700px] h-[400px] bg-indigo-600/10 rounded-full blur-3xl" />
          <div className="absolute top-0 inset-x-0 h-20 bg-gradient-to-b from-slate-950 to-transparent" />
          <div className="absolute bottom-0 inset-x-0 h-24 bg-gradient-to-t from-slate-950 to-transparent" />
        </div>
        <div className="relative max-w-3xl mx-auto">
          <p className="text-indigo-400 text-sm font-semibold uppercase tracking-widest mb-4">
            Pricing
          </p>
          <h1 className="text-5xl sm:text-6xl font-bold tracking-[-0.04em] mb-5">
            Simple, transparent pricing
          </h1>
          <p className="text-slate-400 text-xl leading-relaxed mb-10">
            Start free. Scale as you grow. No hidden fees, ever.
          </p>

          {/* Billing toggle */}
          <div className="inline-flex items-center gap-3 bg-white/[0.04] border border-white/[0.08] rounded-full px-1.5 py-1.5">
            <button
              onClick={() => setAnnual(false)}
              className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${!annual ? 'bg-white/[0.10] text-white' : 'text-slate-500 hover:text-slate-300'}`}
            >
              Monthly
            </button>
            <button
              onClick={() => setAnnual(true)}
              className={`px-4 py-2 rounded-full text-sm font-medium transition-all flex items-center gap-2 ${annual ? 'bg-white/[0.10] text-white' : 'text-slate-500 hover:text-slate-300'}`}
            >
              Annual
              <span className="bg-emerald-500/20 text-emerald-400 text-[10px] font-semibold px-2 py-0.5 rounded-full">
                Save 20%
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* ── Tier cards ───────────────────────────── */}
      <section className="px-5 sm:px-8 pb-20">
        <div className="max-w-6xl mx-auto grid md:grid-cols-3 gap-5 items-start">
          {tiers.map((tier) => {
            const price = annual ? tier.price.annual : tier.price.monthly;
            return (
              <div
                key={tier.name}
                className={`relative rounded-2xl border p-7 flex flex-col transition-all duration-300 ${
                  tier.highlight
                    ? 'border-indigo-500/50 bg-gradient-to-b from-indigo-950/60 to-slate-950 shadow-2xl shadow-indigo-500/10'
                    : 'border-white/[0.08] bg-white/[0.02] hover:border-white/[0.14]'
                }`}
              >
                {tier.badge && (
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2">
                    <span className="bg-indigo-500 text-white text-[11px] font-bold px-3 py-1 rounded-full shadow-lg shadow-indigo-500/30">
                      {tier.badge}
                    </span>
                  </div>
                )}

                <div className="mb-6">
                  <div
                    className={`w-10 h-10 rounded-xl ${tier.iconBg} flex items-center justify-center mb-4`}
                  >
                    <tier.icon className={`w-5 h-5 ${tier.iconColor}`} />
                  </div>
                  <h3 className="text-xl font-bold text-white mb-1.5">{tier.name}</h3>
                  <p className="text-slate-500 text-sm leading-relaxed">{tier.desc}</p>
                </div>

                <div className="mb-7">
                  {tier.priceLabel ? (
                    <p className="text-2xl font-bold text-white">{tier.priceLabel}</p>
                  ) : (
                    <div className="flex items-end gap-1.5">
                      <span className="text-4xl font-bold text-white tracking-tight">${price}</span>
                      <span className="text-slate-500 text-sm pb-1.5">/month</span>
                    </div>
                  )}
                  {annual && price !== null && price !== 0 && (
                    <p className="text-slate-500 text-xs mt-1">
                      Billed annually (${price! * 12}/yr)
                    </p>
                  )}
                </div>

                <Link
                  href={tier.ctaHref}
                  className={`flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-semibold text-sm mb-7 transition-all duration-200 ${tier.ctaStyle}`}
                >
                  {tier.cta}
                  <ArrowRight className="w-4 h-4" />
                </Link>

                <ul className="space-y-3 flex-1">
                  {tier.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5 text-sm">
                      <Check className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
                      <span className="text-slate-300">{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      {/* ── Comparison table ─────────────────────── */}
      <section className="py-20 px-5 sm:px-8 border-t border-white/[0.06]">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-center mb-12">
            Compare all features
          </h2>
          <div className="rounded-2xl border border-white/[0.08] overflow-hidden">
            {/* Table header */}
            <div className="grid grid-cols-4 bg-white/[0.03] border-b border-white/[0.08] px-6 py-4">
              <div className="text-slate-500 text-sm font-medium">Feature</div>
              {['Starter', 'Growth', 'Enterprise'].map((t) => (
                <div key={t} className="text-center">
                  <span
                    className={`text-sm font-semibold ${t === 'Growth' ? 'text-indigo-300' : 'text-slate-300'}`}
                  >
                    {t}
                  </span>
                </div>
              ))}
            </div>
            {comparisonGroups.map((group, gi) => (
              <div key={group.label}>
                <div className="px-6 py-3 bg-white/[0.02] border-b border-white/[0.05]">
                  <span className="text-xs font-semibold uppercase tracking-widest text-slate-600">
                    {group.label}
                  </span>
                </div>
                {group.rows.map((row, ri) => (
                  <div
                    key={row.feature}
                    className={`grid grid-cols-4 px-6 py-3.5 border-b border-white/[0.04] last:border-0 ${ri % 2 === 0 ? '' : 'bg-white/[0.01]'} hover:bg-white/[0.03] transition-colors`}
                  >
                    <div className="text-slate-400 text-sm">{row.feature}</div>
                    <div className="text-center">
                      <CellValue val={row.starter} />
                    </div>
                    <div className="text-center">
                      <CellValue val={row.growth} />
                    </div>
                    <div className="text-center">
                      <CellValue val={row.enterprise} />
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── FAQ ──────────────────────────────────── */}
      <section className="py-20 px-5 sm:px-8">
        <div className="max-w-2xl mx-auto">
          <h2 className="text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-center mb-12">
            Frequently asked questions
          </h2>
          <div>
            {faqs.map((faq) => (
              <FaqItem key={faq.q} q={faq.q} a={faq.a} />
            ))}
          </div>
          <div className="mt-12 text-center">
            <p className="text-slate-500 text-sm mb-4">Still have questions?</p>
            <Link
              href="/contact"
              className="inline-flex items-center gap-2 border border-white/[0.10] bg-white/[0.04] hover:bg-white/[0.08] text-white px-5 py-2.5 rounded-xl text-sm font-medium transition-all"
            >
              Talk to us <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* ── Bottom CTA ───────────────────────────── */}
      <section className="py-20 px-5 sm:px-8 border-t border-white/[0.06]">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-4xl sm:text-5xl font-bold tracking-[-0.04em] mb-4">
            Start building today
          </h2>
          <p className="text-slate-400 text-lg mb-8">
            No credit card. No contracts. Just a better way to manage your donors.
          </p>
          <Link
            href="/register"
            className="inline-flex items-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-white font-semibold px-8 py-4 rounded-xl text-lg transition-all shadow-xl shadow-emerald-500/25 hover:shadow-emerald-500/40 hover:-translate-y-0.5"
          >
            Get started free <ArrowRight className="w-5 h-5" />
          </Link>
        </div>
      </section>
      <MarketingFooter />
    </div>
  );
}
