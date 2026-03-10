import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { AppShell } from '../AppShell';

vi.mock('../CommandSidebar', () => ({
  CommandSidebar: ({ collapsed }: { collapsed: boolean }) => (
    <div data-testid="sidebar" data-collapsed={collapsed}>
      Sidebar
    </div>
  ),
}));

vi.mock('../../dashboard/DashboardHeader', () => ({
  DashboardHeader: () => <div data-testid="header">Header</div>,
}));

vi.mock('../TabBar', () => ({
  TabBar: () => <div data-testid="tabbar">TabBar</div>,
}));

vi.mock('@/providers/TabsProvider', () => ({
  TabsProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock('@/providers/StreamPanelProvider', () => ({
  StreamPanelProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock('@/components/streams/StreamOrb', () => ({
  StreamOrb: () => <div data-testid="stream-orb">StreamOrb</div>,
}));

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
});

describe('AppShell', () => {
  it('renders children content', () => {
    render(
      <AppShell>
        <p>Page content</p>
      </AppShell>
    );
    expect(screen.getByText('Page content')).toBeInTheDocument();
  });

  it('renders header, sidebar, tabbar, and stream-orb', () => {
    render(
      <AppShell>
        <div />
      </AppShell>
    );
    expect(screen.getByTestId('header')).toBeInTheDocument();
    expect(screen.getByTestId('sidebar')).toBeInTheDocument();
    expect(screen.getByTestId('tabbar')).toBeInTheDocument();
    expect(screen.getByTestId('stream-orb')).toBeInTheDocument();
  });

  it('renders verification banner when provided', () => {
    render(
      <AppShell verificationBanner={<div data-testid="banner">Banner</div>}>
        <div />
      </AppShell>
    );
    expect(screen.getByTestId('banner')).toBeInTheDocument();
  });

  it('does not render verification banner when not provided', () => {
    render(
      <AppShell>
        <div />
      </AppShell>
    );
    expect(screen.queryByTestId('banner')).not.toBeInTheDocument();
  });

  it('sidebar starts expanded by default', () => {
    render(
      <AppShell>
        <div />
      </AppShell>
    );
    expect(screen.getByTestId('sidebar')).toHaveAttribute('data-collapsed', 'false');
  });

  it('toggle button collapses sidebar and persists to localStorage', () => {
    render(
      <AppShell>
        <div />
      </AppShell>
    );
    const toggleBtn = screen.getByLabelText('Collapse sidebar');
    fireEvent.click(toggleBtn);
    expect(screen.getByTestId('sidebar')).toHaveAttribute('data-collapsed', 'true');
    expect(localStorage.getItem('dl-sidebar-collapsed')).toBe('true');
  });

  it('reads collapsed state from localStorage on mount', () => {
    localStorage.setItem('dl-sidebar-collapsed', 'true');
    render(
      <AppShell>
        <div />
      </AppShell>
    );
    expect(screen.getByTestId('sidebar')).toHaveAttribute('data-collapsed', 'true');
  });

  it('toggle button label changes based on state', () => {
    render(
      <AppShell>
        <div />
      </AppShell>
    );
    expect(screen.getByLabelText('Collapse sidebar')).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Collapse sidebar'));
    expect(screen.getByLabelText('Expand sidebar')).toBeInTheDocument();
  });
});
