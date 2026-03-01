import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useRouter } from 'next/navigation';

const { mockToggle } = vi.hoisted(() => ({
  mockToggle: vi.fn(),
}));

vi.mock('@dl/ui/components/ui', () => ({
  matchesShortcut: vi.fn((e: KeyboardEvent, shortcut: string) => {
    if (shortcut === 'mod+k') return (e.metaKey || e.ctrlKey) && e.key === 'k';
    if (shortcut === 'mod+shift+d') return (e.metaKey || e.ctrlKey) && e.shiftKey && e.key === 'd';
    return false;
  }),
  isMac: false,
}));

vi.mock('@/components/command-palette/command-palette-provider', () => ({
  useCommandPalette: vi.fn(() => ({ toggle: mockToggle })),
}));

import { useGlobalShortcuts } from '../useGlobalShortcuts';

function fireKey(key: string, opts: Partial<KeyboardEventInit> = {}) {
  const event = new KeyboardEvent('keydown', {
    key,
    bubbles: true,
    cancelable: true,
    ...opts,
  });
  document.dispatchEvent(event);
}

describe('useGlobalShortcuts', () => {
  const onShowHelp = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('does not intercept when input is focused', () => {
    renderHook(() => useGlobalShortcuts(onShowHelp));

    const input = document.createElement('input');
    document.body.appendChild(input);
    input.focus();

    fireKey('?');
    expect(onShowHelp).not.toHaveBeenCalled();

    document.body.removeChild(input);
  });

  it('Cmd+K toggles command palette', () => {
    renderHook(() => useGlobalShortcuts(onShowHelp));
    fireKey('k', { metaKey: true });
    expect(mockToggle).toHaveBeenCalled();
  });

  it('Ctrl+K toggles command palette', () => {
    renderHook(() => useGlobalShortcuts(onShowHelp));
    fireKey('k', { ctrlKey: true });
    expect(mockToggle).toHaveBeenCalled();
  });

  it('? calls onShowHelp', () => {
    renderHook(() => useGlobalShortcuts(onShowHelp));
    fireKey('?');
    expect(onShowHelp).toHaveBeenCalled();
  });

  it('g then d navigates to /dashboard', () => {
    renderHook(() => useGlobalShortcuts(onShowHelp));
    fireKey('g');
    fireKey('d');
    expect(vi.mocked(useRouter)().push).toHaveBeenCalledWith('/dashboard');
  });

  it('g then o navigates to /dashboard/donors', () => {
    renderHook(() => useGlobalShortcuts(onShowHelp));
    fireKey('g');
    fireKey('o');
    expect(vi.mocked(useRouter)().push).toHaveBeenCalledWith('/dashboard/donors');
  });

  it('g then n navigates to /dashboard/donations', () => {
    renderHook(() => useGlobalShortcuts(onShowHelp));
    fireKey('g');
    fireKey('n');
    expect(vi.mocked(useRouter)().push).toHaveBeenCalledWith('/dashboard/donations');
  });

  it('does nothing for unrecognized g sequence', () => {
    renderHook(() => useGlobalShortcuts(onShowHelp));
    const router = vi.mocked(useRouter)();

    fireKey('g');
    fireKey('z');
    expect(router.push).not.toHaveBeenCalled();
  });

  it('g timeout resets after 1 second', () => {
    renderHook(() => useGlobalShortcuts(onShowHelp));
    const router = vi.mocked(useRouter)();

    fireKey('g');
    vi.advanceTimersByTime(1100);
    fireKey('d');

    // After timeout, 'd' alone should not trigger navigation
    expect(router.push).not.toHaveBeenCalledWith('/dashboard');
  });

  it('Cmd+Shift+D navigates to new donation', () => {
    renderHook(() => useGlobalShortcuts(onShowHelp));
    fireKey('d', { metaKey: true, shiftKey: true });
    expect(vi.mocked(useRouter)().push).toHaveBeenCalledWith('/dashboard/donations/new');
  });
});
