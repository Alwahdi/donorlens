import * as React from 'react';
import { Body, Container, Head, Heading, Hr, Html, Preview, Text } from '@react-email/components';
import * as styles from './shared-styles.js';

export interface MemberRemovedEmailProps {
  memberName: string;
  organizationName: string;
}

export function MemberRemovedEmail({ memberName, organizationName }: MemberRemovedEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>You've been removed from {organizationName}</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          <Heading style={styles.heading}>Membership Removed</Heading>
          <Text style={styles.paragraph}>Hi {memberName},</Text>
          <Text style={styles.paragraph}>
            You have been removed from <strong>{organizationName}</strong>. You will no longer have
            access to this organization's data.
          </Text>
          <Text style={styles.paragraph}>
            If you believe this was done in error, please contact the organization's administrator.
          </Text>
          <Hr style={styles.hr} />
          <Text style={styles.footer}>This is an automated notification from DonorLens.</Text>
        </Container>
      </Body>
    </Html>
  );
}
