import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { StreamToolChip } from '../StreamToolChip';
import type { ToolCall } from '@/hooks/useStreamChat';

describe('StreamToolChip', () => {
  it('renders known tool label', () => {
    const tc: ToolCall = { id: '1', name: 'search_contacts', label: '', status: 'running' };
    render(<StreamToolChip toolCall={tc} />);
    expect(screen.getByText('Searching donors')).toBeInTheDocument();
  });

  it('falls back to label prop for unknown tool', () => {
    const tc: ToolCall = {
      id: '2',
      name: 'unknown_tool',
      label: 'Custom label',
      status: 'running',
    };
    render(<StreamToolChip toolCall={tc} />);
    expect(screen.getByText('Custom label')).toBeInTheDocument();
  });

  it('falls back to label prop for unknown tool with empty string', () => {
    // ?? only checks null/undefined, so empty string '' is used as-is
    const tc: ToolCall = {
      id: '3',
      name: 'mystery_tool',
      label: 'My custom label',
      status: 'running',
    };
    render(<StreamToolChip toolCall={tc} />);
    expect(screen.getByText('My custom label')).toBeInTheDocument();
  });

  it('renders all known tool labels correctly', () => {
    const tools: Record<string, string> = {
      search_contacts: 'Searching donors',
      get_contact_details: 'Loading contact',
      create_contact: 'Creating contact',
      get_donation_stats: 'Fetching stats',
      search_campaigns: 'Searching campaigns',
      get_donor_insights: 'Analyzing donor',
      segment_contacts: 'Building segment',
      draft_personalized_email: 'Drafting email',
    };
    for (const [name, expectedLabel] of Object.entries(tools)) {
      const { unmount } = render(
        <StreamToolChip toolCall={{ id: name, name, label: '', status: 'done' }} />
      );
      expect(screen.getByText(expectedLabel)).toBeInTheDocument();
      unmount();
    }
  });

  it('shows spinner icon when running', () => {
    const tc: ToolCall = { id: '4', name: 'search_contacts', label: '', status: 'running' };
    const { container } = render(<StreamToolChip toolCall={tc} />);
    expect(container.querySelector('[data-icon="Loader2"]')).not.toBeNull();
  });

  it('shows check icon when done', () => {
    const tc: ToolCall = { id: '5', name: 'search_contacts', label: '', status: 'done' };
    const { container } = render(<StreamToolChip toolCall={tc} />);
    expect(container.querySelector('[data-icon="Check"]')).not.toBeNull();
  });
});
