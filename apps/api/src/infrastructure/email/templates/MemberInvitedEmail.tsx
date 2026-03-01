import * as React from 'react';
import { Body, Button, Container, Head, Heading, Hr, Html, Preview, Text } from '@react-email/components';
import * as styles from './shared-styles.js';

export interface MemberInvitedEmailProps {
  inviterName: string;
  organizationName: string;
  role: string;
  inviteUrl: string;
}

export function MemberInvitedEmail({ inviterName, organizationName, role, inviteUrl }: MemberInvitedEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>You've been invited to {organizationName}</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          <Heading style={styles.heading}>You're Invited!</Heading>
          <Text style={styles.paragraph}>
            <strong>{inviterName}</strong> has invited you to join{' '}
            <strong>{organizationName}</strong> as a <strong>{role}</strong>.
          </Text>
          <Text style={styles.paragraph}>
            Click below to accept the invitation and get started.
          </Text>
          <Button href={inviteUrl} style={styles.button}>Accept Invitation</Button>
          <Hr style={styles.hr} />
          <Text style={styles.footer}>
            If you weren't expecting this invitation, you can safely ignore it.
          </Text>
        </Container>
      </Body>
    </Html>
  );
}
