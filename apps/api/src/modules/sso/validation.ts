import { z } from 'zod';

export const ssoConfigSchema = z.object({
  provider: z.enum(['oidc', 'okta', 'azure_ad', 'google', 'saml_generic']),
  providerType: z.enum(['saml', 'oidc']),
  displayName: z.string().max(255).optional(),
  clientId: z.string().min(1).max(500),
  clientSecret: z.string().min(1).max(2000),
  issuerUrl: z.string().url(),
  authorizationUrl: z.string().url().optional(),
  tokenUrl: z.string().url().optional(),
  userinfoUrl: z.string().url().optional(),
  redirectUri: z.string().url(),
  scopes: z.string().max(500).optional(),
  metadataUrl: z.string().url().optional(),
  entityId: z.string().max(500).optional(),
  acsUrl: z.string().url().optional(),
  certificate: z.string().max(10000).optional(),
  autoProvision: z.boolean().optional(),
  allowJitProvisioning: z.boolean().optional(),
  defaultRole: z.enum(['member', 'viewer']).optional(),
  enabled: z.boolean().optional(),
});

export const updateSsoConfigSchema = ssoConfigSchema.partial().extend({
  providerType: z.enum(['saml', 'oidc']).optional(),
});

export type SSOConfigSchemaInput = z.infer<typeof ssoConfigSchema>;
