'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { X, ChevronRight, ChevronLeft, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/providers/AuthProvider';

interface TourStep {
  target: string; // CSS selector
  title: string;
  content: string;
  placement?: 'top' | 'bottom' | 'left' | 'right';
  route?: string; // navigate to this route before showing step
}

const TOUR_STEPS: TourStep[] = [
  {
    target: '[data-tour="dashboard"]',
    title: 'Welcome to DonorLens',
    content:
      "This is your dashboard — a customizable overview of your nonprofit's key metrics. Drag and drop widgets to personalize it.",
    placement: 'bottom',
    route: '/dashboard',
  },
  {
    target: '[data-tour="donors"]',
    title: 'Donor Management',
    content:
      'Track all your donors, their giving history, engagement scores, and segments. Import existing donors via CSV or Excel.',
    placement: 'right',
  },
  {
    target: '[data-tour="donations"]',
    title: 'Donation Tracking',
    content:
      'Record donations, process online payments via Stripe, manage recurring gifts, and generate tax receipts.',
    placement: 'right',
  },
  {
    target: '[data-tour="campaigns"]',
    title: 'Campaign Builder',
    content:
      'Create fundraising campaigns with goals, landing pages, and real-time progress tracking. Share public campaign pages with supporters.',
    placement: 'right',
  },
  {
    target: '[data-tour="communications"]',
    title: 'Email Campaigns',
    content:
      'Design and send email campaigns with our drag-and-drop builder. Track opens, clicks, and A/B test subject lines.',
    placement: 'right',
  },
  {
    target: '[data-tour="reports"]',
    title: 'Reports & Analytics',
    content:
      'Run pre-built reports (donor retention, LYBUNT, campaign ROI) or explore your data with our AI-powered query builder.',
    placement: 'right',
  },
  {
    target: '[data-tour="donix"]',
    title: 'Meet Donix — Your AI Assistant',
    content:
      "Ask Donix anything about your data, get campaign suggestions, draft emails, or analyze donor trends. It's your nonprofit co-pilot.",
    placement: 'right',
  },
];

const STORAGE_KEY = 'dl-product-tour-completed';

export function ProductTour({ sidebarCollapsed = false }: { sidebarCollapsed?: boolean }) {
  const [active, setActive] = useState(false);
  const [step, setStep] = useState(0);
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);
  const router = useRouter();
  const { user } = useAuth();

  // Auto-show tour for new users who haven't completed it
  useEffect(() => {
    if (!user) return;
    try {
      const completed = localStorage.getItem(STORAGE_KEY);
      if (!completed) {
        const timer = setTimeout(() => setActive(true), 2000);
        return () => clearTimeout(timer);
      }
    } catch {}
  }, [user]);

  const updateTarget = useCallback(() => {
    const currentStep = TOUR_STEPS[step];
    if (!currentStep) return;

    const el = document.querySelector(currentStep.target);
    if (el) {
      setTargetRect(el.getBoundingClientRect());
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else {
      setTargetRect(null);
    }
  }, [step]);

  useEffect(() => {
    if (!active) return;
    const currentStep = TOUR_STEPS[step];
    if (currentStep?.route) {
      router.push(currentStep.route);
      const timer = setTimeout(updateTarget, 500);
      return () => clearTimeout(timer);
    }
    updateTarget();
  }, [active, step, router, updateTarget]);

  useEffect(() => {
    if (!active) return;
    window.addEventListener('resize', updateTarget);
    return () => window.removeEventListener('resize', updateTarget);
  }, [active, updateTarget]);

  useEffect(() => {
    if (!active) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') finish();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [active]);

  const next = () => {
    if (step < TOUR_STEPS.length - 1) {
      setStep(step + 1);
    } else {
      finish();
    }
  };

  const prev = () => {
    if (step > 0) setStep(step - 1);
  };

  const finish = () => {
    setActive(false);
    setStep(0);
    try {
      localStorage.setItem(STORAGE_KEY, 'true');
    } catch {}
  };

  if (!active) {
    return (
      <button
        onClick={() => {
          setStep(0);
          setActive(true);
        }}
        className={cn(
          'fixed bottom-20 left-4 z-50 flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-lg hover:bg-primary/90 transition-all duration-200 md:bottom-4',
          sidebarCollapsed ? 'md:left-[64px]' : 'md:left-[232px]'
        )}
        title="Start product tour"
      >
        <Sparkles className="h-4 w-4" />
        <span className="hidden sm:inline">Take a Tour</span>
      </button>
    );
  }

  const currentStep = TOUR_STEPS[step];
  const placement = currentStep.placement ?? 'bottom';

  // Position the tooltip near the target
  let tooltipStyle: React.CSSProperties = { position: 'fixed', zIndex: 60 };
  if (targetRect) {
    switch (placement) {
      case 'bottom':
        tooltipStyle = {
          ...tooltipStyle,
          top: targetRect.bottom + 12,
          left: Math.max(16, targetRect.left),
        };
        break;
      case 'top':
        tooltipStyle = {
          ...tooltipStyle,
          bottom: window.innerHeight - targetRect.top + 12,
          left: Math.max(16, targetRect.left),
        };
        break;
      case 'right':
        tooltipStyle = { ...tooltipStyle, top: targetRect.top, left: targetRect.right + 12 };
        break;
      case 'left':
        tooltipStyle = {
          ...tooltipStyle,
          top: targetRect.top,
          right: window.innerWidth - targetRect.left + 12,
        };
        break;
    }
  } else {
    tooltipStyle = { ...tooltipStyle, top: '50%', left: '50%', transform: 'translate(-50%, -50%)' };
  }

  return (
    <>
      {/* Overlay */}
      <div className="fixed inset-0 z-50 bg-black/40" onClick={finish} />

      {/* Spotlight cutout */}
      {targetRect && (
        <div
          className="fixed z-50 rounded-lg ring-4 ring-primary/50 shadow-2xl pointer-events-none"
          style={{
            top: targetRect.top - 4,
            left: targetRect.left - 4,
            width: targetRect.width + 8,
            height: targetRect.height + 8,
          }}
        />
      )}

      {/* Tooltip */}
      <div
        style={tooltipStyle}
        className="w-[340px] max-w-[calc(100vw-32px)] rounded-xl bg-card border border-border shadow-2xl p-5"
      >
        <div className="flex items-start justify-between mb-3">
          <h3 className="text-sm font-semibold text-foreground">{currentStep.title}</h3>
          <button
            onClick={finish}
            className="text-muted-foreground hover:text-foreground -mt-1 -mr-1 p-1"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="text-sm text-muted-foreground leading-relaxed mb-4">{currentStep.content}</p>
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">
            {step + 1} of {TOUR_STEPS.length}
          </span>
          <div className="flex gap-2">
            {step > 0 && (
              <button
                onClick={prev}
                className="flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-accent transition-colors"
              >
                <ChevronLeft className="h-3 w-3" /> Back
              </button>
            )}
            <button
              onClick={next}
              className="flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              {step === TOUR_STEPS.length - 1 ? 'Finish' : 'Next'}{' '}
              <ChevronRight className="h-3 w-3" />
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
