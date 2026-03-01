import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { DonixButton } from '../DonixButton';

const mockToggleOpen = vi.fn();
let mockIsOpen = false;

vi.mock('@/providers/DonixProvider', () => ({
  useDonix: () => ({
    isOpen: mockIsOpen,
    toggleOpen: mockToggleOpen,
    closePanel: vi.fn(),
  }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  mockIsOpen = false;
});

describe('DonixButton', () => {
  it('renders with accessible label', () => {
    render(<DonixButton />);
    expect(screen.getByLabelText('Open Donix AI assistant')).toBeInTheDocument();
  });

  it('calls toggleOpen on click', () => {
    render(<DonixButton />);
    fireEvent.click(screen.getByLabelText('Open Donix AI assistant'));
    expect(mockToggleOpen).toHaveBeenCalledOnce();
  });

  it('shows activity badge when panel is closed and hasActivity is true', () => {
    mockIsOpen = false;
    const { container } = render(<DonixButton hasActivity />);
    expect(container.querySelector('.rounded-full.border-2')).not.toBeNull();
  });

  it('hides activity badge when panel is open', () => {
    mockIsOpen = true;
    const { container } = render(<DonixButton hasActivity />);
    expect(container.querySelector('.border-2.border-background')).toBeNull();
  });

  it('hides activity badge when hasActivity is false', () => {
    mockIsOpen = false;
    const { container } = render(<DonixButton hasActivity={false} />);
    const badges = container.querySelectorAll('.absolute.right-0\\.5');
    expect(badges.length).toBe(0);
  });

  it('applies breathe animation by default', () => {
    const { container } = render(<DonixButton />);
    const button = container.querySelector('button');
    expect(button?.className).toContain('animate-orb-breathe');
  });

  it('applies think animation when streaming', () => {
    const { container } = render(<DonixButton isStreaming />);
    const button = container.querySelector('button');
    expect(button?.className).toContain('animate-orb-think');
  });
});
