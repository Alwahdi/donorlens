import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { EmptyState } from '../empty-state';
import { Users } from 'lucide-react';

describe('EmptyState', () => {
  it('renders title', () => {
    render(<EmptyState title="No donors yet" />);
    expect(screen.getByText('No donors yet')).toBeInTheDocument();
  });

  it('renders description when provided', () => {
    render(<EmptyState title="Empty" description="Add your first donor" />);
    expect(screen.getByText('Add your first donor')).toBeInTheDocument();
  });

  it('does not render description when omitted', () => {
    render(<EmptyState title="Empty" />);
    expect(screen.queryByText('Add your first donor')).not.toBeInTheDocument();
  });

  it('renders action slot', () => {
    render(<EmptyState title="Empty" action={<button>Add Donor</button>} />);
    expect(screen.getByText('Add Donor')).toBeInTheDocument();
  });

  it('renders icon when provided', () => {
    const { container } = render(<EmptyState title="Empty" icon={Users} />);
    expect(container.querySelector('[data-icon="Users"]')).not.toBeNull();
  });

  it('does not render icon container when omitted', () => {
    const { container } = render(<EmptyState title="Empty" />);
    expect(container.querySelector('.rounded-full')).toBeNull();
  });
});
