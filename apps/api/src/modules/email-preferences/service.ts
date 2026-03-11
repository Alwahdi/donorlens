import crypto from 'node:crypto';
import * as repo from './repository.js';
import type { EmailSuppression, EmailPreference, PreferenceTokenPayload } from './types.js';
import { logger } from '../../infrastructure/observability/index.js';

const TOKEN_SECRET = process.env.JWT_SECRET || 'default-dev-secret';
const TOKEN_EXPIRY_SECONDS = 30 * 24 * 60 * 60; // 30 days

function rowToSuppression(row: any): EmailSuppression {
  return {
    id: row.id,
    organizationId: row.organizationId ?? row.organization_id,
    email: row.email,
    reason: row.reason,
    source: row.source,
    createdAt: row.createdAt ?? row.created_at,
  };
}

function rowToPreference(row: any): EmailPreference {
  return {
    id: row.id,
    organizationId: row.organizationId ?? row.organization_id,
    email: row.email,
    donationReceipts: row.donationReceipts ?? row.donation_receipts ?? true,
    campaignUpdates: row.campaignUpdates ?? row.campaign_updates ?? true,
    eventInvites: row.eventInvites ?? row.event_invites ?? true,
    newsletters: row.newsletters ?? true,
    frequency: row.frequency ?? 'immediate',
    updatedAt: row.updatedAt ?? row.updated_at,
  };
}

export async function isEmailSuppressed(orgId: string, email: string): Promise<boolean> {
  const row = await repo.findSuppression(orgId, email);
  return !!row;
}

export async function suppressEmail(
  orgId: string,
  email: string,
  reason: string,
  source: string | null
): Promise<EmailSuppression> {
  const row = await repo.upsertSuppression(orgId, email, reason, source);
  logger.info({ orgId, email, reason, source }, 'Email suppressed');
  return rowToSuppression(row);
}

export async function listSuppressions(orgId: string): Promise<EmailSuppression[]> {
  const rows = await repo.listSuppressions(orgId);
  return rows.map(rowToSuppression);
}

export async function removeSuppression(orgId: string, email: string): Promise<boolean> {
  const deleted = await repo.deleteSuppression(orgId, email);
  if (deleted) {
    logger.info({ orgId, email }, 'Email suppression removed');
  }
  return deleted;
}

export async function getPreferences(orgId: string, email: string): Promise<EmailPreference> {
  const row = await repo.findPreferences(orgId, email);
  if (row) return rowToPreference(row);

  const created = await repo.upsertPreferences(orgId, email, {});
  return rowToPreference(created);
}

export async function updatePreferences(
  orgId: string,
  email: string,
  prefs: {
    donationReceipts?: boolean;
    campaignUpdates?: boolean;
    eventInvites?: boolean;
    newsletters?: boolean;
    frequency?: string;
  }
): Promise<EmailPreference> {
  const row = await repo.upsertPreferences(orgId, email, prefs);
  return rowToPreference(row);
}

function base64UrlEncode(data: Buffer): string {
  return data.toString('base64url');
}

function base64UrlDecode(str: string): Buffer {
  return Buffer.from(str, 'base64url');
}

export function generatePreferenceToken(orgId: string, email: string): string {
  const header = base64UrlEncode(Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })));
  const now = Math.floor(Date.now() / 1000);
  const payload: PreferenceTokenPayload = {
    orgId,
    email: email.toLowerCase(),
    iat: now,
    exp: now + TOKEN_EXPIRY_SECONDS,
  };
  const payloadEncoded = base64UrlEncode(Buffer.from(JSON.stringify(payload)));
  const signature = crypto
    .createHmac('sha256', TOKEN_SECRET)
    .update(`${header}.${payloadEncoded}`)
    .digest();
  return `${header}.${payloadEncoded}.${base64UrlEncode(signature)}`;
}

export function verifyPreferenceToken(token: string): PreferenceTokenPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;

    const [header, payloadEncoded, signatureEncoded] = parts;
    const expectedSig = crypto
      .createHmac('sha256', TOKEN_SECRET)
      .update(`${header}.${payloadEncoded}`)
      .digest();

    const actualSig = base64UrlDecode(signatureEncoded!);
    if (!crypto.timingSafeEqual(expectedSig, actualSig)) return null;

    const payload: PreferenceTokenPayload = JSON.parse(
      base64UrlDecode(payloadEncoded!).toString('utf-8')
    );

    if (payload.exp < Math.floor(Date.now() / 1000)) return null;

    return payload;
  } catch {
    return null;
  }
}
