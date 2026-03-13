import { MarketingNav } from '@/components/marketing/MarketingNav';
import { MarketingFooter } from '@/components/marketing/MarketingFooter';
import { Shield, Lock, Server, Users, FileCheck, AlertTriangle } from 'lucide-react';

const sections = [
  {
    icon: Server,
    title: 'Infrastructure Security',
    items: [
      'Hosted on enterprise-grade cloud infrastructure with 99.9% uptime SLA',
      'All data encrypted at rest using AES-256 encryption',
      'All data encrypted in transit using TLS 1.3',
      'Automated backups with point-in-time recovery',
      'Network isolation with strict firewall rules',
    ],
  },
  {
    icon: Shield,
    title: 'Application Security',
    items: [
      'Regular penetration testing by third-party security firms',
      'Automated vulnerability scanning in CI/CD pipeline',
      'Dependency monitoring for known vulnerabilities',
      'Input validation and output encoding to prevent injection attacks',
      'CSRF, XSS, and clickjacking protections enabled by default',
    ],
  },
  {
    icon: Lock,
    title: 'Data Protection',
    items: [
      'Role-based access control (RBAC) with granular permissions',
      'Multi-factor authentication (MFA) support',
      'SSO/OIDC integration for enterprise customers',
      'Audit logging of all data access and modifications',
      'Data isolation between organizations (multi-tenant architecture)',
    ],
  },
  {
    icon: Users,
    title: 'Access Controls',
    items: [
      'Principle of least privilege for all internal access',
      'Employee background checks and security training',
      'Hardware security keys required for production access',
      'Quarterly access reviews and permission audits',
    ],
  },
  {
    icon: FileCheck,
    title: 'Compliance',
    items: [
      'GDPR compliant with Data Processing Agreements available',
      'CCPA compliant — we do not sell personal information',
      'PCI DSS compliant payment processing via Stripe',
      'Regular security assessments and compliance reviews',
    ],
  },
  {
    icon: AlertTriangle,
    title: 'Incident Response',
    items: [
      'Documented incident response plan with defined severity levels',
      'Automated monitoring and alerting for anomalies',
      'Notification within 72 hours for security incidents affecting your data',
      'Post-incident reviews with published remediation actions',
    ],
  },
];

export default function SecurityPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <MarketingNav />
      <main className="max-w-3xl mx-auto px-5 sm:px-8 py-24">
        <h1 className="text-3xl font-bold tracking-tight mb-3">Security</h1>
        <p className="text-slate-400 text-[15px] leading-relaxed mb-12">
          Protecting your data is fundamental to everything we do. DonorLens is built with security
          at every layer — from infrastructure to application to operations.
        </p>

        <div className="space-y-10">
          {sections.map((s) => (
            <section key={s.title} className="border border-white/[0.06] rounded-xl p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-9 h-9 rounded-lg bg-indigo-500/10 flex items-center justify-center">
                  <s.icon className="h-4.5 w-4.5 text-indigo-400" />
                </div>
                <h2 className="text-lg font-semibold">{s.title}</h2>
              </div>
              <ul className="space-y-2.5">
                {s.items.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-slate-400 text-[14px]">
                    <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-indigo-500/60 shrink-0" />
                    {item}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <section className="mt-12 border border-white/[0.06] rounded-xl p-6 bg-indigo-500/[0.03]">
          <h2 className="text-lg font-semibold mb-3">Responsible Disclosure</h2>
          <p className="text-slate-400 text-[14px] leading-relaxed">
            If you discover a security vulnerability, please report it to{' '}
            <a href="mailto:security@donorlens.ai" className="text-indigo-400 hover:underline">
              security@donorlens.ai
            </a>
            . We appreciate responsible disclosure and will acknowledge your report within 48 hours.
          </p>
        </section>
      </main>
      <MarketingFooter />
    </div>
  );
}
