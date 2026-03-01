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
