import * as React from 'react';
import { Text, Hr } from '@react-email/components';
import { EmailLayout } from './EmailLayout.js';
import * as styles from './shared-styles.js';

interface DigestNotification {
  title: string;
  message: string;
  category: string;
  createdAt: string;
}

interface NotificationDigestEmailProps {
  userName: string;
  organizationName: string;
  notifications: DigestNotification[];
  period: 'daily' | 'weekly';
  unsubscribeUrl?: string;
}

const CATEGORY_COLORS: Record<string, string> = {
  donations: styles.brand.success,
  campaigns: styles.brand.info,
  events: styles.brand.accent,
  tasks: styles.brand.warning,
  payments: styles.brand.error,
  system: styles.brand.slate,
};

export function NotificationDigestEmail({
  userName,
  organizationName,
  notifications,
  period,
  unsubscribeUrl,
}: NotificationDigestEmailProps) {
  const periodLabel = period === 'daily' ? 'Daily' : 'Weekly';

  return (
    <EmailLayout
      preview={`Your ${periodLabel.toLowerCase()} notification digest — ${notifications.length} updates`}
      banner={{ text: `${periodLabel.toUpperCase()} DIGEST`, style: styles.bannerNeutral }}
      unsubscribeUrl={unsubscribeUrl}
      footerText={`Sent on behalf of ${organizationName}`}
    >
      <Text style={styles.greeting}>Hi {userName},</Text>
      <Text style={styles.heading}>Your {periodLabel} Digest</Text>
      <Text style={styles.paragraph}>
        Here's a summary of {notifications.length} notification
        {notifications.length !== 1 ? 's' : ''} from {organizationName}.
      </Text>

      {notifications.map((n, i) => (
        <React.Fragment key={i}>
          {i > 0 && <Hr style={styles.hrLight} />}
          <div style={{ padding: '4px 0' }}>
            <Text
              style={{
                ...styles.paragraphSmall,
                margin: '0 0 2px',
                color: CATEGORY_COLORS[n.category] || styles.brand.slate,
                fontWeight: 600,
                fontSize: '11px',
                textTransform: 'uppercase' as const,
                letterSpacing: '0.5px',
              }}
            >
              {n.category}
            </Text>
            <Text
              style={{ ...styles.paragraph, margin: '0 0 2px', fontWeight: 600, fontSize: '14px' }}
            >
              {n.title}
            </Text>
            <Text style={{ ...styles.paragraphSmall, margin: 0 }}>{n.message}</Text>
          </div>
        </React.Fragment>
      ))}
    </EmailLayout>
  );
}

export default NotificationDigestEmail;
