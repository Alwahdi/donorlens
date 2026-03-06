import { promises as dns } from 'dns';
import { logger as rootLogger } from '../observability/logger.js';

const logger = rootLogger.child({ module: 'email-validation' });

const DISPOSABLE_DOMAINS = new Set([
  'mailinator.com', 'guerrillamail.com', 'tempmail.com', 'throwaway.email',
  'yopmail.com', 'sharklasers.com', 'guerrillamailblock.com', 'grr.la',
  'dispostable.com', 'trashmail.com', 'fakeinbox.com', 'tempail.com',
  'maildrop.cc', 'mailnesia.com', 'tempr.email', 'discard.email',
  'mailcatch.com', 'temp-mail.org', 'getnada.com', 'mohmal.com',
  'burnermail.io', 'minutemail.com', 'emailondeck.com', 'mytemp.email',
  'tmpmail.org', 'tmpmail.net', 'tempmailaddress.com', '10minutemail.com',
  'guerrillamail.info', 'guerrillamail.net', 'guerrillamail.de',
]);

const MX_CACHE = new Map<string, { valid: boolean; expiresAt: number }>();
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_CACHE_SIZE = 5000;

export interface EmailValidationResult {
  valid: boolean;
  reason?: 'invalid_format' | 'disposable_domain' | 'no_mx_records' | 'dns_error';
}

function isValidEmailFormat(email: string): boolean {
  // Stricter than z.string().email() — rejects quoted locals, IP literals, etc.
  const re = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}$/;
  return re.test(email) && email.length <= 254;
}

function extractDomain(email: string): string {
  return email.split('@')[1]!.toLowerCase();
}

async function hasMxRecords(domain: string): Promise<boolean> {
  const now = Date.now();
  const cached = MX_CACHE.get(domain);
  if (cached && cached.expiresAt > now) {
    return cached.valid;
  }

  try {
    const records = await dns.resolveMx(domain);
    const valid = records.length > 0;

    // Evict oldest if cache is full
    if (MX_CACHE.size >= MAX_CACHE_SIZE) {
      const firstKey = MX_CACHE.keys().next().value;
      if (firstKey) MX_CACHE.delete(firstKey);
    }

    MX_CACHE.set(domain, { valid, expiresAt: now + CACHE_TTL_MS });
    return valid;
  } catch (err: any) {
    // ENOTFOUND / ENODATA = domain doesn't exist or has no MX
    if (err.code === 'ENOTFOUND' || err.code === 'ENODATA') {
      MX_CACHE.set(domain, { valid: false, expiresAt: now + CACHE_TTL_MS });
      return false;
    }
    // ETIMEOUT, ESERVFAIL = DNS temporarily unavailable — allow through
    logger.warn({ domain, code: err.code }, 'DNS MX lookup failed, allowing email');
    return true;
  }
}

/**
 * Validate an email address:
 * 1. Format check (strict regex)
 * 2. Disposable domain blocklist
 * 3. DNS MX record lookup (cached)
 */
export async function validateEmail(email: string): Promise<EmailValidationResult> {
  if (!isValidEmailFormat(email)) {
    return { valid: false, reason: 'invalid_format' };
  }

  const domain = extractDomain(email);

  if (DISPOSABLE_DOMAINS.has(domain)) {
    return { valid: false, reason: 'disposable_domain' };
  }

  const hasMx = await hasMxRecords(domain);
  if (!hasMx) {
    return { valid: false, reason: 'no_mx_records' };
  }

  return { valid: true };
}

/**
 * Human-readable error message for email validation failures
 */
export function emailValidationMessage(reason: EmailValidationResult['reason']): string {
  switch (reason) {
    case 'invalid_format':
      return 'Please enter a valid email address.';
    case 'disposable_domain':
      return 'Disposable email addresses are not allowed. Please use a permanent email.';
    case 'no_mx_records':
      return 'This email domain does not appear to accept email. Please check for typos.';
    case 'dns_error':
      return 'Unable to verify this email domain. Please try again.';
    default:
      return 'Invalid email address.';
  }
}
