import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { render } from '@/test/utils';
import {
  useSaveOrgProfile,
  useSaveNonprofitDetails,
  useSaveAddress,
  useSaveLeadership,
  useSubmitForVerification,
  useOnboardingStatus,
} from '@/hooks/useOnboarding';
import { OrgOnboardingWizard } from '../OrgOnboardingWizard';

vi.mock('@/hooks/useOnboarding', () => ({
  useSaveOrgProfile: vi.fn(),
  useSaveNonprofitDetails: vi.fn(),
  useSaveAddress: vi.fn(),
  useSaveLeadership: vi.fn(),
  useSubmitForVerification: vi.fn(),
  useOnboardingStatus: vi.fn(),
}));

function makeStepMutation(overrides: Record<string, any> = {}) {
  return {
    mutate: vi.fn(),
    mutateAsync: vi.fn().mockResolvedValue({}),
    isPending: false,
    isError: false,
    isSuccess: false,
    ...overrides,
  };
}

function setupDefaultMocks() {
  vi.mocked(useSaveOrgProfile).mockReturnValue(makeStepMutation() as any);
  vi.mocked(useSaveNonprofitDetails).mockReturnValue(makeStepMutation() as any);
  vi.mocked(useSaveAddress).mockReturnValue(makeStepMutation() as any);
  vi.mocked(useSaveLeadership).mockReturnValue(makeStepMutation() as any);
  vi.mocked(useSubmitForVerification).mockReturnValue(makeStepMutation() as any);
  vi.mocked(useOnboardingStatus).mockReturnValue({
    data: {
      steps: {
        orgProfile: true,
        nonprofitDetails: true,
        address: true,
        leadership: true,
      },
    },
    isLoading: false,
  } as any);
}

async function fillStep1(
  user: ReturnType<typeof userEvent.setup>,
  name = 'Helping Hands Foundation'
) {
  await user.clear(screen.getByPlaceholderText('Helping Hands Foundation'));
  await user.type(screen.getByPlaceholderText('Helping Hands Foundation'), name);
}

async function fillStep2(user: ReturnType<typeof userEvent.setup>) {
  const mission =
    'We serve underrepresented communities through education and outreach programs that empower individuals.';
  const missionArea = screen.getByPlaceholderText(/describe your organization's mission/i);
  await user.clear(missionArea);
  await user.type(missionArea, mission);
}

async function fillStep3(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByPlaceholderText('123 Mission Drive'), '456 Oak Avenue');
  await user.type(screen.getByPlaceholderText('San Francisco'), 'Oakland');
  await user.type(screen.getByPlaceholderText('CA'), 'CA');
  await user.type(screen.getByPlaceholderText('94103'), '94601');
}

async function fillStep4(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByPlaceholderText('Executive Director'), 'Executive Director');
  await user.type(screen.getByPlaceholderText('Jane'), 'Jane');
  await user.type(screen.getByPlaceholderText('Smith'), 'Smith');
  await user.type(screen.getByPlaceholderText('jane@yourorg.org'), 'jane@example.org');
}

describe('OrgOnboardingWizard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setupDefaultMocks();
  });

  it('renders step 1 with organization name, website and phone fields', () => {
    render(<OrgOnboardingWizard />);
    expect(screen.getByText(/tell us about your organization/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Helping Hands Foundation')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('https://yourorg.org')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('+1 (555) 000-0000')).toBeInTheDocument();
  });

  it('shows step progress indicator with all 5 step labels', () => {
    render(<OrgOnboardingWizard />);
    expect(screen.getByText('Organization')).toBeInTheDocument();
    expect(screen.getByText('Nonprofit Info')).toBeInTheDocument();
    expect(screen.getByText('Address')).toBeInTheDocument();
    expect(screen.getByText('Leadership')).toBeInTheDocument();
    expect(screen.getByText('Review')).toBeInTheDocument();
  });

  it('shows "Step 1 of 5" counter', () => {
    render(<OrgOnboardingWizard />);
    expect(screen.getByText(/step 1 of 5/i)).toBeInTheDocument();
  });

  it('shows validation error when org name is too short', async () => {
    const user = userEvent.setup();
    render(<OrgOnboardingWizard />);
    const nameInput = screen.getByPlaceholderText('Helping Hands Foundation');
    await user.clear(nameInput);
    await user.type(nameInput, 'X');
    await user.click(screen.getByRole('button', { name: /continue/i }));
    await waitFor(() => {
      expect(screen.getByText(/at least 2 characters/i)).toBeInTheDocument();
    });
  });

  it('prevents advancing when org name is empty', async () => {
    const user = userEvent.setup();
    render(<OrgOnboardingWizard />);
    const nameInput = screen.getByPlaceholderText('Helping Hands Foundation');
    await user.clear(nameInput);
    await user.click(screen.getByRole('button', { name: /continue/i }));
    await waitFor(() => {
      expect(screen.getByText(/tell us about your organization/i)).toBeInTheDocument();
    });
    expect(screen.queryByText('Nonprofit details')).not.toBeInTheDocument();
  });

  it('advances to step 2 when step 1 submit triggers onSuccess callback', async () => {
    vi.mocked(useSaveOrgProfile).mockImplementation(
      (onSuccess) =>
        ({
          mutate: vi.fn().mockImplementation(() => {
            onSuccess?.({});
          }),
          isPending: false,
        }) as any
    );

    const user = userEvent.setup();
    render(<OrgOnboardingWizard />);
    await fillStep1(user);
    await user.click(screen.getByRole('button', { name: /continue/i }));
    await waitFor(() => {
      expect(screen.getByText('Nonprofit details')).toBeInTheDocument();
    });
    expect(screen.getByText(/step 2 of 5/i)).toBeInTheDocument();
  });

  it('can navigate back from step 2 to step 1', async () => {
    vi.mocked(useSaveOrgProfile).mockImplementation(
      (onSuccess) =>
        ({
          mutate: vi.fn().mockImplementation(() => {
            onSuccess?.({});
          }),
          isPending: false,
        }) as any
    );

    const user = userEvent.setup();
    render(<OrgOnboardingWizard />);
    await fillStep1(user);
    await user.click(screen.getByRole('button', { name: /continue/i }));
    await waitFor(() => expect(screen.getByText('Nonprofit details')).toBeInTheDocument());
    await user.click(screen.getByRole('button', { name: /back/i }));
    await waitFor(() => {
      expect(screen.getByText(/tell us about your organization/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/step 1 of 5/i)).toBeInTheDocument();
  });

  it('renders step 2 with EIN and mission statement fields', async () => {
    vi.mocked(useSaveOrgProfile).mockImplementation(
      (onSuccess) =>
        ({
          mutate: vi.fn().mockImplementation(() => {
            onSuccess?.({});
          }),
          isPending: false,
        }) as any
    );

    const user = userEvent.setup();
    render(<OrgOnboardingWizard />);
    await fillStep1(user);
    await user.click(screen.getByRole('button', { name: /continue/i }));
    await waitFor(() => expect(screen.getByText('Nonprofit details')).toBeInTheDocument());
    expect(screen.getByPlaceholderText('12-3456789')).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText(/describe your organization's mission/i)
    ).toBeInTheDocument();
  });

  it('prevents advancing from step 2 when mission is too short', async () => {
    vi.mocked(useSaveOrgProfile).mockImplementation(
      (onSuccess) =>
        ({
          mutate: vi.fn().mockImplementation(() => {
            onSuccess?.({});
          }),
          isPending: false,
        }) as any
    );

    const user = userEvent.setup();
    render(<OrgOnboardingWizard />);
    await fillStep1(user);
    await user.click(screen.getByRole('button', { name: /continue/i }));
    await waitFor(() => expect(screen.getByText('Nonprofit details')).toBeInTheDocument());
    const missionArea = screen.getByPlaceholderText(/describe your organization's mission/i);
    await user.type(missionArea, 'Too short.');
    await user.click(screen.getByRole('button', { name: /continue/i }));
    await waitFor(() => {
      expect(screen.getByText(/at least 50 characters/i)).toBeInTheDocument();
    });
  });

  it('shows step 1 loading state when save profile mutation is pending', () => {
    vi.mocked(useSaveOrgProfile).mockReturnValue({
      mutate: vi.fn(),
      isPending: true,
    } as any);
    render(<OrgOnboardingWizard />);
    const continueBtn = screen.getByRole('button', { name: /continue/i });
    expect(continueBtn).toBeDisabled();
  });
});
