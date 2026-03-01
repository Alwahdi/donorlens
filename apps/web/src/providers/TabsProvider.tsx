'use client';
import {
  createContext,
  useContext,
  useRef,
  useState,
  useEffect,
  useCallback,
  ReactNode,
} from 'react';
import { usePathname, useRouter } from 'next/navigation';

const PAGE_LABELS: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/dashboard/donors': 'Donors',
  '/dashboard/donations': 'Donations',
  '/dashboard/campaigns': 'Campaigns',
  '/dashboard/events': 'Events',
  '/dashboard/reports': 'Reports',
  '/dashboard/settings': 'Settings',
  '/dashboard/help': 'Help & Support',
};

function getLabelForPath(pathname: string): string {
  if (PAGE_LABELS[pathname]) return PAGE_LABELS[pathname];
  const match = Object.keys(PAGE_LABELS)
    .filter((k) => pathname.startsWith(k + '/'))
    .sort((a, b) => b.length - a.length)[0];
  return match ? PAGE_LABELS[match] : pathname.split('/').pop() || 'Page';
}

function isDashboardRoute(pathname: string): boolean {
  return pathname.startsWith('/dashboard');
}

let tabCounter = 0;
function makeId(): string {
  tabCounter += 1;
  return 'tab-' + tabCounter.toString() + '-' + Math.random().toString(36).slice(2, 7);
}

export interface Tab {
  id: string;
  href: string;
  label: string;
}

interface TabsContextValue {
  tabs: Tab[];
  activeTabId: string | null;
  closeTab: (id: string) => void;
}

const TabsContext = createContext<TabsContextValue | undefined>(undefined);

export function TabsProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [tabs, setTabs] = useState<Tab[]>([]);
  const [activeTabId, setActiveTabId] = useState<string | null>(null);
  // Keep a ref so closeTab can read current tabs without stale closure
  const tabsRef = useRef<Tab[]>([]);
  tabsRef.current = tabs;

  useEffect(() => {
    if (!isDashboardRoute(pathname)) return;

    const existing = tabsRef.current.find((t) => t.href === pathname);
    if (existing) {
      setActiveTabId(existing.id);
      return;
    }

    const id = makeId();
    const newTab: Tab = { id, href: pathname, label: getLabelForPath(pathname) };
    setTabs((prev) => [...prev, newTab]);
    setActiveTabId(id);
  }, [pathname]);

  const closeTab = useCallback(
    (id: string) => {
      const current = tabsRef.current;
      const idx = current.findIndex((t) => t.id === id);
      if (idx === -1) return;

      const next = current.filter((t) => t.id !== id);
      setTabs(next);

      setActiveTabId((active) => {
        if (active !== id) return active;
        if (next.length === 0) {
          router.push('/dashboard');
          return null;
        }
        const newActive = next[Math.min(idx, next.length - 1)];
        router.push(newActive.href);
        return newActive.id;
      });
    },
    [router]
  );

  return (
    <TabsContext.Provider value={{ tabs, activeTabId, closeTab }}>{children}</TabsContext.Provider>
  );
}

export function useTabs() {
  const context = useContext(TabsContext);
  if (context === undefined) {
    throw new Error('useTabs must be used within a TabsProvider');
  }
  return context;
}
