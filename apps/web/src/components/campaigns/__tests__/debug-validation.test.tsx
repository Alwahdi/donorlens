import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { render } from '@/test/utils';
import { useCampaignMutations } from '@dl/api';
import { CreateCampaignWizard } from '../CreateCampaignWizard';

vi.mock('@dl/api', () => ({
  useCampaignMutations: vi.fn(),
}));

describe('debug', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useCampaignMutations).mockReturnValue({
      create: { mutateAsync: vi.fn(), isPending: false, isError: false },
    } as any);
  });

  it('validation debug', async () => {
    render(<CreateCampaignWizard />);
    const user = userEvent.setup();
    const nameInput = screen.getByPlaceholderText('Annual Fund 2026');
    // Type then backspace to get empty
    await user.type(nameInput, 'a');
    await user.keyboard('{Backspace}');
    await user.click(screen.getByRole('button', { name: /continue/i }));
    // Wait a bit
    await new Promise((r) => setTimeout(r, 500));
    screen.debug(undefined, 10000);
    // Check for any error-like text
    const body = document.body.innerHTML;
    console.log('Has "required":', body.includes('required'));
    console.log('Has "Campaign name":', body.includes('Campaign name'));
  });
});
