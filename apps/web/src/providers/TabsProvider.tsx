'use client';

import {
  createContext,
  useContext,
  useRef,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from 'react';
import { usePathname, useRouter } from 'next/navigation';

const STORAGE_KEY = 'dl-pinned-tabs';
const MAX_TABS = 6;

// ── Label resolution ────────────────────────────────────────────────────

const PAGE_LABELS: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/dashboard/streams': 'Donix',
  '/dashboard/donors': 'Donors',
  '/dashboard/donations': 'Donations',
  '/dashboard/campaigns': 'Campaigns',
  '/dashboard/events': 'Events',
  '/dashboard/pledges': 'Pledges',
  '/dashboard/communications': 'Communications',
  '/dashboard/reports': 'Reports',
  '/dashboard/settings': 'Settings',
  '/dashboard/command-center': 'Command Center',
  '/dashboard/help': 'Help',
  '/dashboard/tasks': 'Tasks',
  '/dashboard/automations': 'Automations',
  '/dashboard/segments': 'Segments',
};

function getLabelForPath(pathname: string): string {
  if (PAGE_LABELS[pathname]) return PAGE_LABELS[pathname];
  const match = Object.keys(PAGE_LABELS)
    .filter((k) => pathname.startsWith(k + '/'))
    .sort((a, b) => b.length - a.length)[0];
  return match ? PAGE_LABELS[match] : pathname.split('/').pop() || 'Page';
}

// ── Types ───────────────────────────────────────────────────────────────

export interface Tab {
  id: string;
  href: string;
  label: string;
  scrollY: number;
  pinnedAt: number;
}

interface TabsContextValue {
  tabs: Tab[];
  activeTabId: string | null;
  pinCurrentPage: () => void;
  closeTab: (id: string) => void;
  switchTab: (id: string) => void;
  isCurrentPagePinned: boolean;
}

// ── Persistence ─────────────────────────────────────────────────────────

interface StoredTab {
  id: string;
  href: string;
  label: string;
  pinnedAt: number;
}

function loadTabs(): Tab[] {
  try {
    const stored: StoredTab[] = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    return stored.map((t) => ({ ...t, scrollY: 0 }));
  } catch {
    return [];
  }
}

function saveTabs(tabs: Tab[]) {
  const toStore: StoredTab[] = tabs.map(({ id, href, label, pinnedAt }) => ({
    id,
    href,
    label,
    pinnedAt,
  }));
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(toStore));
  } catch {}
}

// ── ID generator ────────────────────────────────────────────────────────

let counter = 0;
function makeId(): string {
  counter += 1;
  return `pin-${counter}-${Math.random().toString(36).slice(2, 6)}`;
}

// ── Context ─────────────────────────────────────────────────────────────

const TabsContext = createContext<TabsContextValue | undefined>(undefined);

export function TabsProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [tabs, setTabs] = useState<Tab[]>([]);
  const [activeTabId, setActiveTabId] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const tabsRef = useRef<Tab[]>([]);
  const mainScrollRef = useRef<HTMLElement | null>(null);
  tabsRef.current = tabs;

  // Hydrate from localStorage
  useEffect(() => {
    setTabs(loadTabs());
    setHydrated(true);
  }, []);

  // Track which pinned tab matches the current route
  useEffect(() => {
    if (!hydrated) return;
    const match = tabsRef.current.find((t) => t.href === pathname);
    setActiveTabId(match?.id ?? null);
  }, [pathname, hydrated, tabs]);

  // Get main scroll container ref
  useEffect(() => {
    mainScrollRef.current = document.querySelector('main');
  }, []);

  const pinCurrentPage = useCallback(() => {
    const current = tabsRef.current;
    // Don't pin if already pinned
    if (current.some((t) => t.href === pathname)) return;
    // Don't exceed max
    if (current.length >= MAX_TABS) return;

    const newTab: Tab = {
      id: makeId(),
      href: pathname,
      label: getLabelForPath(pathname),
      scrollY: 0,
      pinnedAt: Date.now(),
    };
    setTabs((prev) => {
      const next = [...prev, newTab];
      saveTabs(next);
      return next;
    });
    setActiveTabId(newTab.id);
  }, [pathname]);

  const closeTab = useCallback(
    (id: string) => {
      const current = tabsRef.current;
      const idx = current.findIndex((t) => t.id === id);
      if (idx === -1) return;

      const closing = current[idx];
      const next = current.filter((t) => t.id !== id);
      setTabs(next);
      saveTabs(next);

      // If we're closing the active tab, navigate to next tab or stay
      if (closing.href === pathname) {
        if (next.length > 0) {
          const newActive = next[Math.min(idx, next.length - 1)];
          router.push(newActive.href);
        }
        // If no tabs left, just stay on current page
      }
    },
    [router, pathname]
  );

  const switchTab = useCallback(
    (id: string) => {
      const tab = tabsRef.current.find((t) => t.id === id);
      if (!tab) return;

      // Save current scroll position of the tab we're leaving
      const leavingTab = tabsRef.current.find((t) => t.href === pathname);
      if (leavingTab && mainScrollRef.current) {
        setTabs((prev) => {
          const next = prev.map((t) =>
            t.id === leavingTab.id ? { ...t, scrollY: mainScrollRef.current?.scrollTop ?? 0 } : t
          );
          saveTabs(next);
          return next;
        });
      }

      // Navigate to the target tab
      router.push(tab.href);

      // Restore scroll position after navigation settles
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (mainScrollRef.current && tab.scrollY > 0) {
            mainScrollRef.current.scrollTop = tab.scrollY;
          }
        });
      });
    },
    [router, pathname]
  );

  const isCurrentPagePinned = hydrated && tabs.some((t) => t.href === pathname);

  return (
    <TabsContext.Provider
      value={{ tabs, activeTabId, pinCurrentPage, closeTab, switchTab, isCurrentPagePinned }}
    >
      {children}
    </TabsContext.Provider>
  );
}

export function useTabs() {
  const context = useContext(TabsContext);
  if (context === undefined) {
    throw new Error('useTabs must be used within a TabsProvider');
  }
  return context;
}
