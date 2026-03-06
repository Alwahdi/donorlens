import * as React from 'react';
import { Section, Text, Hr } from '@react-email/components';
import { EmailLayout } from './EmailLayout.js';
import * as styles from './shared-styles.js';

export interface MemberRemovedEmailProps {
  memberName: string;
  organizationName: string;
}

export function MemberRemovedEmail({ memberName, organizationName }: MemberRemovedEmailProps) {
  return (
    <EmailLayout
      preview={`Your membership in ${organizationName} has been updated`}
      banner={{ text: 'Membership Update', style: styles.bannerNeutral }}
    >
      <Text style={styles.greeting}>Hi {memberName},</Text>
      <Text style={styles.paragraph}>
        Your membership in <strong>{organizationName}</strong> has been removed.
        You will no longer have access to this organization's data or features on DonorLens.
      </Text>

      <Section style={styles.dataCard}>
        <Text style={{ ...styles.label, margin: '0 0 4px' }}>Organization</Text>
        <Text style={{ margin: 0, fontSize: '15px', fontWeight: 600, color: styles.brand.navy }}>
          {organizationName}
        </Text>
      </Section>

      <Hr style={styles.hrLight} />

      <Text style={styles.paragraphSmall}>
        If you believe this was done in error, please contact the organization's administrator
        to have your access restored. No further action is required on your part.
      </Text>
    </EmailLayout>
  );
}
