import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ContentAssistButton } from '../ContentAssistButton';

const mockRecipes = [
  {
    id: 'campaign-description',
    label: 'Campaign Description',
    tier: 2 as const,
    tones: ['professional', 'warm'] as const,
    requiredContext: ['campaignName'],
  },
  {
    id: 'email-body',
    label: 'Email Body',
    tier: 3 as const,
    tones: ['professional'] as const,
    requiredContext: ['campaignName', 'subject'],
  },
];

vi.mock('@dl/api', () => ({
  useRecipeListQuery: vi.fn(() => ({ data: mockRecipes })),
  useContentAssistMutation: vi.fn(() => ({
    mutate: vi.fn(),
    isPending: false,
    error: null,
  })),
}));

vi.mock('@/hooks/useContentAssistStream', () => ({
  useContentAssistStream: vi.fn(() => ({
    streamingText: '',
    isStreaming: false,
    error: null,
    generate: vi.fn(),
    abort: vi.fn(),
  })),
}));

function createWrapper() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  );
}

describe('ContentAssistButton', () => {
  const onAccept = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders sparkle button when recipe exists', () => {
    render(
      <ContentAssistButton
        recipeId="campaign-description"
        context={{ campaignName: 'Test' }}
        onAccept={onAccept}
      />,
      { wrapper: createWrapper() }
    );
    const btn = screen.getByRole('button');
    expect(btn).toBeDefined();
    expect(btn.getAttribute('title')).toBe('Campaign Description');
  });

  it('returns null when recipe does not exist', () => {
    const { container } = render(
      <ContentAssistButton recipeId="nonexistent" context={{}} onAccept={onAccept} />,
      { wrapper: createWrapper() }
    );
    expect(container.innerHTML).toBe('');
  });

  it('disables button when disabled prop is true', () => {
    render(
      <ContentAssistButton
        recipeId="campaign-description"
        context={{}}
        onAccept={onAccept}
        disabled
      />,
      { wrapper: createWrapper() }
    );
    expect(screen.getByRole('button')).toBeDisabled();
  });

  it('applies custom className', () => {
    render(
      <ContentAssistButton
        recipeId="campaign-description"
        context={{}}
        onAccept={onAccept}
        className="my-class"
      />,
      { wrapper: createWrapper() }
    );
    expect(screen.getByRole('button').className).toContain('my-class');
  });
});
