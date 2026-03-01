import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { render } from '@/test/utils';
import { useRouter } from 'next/navigation';
import { useEventMutations } from '@dl/api';
import { CreateEventWizard } from '../CreateEventWizard';

vi.mock('@dl/api', () => ({
  useEventMutations: vi.fn(),
}));

const mockCreateMutateAsync = vi.fn().mockResolvedValue({ id: 'event-123', name: 'Test Event' });
const mockCreateTicketMutateAsync = vi.fn().mockResolvedValue({ id: 'ticket-456' });

function makeMutations(overrides: Record<string, any> = {}) {
  return {
    create: {
      mutateAsync: mockCreateMutateAsync,
      isPending: false,
      isError: false,
      ...overrides.create,
    },
    createTicket: {
      mutateAsync: mockCreateTicketMutateAsync,
      isPending: false,
      isError: false,
      ...overrides.createTicket,
    },
    ...overrides,
  };
}

async function fillStep1AndAdvance(user: ReturnType<typeof userEvent.setup>) {
  const nameInput = screen.getByPlaceholderText('Annual Gala 2026');
  await user.clear(nameInput);
  await user.type(nameInput, 'My Fundraiser Gala');
  await user.click(screen.getByText('Gala / Dinner'));
  await user.click(screen.getByRole('button', { name: /continue/i }));
  await waitFor(() => {
    expect(screen.getByText('Date & venue')).toBeInTheDocument();
  });
}

async function fillStep2AndAdvance(user: ReturnType<typeof userEvent.setup>) {
  const startDateInput = screen.getByLabelText(/start date/i);
  const startTimeInput = screen.getByLabelText(/start time/i);
  fireEvent.change(startDateInput, { target: { value: '2026-06-15' } });
  fireEvent.change(startTimeInput, { target: { value: '19:00' } });
  const continueBtn = screen.getByRole('button', { name: /continue/i });
  await user.click(continueBtn);
  await waitFor(() => {
    expect(screen.getByText('Ticket tiers')).toBeInTheDocument();
  });
}

async function fillStep3AndAdvance(user: ReturnType<typeof userEvent.setup>) {
  const ticketNameInput = screen.getByDisplayValue('General Admission');
  expect(ticketNameInput).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: /review/i }));
  await waitFor(() => {
    expect(screen.getByText('Review & create')).toBeInTheDocument();
  });
}

describe('CreateEventWizard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCreateMutateAsync.mockResolvedValue({ id: 'event-123', name: 'Test Event' });
    mockCreateTicketMutateAsync.mockResolvedValue({ id: 'ticket-456' });
    vi.mocked(useEventMutations).mockReturnValue(makeMutations() as any);
  });

  // ── 1. Renders step 1 by default with form fields ─────────────────────────

  it('renders step 1 by default with event name, type, description, and cover image fields', () => {
    render(<CreateEventWizard />);
    expect(screen.getByText('Event basics')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Annual Gala 2026')).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/describe your event/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText('https://…')).toBeInTheDocument();
    expect(screen.getByText('Event name')).toBeInTheDocument();
    expect(screen.getByText('Event type')).toBeInTheDocument();
    expect(screen.getByText('Description')).toBeInTheDocument();
    expect(screen.getByText('Cover image URL')).toBeInTheDocument();
  });

  it('shows progress indicator with all 4 step labels', () => {
    render(<CreateEventWizard />);
    expect(screen.getByText('Basics')).toBeInTheDocument();
    expect(screen.getByText('Date & Venue')).toBeInTheDocument();
    expect(screen.getByText('Tickets')).toBeInTheDocument();
    expect(screen.getByText('Review')).toBeInTheDocument();
  });

  it('shows "Step 1 of 4" counter', () => {
    render(<CreateEventWizard />);
    expect(screen.getByText('Step 1 of 4')).toBeInTheDocument();
  });

  it('renders all six event type options', () => {
    render(<CreateEventWizard />);
    expect(screen.getByText('Gala / Dinner')).toBeInTheDocument();
    expect(screen.getByText('Auction')).toBeInTheDocument();
    expect(screen.getByText('Walk / Run')).toBeInTheDocument();
    expect(screen.getByText('Virtual')).toBeInTheDocument();
    expect(screen.getByText('Conference')).toBeInTheDocument();
    expect(screen.getByText('Other')).toBeInTheDocument();
  });

  // ── 2. Step navigation: Next/Back ─────────────────────────────────────────

  it('advances from step 1 to step 2 when Continue is clicked with valid data', async () => {
    render(<CreateEventWizard />);
    const user = userEvent.setup();
    await fillStep1AndAdvance(user);
    expect(screen.getByText('Step 2 of 4')).toBeInTheDocument();
  });

  it('navigates back from step 2 to step 1 via Back button', async () => {
    render(<CreateEventWizard />);
    const user = userEvent.setup();
    await fillStep1AndAdvance(user);
    await user.click(screen.getByRole('button', { name: /back/i }));
    await waitFor(() => {
      expect(screen.getByText('Event basics')).toBeInTheDocument();
      expect(screen.getByText('Step 1 of 4')).toBeInTheDocument();
    });
  });

  it('advances through all 4 steps', async () => {
    render(<CreateEventWizard />);
    const user = userEvent.setup();
    await fillStep1AndAdvance(user);
    await fillStep2AndAdvance(user);
    expect(screen.getByText('Step 3 of 4')).toBeInTheDocument();
    await fillStep3AndAdvance(user);
    expect(screen.getByText('Step 4 of 4')).toBeInTheDocument();
  });

  // ── 3. Step 1 validation ──────────────────────────────────────────────────

  it('does not advance past step 1 if name is empty', async () => {
    render(<CreateEventWizard />);
    const user = userEvent.setup();
    const nameInput = screen.getByPlaceholderText('Annual Gala 2026');
    await user.clear(nameInput);
    await user.click(screen.getByRole('button', { name: /continue/i }));
    await waitFor(() => {
      expect(screen.getByText('Event basics')).toBeInTheDocument();
    });
    expect(screen.queryByText('Date & venue')).not.toBeInTheDocument();
  });

  it('shows validation error when name is empty and Continue is clicked', async () => {
    render(<CreateEventWizard />);
    const user = userEvent.setup();
    const nameInput = screen.getByPlaceholderText('Annual Gala 2026');
    fireEvent.change(nameInput, { target: { value: 'temp' } });
    fireEvent.change(nameInput, { target: { value: '' } });
    await user.click(screen.getByRole('button', { name: /continue/i }));
    await waitFor(() => {
      expect(screen.getByText('Event name is required')).toBeInTheDocument();
    });
  });

  it('defaults event type to gala', () => {
    render(<CreateEventWizard />);
    const galaCard = screen.getByText('Gala / Dinner').closest('button');
    expect(galaCard?.className).toMatch(/violet/);
  });

  // ── 4. Step 2: date and venue fields ──────────────────────────────────────

  it('renders date and venue fields on step 2', async () => {
    render(<CreateEventWizard />);
    const user = userEvent.setup();
    await fillStep1AndAdvance(user);
    expect(screen.getByText('Date & venue')).toBeInTheDocument();
    expect(screen.getByLabelText(/start date/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/start time/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/end date/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/end time/i)).toBeInTheDocument();
  });

  it('shows In Person and Virtual venue type options', async () => {
    render(<CreateEventWizard />);
    const user = userEvent.setup();
    await fillStep1AndAdvance(user);
    expect(screen.getByText('In Person')).toBeInTheDocument();
    expect(screen.getByText('Virtual')).toBeInTheDocument();
  });

  it('shows venue name and address fields when In Person is selected', async () => {
    render(<CreateEventWizard />);
    const user = userEvent.setup();
    await fillStep1AndAdvance(user);
    expect(screen.getByPlaceholderText('Grand Ballroom')).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/123 Main St/)).toBeInTheDocument();
  });

  it('shows virtual URL field when Virtual venue type is selected', async () => {
    render(<CreateEventWizard />);
    const user = userEvent.setup();
    await fillStep1AndAdvance(user);
    await user.click(screen.getByText('Virtual'));
    await waitFor(() => {
      expect(screen.getByPlaceholderText(/zoom\.us/i)).toBeInTheDocument();
    });
  });

  // ── 5. Step 3: ticket creation ────────────────────────────────────────────

  it('renders ticket fields on step 3 with default General Admission', async () => {
    render(<CreateEventWizard />);
    const user = userEvent.setup();
    await fillStep1AndAdvance(user);
    await fillStep2AndAdvance(user);
    expect(screen.getByText('Ticket tiers')).toBeInTheDocument();
    expect(screen.getByDisplayValue('General Admission')).toBeInTheDocument();
    expect(screen.getByText('Tier 1')).toBeInTheDocument();
  });

  it('can add a new ticket tier via Add tier button', async () => {
    render(<CreateEventWizard />);
    const user = userEvent.setup();
    await fillStep1AndAdvance(user);
    await fillStep2AndAdvance(user);
    await user.click(screen.getByRole('button', { name: /add tier/i }));
    await waitFor(() => {
      expect(screen.getByText('Tier 2')).toBeInTheDocument();
    });
  });

  it('cannot remove the only ticket tier (no delete button for single tier)', async () => {
    render(<CreateEventWizard />);
    const user = userEvent.setup();
    await fillStep1AndAdvance(user);
    await fillStep2AndAdvance(user);
    const deleteButtons = screen
      .queryAllByRole('button')
      .filter((btn) => btn.querySelector('[data-icon="Trash2"]'));
    expect(deleteButtons).toHaveLength(0);
  });

  it('shows delete button when multiple ticket tiers exist', async () => {
    render(<CreateEventWizard />);
    const user = userEvent.setup();
    await fillStep1AndAdvance(user);
    await fillStep2AndAdvance(user);
    await user.click(screen.getByRole('button', { name: /add tier/i }));
    await waitFor(() => {
      expect(screen.getByText('Tier 2')).toBeInTheDocument();
    });
    const deleteIcons = screen.getAllByText('', { selector: '[data-icon="Trash2"]' });
    expect(deleteIcons.length).toBeGreaterThanOrEqual(1);
  });

  // ── 6. Step 4: review shows summary ──────────────────────────────────────

  it('renders review step with summary of entered data', async () => {
    render(<CreateEventWizard />);
    const user = userEvent.setup();
    await fillStep1AndAdvance(user);
    await fillStep2AndAdvance(user);
    await fillStep3AndAdvance(user);

    expect(screen.getByText('Review & create')).toBeInTheDocument();
    expect(screen.getByText('Confirm your event details before creating.')).toBeInTheDocument();
    expect(screen.getByText('My Fundraiser Gala')).toBeInTheDocument();
    expect(screen.getAllByText('Tickets').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('General Admission')).toBeInTheDocument();
    expect(screen.getByText('Free')).toBeInTheDocument();
  });

  it('shows Create Event submit button on review step', async () => {
    render(<CreateEventWizard />);
    const user = userEvent.setup();
    await fillStep1AndAdvance(user);
    await fillStep2AndAdvance(user);
    await fillStep3AndAdvance(user);
    expect(screen.getByRole('button', { name: /create event/i })).toBeInTheDocument();
  });

  // ── 7. Cannot advance past step 1 without required fields ────────────────

  it('stays on step 1 when Continue is clicked with no input changes', async () => {
    render(<CreateEventWizard />);
    const user = userEvent.setup();
    const nameInput = screen.getByPlaceholderText('Annual Gala 2026');
    await user.clear(nameInput);
    await user.click(screen.getByRole('button', { name: /continue/i }));
    await waitFor(() => {
      expect(screen.getByText('Event basics')).toBeInTheDocument();
    });
  });

  // ── 8. Form submission on review step ─────────────────────────────────────

  it('calls create.mutateAsync and createTicket.mutateAsync on form submission', async () => {
    render(<CreateEventWizard />);
    const user = userEvent.setup();
    await fillStep1AndAdvance(user);
    await fillStep2AndAdvance(user);
    await fillStep3AndAdvance(user);

    await user.click(screen.getByRole('button', { name: /create event/i }));

    await waitFor(() => {
      expect(mockCreateMutateAsync).toHaveBeenCalledTimes(1);
    });

    const createCall = mockCreateMutateAsync.mock.calls[0]![0];
    expect(createCall.name).toBe('My Fundraiser Gala');
    expect(createCall.type).toBe('gala');
    expect(createCall.status).toBe('draft');

    await waitFor(() => {
      expect(mockCreateTicketMutateAsync).toHaveBeenCalledTimes(1);
    });

    const ticketCall = mockCreateTicketMutateAsync.mock.calls[0]![0];
    expect(ticketCall.eventId).toBe('event-123');
    expect(ticketCall.data.name).toBe('General Admission');
  });

  it('navigates to /dashboard/events after successful submission', async () => {
    const mockPush = vi.fn();
    vi.mocked(useRouter).mockReturnValue({
      push: mockPush,
      replace: vi.fn(),
      back: vi.fn(),
      forward: vi.fn(),
      refresh: vi.fn(),
      prefetch: vi.fn(),
    } as any);

    render(<CreateEventWizard />);
    const user = userEvent.setup();
    await fillStep1AndAdvance(user);
    await fillStep2AndAdvance(user);
    await fillStep3AndAdvance(user);
    await user.click(screen.getByRole('button', { name: /create event/i }));

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('/dashboard/events');
    });
  });

  // ── 9. Loading state during submission ────────────────────────────────────

  it('disables submit and back buttons when create.isPending is true', async () => {
    vi.mocked(useEventMutations).mockReturnValue(
      makeMutations({
        create: { mutateAsync: mockCreateMutateAsync, isPending: true, isError: false },
        createTicket: {
          mutateAsync: mockCreateTicketMutateAsync,
          isPending: false,
          isError: false,
        },
      }) as any
    );

    render(<CreateEventWizard />);
    const user = userEvent.setup();
    await fillStep1AndAdvance(user);
    await fillStep2AndAdvance(user);
    await fillStep3AndAdvance(user);

    expect(screen.getByRole('button', { name: /create event/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /back/i })).toBeDisabled();
  });

  // ── 10. Cancel button works ───────────────────────────────────────────────

  it('navigates to /dashboard/events when Cancel is clicked', async () => {
    const mockPush = vi.fn();
    vi.mocked(useRouter).mockReturnValue({
      push: mockPush,
      replace: vi.fn(),
      back: vi.fn(),
      forward: vi.fn(),
      refresh: vi.fn(),
      prefetch: vi.fn(),
    } as any);
    render(<CreateEventWizard />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /cancel/i }));
    expect(mockPush).toHaveBeenCalledWith('/dashboard/events');
  });

  it('Cancel button is visible on all steps', async () => {
    render(<CreateEventWizard />);
    const user = userEvent.setup();
    expect(screen.getByRole('button', { name: /cancel/i })).toBeInTheDocument();
    await fillStep1AndAdvance(user);
    expect(screen.getByRole('button', { name: /cancel/i })).toBeInTheDocument();
  });

  // ── Additional edge cases ─────────────────────────────────────────────────

  it('calls useEventMutations hook on render', () => {
    render(<CreateEventWizard />);
    expect(useEventMutations).toHaveBeenCalled();
  });

  it('can select a different event type on step 1', async () => {
    render(<CreateEventWizard />);
    const user = userEvent.setup();
    await user.click(screen.getByText('Auction'));
    const auctionCard = screen.getByText('Auction').closest('button');
    expect(auctionCard?.className).toMatch(/amber/);
  });

  it('navigates back from step 3 to step 2', async () => {
    render(<CreateEventWizard />);
    const user = userEvent.setup();
    await fillStep1AndAdvance(user);
    await fillStep2AndAdvance(user);
    await user.click(screen.getByRole('button', { name: /back/i }));
    await waitFor(() => {
      expect(screen.getByText('Date & venue')).toBeInTheDocument();
    });
  });

  it('navigates back from step 4 to step 3', async () => {
    render(<CreateEventWizard />);
    const user = userEvent.setup();
    await fillStep1AndAdvance(user);
    await fillStep2AndAdvance(user);
    await fillStep3AndAdvance(user);
    await user.click(screen.getByRole('button', { name: /back/i }));
    await waitFor(() => {
      expect(screen.getByText('Ticket tiers')).toBeInTheDocument();
    });
  });
});
