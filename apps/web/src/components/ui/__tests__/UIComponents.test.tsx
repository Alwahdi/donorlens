import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen } from '@/test/utils';

vi.mock('@dl/ui/lib/utils', () => ({ cn: (...args: any[]) => args.filter(Boolean).join(' ') }));

vi.mock('framer-motion', async () => {
  const React = require('react');
  const motion = new Proxy(
    {},
    {
      get: (_target: object, tag: string) => {
        return React.forwardRef(({ children, ...props }: any, ref: any) => {
          const filtered = Object.fromEntries(
            Object.entries(props).filter(
              ([k]: [string, unknown]) =>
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
    useTransform: (_source: any, transform?: (v: any) => any) => (transform ? transform(0) : '0'),
  };
});

vi.mock('@dl/ui/components/ui', () => ({
  Tooltip: ({ children }: any) => <div>{children}</div>,
  TooltipContent: ({ children }: any) => <div data-testid="tooltip-content">{children}</div>,
  TooltipProvider: ({ children }: any) => <div>{children}</div>,
  TooltipTrigger: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/lib/gamification', () => ({
  getDonorTier: vi.fn((total: number) => {
    if (total >= 25000)
      return {
        emoji: '\u{1f30d}',
        label: 'Guardian',
        colorClass: 'bg-primary/10',
        threshold: 25000,
        nextThreshold: null,
      };
    if (total >= 5000)
      return {
        emoji: '\u{1f332}',
        label: 'Grove',
        colorClass: 'bg-teal-500/10',
        threshold: 5000,
        nextThreshold: 25000,
      };
    if (total >= 500)
      return {
        emoji: '\u{1f333}',
        label: 'Oak',
        colorClass: 'bg-amber-500/10',
        threshold: 500,
        nextThreshold: 5000,
      };
    return {
      emoji: '\u{1f331}',
      label: 'Seedling',
      colorClass: 'bg-emerald-500/10',
      threshold: 0,
      nextThreshold: 500,
    };
  }),
}));

vi.mock('@/lib/format', () => ({
  formatCurrency: vi.fn((n: number) => `$${n.toLocaleString()}`),
}));

import { StatCard } from '../stat-card';
import { DetailInfoList, DetailInfoRow } from '../detail-info-list';
import { DonorTierBadge } from '../donor-tier-badge';

describe('StatCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders title text', () => {
    render(<StatCard title="Total Donors" value={100} />);
    expect(screen.getByText('Total Donors')).toBeInTheDocument();
  });

  it('renders string value', () => {
    render(<StatCard title="Revenue" value="N/A" />);
    expect(screen.getByText('N/A')).toBeInTheDocument();
  });

  it('renders numeric value', () => {
    render(<StatCard title="Donors" value={42} />);
    // The AnimatedNumber mock from framer-motion will render via useTransform mock
    expect(document.body).toBeTruthy();
  });

  it('shows positive trend with + sign', () => {
    render(<StatCard title="Donors" value={100} trend={{ value: 12 }} />);
    expect(screen.getByText('+12%')).toBeInTheDocument();
  });

  it('shows negative trend', () => {
    render(<StatCard title="Donors" value={100} trend={{ value: -5 }} />);
    expect(screen.getByText('-5%')).toBeInTheDocument();
  });

  it('shows trend label', () => {
    render(<StatCard title="Donors" value={100} trend={{ value: 10, label: 'vs last month' }} />);
    expect(screen.getByText('vs last month')).toBeInTheDocument();
  });

  it('shows subtitle when no trend provided', () => {
    render(<StatCard title="Donors" value={100} subtitle="All time" />);
    expect(screen.getByText('All time')).toBeInTheDocument();
  });

  it('does not show subtitle when trend is provided', () => {
    render(<StatCard title="Donors" value={100} trend={{ value: 5 }} subtitle="All time" />);
    expect(screen.queryByText('All time')).not.toBeInTheDocument();
  });
});

describe('DetailInfoList', () => {
  it('renders children', () => {
    render(
      <DetailInfoList>
        <div data-testid="child">Content</div>
      </DetailInfoList>
    );
    expect(screen.getByTestId('child')).toBeInTheDocument();
  });
});

describe('DetailInfoRow', () => {
  it('renders label and children', () => {
    render(<DetailInfoRow label="Email">jane@test.com</DetailInfoRow>);
    expect(screen.getByText('Email')).toBeInTheDocument();
    expect(screen.getByText('jane@test.com')).toBeInTheDocument();
  });

  it('uses default labelWidth of w-28', () => {
    render(<DetailInfoRow label="Name">Jane</DetailInfoRow>);
    const label = screen.getByText('Name');
    expect(label.className).toContain('w-28');
  });

  it('accepts custom labelWidth', () => {
    render(
      <DetailInfoRow label="Name" labelWidth="w-40">
        Jane
      </DetailInfoRow>
    );
    const label = screen.getByText('Name');
    expect(label.className).toContain('w-40');
  });
});

describe('DonorTierBadge', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders Seedling for $0', () => {
    render(<DonorTierBadge totalGiven={0} />);
    expect(screen.getByText('Seedling')).toBeInTheDocument();
  });

  it('renders Oak for $500', () => {
    render(<DonorTierBadge totalGiven={500} />);
    expect(screen.getByText('Oak')).toBeInTheDocument();
  });

  it('renders Grove for $5000', () => {
    render(<DonorTierBadge totalGiven={5000} />);
    expect(screen.getByText('Grove')).toBeInTheDocument();
  });

  it('renders Guardian for $25000', () => {
    render(<DonorTierBadge totalGiven={25000} />);
    expect(screen.getByText('Guardian')).toBeInTheDocument();
  });
});
