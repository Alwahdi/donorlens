import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RegisterForm } from '../components/RegisterForm';
import { useRegister } from '../../../hooks/useAuth';
import { toast } from 'sonner';

vi.mock('../../../hooks/useAuth', () => ({
  useRegister: vi.fn(),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('zxcvbn-typescript', () => ({
  default: vi.fn().mockResolvedValue({ score: 2, feedback: { warning: '', suggestions: [] } }),
}));

vi.mock('mailcheck', () => ({
  default: { run: vi.fn() },
}));

function buildMutationMock(overrides: Record<string, any> = {}) {
  return {
    mutate: vi.fn(),
    mutateAsync: vi.fn(),
    isPending: false,
    isError: false,
    isSuccess: false,
    error: null,
    data: undefined,
    reset: vi.fn(),
    status: 'idle' as const,
    ...overrides,
  };
}

function submitForm(container: HTMLElement) {
  fireEvent.submit(container.querySelector('form')!);
}

describe('RegisterForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useRegister).mockReturnValue(buildMutationMock() as any);
  });

  // ── Rendering ─────────────────────────────────────────────────────────

  it('renders name, email, password and confirm password fields', () => {
    render(<RegisterForm />);
    expect(screen.getByPlaceholderText('John Doe')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('you@example.com')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Create a strong password')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Confirm your password')).toBeInTheDocument();
  });

  it('renders create account submit button', () => {
    render(<RegisterForm />);
    expect(screen.getByRole('button', { name: /create account/i })).toBeInTheDocument();
  });

  it('shows password requirements checklist', () => {
    render(<RegisterForm />);
    expect(screen.getByText(/at least 8 characters/i)).toBeInTheDocument();
    expect(screen.getByText(/one uppercase letter/i)).toBeInTheDocument();
    expect(screen.getByText(/one lowercase letter/i)).toBeInTheDocument();
    expect(screen.getByText(/one number/i)).toBeInTheDocument();
  });

  it('has a link back to the login page', () => {
    render(<RegisterForm />);
    expect(screen.getByRole('link', { name: /sign in/i })).toHaveAttribute('href', '/login');
  });

  // ── Validation ────────────────────────────────────────────────────────

  it('shows validation error when name is too short', async () => {
    const user = userEvent.setup();
    const { container } = render(<RegisterForm />);
    await user.type(screen.getByPlaceholderText('John Doe'), 'A');
    submitForm(container);
    await waitFor(() => {
      expect(screen.getByText(/at least 2 characters/i)).toBeInTheDocument();
    });
  });

  it('shows validation error for invalid email format', async () => {
    const user = userEvent.setup();
    const { container } = render(<RegisterForm />);
    await user.type(screen.getByPlaceholderText('John Doe'), 'John Doe');
    await user.type(screen.getByPlaceholderText('you@example.com'), 'bad-email');
    submitForm(container);
    await waitFor(() => {
      expect(screen.getByText(/invalid email/i)).toBeInTheDocument();
    });
  });

  it('shows validation error for empty password', async () => {
    const user = userEvent.setup();
    const { container } = render(<RegisterForm />);
    await user.type(screen.getByPlaceholderText('John Doe'), 'John');
    await user.type(screen.getByPlaceholderText('you@example.com'), 'john@example.com');
    submitForm(container);
    await waitFor(() => {
      expect(screen.getByText(/at least 8 characters/i)).toBeInTheDocument();
    });
  });

  // ── State-driven UI ───────────────────────────────────────────────────

  it('disables submit button when isPending is true', () => {
    vi.mocked(useRegister).mockReturnValue(buildMutationMock({ isPending: true }) as any);
    render(<RegisterForm />);
    expect(screen.getByRole('button', { name: /create account/i })).toBeDisabled();
  });

  it('shows error alert when register.isError is true', () => {
    vi.mocked(useRegister).mockReturnValue(
      buildMutationMock({ isError: true, error: new Error('Email already exists') }) as any
    );
    render(<RegisterForm />);
    expect(screen.getByText(/email already exists/i)).toBeInTheDocument();
  });

  // ── Password visibility toggle ────────────────────────────────────────

  it('renders show password toggle buttons for both fields', () => {
    render(<RegisterForm />);
    const toggleButtons = screen.getAllByRole('button', { name: /show password/i });
    expect(toggleButtons).toHaveLength(2);
    expect(screen.getByPlaceholderText('Create a strong password')).toHaveAttribute(
      'type',
      'password'
    );
    expect(screen.getByPlaceholderText('Confirm your password')).toHaveAttribute(
      'type',
      'password'
    );
  });
});
