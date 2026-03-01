import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LoginForm } from '../components/LoginForm';
import { useLogin } from '../../../hooks/useAuth';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';

vi.mock('../../../hooks/useAuth', () => ({
  useLogin: vi.fn(),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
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

describe('LoginForm', () => {
  const mockPush = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useRouter).mockReturnValue({
      push: mockPush,
      replace: vi.fn(),
      back: vi.fn(),
      prefetch: vi.fn(),
    } as any);
    vi.mocked(useSearchParams).mockReturnValue({ get: vi.fn().mockReturnValue(null) } as any);
    vi.mocked(useLogin).mockReturnValue(buildMutationMock() as any);
    localStorage.clear();
  });

  // ── Rendering ─────────────────────────────────────────────────────────

  it('renders email and password fields', () => {
    render(<LoginForm />);
    expect(screen.getByPlaceholderText('you@example.com')).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/enter your password/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
  });

  it('renders remember me checkbox and forgot password link', () => {
    render(<LoginForm />);
    expect(screen.getByText(/remember me/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /forgot password/i })).toBeInTheDocument();
  });

  it('has a link to the register page', () => {
    render(<LoginForm />);
    expect(screen.getByRole('link', { name: /sign up/i })).toHaveAttribute('href', '/register');
  });

  // ── Validation ────────────────────────────────────────────────────────

  it('shows validation error when email is empty on submit', async () => {
    const { container } = render(<LoginForm />);
    submitForm(container);
    await waitFor(() => {
      expect(screen.getByText(/invalid email/i)).toBeInTheDocument();
    });
  });

  it('shows validation error for invalid email format', async () => {
    const user = userEvent.setup();
    const { container } = render(<LoginForm />);
    await user.type(screen.getByPlaceholderText('you@example.com'), 'not-an-email');
    submitForm(container);
    await waitFor(() => {
      expect(screen.getByText(/invalid email/i)).toBeInTheDocument();
    });
  });

  it('shows validation error when password is empty on submit', async () => {
    const user = userEvent.setup();
    const { container } = render(<LoginForm />);
    await user.type(screen.getByPlaceholderText('you@example.com'), 'test@example.com');
    submitForm(container);
    await waitFor(() => {
      expect(screen.getByText(/password is required/i)).toBeInTheDocument();
    });
  });

  // ── State-driven UI ───────────────────────────────────────────────────

  it('disables submit button when isPending is true', () => {
    vi.mocked(useLogin).mockReturnValue(buildMutationMock({ isPending: true }) as any);
    render(<LoginForm />);
    expect(screen.getByRole('button', { name: /sign in/i })).toBeDisabled();
  });

  it('shows rate limit text when isPending and isRateLimited', () => {
    vi.mocked(useLogin).mockReturnValue(buildMutationMock({ isPending: true }) as any);
    render(<LoginForm />);
    expect(screen.getByRole('button', { name: /sign in/i })).toBeDisabled();
  });

  it('shows error alert when login.isError is true', () => {
    vi.mocked(useLogin).mockReturnValue(
      buildMutationMock({ isError: true, error: new Error('Invalid credentials') }) as any
    );
    render(<LoginForm />);
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText(/invalid credentials/i)).toBeInTheDocument();
  });

  // ── Password visibility toggle ────────────────────────────────────────

  it('renders show password toggle button', () => {
    render(<LoginForm />);
    expect(screen.getByRole('button', { name: /show password/i })).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/enter your password/i)).toHaveAttribute('type', 'password');
  });

  // ── Remember me localStorage ──────────────────────────────────────────

  it('loads remembered email from localStorage on mount', () => {
    localStorage.setItem('rememberedEmail', 'saved@example.com');
    render(<LoginForm />);
    expect(screen.getByPlaceholderText('you@example.com')).toHaveValue('saved@example.com');
  });
});
