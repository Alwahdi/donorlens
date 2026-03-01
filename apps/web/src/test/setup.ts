import '@testing-library/jest-dom';
import { vi } from 'vitest';
import React from 'react';

// ─── framer-motion mock ──────────────────────────────────────────────────────
// Render children without animations so tests don't have to wait for transitions
vi.mock('framer-motion', () => {
  const React = require('react');
  const motion = new Proxy(
    {},
    {
      get: (_target: object, tag: string) => {
        return React.forwardRef(({ children, ...props }: any, ref: any) => {
          const filtered = Object.fromEntries(
            Object.entries(props).filter(
              ([k]) =>
                ![
                  'initial',
                  'animate',
                  'exit',
                  'transition',
                  'variants',
                  'whileHover',
                  'whileTap',
                  'whileFocus',
                  'whileInView',
                  'layout',
                  'layoutId',
                ].includes(k)
            )
          );
          return React.createElement(tag as string, { ...filtered, ref }, children);
        });
      },
    }
  );
  return {
    motion,
    AnimatePresence: ({ children }: any) => children,
    useAnimation: () => ({ start: vi.fn(), stop: vi.fn() }),
    useInView: () => true,
    useMotionValue: (initial: any) => ({ get: () => initial, set: vi.fn() }),
    useSpring: (initial: any) => ({
      get: () => (typeof initial === 'number' ? initial : 0),
      set: vi.fn(),
    }),
    useTransform: (_source: any, transform?: (v: any) => any) => ({
      get: () => (transform ? transform(0) : ''),
    }),
  };
});

// ─── Next.js mocks ───────────────────────────────────────────────────────────
vi.mock('next/navigation', () => ({
  useRouter: vi.fn().mockReturnValue({
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    refresh: vi.fn(),
    prefetch: vi.fn(),
  }),
  useSearchParams: vi.fn().mockReturnValue({
    get: vi.fn().mockReturnValue(null),
    getAll: vi.fn().mockReturnValue([]),
    has: vi.fn().mockReturnValue(false),
  }),
  usePathname: vi.fn().mockReturnValue('/'),
  useParams: vi.fn().mockReturnValue({}),
  redirect: vi.fn(),
  notFound: vi.fn(),
}));

vi.mock('next/link', () => ({
  default: React.forwardRef(({ children, href, ...props }: any, ref: any) =>
    React.createElement('a', { href, ...props, ref }, children)
  ),
}));

vi.mock('next/image', () => ({
  default: ({ src, alt, ...props }: any) => React.createElement('img', { src, alt, ...props }),
}));

// ─── Sonner toast mock ───────────────────────────────────────────────────────
vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    warning: vi.fn(),
    loading: vi.fn(),
    dismiss: vi.fn(),
    custom: vi.fn(),
    promise: vi.fn(),
  },
  Toaster: () => null,
}));

// ─── Lucide icons mock ───────────────────────────────────────────────────────
// Render a simple span instead of SVG icons for faster tests
vi.mock('lucide-react', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, any>;
  const mocked: Record<string, any> = {};
  for (const key of Object.keys(actual)) {
    if (typeof actual[key] === 'function' || (actual[key] && actual[key].$$typeof)) {
      mocked[key] = React.forwardRef((_props: any, _ref: any) =>
        React.createElement('span', { 'data-icon': key })
      );
    } else {
      mocked[key] = actual[key];
    }
  }
  return mocked;
});

// ─── Window / browser API stubs ──────────────────────────────────────────────
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
});

Object.defineProperty(window, 'ResizeObserver', {
  writable: true,
  value: vi.fn().mockImplementation(() => ({
    observe: vi.fn(),
    unobserve: vi.fn(),
    disconnect: vi.fn(),
  })),
});

Object.defineProperty(window, 'IntersectionObserver', {
  writable: true,
  value: vi.fn().mockImplementation(() => ({
    observe: vi.fn(),
    unobserve: vi.fn(),
    disconnect: vi.fn(),
  })),
});

// ─── localStorage stub ───────────────────────────────────────────────────────
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: (key: string) => store[key] ?? null,
    setItem: (key: string, value: string) => {
      store[key] = value;
    },
    removeItem: (key: string) => {
      delete store[key];
    },
    clear: () => {
      store = {};
    },
    key: (_index: number) => null,
    get length() {
      return Object.keys(store).length;
    },
  };
})();
Object.defineProperty(window, 'localStorage', { value: localStorageMock });
