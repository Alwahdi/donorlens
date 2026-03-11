export interface ActiveSession {
  id: string;
  userId: string;
  organizationId: string;
  deviceType: 'desktop' | 'mobile' | 'tablet' | null;
  browser: string | null;
  os: string | null;
  ipAddress: string | null;
  country: string | null;
  city: string | null;
  lastActiveAt: string;
  createdAt: string;
  expiresAt: string;
}

export interface ActiveSessionRecord {
  id: string;
  user_id: string;
  organization_id: string;
  device_type: string | null;
  browser: string | null;
  os: string | null;
  ip_address: string | null;
  country: string | null;
  city: string | null;
  last_active_at: string;
  created_at: string;
  expires_at: string;
}

export function mapActiveSession(r: ActiveSessionRecord & Record<string, any>): ActiveSession {
  return {
    id: r.id,
    userId: r.userId ?? r.user_id,
    organizationId: r.organizationId ?? r.organization_id,
    deviceType: r.deviceType ?? r.device_type ?? null,
    browser: r.browser ?? null,
    os: r.os ?? null,
    ipAddress: r.ipAddress ?? r.ip_address ?? null,
    country: r.country ?? null,
    city: r.city ?? null,
    lastActiveAt: r.lastActiveAt ?? r.last_active_at,
    createdAt: r.createdAt ?? r.created_at,
    expiresAt: r.expiresAt ?? r.expires_at,
  };
}
