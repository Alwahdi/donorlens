export type SSOProviderType = 'saml' | 'oidc';
export type SSOProvider = 'oidc' | 'okta' | 'azure_ad' | 'google' | 'saml_generic';

export interface SSOConfig {
  id: string;
  organizationId: string;
  provider: SSOProvider;
  providerType: SSOProviderType;
  displayName: string | null;
  clientId: string;
  clientSecret: string;
  issuerUrl: string;
  authorizationUrl: string | null;
  tokenUrl: string | null;
  userinfoUrl: string | null;
  redirectUri: string;
  scopes: string;
  metadataUrl: string | null;
  entityId: string | null;
  acsUrl: string | null;
  certificate: string | null;
  autoProvision: boolean;
  allowJitProvisioning: boolean;
  defaultRole: string;
  enabled: boolean;
  loginUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SSOConfigInput {
  provider: SSOProvider;
  providerType: SSOProviderType;
  displayName?: string;
  clientId: string;
  clientSecret: string;
  issuerUrl: string;
  authorizationUrl?: string;
  tokenUrl?: string;
  userinfoUrl?: string;
  redirectUri: string;
  scopes?: string;
  metadataUrl?: string;
  entityId?: string;
  acsUrl?: string;
  certificate?: string;
  autoProvision?: boolean;
  allowJitProvisioning?: boolean;
  defaultRole?: string;
  enabled?: boolean;
}

export interface SSOTestResult {
  success: boolean;
  message: string;
  details?: Record<string, any>;
}
