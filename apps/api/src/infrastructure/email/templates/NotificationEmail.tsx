import * as React from 'react';
import { Text, Link } from '@react-email/components';
import { EmailLayout } from './EmailLayout.js';
import * as styles from './shared-styles.js';

interface NotificationEmailProps {
  userName: string;
  title: string;
  message: string;
  category: string;
  actionUrl?: string;
  organizationName?: string;
  unsubscribeUrl?: string;
}

const CATEGORY_BANNERS: Record<string, { text: string; style: React.CSSProperties }> = {
  donations: { text: 'DONATION UPDATE', style: styles.bannerSuccess },
  campaigns: { text: 'CAMPAIGN UPDATE', style: styles.bannerInfo },
  events: { text: 'EVENT UPDATE', style: styles.bannerInfo },
  tasks: { text: 'TASK ALERT', style: styles.bannerWarning },
  payments: { text: 'PAYMENT UPDATE', style: styles.bannerError },
  members: { text: 'TEAM UPDATE', style: styles.bannerNeutral },
  onboarding: { text: 'VERIFICATION UPDATE', style: styles.bannerInfo },
  ai: { text: 'AI INSIGHT', style: styles.bannerInfo },
  workflows: { text: 'AUTOMATION ALERT', style: styles.bannerWarning },
  system: { text: 'SYSTEM NOTIFICATION', style: styles.bannerNeutral },
};

export function NotificationEmail({
  userName,
  title,
  message,
  category,
  actionUrl,
  organizationName,
  unsubscribeUrl,
}: NotificationEmailProps) {
  const banner = CATEGORY_BANNERS[category] || CATEGORY_BANNERS.system;

  return (
    <EmailLayout
      preview={title}
      banner={banner}
      unsubscribeUrl={unsubscribeUrl}
      footerText={organizationName ? `Sent on behalf of ${organizationName}` : undefined}
    >
      <Text style={styles.greeting}>Hi {userName},</Text>
      <Text style={styles.heading}>{title}</Text>
      <Text style={styles.paragraph}>{message}</Text>

      {actionUrl && (
        <div style={styles.buttonCenter}>
          <Link href={actionUrl} style={styles.button}>
            View Details
          </Link>
        </div>
      )}
    </EmailLayout>
  );
}

export default NotificationEmail;
