import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@/test/utils';
import { usePathname } from 'next/navigation';

vi.mock('@/lib/utils', () => ({ cn: (...args: any[]) => args.filter(Boolean).join(' ') }));

vi.mock('@/providers/AuthProvider', () => ({
  useAuth: vi.fn(() => ({
    user: { email: 'jane@example.com', role: 'owner' },
    isAuthenticated: true,
    isLoading: false,
    error: null,
  })),
}));

vi.mock('@/hooks/useAuth', () => ({
  useLogout: vi.fn(() => ({ mutate: vi.fn() })),
}));

vi.mock('@dl/ui/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button {...props}>{children}</button>,
}));

vi.mock('@dl/ui/components/ui/dropdown-menu', () => ({
  DropdownMenu: ({ children }: any) => <div>{children}</div>,
  DropdownMenuContent: ({ children }: any) => <div>{children}</div>,
  DropdownMenuItem: ({ children, ...props }: any) => (
    <div role="menuitem" {...props}>
      {children}
    </div>
  ),
  DropdownMenuSeparator: () => <hr />,
  DropdownMenuTrigger: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@dl/ui/components/ui/separator', () => ({
  Separator: () => <hr />,
}));

import { DashboardNav } from '../DashboardNav';
import { DashboardHeader } from '../DashboardHeader';

describe('DashboardNav', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(usePathname).mockReturnValue('/dashboard');
  });

  it('renders all navigation links', () => {
    render(<DashboardNav />);
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Donors')).toBeInTheDocument();
    expect(screen.getByText('Donations')).toBeInTheDocument();
    expect(screen.getByText('Campaigns')).toBeInTheDocument();
    expect(screen.getByText('Events')).toBeInTheDocument();
    expect(screen.getByText('Reports')).toBeInTheDocument();
    expect(screen.getByText('Billing')).toBeInTheDocument();
    expect(screen.getByText('Settings')).toBeInTheDocument();
  });

  it('applies active styling when pathname matches', () => {
    vi.mocked(usePathname).mockReturnValue('/dashboard/donors');
    render(<DashboardNav />);
    const donorsLink = screen.getByText('Donors').closest('a');
    expect(donorsLink?.className).toContain('bg-sidebar-accent');
  });

  it('does not apply active styling to non-matching links', () => {
    vi.mocked(usePathname).mockReturnValue('/dashboard');
    render(<DashboardNav />);
    const donorsLink = screen.getByText('Donors').closest('a');
    expect(donorsLink?.className).not.toContain(
      'bg-sidebar-accent text-sidebar-accent-foreground shadow-sm'
    );
  });

  it('each link has correct href', () => {
    render(<DashboardNav />);
    expect(screen.getByText('Dashboard').closest('a')).toHaveAttribute('href', '/dashboard');
    expect(screen.getByText('Donors').closest('a')).toHaveAttribute('href', '/dashboard/donors');
    expect(screen.getByText('Donations').closest('a')).toHaveAttribute(
      'href',
      '/dashboard/donations'
    );
    expect(screen.getByText('Events').closest('a')).toHaveAttribute('href', '/dashboard/events');
    expect(screen.getByText('Settings').closest('a')).toHaveAttribute(
      'href',
      '/dashboard/settings'
    );
  });

  it('mobile menu toggle toggles sidebar visibility', () => {
    render(<DashboardNav />);
    const toggleButton = screen.getByRole('button');
    // Initially sidebar should be hidden on mobile (translate-x-full)
    const sidebar = document.querySelector('.w-64');
    expect(sidebar?.className).toContain('-translate-x-full');

    fireEvent.click(toggleButton);
    expect(sidebar?.className).toContain('translate-x-0');
  });
});

describe('DashboardHeader', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(usePathname).mockReturnValue('/dashboard');
  });

  it('renders page title for /dashboard pathname', () => {
    vi.mocked(usePathname).mockReturnValue('/dashboard');
    render(<DashboardHeader />);
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
  });

  it('renders page title for /dashboard/donors pathname', () => {
    vi.mocked(usePathname).mockReturnValue('/dashboard/donors');
    render(<DashboardHeader />);
    expect(screen.getByText('Donors')).toBeInTheDocument();
  });

  it('shows user email in the dropdown area', () => {
    render(<DashboardHeader />);
    expect(screen.getAllByText('jane@example.com').length).toBeGreaterThan(0);
  });

  it('shows user initials from email', () => {
    render(<DashboardHeader />);
    const initials = screen.getAllByText('J');
    expect(initials.length).toBeGreaterThan(0);
  });

  it('has a theme toggle button', () => {
    render(<DashboardHeader />);
    const themeButton = screen.getByLabelText('Switch to dark mode');
    expect(themeButton).toBeInTheDocument();
  });
});
