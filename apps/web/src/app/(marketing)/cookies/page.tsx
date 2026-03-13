import { MarketingNav } from '@/components/marketing/MarketingNav';
import { MarketingFooter } from '@/components/marketing/MarketingFooter';

export default function CookiesPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <MarketingNav />
      <main className="max-w-3xl mx-auto px-5 sm:px-8 py-24">
        <h1 className="text-3xl font-bold tracking-tight mb-2">Cookie Policy</h1>
        <p className="text-slate-500 text-sm mb-12">Effective March 1, 2025</p>

        <div className="space-y-10 text-slate-400 text-[15px] leading-relaxed">
          <section>
            <h2 className="text-white text-lg font-semibold mb-3">What Are Cookies</h2>
            <p>
              Cookies are small text files stored on your device when you visit a website. They help
              the site remember your preferences and understand how you interact with it.
            </p>
          </section>

          <section>
            <h2 className="text-white text-lg font-semibold mb-3">Essential Cookies</h2>
            <p className="mb-3">
              These cookies are required for the Service to function and cannot be disabled.
            </p>
            <div className="border border-white/[0.06] rounded-lg overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-white/[0.03]">
                  <tr>
                    <th className="text-left px-4 py-2.5 text-slate-300 font-medium">Cookie</th>
                    <th className="text-left px-4 py-2.5 text-slate-300 font-medium">Purpose</th>
                    <th className="text-left px-4 py-2.5 text-slate-300 font-medium">Duration</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.04]">
                  <tr>
                    <td className="px-4 py-2.5 font-mono text-xs text-indigo-400">
                      dl_access_token
                    </td>
                    <td className="px-4 py-2.5">Authentication</td>
                    <td className="px-4 py-2.5">1 hour</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-mono text-xs text-indigo-400">
                      dl_refresh_token
                    </td>
                    <td className="px-4 py-2.5">Session renewal</td>
                    <td className="px-4 py-2.5">30 days</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-mono text-xs text-indigo-400">dl_csrf_token</td>
                    <td className="px-4 py-2.5">CSRF protection</td>
                    <td className="px-4 py-2.5">Session</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section>
            <h2 className="text-white text-lg font-semibold mb-3">Analytics Cookies</h2>
            <p>
              We may use analytics cookies to understand how users interact with the Service. These
              cookies collect anonymized usage data and are only set with your consent. We do not
              use third-party advertising cookies.
            </p>
          </section>

          <section>
            <h2 className="text-white text-lg font-semibold mb-3">Preference Cookies</h2>
            <p>
              These cookies remember your settings such as theme preference, dashboard layout, and
              table configurations. They are stored in your browser's local storage.
            </p>
          </section>

          <section>
            <h2 className="text-white text-lg font-semibold mb-3">How to Control Cookies</h2>
            <p>
              You can control cookies through your browser settings. Disabling essential cookies may
              prevent you from using the Service. Most browsers allow you to block or delete cookies
              — consult your browser's help documentation for instructions.
            </p>
          </section>

          <section>
            <h2 className="text-white text-lg font-semibold mb-3">Third-Party Cookies</h2>
            <p>
              Our payment processor (Stripe) may set cookies when you interact with payment forms.
              These cookies are governed by Stripe's privacy policy. We do not control third-party
              cookies.
            </p>
          </section>

          <section>
            <h2 className="text-white text-lg font-semibold mb-3">Contact</h2>
            <p>
              Questions about our cookie practices? Contact us at{' '}
              <a href="mailto:privacy@donorlens.ai" className="text-indigo-400 hover:underline">
                privacy@donorlens.ai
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
