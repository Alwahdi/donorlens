import * as React from 'react';
import { Body, Container, Head, Heading, Hr, Html, Preview, Section, Text } from '@react-email/components';
import * as styles from './shared-styles.js';

export interface OverdueTasksEmailProps {
  userName: string;
  taskCount: number;
  tasks: Array<{ title: string; dueDate: string }>;
}

export function OverdueTasksEmail({ userName, taskCount, tasks }: OverdueTasksEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>You have {taskCount} overdue task{taskCount === 1 ? '' : 's'}</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          <Heading style={styles.heading}>Overdue Tasks</Heading>
          <Text style={styles.paragraph}>Hi {userName},</Text>
          <Text style={styles.paragraph}>
            You have <strong>{taskCount}</strong> overdue task{taskCount === 1 ? '' : 's'} that need{taskCount === 1 ? 's' : ''} your attention:
          </Text>
          <Section style={styles.receiptBox}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={{ ...styles.tableLabel, textAlign: 'left' as const }}>Task</th>
                  <th style={{ ...styles.tableLabel, textAlign: 'left' as const }}>Due</th>
                </tr>
              </thead>
              <tbody>
                {tasks.map((task, i) => (
                  <tr key={i}>
                    <td style={styles.tableValue}>{task.title}</td>
                    <td style={styles.tableValue}>{task.dueDate}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {taskCount > tasks.length && (
              <Text style={{ ...styles.paragraph, fontSize: '13px', color: '#64748b' }}>
                ...and {taskCount - tasks.length} more
              </Text>
            )}
          </Section>
          <Text style={styles.paragraph}>
            Please log in to DonorLens to review and complete these tasks.
          </Text>
          <Hr style={styles.hr} />
          <Text style={styles.footer}>This is an automated reminder from DonorLens.</Text>
        </Container>
      </Body>
    </Html>
  );
}
