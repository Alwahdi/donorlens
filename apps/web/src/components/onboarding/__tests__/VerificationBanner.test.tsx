import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { VerificationBanner } from '../VerificationBanner';
import type { VerificationStatus } from '@/api/onboarding';

beforeEach(() => {
  vi.clearAllMocks();
});

describe('VerificationBanner', () => {
  it('renders nothing when status is verified', () => {
    const { container } = render(<VerificationBanner status="verified" />);
    expect(container.innerHTML).toBe('');
  });

  it('renders unverified banner with correct title and CTA', () => {
    render(<VerificationBanner status="unverified" />);
    expect(screen.getByText('Complete your organization setup')).toBeInTheDocument();
    expect(screen.getByText('Complete setup')).toBeInTheDocument();
    const link = screen.getByText('Complete setup').closest('a');
    expect(link).toHaveAttribute('href', '/onboarding');
  });

  it('renders pending banner with dismissible button', () => {
    render(<VerificationBanner status="pending" />);
    expect(screen.getByText('Verification under review')).toBeInTheDocument();
    expect(screen.getByText('View status')).toBeInTheDocument();
    expect(screen.getByLabelText('Dismiss')).toBeInTheDocument();
  });

  it('renders rejected banner with correct title', () => {
    render(<VerificationBanner status="rejected" />);
    expect(screen.getByText('Verification not approved')).toBeInTheDocument();
    expect(screen.getByText('Update application')).toBeInTheDocument();
  });

  it('renders suspended banner without CTA', () => {
    render(<VerificationBanner status="suspended" />);
    expect(screen.getByText('Account suspended')).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('unverified banner is not dismissible', () => {
    render(<VerificationBanner status="unverified" />);
    expect(screen.queryByLabelText('Dismiss')).not.toBeInTheDocument();
  });

  it('rejected banner is not dismissible', () => {
    render(<VerificationBanner status="rejected" />);
    expect(screen.queryByLabelText('Dismiss')).not.toBeInTheDocument();
  });

  it('pending banner can be dismissed', () => {
    render(<VerificationBanner status="pending" />);
    expect(screen.getByText('Verification under review')).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Dismiss'));
    expect(screen.queryByText('Verification under review')).not.toBeInTheDocument();
  });

  it('displays rejection reason when provided', () => {
    render(<VerificationBanner status="rejected" rejectionReason="Missing EIN documentation" />);
    expect(screen.getByText('Missing EIN documentation')).toBeInTheDocument();
  });

  it('shows default description when no rejection reason', () => {
    render(<VerificationBanner status="rejected" />);
    expect(
      screen.getByText('Your verification was not approved. Update your application and resubmit.')
    ).toBeInTheDocument();
  });

  it('renders all non-verified statuses', () => {
    const expected: Record<string, string> = {
      unverified: 'Complete your organization setup',
      pending: 'Verification under review',
      rejected: 'Verification not approved',
      suspended: 'Account suspended',
    };
    for (const [status, title] of Object.entries(expected)) {
      const { unmount } = render(<VerificationBanner status={status as VerificationStatus} />);
      expect(screen.getByText(title)).toBeInTheDocument();
      unmount();
    }
  });
});
