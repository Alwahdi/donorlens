import { env } from '../env.js';

let sentryModule: typeof import('@sentry/node') | null = null;

export async function initSentry(): Promise<void> {
  if (!env.SENTRY_DSN) return;

  try {
    sentryModule = await import('@sentry/node');
    sentryModule.init({
      dsn: env.SENTRY_DSN,
      environment: env.NODE_ENV,
      release: env.APP_VERSION || 'unknown',
      sampleRate: env.NODE_ENV === 'production' ? 1.0 : 0.1,
      tracesSampleRate: env.NODE_ENV === 'production' ? 0.2 : 1.0,
      beforeSend(event) {
        // Strip PII from error events
        if (event.request?.headers) {
          delete event.request.headers['authorization'];
          delete event.request.headers['cookie'];
          delete event.request.headers['x-csrf-token'];
          delete event.request.headers['x-api-key'];
        }
        // Strip sensitive data from request body
        if (event.request?.data && typeof event.request.data === 'string') {
          event.request.data = event.request.data
            .replace(/"password"\s*:\s*"(?:[^"\\]|\\.)*"/gi, '"password":"[REDACTED]"')
            .replace(
              /"(secret|token|apiKey|api_key|credit_card|ssn)"\s*:\s*"(?:[^"\\]|\\.)*"/gi,
              '"$1":"[REDACTED]"'
            );
        }
        // Strip emails from URL query strings
        if (event.request?.url) {
          event.request.url = event.request.url.replace(
            /([?&](?:email|user|login)=)[^&]+/gi,
            '$1[REDACTED]'
          );
        }
        // Strip connection strings from error messages
        const redactConnStrings = (str: string) =>
          str
            .replace(/postgresql?:\/\/[^@\s]+@/gi, 'postgresql://[REDACTED]@')
            .replace(/redis:\/\/[^@\s]*@/gi, 'redis://[REDACTED]@');
        if (event.message) {
          event.message = redactConnStrings(event.message);
        }
        // Scrub breadcrumbs
        if (event.breadcrumbs) {
          for (const crumb of event.breadcrumbs) {
            if (crumb.message) {
              crumb.message = redactConnStrings(crumb.message);
            }
            if (crumb.data) {
              delete crumb.data['authorization'];
              delete crumb.data['cookie'];
              if (typeof crumb.data['url'] === 'string') {
                crumb.data['url'] = redactConnStrings(crumb.data['url']);
              }
            }
          }
        }
        // Scrub extra and contexts
        if (event.extra) {
          for (const key of Object.keys(event.extra)) {
            if (/password|secret|token|api.?key|dsn/i.test(key)) {
              event.extra[key] = '[REDACTED]';
            }
          }
        }
        if (event.contexts) {
          for (const ctxKey of Object.keys(event.contexts)) {
            const ctx = event.contexts[ctxKey];
            if (ctx && typeof ctx === 'object') {
              for (const key of Object.keys(ctx)) {
                if (/password|secret|token|api.?key|dsn/i.test(key)) {
                  (ctx as Record<string, unknown>)[key] = '[REDACTED]';
                }
              }
            }
          }
        }
        return event;
      },
    });
  } catch {
    // Sentry package not available or init failed — continue without it
  }
}

export const Sentry = {
  captureException: (err: unknown) => {
    sentryModule?.captureException(err);
  },
  captureMessage: (msg: string) => {
    sentryModule?.captureMessage(msg);
  },
  withScope: (cb: (scope: any) => void) => {
    if (sentryModule) {
      sentryModule.withScope(cb);
    }
  },
};
