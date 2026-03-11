'use client';

import { useState, useCallback } from 'react';
import { useTour } from './TourProvider';
import { TourSpotlight } from './TourSpotlight';
import { TourTooltip } from './TourTooltip';
import { DonixNarrator } from './DonixNarrator';
import { TourChecklist } from './TourChecklist';

export function TourEngine() {
  const { active, steps, stepIndex, recommendation, nextStep, prevStep, skipStep, dismissTour } =
    useTour();

  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);

  const currentStep = steps[stepIndex];

  const handleRectChange = useCallback((rect: DOMRect | null) => {
    setTargetRect(rect);
  }, []);

  // Build AI contextual content for current step
  const aiContent =
    currentStep?.aiContextKey && recommendation
      ? buildAIContent(currentStep.aiContextKey, recommendation)
      : null;

  return (
    <>
      {/* Tour overlay + spotlight + tooltip when active */}
      {active && currentStep && (
        <>
          <TourSpotlight
            target={currentStep.target}
            active={active}
            onRectChange={handleRectChange}
            onClick={dismissTour}
          />
          <TourTooltip
            step={currentStep}
            stepIndex={stepIndex}
            totalSteps={steps.length}
            targetRect={targetRect}
            aiContent={aiContent}
            onNext={nextStep}
            onPrev={prevStep}
            onSkip={skipStep}
            onDismiss={dismissTour}
          />
        </>
      )}

      {/* AI narrator (greeting on tour start) */}
      <DonixNarrator />

      {/* Persistent setup checklist */}
      <TourChecklist />
    </>
  );
}

function buildAIContent(
  key: string,
  recommendation: { reasoning: string; suggestedActions: string[] }
): string | null {
  // Extract contextual info from the AI recommendation reasoning
  const r = recommendation?.reasoning ?? '';
  const match = {
    dashboard_summary: () => {
      if (r.includes('0 donors'))
        return 'Your dashboard is ready — import donors to see your metrics come alive.';
      const donorMatch = r.match(/(\d+) donors/);
      if (donorMatch)
        return `Your dashboard is tracking ${donorMatch[1]} donors across your organization.`;
      return null;
    },
    donor_count: () => {
      const donorMatch = r.match(/(\d+) donors/);
      if (donorMatch && Number(donorMatch[1]) > 0)
        return `You have ${donorMatch[1]} donors. Use segments and predictive scoring to maximize engagement.`;
      return 'Start by importing your existing donors — CSV, Excel, or connect directly to your current CRM.';
    },
    donation_status: () => {
      if (r.includes('Stripe connected'))
        return 'Stripe is connected and ready to process donations. You can accept one-time and recurring gifts.';
      return 'Connect Stripe to start accepting online donations. It takes less than 5 minutes.';
    },
    campaign_count: () => {
      const match = r.match(/(\d+) campaigns/);
      if (match && Number(match[1]) > 0)
        return `You have ${match[1]} campaigns running. Track performance in real-time.`;
      return 'Create your first campaign to start tracking fundraising progress with goal meters and donor attribution.';
    },
  };

  const fn = match[key as keyof typeof match];
  return fn ? fn() : null;
}
