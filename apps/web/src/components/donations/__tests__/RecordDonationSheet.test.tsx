import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '../../../test/utils';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { RecordDonationSheet } from '../record-donation-sheet';

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@dl/api', () => ({
  useDonorListQuery: () => ({ data: [], isLoading: false }),
  useDonorMutations: () => ({
    create: { mutateAsync: vi.fn(), isPending: false },
  }),
}));

vi.mock('@/hooks/use-donations', () => ({
  useDonations: () => ({
    createDonation: vi.fn().mockResolvedValue({}),
  }),
}));

function submitEntityForm() {
  const form = document.getElementById('entity-form') as HTMLFormElement;
  if (form) fireEvent.submit(form);
}

describe('RecordDonationSheet', () => {
  const mockOnClose = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('does not render sheet content when open is false', () => {
    render(<RecordDonationSheet open={false} onClose={mockOnClose} />);
    expect(screen.queryByText('Record Donation')).not.toBeInTheDocument();
  });

  it('renders title and subtitle when open is true', () => {
    render(<RecordDonationSheet open={true} onClose={mockOnClose} />);
    expect(screen.getByRole('heading', { name: 'Record Donation' })).toBeInTheDocument();
    expect(screen.getByText('Log a new donation transaction')).toBeInTheDocument();
  });

  it('renders donor combobox, amount, and notes fields', () => {
    render(<RecordDonationSheet open={true} onClose={mockOnClose} />);
    expect(screen.getByText('Search or create donor...')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('1000')).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/any notes about this donation/i)).toBeInTheDocument();
  });

  it('pre-populates date field with today', () => {
    const today = new Date().toISOString().split('T')[0];
    render(<RecordDonationSheet open={true} onClose={mockOnClose} />);
    expect(screen.getByDisplayValue(today!)).toBeInTheDocument();
  });

  it('renders payment method and campaign select triggers', () => {
    render(<RecordDonationSheet open={true} onClose={mockOnClose} />);
    const comboboxes = screen.getAllByRole('combobox');
    expect(comboboxes.length).toBeGreaterThanOrEqual(2);
  });

  it('renders campaign select with General placeholder', () => {
    render(<RecordDonationSheet open={true} onClose={mockOnClose} />);
    expect(screen.getByText(/general \(no campaign\)/i)).toBeInTheDocument();
  });

  it('shows validation error when donorName is empty on submit', async () => {
    render(<RecordDonationSheet open={true} onClose={mockOnClose} />);
    submitEntityForm();
    await waitFor(() => {
      expect(screen.getByText('Donor name is required')).toBeInTheDocument();
    });
  });

  it('shows multiple validation errors on empty submit', async () => {
    render(<RecordDonationSheet open={true} onClose={mockOnClose} />);
    submitEntityForm();
    await waitFor(() => {
      expect(screen.getByText('Donor name is required')).toBeInTheDocument();
    });
    expect(screen.getByText(/enter a valid amount/i)).toBeInTheDocument();
  });

  it('shows validation error when amount is negative', async () => {
    const user = userEvent.setup();
    render(<RecordDonationSheet open={true} onClose={mockOnClose} />);
    const amountInput = screen.getByPlaceholderText('1000');
    await user.clear(amountInput);
    await user.type(amountInput, '-10');
    submitEntityForm();
    await waitFor(() => {
      expect(screen.getByText('Amount must be positive')).toBeInTheDocument();
    });
  });

  it('calls onClose when Cancel button is clicked', async () => {
    const user = userEvent.setup();
    render(<RecordDonationSheet open={true} onClose={mockOnClose} />);
    await user.click(screen.getByRole('button', { name: /cancel/i }));
    expect(mockOnClose).toHaveBeenCalledOnce();
  });

  it('renders submit and cancel buttons', () => {
    render(<RecordDonationSheet open={true} onClose={mockOnClose} />);
    expect(screen.getByRole('button', { name: /record donation/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /cancel/i })).toBeInTheDocument();
  });

  it('renders recurring donation toggle', () => {
    render(<RecordDonationSheet open={true} onClose={mockOnClose} />);
    expect(screen.getByText('Recurring donation')).toBeInTheDocument();
  });
});
