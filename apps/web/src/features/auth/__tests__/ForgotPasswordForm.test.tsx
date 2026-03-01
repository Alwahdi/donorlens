import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ForgotPasswordForm } from '../components/ForgotPasswordForm';
import { useForgotPassword } from '../../../hooks/useAuth';

vi.mock('../../../hooks/useAuth', () => ({
  useForgotPassword: vi.fn(),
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
  const form = container.querySelector('form')!;
  fireEvent.submit(form);
}

describe('ForgotPasswordForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useForgotPassword).mockReturnValue(buildMutationMock() as any);
  });

  it('renders email field and submit button', () => {
    render(<ForgotPasswordForm />);
    expect(screen.getByPlaceholderText('you@example.com')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /send reset instructions/i })).toBeInTheDocument();
  });

  it('renders heading and description text', () => {
    render(<ForgotPasswordForm />);
    expect(screen.getByText(/forgot password/i)).toBeInTheDocument();
    expect(screen.getByText(/we'll send you instructions/i)).toBeInTheDocument();
  });

  it('shows validation error for empty email on submit', async () => {
    const { container } = render(<ForgotPasswordForm />);
    submitForm(container);
    await waitFor(() => {
      expect(screen.getByText(/invalid email/i)).toBeInTheDocument();
    });
  });

  it('shows validation error for invalid email format', async () => {
    const user = userEvent.setup();
    const { container } = render(<ForgotPasswordForm />);

    await user.type(screen.getByPlaceholderText('you@example.com'), 'not-valid');
    submitForm(container);

    await waitFor(() => {
      expect(screen.getByText(/invalid email/i)).toBeInTheDocument();
    });
  });

  it('calls forgotPassword.mutate with email on valid submit', async () => {
    const user = userEvent.setup();
    const mockForgotPassword = buildMutationMock();
    vi.mocked(useForgotPassword).mockReturnValue(mockForgotPassword as any);
    const { container } = render(<ForgotPasswordForm />);

    await user.type(screen.getByPlaceholderText('you@example.com'), 'user@example.com');
    submitForm(container);

    await waitFor(() => {
      expect(mockForgotPassword.mutate).toHaveBeenCalledWith({ email: 'user@example.com' });
    });
  });

  it('disables submit button when isPending is true', () => {
    vi.mocked(useForgotPassword).mockReturnValue(buildMutationMock({ isPending: true }) as any);
    render(<ForgotPasswordForm />);
    expect(screen.getByRole('button', { name: /send reset instructions/i })).toBeDisabled();
  });

  it('shows error alert when isError is true', () => {
    vi.mocked(useForgotPassword).mockReturnValue(
      buildMutationMock({ isError: true, error: new Error('Too many requests') }) as any
    );
    render(<ForgotPasswordForm />);
    expect(screen.getByText(/too many requests/i)).toBeInTheDocument();
  });

  it('shows success state with "Check your email" when isSuccess is true', () => {
    vi.mocked(useForgotPassword).mockReturnValue(buildMutationMock({ isSuccess: true }) as any);
    render(<ForgotPasswordForm />);
    expect(screen.getByText(/check your email/i)).toBeInTheDocument();
    expect(screen.getByText(/reset/i)).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /send reset instructions/i })
    ).not.toBeInTheDocument();
  });

  it('has a link back to login on success screen', () => {
    vi.mocked(useForgotPassword).mockReturnValue(buildMutationMock({ isSuccess: true }) as any);
    render(<ForgotPasswordForm />);
    expect(screen.getByRole('link', { name: /sign in/i })).toHaveAttribute('href', '/login');
  });

  it('has a link back to login on the form screen', () => {
    render(<ForgotPasswordForm />);
    expect(screen.getByRole('link', { name: /sign in/i })).toHaveAttribute('href', '/login');
  });
});
