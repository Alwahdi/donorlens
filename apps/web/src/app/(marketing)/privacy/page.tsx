import { MarketingNav } from '@/components/marketing/MarketingNav';
import { MarketingFooter } from '@/components/marketing/MarketingFooter';

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <MarketingNav />
      <main className="max-w-3xl mx-auto px-5 sm:px-8 py-24">
        <h1 className="text-3xl font-bold tracking-tight mb-2">Privacy Policy</h1>
        <p className="text-slate-500 text-sm mb-12">Effective March 1, 2025</p>

        <div className="space-y-10 text-slate-400 text-[15px] leading-relaxed">
          <section>
            <h2 className="text-white text-lg font-semibold mb-3">1. Information We Collect</h2>
            <p className="mb-3">
              <strong className="text-slate-300">Account Information:</strong> Name, email address,
              organization details, and billing information when you create an account.
            </p>
            <p className="mb-3">
              <strong className="text-slate-300">Donor Data:</strong> Information you upload about
              your donors, including names, contact details, donation history, and notes. This data
              belongs to you.
            </p>
            <p>
              <strong className="text-slate-300">Usage Data:</strong> Browser type, IP address,
              pages visited, and actions taken within the Service, collected automatically via
              cookies and server logs.
            </p>
          </section>

          <section>
            <h2 className="text-white text-lg font-semibold mb-3">
              2. How We Use Your Information
            </h2>
            <p>
              We use your information to: (a) provide and maintain the Service; (b) process
              payments; (c) send transactional emails (receipts, notifications); (d) improve the
              Service and develop new features; (e) prevent fraud and ensure security; (f) comply
              with legal obligations.
            </p>
          </section>

          <section>
            <h2 className="text-white text-lg font-semibold mb-3">3. Data Sharing</h2>
            <p>
              We do not sell your personal data. We share data only with: (a) service providers who
              help us operate (Stripe for payments, Supabase for authentication, SendGrid for
              email); (b) as required by law or legal process; (c) to protect our rights or safety.
              All service providers are bound by data processing agreements.
            </p>
          </section>

          <section>
            <h2 className="text-white text-lg font-semibold mb-3">4. Data Retention</h2>
            <p>
              We retain your data for as long as your account is active. After account deletion, we
              remove your data within 30 days, except where retention is required by law. Backups
              are purged within 90 days.
            </p>
          </section>

          <section>
            <h2 className="text-white text-lg font-semibold mb-3">5. Your Rights</h2>
            <p className="mb-3">
              Depending on your jurisdiction, you may have the right to: access your data, correct
              inaccurate data, delete your data, port your data, object to processing, and withdraw
              consent.
            </p>
            <p>
              <strong className="text-slate-300">GDPR:</strong> EU residents can exercise rights
              under the General Data Protection Regulation.{' '}
              <strong className="text-slate-300">CCPA:</strong> California residents have the right
              to know, delete, and opt out of the sale of personal information (we do not sell
              personal information).
            </p>
          </section>

          <section>
            <h2 className="text-white text-lg font-semibold mb-3">6. Cookies</h2>
            <p>
              We use essential cookies for authentication and security. We use optional analytics
              cookies to understand usage patterns. See our{' '}
              <a href="/cookies" className="text-indigo-400 hover:underline">
                Cookie Policy
              </a>{' '}
              for details.
            </p>
          </section>

          <section>
            <h2 className="text-white text-lg font-semibold mb-3">7. Security</h2>
            <p>
              We implement industry-standard security measures including encryption at rest and in
              transit, access controls, regular security audits, and incident response procedures.
              See our{' '}
              <a href="/security" className="text-indigo-400 hover:underline">
                Security page
              </a>{' '}
              for more details.
            </p>
          </section>

          <section>
            <h2 className="text-white text-lg font-semibold mb-3">8. Children's Privacy</h2>
            <p>
              The Service is not intended for children under 16. We do not knowingly collect
              personal information from children. If we learn we have collected data from a child,
              we will delete it promptly.
            </p>
          </section>

          <section>
            <h2 className="text-white text-lg font-semibold mb-3">9. International Transfers</h2>
            <p>
              Your data may be processed in the United States. By using the Service, you consent to
              the transfer of your data to the US. We ensure appropriate safeguards are in place for
              international data transfers.
            </p>
          </section>

          <section>
            <h2 className="text-white text-lg font-semibold mb-3">10. Changes</h2>
            <p>
              We may update this policy periodically. We will notify you of material changes via
              email. Continued use after changes constitutes acceptance.
            </p>
          </section>

          <section>
            <h2 className="text-white text-lg font-semibold mb-3">11. Contact</h2>
            <p>
              For privacy inquiries:{' '}
              <a href="mailto:privacy@donorlens.ai" className="text-indigo-400 hover:underline">
                privacy@donorlens.ai
              </a>
            </p>
            <p className="mt-2">DonorLens, Inc. · San Francisco, CA</p>
          </section>
        </div>
      </main>
      <MarketingFooter />
    </div>
  );
}
