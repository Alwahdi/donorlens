import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AiInsightBanner } from '../ai-insight-banner';

describe('AiInsightBanner', () => {
  it('renders children content', () => {
    render(<AiInsightBanner>Test insight text</AiInsightBanner>);
    expect(screen.getByText('Test insight text')).toBeInTheDocument();
  });

  it('shows default "AI Insight" label', () => {
    render(<AiInsightBanner>Content</AiInsightBanner>);
    expect(screen.getByText('AI Insight')).toBeInTheDocument();
  });

  it('shows custom label', () => {
    render(<AiInsightBanner label="Donor Tip">Content</AiInsightBanner>);
    expect(screen.getByText('Donor Tip')).toBeInTheDocument();
  });

  it('renders with primary color by default', () => {
    const { container } = render(<AiInsightBanner>Content</AiInsightBanner>);
    const wrapper = container.firstChild as HTMLElement;
    expect(wrapper.className).toContain('border-primary');
  });

  it('renders with amber color', () => {
    const { container } = render(<AiInsightBanner color="amber">Content</AiInsightBanner>);
    const wrapper = container.firstChild as HTMLElement;
    expect(wrapper.className).toContain('border-amber');
  });

  it('renders with emerald color', () => {
    const { container } = render(<AiInsightBanner color="emerald">Content</AiInsightBanner>);
    const wrapper = container.firstChild as HTMLElement;
    expect(wrapper.className).toContain('border-emerald');
  });

  it('renders with rose color', () => {
    const { container } = render(<AiInsightBanner color="rose">Content</AiInsightBanner>);
    const wrapper = container.firstChild as HTMLElement;
    expect(wrapper.className).toContain('border-rose');
  });

  it('renders sparkles icon', () => {
    const { container } = render(<AiInsightBanner>Content</AiInsightBanner>);
    expect(container.querySelector('[data-icon="Sparkles"]')).not.toBeNull();
  });
});
