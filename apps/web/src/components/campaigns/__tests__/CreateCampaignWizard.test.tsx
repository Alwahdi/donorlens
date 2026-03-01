import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { render } from '@/test/utils';
import { useRouter } from 'next/navigation';
import { useCampaignMutations } from '@dl/api';
import { CreateCampaignWizard } from '../CreateCampaignWizard';

vi.mock('@dl/api', () => ({
  useCampaignMutations: vi.fn(),
}));

const mockCreateMutateAsync = vi
  .fn()
  .mockResolvedValue({ id: 'campaign-123', slug: 'test-campaign' });

function makeMutations(overrides: Record<string, any> = {}) {
  return {
    create: {
      mutateAsync: mockCreateMutateAsync,
      isPending: false,
      isError: false,
      ...overrides.create,
    },
    ...overrides,
  };
}

async function fillStep1AndAdvance(user: ReturnType<typeof userEvent.setup>) {
  const nameInput = screen.getByPlaceholderText('Annual Fund 2026');
  await user.clear(nameInput);
  await user.type(nameInput, 'Spring Drive 2026');
  await user.click(screen.getByText('Annual Fund'));
  await user.click(screen.getByRole('button', { name: /continue/i }));
  await waitFor(() => {
    expect(screen.getByText('Goal & timeline')).toBeInTheDocument();
  });
}

async function fillStep2AndAdvance(user: ReturnType<typeof userEvent.setup>) {
  const goalInput = screen.getByPlaceholderText('50,000');
  fireEvent.change(goalInput, { target: { value: '25000' } });
  const startDateInput = screen.getByLabelText(/start date/i);
  fireEvent.change(startDateInput, { target: { value: '2026-03-01' } });
  await user.click(screen.getByRole('button', { name: /continue/i }));
  await waitFor(() => {
    expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument();
  });
}

async function fillStep3AndAdvance(user: ReturnType<typeof userEvent.setup>) {
  const slugInput = screen.getByPlaceholderText('annual-fund-2026');
  expect(slugInput).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: /review/i }));
  await waitFor(() => {
    expect(screen.getByText('Review & launch')).toBeInTheDocument();
  });
}

describe('CreateCampaignWizard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCreateMutateAsync.mockResolvedValue({ id: 'campaign-123', slug: 'test-campaign' });
    vi.mocked(useCampaignMutations).mockReturnValue(makeMutations() as any);
  });

  // ── 1. Renders wizard with initial step ───────────────────────────────────

  it('renders step 1 (Basics) on initial load', () => {
    render(<CreateCampaignWizard />);
    expect(screen.getByText('Campaign basics')).toBeInTheDocument();
    expect(screen.getByText('Give your campaign a name and choose its type.')).toBeInTheDocument();
    expect(screen.getByText('Step 1 of 4')).toBeInTheDocument();
  });

  it('shows progress indicator with all 4 step labels', () => {
    render(<CreateCampaignWizard />);
    expect(screen.getByText('Basics')).toBeInTheDocument();
    expect(screen.getByText('Goal & Dates')).toBeInTheDocument();
    expect(screen.getByText('Settings')).toBeInTheDocument();
    expect(screen.getByText('Review')).toBeInTheDocument();
  });

  // ── 2. Name and description fields are present ────────────────────────────

  it('renders campaign name and description fields', () => {
    render(<CreateCampaignWizard />);
    expect(screen.getByPlaceholderText('Annual Fund 2026')).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/describe the purpose/i)).toBeInTheDocument();
    expect(screen.getByText('Campaign name')).toBeInTheDocument();
    expect(screen.getByText('Description')).toBeInTheDocument();
  });

  // ── 3. Campaign type selection ────────────────────────────────────────────

  it('renders all four campaign type options', () => {
    render(<CreateCampaignWizard />);
    expect(screen.getByText('Annual Fund')).toBeInTheDocument();
    expect(screen.getByText('Special Event')).toBeInTheDocument();
    expect(screen.getByText('Program Fund')).toBeInTheDocument();
    expect(screen.getByText('Capital Campaign')).toBeInTheDocument();
  });

  it('defaults campaign type to Annual', () => {
    render(<CreateCampaignWizard />);
    const annualCard = screen.getByText('Annual Fund').closest('button');
    expect(annualCard?.className).toMatch(/violet/);
  });

  it('can select a different campaign type', async () => {
    render(<CreateCampaignWizard />);
    const user = userEvent.setup();
    await user.click(screen.getByText('Capital Campaign'));
    const capitalCard = screen.getByText('Capital Campaign').closest('button');
    expect(capitalCard?.className).toMatch(/amber/);
  });

  // ── 4. Goal amount field (step 2) ─────────────────────────────────────────

  it('renders goal amount field on step 2', async () => {
    render(<CreateCampaignWizard />);
    const user = userEvent.setup();
    await fillStep1AndAdvance(user);
    expect(screen.getByText('Fundraising goal')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('50,000')).toBeInTheDocument();
  });

  it('shows live preview card with formatted goal on step 2', async () => {
    render(<CreateCampaignWizard />);
    const user = userEvent.setup();
    await fillStep1AndAdvance(user);
    expect(screen.getByText('Preview')).toBeInTheDocument();
    expect(screen.getByText('goal')).toBeInTheDocument();
  });

  // ── 5. Date fields (start/end) ────────────────────────────────────────────

  it('renders start date and end date fields on step 2', async () => {
    render(<CreateCampaignWizard />);
    const user = userEvent.setup();
    await fillStep1AndAdvance(user);
    expect(screen.getByLabelText(/start date/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/end date/i)).toBeInTheDocument();
  });

  // ── 6. Navigation between steps ───────────────────────────────────────────

  it('advances from step 1 to step 2 with valid data', async () => {
    render(<CreateCampaignWizard />);
    const user = userEvent.setup();
    await fillStep1AndAdvance(user);
    expect(screen.getByText('Step 2 of 4')).toBeInTheDocument();
    expect(screen.getByText('Goal & timeline')).toBeInTheDocument();
  });

  it('navigates back from step 2 to step 1', async () => {
    render(<CreateCampaignWizard />);
    const user = userEvent.setup();
    await fillStep1AndAdvance(user);
    await user.click(screen.getByRole('button', { name: /back/i }));
    await waitFor(() => {
      expect(screen.getByText('Campaign basics')).toBeInTheDocument();
      expect(screen.getByText('Step 1 of 4')).toBeInTheDocument();
    });
  });

  it('advances through all 4 steps', async () => {
    render(<CreateCampaignWizard />);
    const user = userEvent.setup();
    await fillStep1AndAdvance(user);
    expect(screen.getByText('Step 2 of 4')).toBeInTheDocument();
    await fillStep2AndAdvance(user);
    expect(screen.getByText('Step 3 of 4')).toBeInTheDocument();
    await fillStep3AndAdvance(user);
    expect(screen.getByText('Step 4 of 4')).toBeInTheDocument();
  });

  it('navigates back from step 3 to step 2', async () => {
    render(<CreateCampaignWizard />);
    const user = userEvent.setup();
    await fillStep1AndAdvance(user);
    await fillStep2AndAdvance(user);
    await user.click(screen.getByRole('button', { name: /back/i }));
    await waitFor(() => {
      expect(screen.getByText('Goal & timeline')).toBeInTheDocument();
    });
  });

  it('navigates back from step 4 to step 3', async () => {
    render(<CreateCampaignWizard />);
    const user = userEvent.setup();
    await fillStep1AndAdvance(user);
    await fillStep2AndAdvance(user);
    await fillStep3AndAdvance(user);
    await user.click(screen.getByRole('button', { name: /back/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument();
    });
  });

  // ── 7. Validation errors on empty required fields ─────────────────────────

  it('does not advance past step 1 if name is empty', async () => {
    render(<CreateCampaignWizard />);
    const user = userEvent.setup();
    const nameInput = screen.getByPlaceholderText('Annual Fund 2026');
    fireEvent.change(nameInput, { target: { value: 'temp' } });
    fireEvent.change(nameInput, { target: { value: '' } });
    await user.click(screen.getByRole('button', { name: /continue/i }));
    await waitFor(() => {
      expect(screen.getByText('Campaign name is required')).toBeInTheDocument();
    });
    expect(screen.getByText('Campaign basics')).toBeInTheDocument();
  });

  it('does not advance past step 2 if goal amount is missing', async () => {
    render(<CreateCampaignWizard />);
    const user = userEvent.setup();
    await fillStep1AndAdvance(user);
    const goalInput = screen.getByPlaceholderText('50,000');
    await user.clear(goalInput);
    await user.click(screen.getByRole('button', { name: /continue/i }));
    await waitFor(() => {
      expect(screen.getByText('Goal & timeline')).toBeInTheDocument();
    });
  });

  // ── 8. Form submission ────────────────────────────────────────────────────

  it('renders review step with summary of campaign data', async () => {
    render(<CreateCampaignWizard />);
    const user = userEvent.setup();
    await fillStep1AndAdvance(user);
    await fillStep2AndAdvance(user);
    await fillStep3AndAdvance(user);

    expect(screen.getByText('Review & launch')).toBeInTheDocument();
    expect(screen.getByText('Confirm your campaign details before creating.')).toBeInTheDocument();
    expect(screen.getByText('Spring Drive 2026')).toBeInTheDocument();
    expect(screen.getByText('Campaign name')).toBeInTheDocument();
    expect(screen.getByText('Fundraising goal')).toBeInTheDocument();
    expect(screen.getByText('Start date')).toBeInTheDocument();
    expect(screen.getByText('Public slug')).toBeInTheDocument();
  });

  it('shows Save as draft button when status is draft', async () => {
    render(<CreateCampaignWizard />);
    const user = userEvent.setup();
    await fillStep1AndAdvance(user);
    await fillStep2AndAdvance(user);
    await fillStep3AndAdvance(user);
    expect(screen.getByRole('button', { name: /save as draft/i })).toBeInTheDocument();
  });

  it('calls create.mutateAsync on form submission', async () => {
    render(<CreateCampaignWizard />);
    const user = userEvent.setup();
    await fillStep1AndAdvance(user);
    await fillStep2AndAdvance(user);
    await fillStep3AndAdvance(user);

    await user.click(screen.getByRole('button', { name: /save as draft/i }));

    await waitFor(() => {
      expect(mockCreateMutateAsync).toHaveBeenCalledTimes(1);
    });

    const createCall = mockCreateMutateAsync.mock.calls[0]![0];
    expect(createCall.name).toBe('Spring Drive 2026');
    expect(createCall.type).toBe('Annual');
    expect(createCall.status).toBe('draft');
    expect(createCall.goal_amount).toBe(25000);
  });

  it('navigates to /dashboard/campaigns after successful submission', async () => {
    const mockPush = vi.fn();
    vi.mocked(useRouter).mockReturnValue({
      push: mockPush,
      replace: vi.fn(),
      back: vi.fn(),
      forward: vi.fn(),
      refresh: vi.fn(),
      prefetch: vi.fn(),
    } as any);

    render(<CreateCampaignWizard />);
    const user = userEvent.setup();
    await fillStep1AndAdvance(user);
    await fillStep2AndAdvance(user);
    await fillStep3AndAdvance(user);
    await user.click(screen.getByRole('button', { name: /save as draft/i }));

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('/dashboard/campaigns');
    });
  });

  // ── 9. Cancel/back navigation ─────────────────────────────────────────────

  it('navigates to /dashboard/campaigns when Cancel is clicked', async () => {
    const mockPush = vi.fn();
    vi.mocked(useRouter).mockReturnValue({
      push: mockPush,
      replace: vi.fn(),
      back: vi.fn(),
      forward: vi.fn(),
      refresh: vi.fn(),
      prefetch: vi.fn(),
    } as any);
    render(<CreateCampaignWizard />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /cancel/i }));
    expect(mockPush).toHaveBeenCalledWith('/dashboard/campaigns');
  });

  it('Cancel button is visible on every step', async () => {
    render(<CreateCampaignWizard />);
    const user = userEvent.setup();
    expect(screen.getByRole('button', { name: /cancel/i })).toBeInTheDocument();
    await fillStep1AndAdvance(user);
    expect(screen.getByRole('button', { name: /cancel/i })).toBeInTheDocument();
  });

  // ── 10. Loading state during submission ───────────────────────────────────

  it('disables submit and back buttons when create.isPending is true', async () => {
    vi.mocked(useCampaignMutations).mockReturnValue(
      makeMutations({
        create: { mutateAsync: mockCreateMutateAsync, isPending: true, isError: false },
      }) as any
    );

    render(<CreateCampaignWizard />);
    const user = userEvent.setup();
    await fillStep1AndAdvance(user);
    await fillStep2AndAdvance(user);
    await fillStep3AndAdvance(user);

    expect(screen.getByRole('button', { name: /save as draft/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /back/i })).toBeDisabled();
  });

  // ── Step 3: Settings fields ───────────────────────────────────────────────

  it('renders slug, cover image URL, and launch status fields on step 3', async () => {
    render(<CreateCampaignWizard />);
    const user = userEvent.setup();
    await fillStep1AndAdvance(user);
    await fillStep2AndAdvance(user);

    expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument();
    expect(screen.getByPlaceholderText('annual-fund-2026')).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/images\.unsplash/)).toBeInTheDocument();
    expect(screen.getByText('Save as Draft')).toBeInTheDocument();
    expect(screen.getByText('Launch Now')).toBeInTheDocument();
  });

  it('auto-generates slug from campaign name', async () => {
    render(<CreateCampaignWizard />);
    const user = userEvent.setup();
    const nameInput = screen.getByPlaceholderText('Annual Fund 2026');
    fireEvent.change(nameInput, { target: { value: 'My Cool Campaign' } });
    await user.click(screen.getByText('Annual Fund'));
    await user.click(screen.getByRole('button', { name: /continue/i }));
    await waitFor(() => {
      expect(screen.getByText('Goal & timeline')).toBeInTheDocument();
    });
    await fillStep2AndAdvance(user);
    const slugField = screen.getByPlaceholderText('annual-fund-2026') as HTMLInputElement;
    expect(slugField.value).toBe('my-cool-campaign');
  });

  // ── Hook usage ────────────────────────────────────────────────────────────

  it('calls useCampaignMutations hook on render', () => {
    render(<CreateCampaignWizard />);
    expect(useCampaignMutations).toHaveBeenCalled();
  });

  it('shows Launch Now status option on step 3', async () => {
    render(<CreateCampaignWizard />);
    const user = userEvent.setup();
    await fillStep1AndAdvance(user);
    await fillStep2AndAdvance(user);
    expect(screen.getByText('Launch Now')).toBeInTheDocument();
    expect(screen.getByText('Go live immediately')).toBeInTheDocument();
  });
});
