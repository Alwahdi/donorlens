import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@/test/utils';

const mockSetOpen = vi.fn();
vi.mock('../command-palette-provider', () => ({
  useCommandPalette: vi.fn(() => ({ open: true, setOpen: mockSetOpen })),
}));

vi.mock('@dl/ui/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => (open ? <div data-testid="dialog">{children}</div> : null),
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
}));

vi.mock('@dl/ui/components/ui/badge', () => ({
  Badge: ({ children }: any) => <span data-testid="badge">{children}</span>,
}));

vi.mock('@/lib/utils', () => ({ cn: (...args: any[]) => args.filter(Boolean).join(' ') }));

vi.mock('cmdk', () => {
  const Command = ({ children }: any) => <div data-testid="command">{children}</div>;
  Command.Input = (props: any) => <input data-testid="command-input" {...props} />;
  Command.List = ({ children }: any) => <div data-testid="command-list">{children}</div>;
  Command.Empty = ({ children }: any) => <div data-testid="command-empty">{children}</div>;
  Command.Group = ({ heading, children }: any) => (
    <div data-testid={`group-${heading}`}>{children}</div>
  );
  Command.Item = ({ children, onSelect, value }: any) => (
    <div role="option" data-testid={`item-${value}`} onClick={onSelect}>
      {children}
    </div>
  );
  return { Command };
});

import { useCommandPalette } from '../command-palette-provider';
import { CommandPalette } from '../command-palette';

describe('CommandPalette', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useCommandPalette).mockReturnValue({
      open: true,
      setOpen: mockSetOpen,
      toggle: vi.fn(),
    });
  });

  it('renders when open is true', () => {
    render(<CommandPalette />);
    expect(screen.getByTestId('dialog')).toBeInTheDocument();
  });

  it('does not render when open is false', () => {
    vi.mocked(useCommandPalette).mockReturnValue({
      open: false,
      setOpen: mockSetOpen,
      toggle: vi.fn(),
    });
    render(<CommandPalette />);
    expect(screen.queryByTestId('dialog')).not.toBeInTheDocument();
  });

  it('shows search input', () => {
    render(<CommandPalette />);
    expect(screen.getByTestId('command-input')).toBeInTheDocument();
  });

  it('shows Quick Actions group', () => {
    render(<CommandPalette />);
    expect(screen.getByTestId('group-Quick Actions')).toBeInTheDocument();
  });

  it('shows Navigate group', () => {
    render(<CommandPalette />);
    expect(screen.getByTestId('group-Navigate')).toBeInTheDocument();
  });

  it('shows "New Donation" action', () => {
    render(<CommandPalette />);
    expect(screen.getByText('New Donation')).toBeInTheDocument();
  });

  it('shows "Go to Dashboard" navigation', () => {
    render(<CommandPalette />);
    expect(screen.getByText('Go to Dashboard')).toBeInTheDocument();
  });

  it('selecting an action calls setOpen(false)', () => {
    render(<CommandPalette />);
    const newDonation = screen.getByTestId('item-New Donation');
    fireEvent.click(newDonation);
    expect(mockSetOpen).toHaveBeenCalledWith(false);
  });

  it('shows "Add Donor" action', () => {
    render(<CommandPalette />);
    expect(screen.getByText('Add Donor')).toBeInTheDocument();
  });

  it('shows "Go to Donors" navigation', () => {
    render(<CommandPalette />);
    expect(screen.getByText('Go to Donors')).toBeInTheDocument();
  });

  it('shows command list container', () => {
    render(<CommandPalette />);
    expect(screen.getByTestId('command-list')).toBeInTheDocument();
  });

  it('shows the command palette title for screen readers', () => {
    render(<CommandPalette />);
    expect(screen.getByText('Command Palette')).toBeInTheDocument();
  });
});
