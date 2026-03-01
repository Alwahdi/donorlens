/**
 * Authentication Types
 */

import type { Organization } from './database.js';
import type { OrganizationRole } from '../constants/index.js';

export interface AuthUser {
  id: string;
  email: string;
  name: string | null;
  email_verified: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  organizationName: string;
}

export interface AuthResponse {
  user: AuthUser;
  organization: Organization | null;
  role: OrganizationRole | null;
}
