import { MarketingNav } from '@/components/marketing/MarketingNav';
import { MarketingFooter } from '@/components/marketing/MarketingFooter';

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <MarketingNav />
      <main className="max-w-3xl mx-auto px-5 sm:px-8 py-24">
        <h1 className="text-3xl font-bold tracking-tight mb-2">Terms of Service</h1>
        <p className="text-slate-500 text-sm mb-12">Effective March 1, 2025</p>

        <div className="space-y-10 text-slate-400 text-[15px] leading-relaxed">
          <section>
            <h2 className="text-white text-lg font-semibold mb-3">1. Acceptance of Terms</h2>
            <p>
              By accessing or using DonorLens ("Service"), you agree to be bound by these Terms of
              Service. If you do not agree, do not use the Service. These terms apply to all users,
              including organizations, administrators, and members.
            </p>
          </section>

          <section>
            <h2 className="text-white text-lg font-semibold mb-3">2. Description of Service</h2>
            <p>
              DonorLens is a cloud-based donor management platform designed for nonprofit
              organizations. The Service includes donor relationship management, campaign tracking,
              event management, payment processing, reporting, and related tools.
            </p>
          </section>

          <section>
            <h2 className="text-white text-lg font-semibold mb-3">3. User Accounts</h2>
            <p>
              You must provide accurate information when creating an account. You are responsible
              for maintaining the confidentiality of your credentials and for all activities under
              your account. You must notify us immediately of any unauthorized access. One person or
              entity may not maintain more than one free account.
            </p>
          </section>

          <section>
            <h2 className="text-white text-lg font-semibold mb-3">4. Acceptable Use</h2>
            <p>
              You agree not to: (a) use the Service for unlawful purposes; (b) transmit harmful code
              or malware; (c) attempt to gain unauthorized access to the Service or its systems; (d)
              interfere with the integrity or performance of the Service; (e) scrape or harvest data
              from the Service without permission; (f) impersonate another person or entity.
            </p>
          </section>

          <section>
            <h2 className="text-white text-lg font-semibold mb-3">5. Payment Terms</h2>
            <p>
              Paid plans are billed in advance on a monthly or annual basis. All fees are
              non-refundable except as required by law. We may change pricing with 30 days' notice.
              Payment processing is handled by Stripe, and you agree to Stripe's terms of service
              for payment transactions.
            </p>
          </section>

          <section>
            <h2 className="text-white text-lg font-semibold mb-3">6. Data Ownership</h2>
            <p>
              You retain all rights to the data you upload to the Service ("Your Data"). We do not
              claim ownership of Your Data. You grant us a limited license to process Your Data
              solely to provide and improve the Service. Upon account termination, you may export
              Your Data within 30 days.
            </p>
          </section>

          <section>
            <h2 className="text-white text-lg font-semibold mb-3">7. Intellectual Property</h2>
            <p>
              The Service, including its design, code, features, and documentation, is owned by
              DonorLens, Inc. and protected by intellectual property laws. You may not copy, modify,
              distribute, or reverse engineer any part of the Service.
            </p>
          </section>

          <section>
            <h2 className="text-white text-lg font-semibold mb-3">8. Limitation of Liability</h2>
            <p>
              To the maximum extent permitted by law, DonorLens shall not be liable for any
              indirect, incidental, special, consequential, or punitive damages, including loss of
              profits, data, or goodwill. Our total liability shall not exceed the amount you paid
              us in the 12 months preceding the claim.
            </p>
          </section>

          <section>
            <h2 className="text-white text-lg font-semibold mb-3">9. Termination</h2>
            <p>
              Either party may terminate this agreement at any time. We may suspend or terminate
              your access for violation of these terms. Upon termination, your right to use the
              Service ceases immediately. Sections regarding liability, intellectual property, and
              governing law survive termination.
            </p>
          </section>

          <section>
            <h2 className="text-white text-lg font-semibold mb-3">10. Governing Law</h2>
            <p>
              These terms are governed by the laws of the State of California, without regard to
              conflict of law principles. Any disputes shall be resolved in the state or federal
              courts located in San Francisco County, California.
            </p>
          </section>

          <section>
            <h2 className="text-white text-lg font-semibold mb-3">11. Changes to Terms</h2>
            <p>
              We may update these terms from time to time. We will notify you of material changes
              via email or through the Service. Continued use after changes constitutes acceptance
              of the updated terms.
            </p>
          </section>

          <section>
            <h2 className="text-white text-lg font-semibold mb-3">12. Contact</h2>
            <p>
              Questions about these terms? Contact us at{' '}
              <a href="mailto:legal@donorlens.ai" className="text-indigo-400 hover:underline">
                legal@donorlens.ai
              </a>
              .
            </p>
          </section>
        </div>
      </main>
      <MarketingFooter />
    </div>
  );
}
