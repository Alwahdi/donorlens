import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '../../../test/utils';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { useDonorMutations } from '@dl/api';
import { AddDonorSheet } from '../add-donor-sheet';

vi.mock('@dl/api', () => ({
  useDonorMutations: vi.fn(),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

function submitEntityForm() {
  const form = document.getElementById('entity-form') as HTMLFormElement;
  if (form) fireEvent.submit(form);
}

function buildMockCreate(overrides: Record<string, any> = {}) {
  return {
    mutate: vi.fn(),
    mutateAsync: vi.fn(),
    isPending: false,
    isError: false,
    isSuccess: false,
    error: null,
    ...overrides,
  };
}

describe('AddDonorSheet', () => {
  const mockOnClose = vi.fn();
  const mockOnSuccess = vi.fn();
  let mockCreate: ReturnType<typeof buildMockCreate>;

  beforeEach(() => {
    vi.clearAllMocks();
    mockCreate = buildMockCreate();
    vi.mocked(useDonorMutations).mockReturnValue({ create: mockCreate } as any);
  });

  // ─── Visibility ─────────────────────────────────────────────────────────────

  it('does not render sheet content when open is false', () => {
    render(<AddDonorSheet open={false} onClose={mockOnClose} />);
    expect(screen.queryByText('Add Donor')).not.toBeInTheDocument();
  });

  it('renders title and subtitle when open is true', () => {
    render(<AddDonorSheet open={true} onClose={mockOnClose} />);
    expect(screen.getByRole('heading', { name: 'Add Donor' })).toBeInTheDocument();
    expect(screen.getByText('Register a new donor to your organization')).toBeInTheDocument();
  });

  // ─── Field rendering ────────────────────────────────────────────────────────

  it('renders all form fields when open', () => {
    render(<AddDonorSheet open={true} onClose={mockOnClose} />);
    expect(screen.getByPlaceholderText('Sarah')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Johnson')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('sarah@example.com')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('(555) 000-0000')).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/additional notes/i)).toBeInTheDocument();
  });

  it('renders status select with default value of Prospect', () => {
    render(<AddDonorSheet open={true} onClose={mockOnClose} />);
    const trigger = screen.getByRole('combobox');
    expect(trigger).toBeInTheDocument();
    expect(trigger).toHaveTextContent(/prospect/i);
  });

  // ─── Validation ─────────────────────────────────────────────────────────────

  it('shows validation error when firstName is empty on submit', async () => {
    const user = userEvent.setup();
    render(<AddDonorSheet open={true} onClose={mockOnClose} />);

    submitEntityForm();

    await waitFor(() => {
      expect(screen.getByText('First name is required')).toBeInTheDocument();
    });
  });

  it('shows validation error when lastName is empty on submit', async () => {
    const user = userEvent.setup();
    render(<AddDonorSheet open={true} onClose={mockOnClose} />);

    await user.type(screen.getByPlaceholderText('Sarah'), 'John');
    submitEntityForm();

    await waitFor(() => {
      expect(screen.getByText('Last name is required')).toBeInTheDocument();
    });
  });

  it('shows validation error for invalid email format', async () => {
    const user = userEvent.setup();
    render(<AddDonorSheet open={true} onClose={mockOnClose} />);

    await user.type(screen.getByPlaceholderText('Sarah'), 'John');
    await user.type(screen.getByPlaceholderText('Johnson'), 'Doe');
    await user.type(screen.getByPlaceholderText('sarah@example.com'), 'not-an-email');
    submitEntityForm();

    await waitFor(() => {
      expect(screen.getByText('Invalid email')).toBeInTheDocument();
    });
  });

  it('does not show email error when email is left empty (optional field)', async () => {
    const user = userEvent.setup();
    mockCreate.mutateAsync.mockResolvedValue({});
    render(<AddDonorSheet open={true} onClose={mockOnClose} />);

    await user.type(screen.getByPlaceholderText('Sarah'), 'John');
    await user.type(screen.getByPlaceholderText('Johnson'), 'Doe');
    submitEntityForm();

    await waitFor(() => {
      expect(screen.queryByText('Invalid email')).not.toBeInTheDocument();
    });
  });

  // ─── Successful submission ───────────────────────────────────────────────────

  it('calls create.mutateAsync with correct data on valid submit', async () => {
    const user = userEvent.setup();
    mockCreate.mutateAsync.mockResolvedValue({});
    render(<AddDonorSheet open={true} onClose={mockOnClose} />);

    await user.type(screen.getByPlaceholderText('Sarah'), 'John');
    await user.type(screen.getByPlaceholderText('Johnson'), 'Doe');
    await user.type(screen.getByPlaceholderText('sarah@example.com'), 'john@example.com');
    await user.type(screen.getByPlaceholderText('(555) 000-0000'), '555-1234');
    await user.type(screen.getByPlaceholderText(/additional notes/i), 'VIP donor');
    submitEntityForm();

    await waitFor(() => {
      expect(mockCreate.mutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          firstName: 'John',
          lastName: 'Doe',
          email: 'john@example.com',
          phone: '555-1234',
          donorStatus: 'prospect',
          notes: 'VIP donor',
        }),
        expect.any(Object)
      );
    });
  });

  it('calls onSuccess callback after successful submission', async () => {
    const user = userEvent.setup();
    mockCreate.mutateAsync.mockImplementation(async (_data: any, options: any) => {
      options?.onSuccess?.();
    });
    render(<AddDonorSheet open={true} onClose={mockOnClose} onSuccess={mockOnSuccess} />);

    await user.type(screen.getByPlaceholderText('Sarah'), 'Jane');
    await user.type(screen.getByPlaceholderText('Johnson'), 'Smith');
    submitEntityForm();

    await waitFor(() => {
      expect(mockOnSuccess).toHaveBeenCalledOnce();
    });
  });

  it('calls onClose after successful submission', async () => {
    const user = userEvent.setup();
    mockCreate.mutateAsync.mockImplementation(async (_data: any, options: any) => {
      options?.onSuccess?.();
    });
    render(<AddDonorSheet open={true} onClose={mockOnClose} />);

    await user.type(screen.getByPlaceholderText('Sarah'), 'Jane');
    await user.type(screen.getByPlaceholderText('Johnson'), 'Smith');
    submitEntityForm();

    await waitFor(() => {
      expect(mockOnClose).toHaveBeenCalledOnce();
    });
  });

  it('shows toast.success with donor full name after successful submission', async () => {
    const user = userEvent.setup();
    mockCreate.mutateAsync.mockImplementation(async (_data: any, options: any) => {
      options?.onSuccess?.();
    });
    render(<AddDonorSheet open={true} onClose={mockOnClose} />);

    await user.type(screen.getByPlaceholderText('Sarah'), 'Alice');
    await user.type(screen.getByPlaceholderText('Johnson'), 'Walker');
    submitEntityForm();

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith('Alice Walker added');
    });
  });

  it('shows toast.error with error message on mutation failure', async () => {
    const user = userEvent.setup();
    mockCreate.mutateAsync.mockImplementation(async (_data: any, options: any) => {
      options?.onError?.(new Error('Network error'));
    });
    render(<AddDonorSheet open={true} onClose={mockOnClose} />);

    await user.type(screen.getByPlaceholderText('Sarah'), 'Bob');
    await user.type(screen.getByPlaceholderText('Johnson'), 'Jones');
    submitEntityForm();

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('Network error');
    });
  });

  it('shows generic toast.error when error is not an Error instance', async () => {
    const user = userEvent.setup();
    mockCreate.mutateAsync.mockImplementation(async (_data: any, options: any) => {
      options?.onError?.('something went wrong');
    });
    render(<AddDonorSheet open={true} onClose={mockOnClose} />);

    await user.type(screen.getByPlaceholderText('Sarah'), 'Bob');
    await user.type(screen.getByPlaceholderText('Johnson'), 'Jones');
    submitEntityForm();

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('Failed to add donor');
    });
  });

  // ─── Loading state ───────────────────────────────────────────────────────────

  it('shows "Saving…" and disables submit button when create.isPending is true', () => {
    mockCreate = buildMockCreate({ isPending: true });
    vi.mocked(useDonorMutations).mockReturnValue({ create: mockCreate } as any);
    render(<AddDonorSheet open={true} onClose={mockOnClose} />);

    const submitBtn = screen.getByRole('button', { name: /saving/i });
    expect(submitBtn).toBeDisabled();
  });

  it('disables cancel button when create.isPending is true', () => {
    mockCreate = buildMockCreate({ isPending: true });
    vi.mocked(useDonorMutations).mockReturnValue({ create: mockCreate } as any);
    render(<AddDonorSheet open={true} onClose={mockOnClose} />);

    expect(screen.getByRole('button', { name: /cancel/i })).toBeDisabled();
  });

  // ─── Cancel ─────────────────────────────────────────────────────────────────

  it('calls onClose when Cancel button is clicked', async () => {
    const user = userEvent.setup();
    render(<AddDonorSheet open={true} onClose={mockOnClose} />);

    await user.click(screen.getByRole('button', { name: /cancel/i }));
    expect(mockOnClose).toHaveBeenCalledOnce();
  });

  // ─── Edit mode ───────────────────────────────────────────────────────────────

  it('renders "Edit Donor" title and "Save Changes" button when donorId is provided', () => {
    render(<AddDonorSheet open={true} onClose={mockOnClose} donor={{ id: 'donor-123' } as any} />);
    expect(screen.getByText('Edit Donor')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /save changes/i })).toBeInTheDocument();
  });
});
