import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { useRouter } from 'next/navigation';
import { OnboardingGuard } from '../OnboardingGuard';

vi.mock('@/hooks/useAuth', () => ({
  useCurrentUser: vi.fn(),
}));

import { useCurrentUser } from '@/hooks/useAuth';

const mockUseCurrentUser = useCurrentUser as ReturnType<typeof vi.fn>;
const mockRouter = {
  push: vi.fn(),
  replace: vi.fn(),
  back: vi.fn(),
  forward: vi.fn(),
  refresh: vi.fn(),
  prefetch: vi.fn(),
};

beforeEach(() => {
  vi.clearAllMocks();
  (useRouter as ReturnType<typeof vi.fn>).mockReturnValue(mockRouter);
});

describe('OnboardingGuard', () => {
  it('renders children while loading', () => {
    mockUseCurrentUser.mockReturnValue({ data: undefined, isLoading: true, isError: false });
    render(
      <OnboardingGuard>
        <p>Dashboard</p>
      </OnboardingGuard>
    );
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
  });

  it('renders children when user has no org', () => {
    mockUseCurrentUser.mockReturnValue({
      data: { id: 'u1', email: 'test@test.com' },
      isLoading: false,
      isError: false,
    });
    render(
      <OnboardingGuard>
        <p>Dashboard</p>
      </OnboardingGuard>
    );
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  it('redirects to /onboarding when org not onboarded and status unverified', () => {
    mockUseCurrentUser.mockReturnValue({
      data: {
        id: 'u1',
        organizationId: 'org-1',
        onboardingCompleted: false,
        verificationStatus: 'unverified',
      },
      isLoading: false,
      isError: false,
    });
    render(
      <OnboardingGuard>
        <p>Dashboard</p>
      </OnboardingGuard>
    );
    expect(mockRouter.replace).toHaveBeenCalledWith('/onboarding');
  });

  it('does NOT redirect when status is pending', () => {
    mockUseCurrentUser.mockReturnValue({
      data: {
        id: 'u1',
        organizationId: 'org-1',
        onboardingCompleted: false,
        verificationStatus: 'pending',
      },
      isLoading: false,
      isError: false,
    });
    render(
      <OnboardingGuard>
        <p>Dashboard</p>
      </OnboardingGuard>
    );
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  it('does NOT redirect when status is verified', () => {
    mockUseCurrentUser.mockReturnValue({
      data: {
        id: 'u1',
        organizationId: 'org-1',
        onboardingCompleted: false,
        verificationStatus: 'verified',
      },
      isLoading: false,
      isError: false,
    });
    render(
      <OnboardingGuard>
        <p>Dashboard</p>
      </OnboardingGuard>
    );
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  it('does NOT redirect when onboarding is completed', () => {
    mockUseCurrentUser.mockReturnValue({
      data: {
        id: 'u1',
        organizationId: 'org-1',
        onboardingCompleted: true,
        verificationStatus: 'verified',
      },
      isLoading: false,
      isError: false,
    });
    render(
      <OnboardingGuard>
        <p>Dashboard</p>
      </OnboardingGuard>
    );
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  it('does NOT redirect on auth error', () => {
    mockUseCurrentUser.mockReturnValue({ data: undefined, isLoading: false, isError: true });
    render(
      <OnboardingGuard>
        <p>Dashboard</p>
      </OnboardingGuard>
    );
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  it('redirects when status is rejected and onboarding not completed', () => {
    mockUseCurrentUser.mockReturnValue({
      data: {
        id: 'u1',
        organizationId: 'org-1',
        onboardingCompleted: false,
        verificationStatus: 'rejected',
      },
      isLoading: false,
      isError: false,
    });
    render(
      <OnboardingGuard>
        <p>Dashboard</p>
      </OnboardingGuard>
    );
    expect(mockRouter.replace).toHaveBeenCalledWith('/onboarding');
  });
});
