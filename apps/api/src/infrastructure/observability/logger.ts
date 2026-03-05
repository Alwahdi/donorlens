import pino, { type Logger, type LoggerOptions, type Level } from 'pino';

// =============================================================================
// Types
// =============================================================================

export type LogLevel = Level;

export interface LogContext {
  correlationId?: string;
  userId?: string;
  organizationId?: string;
  service?: string;
  operation?: string;
  [key: string]: unknown;
}

export type AppLogger = Logger;

// =============================================================================
// Logger Configuration
// =============================================================================

function getLogLevelFromEnv(): string {
  const level = process.env.LOG_LEVEL?.toLowerCase();
  const validLevels = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'];
  if (level && validLevels.includes(level)) {
    return level;
  }
  return 'info';
}

function shouldPrettyPrint(): boolean {
  const logPretty = process.env.LOG_PRETTY?.toLowerCase();
  const isDev = process.env.NODE_ENV === 'development';
  return logPretty === 'true' || logPretty === '1' || logPretty === 'yes' || isDev;
}

function buildLoggerOptions(): LoggerOptions {
  const isPretty = shouldPrettyPrint();

  const options: LoggerOptions = {
    level: getLogLevelFromEnv(),
    timestamp: pino.stdTimeFunctions.isoTime,
    formatters: {
      level: (label) => ({ level: label }),
      bindings: (bindings) => ({
        pid: bindings.pid,
        host: bindings.hostname,
      }),
    },
    redact: {
      paths: [
        'password',
        'token',
        'secret',
        'authorization',
        'cookie',
        'apiKey',
        'api_key',
        'apikey',
        'creditCard',
        'credit_card',
        'ssn',
        'req.headers.authorization',
        'req.headers.cookie',
        'res.headers["set-cookie"]',
      ],
      censor: '[REDACTED]',
    },
    base: {
      app: 'donorlens',
      version: process.env.APP_VERSION || '0.0.1',
      env: process.env.NODE_ENV || 'development',
    },
  };

  if (isPretty) {
    options.transport = {
      target: 'pino-pretty',
      options: {
        colorize: true,
        translateTime: 'SYS:standard',
        ignore: 'pid,hostname',
        messageFormat: '{msg}',
        errorLikeObjectKeys: ['err', 'error'],
      },
    };
  }

  return options;
}

// =============================================================================
// Logger Instance
// =============================================================================

let _logger: AppLogger | null = null;

export function getLogger(): AppLogger {
  if (_logger === null) {
    _logger = pino(buildLoggerOptions());
  }
  return _logger;
}

export function createLogger(context: LogContext): AppLogger {
  return getLogger().child(context);
}

export function createServiceLogger(service: string): AppLogger {
  return createLogger({ service });
}

// =============================================================================
// Convenience Exports
// =============================================================================

export const logger = {
  get instance(): AppLogger {
    return getLogger();
  },

  trace(msgOrObj: string | LogContext, msgOrContext?: string | LogContext): void {
    if (typeof msgOrObj === 'object') {
      getLogger().trace(msgOrObj, msgOrContext as string);
    } else {
      getLogger().trace(msgOrContext as LogContext, msgOrObj);
    }
  },

  debug(msgOrObj: string | LogContext, msgOrContext?: string | LogContext): void {
    if (typeof msgOrObj === 'object') {
      getLogger().debug(msgOrObj, msgOrContext as string);
    } else {
      getLogger().debug(msgOrContext as LogContext, msgOrObj);
    }
  },

  info(msgOrObj: string | LogContext, msgOrContext?: string | LogContext): void {
    if (typeof msgOrObj === 'object') {
      getLogger().info(msgOrObj, msgOrContext as string);
    } else {
      getLogger().info(msgOrContext as LogContext, msgOrObj);
    }
  },

  warn(msgOrObj: string | LogContext, msgOrContext?: string | LogContext): void {
    if (typeof msgOrObj === 'object') {
      getLogger().warn(msgOrObj, msgOrContext as string);
    } else {
      getLogger().warn(msgOrContext as LogContext, msgOrObj);
    }
  },

  error(msg: any, errorOrContext?: Error | unknown | LogContext, context?: LogContext): void {
    if (errorOrContext instanceof Error) {
      getLogger().error({ ...context, err: errorOrContext }, msg as string);
    } else if (errorOrContext) {
      getLogger().error({ ...context, error: errorOrContext }, msg as string);
    } else {
      getLogger().error(context as LogContext, msg as string);
    }
  },

  fatal(msg: any, errorOrContext?: Error | unknown | LogContext, context?: LogContext): void {
    if (errorOrContext instanceof Error) {
      getLogger().fatal({ ...context, err: errorOrContext }, msg as string);
    } else if (errorOrContext) {
      getLogger().fatal({ ...context, error: errorOrContext }, msg as string);
    } else {
      getLogger().fatal(context as LogContext, msg as string);
    }
  },

  child(bindings: Record<string, unknown>) {
    return getLogger().child(bindings);
  },
};

// =============================================================================
// Utility Functions
// =============================================================================

export async function flushLogs(): Promise<void> {
  return new Promise((resolve) => {
    const log = getLogger();
    if ('flush' in log && typeof log.flush === 'function') {
      log.flush();
    }
    setTimeout(resolve, 100);
  });
}

export function setLogLevel(level: LogLevel): void {
  getLogger().level = level;
}

export function getLogLevel(): LogLevel {
  return getLogger().level as LogLevel;
}
