import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ResetPasswordForm } from '../components/ResetPasswordForm';
import { useResetPassword } from '../../../hooks/useAuth';

vi.mock('../../../hooks/useAuth', () => ({
  useResetPassword: vi.fn(),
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

const TEST_TOKEN = 'valid-reset-token-abc123';

describe('ResetPasswordForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useResetPassword).mockReturnValue(buildMutationMock() as any);
  });

  it('renders heading and new password / confirm password fields', () => {
    render(<ResetPasswordForm token={TEST_TOKEN} />);
    expect(screen.getByText(/reset your password/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Create a strong password')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Confirm your password')).toBeInTheDocument();
  });

  it('renders reset password submit button', () => {
    render(<ResetPasswordForm token={TEST_TOKEN} />);
    expect(screen.getByRole('button', { name: /reset password/i })).toBeInTheDocument();
  });

  it('shows validation error when password is too short', async () => {
    const user = userEvent.setup();
    const { container } = render(<ResetPasswordForm token={TEST_TOKEN} />);

    await user.type(screen.getByPlaceholderText('Create a strong password'), 'Short1');
    await user.type(screen.getByPlaceholderText('Confirm your password'), 'Short1');
    submitForm(container);

    await waitFor(() => {
      expect(screen.getByText(/at least 8 characters/i)).toBeInTheDocument();
    });
  });

  it('shows validation error when password lacks uppercase letter', async () => {
    const user = userEvent.setup();
    const { container } = render(<ResetPasswordForm token={TEST_TOKEN} />);

    await user.type(screen.getByPlaceholderText('Create a strong password'), 'lowercase1!');
    await user.type(screen.getByPlaceholderText('Confirm your password'), 'lowercase1!');
    submitForm(container);

    await waitFor(() => {
      expect(screen.getByText(/uppercase/i)).toBeInTheDocument();
    });
  });

  it('shows passwords do not match error', async () => {
    const user = userEvent.setup();
    const { container } = render(<ResetPasswordForm token={TEST_TOKEN} />);

    await user.type(screen.getByPlaceholderText('Create a strong password'), 'Password1!');
    await user.type(screen.getByPlaceholderText('Confirm your password'), 'Password999');
    submitForm(container);

    await waitFor(() => {
      expect(screen.getByText(/passwords don't match/i)).toBeInTheDocument();
    });
  });

  it('calls resetPassword.mutate with token and password on valid submit', async () => {
    const user = userEvent.setup();
    const mockResetPassword = buildMutationMock();
    vi.mocked(useResetPassword).mockReturnValue(mockResetPassword as any);
    const { container } = render(<ResetPasswordForm token={TEST_TOKEN} />);

    await user.type(screen.getByPlaceholderText('Create a strong password'), 'NewPassword1!');
    await user.type(screen.getByPlaceholderText('Confirm your password'), 'NewPassword1!');
    submitForm(container);

    await waitFor(() => {
      expect(mockResetPassword.mutate).toHaveBeenCalledWith({
        token: TEST_TOKEN,
        password: 'NewPassword1!',
      });
    });
  });

  it('disables submit button when isPending is true', () => {
    vi.mocked(useResetPassword).mockReturnValue(buildMutationMock({ isPending: true }) as any);
    render(<ResetPasswordForm token={TEST_TOKEN} />);
    expect(screen.getByRole('button', { name: /reset password/i })).toBeDisabled();
  });

  it('shows error alert when isError is true', () => {
    vi.mocked(useResetPassword).mockReturnValue(
      buildMutationMock({ isError: true, error: new Error('Token expired') }) as any
    );
    render(<ResetPasswordForm token={TEST_TOKEN} />);
    expect(screen.getByText(/token expired/i)).toBeInTheDocument();
  });

  it('toggles new password field visibility', async () => {
    const user = userEvent.setup();
    render(<ResetPasswordForm token={TEST_TOKEN} />);

    const newPasswordInput = screen.getByPlaceholderText('Create a strong password');
    expect(newPasswordInput).toHaveAttribute('type', 'password');

    const toggleButtons = screen
      .getAllByRole('button')
      .filter((btn) => !btn.textContent?.includes('Reset'));
    await user.click(toggleButtons[0]);
    expect(newPasswordInput).toHaveAttribute('type', 'text');
  });
});
