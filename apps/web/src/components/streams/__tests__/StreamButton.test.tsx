import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { StreamButton } from '../StreamButton';

const mockToggleOpen = vi.fn();
let mockIsOpen = false;

vi.mock('@/providers/StreamPanelProvider', () => ({
  useStreamPanel: () => ({
    isOpen: mockIsOpen,
    toggleOpen: mockToggleOpen,
    closePanel: vi.fn(),
  }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  mockIsOpen = false;
});

describe('StreamButton', () => {
  it('renders with accessible label', () => {
    render(<StreamButton />);
    expect(screen.getByLabelText('Open Donix AI assistant')).toBeInTheDocument();
  });

  it('calls toggleOpen on click', () => {
    render(<StreamButton />);
    fireEvent.click(screen.getByLabelText('Open Donix AI assistant'));
    expect(mockToggleOpen).toHaveBeenCalledOnce();
  });

  it('shows activity badge when panel is closed and hasActivity is true', () => {
    mockIsOpen = false;
    const { container } = render(<StreamButton hasActivity />);
    expect(container.querySelector('.rounded-full.border-2')).not.toBeNull();
  });

  it('hides activity badge when panel is open', () => {
    mockIsOpen = true;
    const { container } = render(<StreamButton hasActivity />);
    expect(container.querySelector('.border-2.border-background')).toBeNull();
  });

  it('hides activity badge when hasActivity is false', () => {
    mockIsOpen = false;
    const { container } = render(<StreamButton hasActivity={false} />);
    const badges = container.querySelectorAll('.absolute.right-0\\.5');
    expect(badges.length).toBe(0);
  });

  it('applies breathe animation by default', () => {
    const { container } = render(<StreamButton />);
    const button = container.querySelector('button');
    expect(button?.className).toContain('animate-orb-breathe');
  });

  it('applies think animation when streaming', () => {
    const { container } = render(<StreamButton isStreaming />);
    const button = container.querySelector('button');
    expect(button?.className).toContain('animate-orb-think');
  });
});
