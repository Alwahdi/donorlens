/**
 * Onboarding Wizard Page
 *
 * Multi-step org setup form. Accessible only to authenticated users
 * who have not yet completed onboarding.
 */

import { OrgOnboardingWizard } from '@/components/onboarding/OrgOnboardingWizard';

export default function OnboardingPage() {
  return <OrgOnboardingWizard />;
}
