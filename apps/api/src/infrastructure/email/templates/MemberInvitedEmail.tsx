import * as React from 'react';
import { Section, Text, Button, Hr } from '@react-email/components';
import { EmailLayout } from './EmailLayout.js';
import * as styles from './shared-styles.js';

export interface MemberInvitedEmailProps {
  inviterName: string;
  organizationName: string;
  role: string;
  inviteUrl: string;
}

export function MemberInvitedEmail({ inviterName, organizationName, role, inviteUrl }: MemberInvitedEmailProps) {
  return (
    <EmailLayout
      preview={`${inviterName} invited you to join ${organizationName}`}
      banner={{ text: 'Team Invitation', style: styles.bannerInfo }}
    >
      <Text style={styles.heading}>You're Invited!</Text>

      <Text style={styles.paragraph}>
        <strong>{inviterName}</strong> has invited you to join{' '}
        <strong>{organizationName}</strong> on DonorLens.
      </Text>

      <Section style={styles.dataCard}>
        <Text style={styles.label}>Your Role</Text>
        <Section style={{ margin: '8px 0 0' }}>
          <span style={styles.badgeAccent}>{role}</span>
        </Section>
      </Section>

      <Section style={styles.buttonCenter}>
        <Button href={inviteUrl} style={styles.button}>Accept Invitation</Button>
      </Section>

      <Hr style={styles.hrLight} />

      <Text style={styles.paragraphSmall}>
        If you weren't expecting this invitation, you can safely ignore this email.
        No action will be taken on your behalf.
      </Text>
    </EmailLayout>
  );
}
