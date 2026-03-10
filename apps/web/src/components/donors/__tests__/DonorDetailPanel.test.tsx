import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@/test/utils';

vi.mock('@dl/ui/components/ui/sheet', () => ({
  Sheet: ({ children, open, onOpenChange }: any) =>
    open ? (
      <div data-testid="sheet" data-on-open-change={!!onOpenChange}>
        {children}
      </div>
    ) : null,
  SheetContent: ({ children }: any) => <div>{children}</div>,
  SheetHeader: ({ children }: any) => <div>{children}</div>,
  SheetTitle: ({ children }: any) => <h2>{children}</h2>,
}));

vi.mock('@dl/ui/components/ui/badge', () => ({
  Badge: ({ children }: any) => <span data-testid="badge">{children}</span>,
}));

vi.mock('@dl/ui/components/ui/button', () => ({
  Button: ({ children, onClick, ...props }: any) => (
    <button onClick={onClick} {...props}>
      {children}
    </button>
  ),
}));

vi.mock('@dl/ui/components/ui/avatar', () => ({
  Avatar: ({ children }: any) => <div>{children}</div>,
  AvatarFallback: ({ children }: any) => <span data-testid="avatar-fallback">{children}</span>,
}));

vi.mock('@dl/ui/components/ui/separator', () => ({
  Separator: () => <hr />,
}));

vi.mock('@dl/ui/components/ui/skeleton', () => ({
  Skeleton: (props: any) => <div data-testid="skeleton" {...props} />,
}));

vi.mock('@/components/timeline/activity-timeline', () => ({
  ActivityTimeline: ({ activities }: any) => (
    <div data-testid="timeline">{activities.length} activities</div>
  ),
}));

const mockUseDonationsByContact = vi.fn(
  (_contactId?: string): { data: any[]; isLoading: boolean } => ({ data: [], isLoading: false })
);
vi.mock('@/hooks/use-donations', () => ({
  useDonationsByContact: (contactId?: string) => mockUseDonationsByContact(contactId),
}));

import { DonorDetailPanel } from '../donor-detail-panel';

const testDonor = {
  id: 'donor-1',
  organizationId: 'org-1',
  firstName: 'Jane',
  lastName: 'Doe',
  email: 'jane@example.com',
  phone: '555-0100',
  addressLine1: null,
  addressLine2: null,
  city: null,
  state: null,
  postalCode: null,
  country: null,
  donorStatus: 'active' as const,
  totalGiven: 5000,
  totalGifts: 12,
  lastGiftDate: '2026-01-15',
  notes: null,
  tags: ['major-donor', 'volunteer'],
  customFields: {},
  createdAt: '2025-01-01T00:00:00Z',
  updatedAt: '2025-01-01T00:00:00Z',
};

describe('DonorDetailPanel', () => {
  const defaultProps = {
    donor: testDonor,
    open: true,
    onClose: vi.fn(),
    onEdit: vi.fn(),
    onDelete: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockUseDonationsByContact.mockReturnValue({ data: [], isLoading: false });
  });

  it('returns null when donor is null', () => {
    const { container } = render(<DonorDetailPanel {...defaultProps} donor={null} />);
    expect(container.innerHTML).toBe('');
  });

  it('is not rendered when open is false', () => {
    render(<DonorDetailPanel {...defaultProps} open={false} />);
    expect(screen.queryByTestId('sheet')).not.toBeInTheDocument();
  });

  it('renders donor name when open', () => {
    render(<DonorDetailPanel {...defaultProps} />);
    expect(screen.getByText('Jane Doe')).toBeInTheDocument();
  });

  it('shows avatar initials (JD)', () => {
    render(<DonorDetailPanel {...defaultProps} />);
    expect(screen.getByTestId('avatar-fallback')).toHaveTextContent('JD');
  });

  it('shows Active badge', () => {
    render(<DonorDetailPanel {...defaultProps} />);
    const badges = screen.getAllByTestId('badge');
    const activeBadge = badges.find((b) => b.textContent === 'Active');
    expect(activeBadge).toBeDefined();
  });

  it('shows email', () => {
    render(<DonorDetailPanel {...defaultProps} />);
    const emails = screen.getAllByText('jane@example.com');
    expect(emails.length).toBeGreaterThanOrEqual(1);
  });

  it('shows phone', () => {
    render(<DonorDetailPanel {...defaultProps} />);
    expect(screen.getByText('555-0100')).toBeInTheDocument();
  });

  it('shows total given formatted as currency', () => {
    render(<DonorDetailPanel {...defaultProps} />);
    expect(screen.getByText('$5,000.00')).toBeInTheDocument();
  });

  it('shows total gifts count', () => {
    render(<DonorDetailPanel {...defaultProps} />);
    expect(screen.getByText('12')).toBeInTheDocument();
  });

  it('shows last gift date formatted', () => {
    render(<DonorDetailPanel {...defaultProps} />);
    const { format } = require('date-fns');
    const expected = format(new Date('2026-01-15'), 'MMM d, yyyy');
    expect(screen.getByText(expected)).toBeInTheDocument();
  });

  it('shows tags', () => {
    render(<DonorDetailPanel {...defaultProps} />);
    expect(screen.getByText('major-donor')).toBeInTheDocument();
    expect(screen.getByText('volunteer')).toBeInTheDocument();
  });

  it('edit button calls onEdit with donor', () => {
    render(<DonorDetailPanel {...defaultProps} />);
    fireEvent.click(screen.getByText('Edit'));
    expect(defaultProps.onEdit).toHaveBeenCalledWith(testDonor);
  });

  it('delete button calls onDelete with donor', () => {
    render(<DonorDetailPanel {...defaultProps} />);
    fireEvent.click(screen.getByText('Delete Donor'));
    expect(defaultProps.onDelete).toHaveBeenCalledWith(testDonor);
  });

  it('activity tab shows timeline when donations exist', () => {
    mockUseDonationsByContact.mockReturnValue({
      data: [{ id: 'd1', amount: 100, date: '2026-01-01', campaign: 'Fund A' }],
      isLoading: false,
    });
    render(<DonorDetailPanel {...defaultProps} />);
    fireEvent.click(screen.getByText('activity'));
    expect(screen.getByTestId('timeline')).toHaveTextContent('1 activities');
  });

  it('activity tab shows loading skeletons when loading', () => {
    mockUseDonationsByContact.mockReturnValue({ data: [], isLoading: true });
    render(<DonorDetailPanel {...defaultProps} />);
    fireEvent.click(screen.getByText('activity'));
    expect(screen.getAllByTestId('skeleton').length).toBe(3);
  });

  it('shows "No donation history" when no activities on activity tab', () => {
    render(<DonorDetailPanel {...defaultProps} />);
    fireEvent.click(screen.getByText('activity'));
    expect(screen.getByText('No donation history yet')).toBeInTheDocument();
  });
});
