import type { Page } from '@playwright/test';

const API_ORIGIN = process.env.PLAYWRIGHT_API_URL ?? 'http://localhost:4000';

export interface MockUserOptions {
  id?: string;
  email?: string;
  name?: string;
  role?: string;
  organizationId?: string;
  onboardingCompleted?: boolean;
  verificationStatus?: 'unverified' | 'pending' | 'verified' | 'rejected' | 'suspended';
  canCollectPayments?: boolean;
}

export interface MockOrganizationOptions {
  id?: string;
  name?: string;
  slug?: string;
}

export async function mockUnauthenticated(page: Page): Promise<void> {
  await page.route(`${API_ORIGIN}/api/auth/me`, (route) => {
    route.fulfill({
      status: 401,
      contentType: 'application/json',
      body: JSON.stringify({ message: 'Unauthorized' }),
    });
  });
}

export async function mockAuthenticated(
  page: Page,
  overrides: MockUserOptions = {}
): Promise<void> {
  const user = {
    id: overrides.id ?? 'test-user-id',
    email: overrides.email ?? 'test@example.com',
    name: overrides.name ?? 'Test User',
    role: overrides.role ?? 'admin',
    organizationId: overrides.organizationId ?? 'test-org-id',
    onboardingCompleted: overrides.onboardingCompleted ?? true,
    verificationStatus: overrides.verificationStatus ?? 'verified',
    canCollectPayments: overrides.canCollectPayments ?? true,
  };

  await page.route(`${API_ORIGIN}/api/auth/me`, (route) => {
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: user }),
    });
  });
}

export async function mockOrganization(
  page: Page,
  overrides: MockOrganizationOptions = {}
): Promise<void> {
  const org = {
    id: overrides.id ?? 'test-org-id',
    name: overrides.name ?? 'Test Nonprofit',
    slug: overrides.slug ?? 'test-nonprofit',
  };

  await page.route(`${API_ORIGIN}/api/organizations/*`, (route) => {
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: org }),
    });
  });
}
