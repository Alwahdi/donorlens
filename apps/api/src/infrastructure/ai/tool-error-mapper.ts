/**
 * Maps internal tool errors to user-friendly messages.
 * The mapped message is sent back to the LLM as the tool result,
 * so it can explain the error to the user naturally.
 */

export interface MappedToolError {
  userMessage: string;
  errorCode: string;
  retryable: boolean;
}

const ERROR_PATTERNS: Array<{
  pattern: RegExp;
  code: string;
  message: string | ((match: RegExpMatchArray, toolName: string) => string);
  retryable: boolean;
}> = [
  {
    pattern: /permission denied|forbidden|unauthorized|not allowed/i,
    code: 'PERMISSION_DENIED',
    message: (_, tool) =>
      `You don't have permission to perform this action (${formatToolName(tool)}). Please check your role and permissions.`,
    retryable: false,
  },
  {
    pattern: /not found|does not exist|no (?:contact|donor|campaign|event|donation)/i,
    code: 'NOT_FOUND',
    message: (_, tool) =>
      `I couldn't find the ${entityFromTool(tool)} you're looking for. It may have been deleted or the ID is incorrect.`,
    retryable: false,
  },
  {
    pattern: /validation|invalid|required field|must be|expected/i,
    code: 'VALIDATION_ERROR',
    message: (match) =>
      `The data I tried to send was invalid: ${extractValidationDetail(match[0])}. Let me try with corrected data.`,
    retryable: false,
  },
  {
    pattern: /duplicate|already exists|unique constraint/i,
    code: 'DUPLICATE',
    message: (_, tool) =>
      `A ${entityFromTool(tool)} with that information already exists. Would you like me to find and update it instead?`,
    retryable: false,
  },
  {
    pattern: /timeout|timed out/i,
    code: 'TIMEOUT',
    message:
      "The operation took too long and timed out. This is usually temporary — I can try again if you'd like.",
    retryable: true,
  },
  {
    pattern: /rate limit|too many requests|429/i,
    code: 'RATE_LIMITED',
    message: "I'm making requests too quickly. I'll wait a moment before trying again.",
    retryable: true,
  },
  {
    pattern: /connection|ECONNRESET|ECONNREFUSED|503|502/i,
    code: 'SERVICE_UNAVAILABLE',
    message: 'A service I depend on is temporarily unavailable. This should resolve shortly.',
    retryable: true,
  },
  {
    pattern: /no email|email.*required|missing.*email/i,
    code: 'MISSING_EMAIL',
    message:
      "This donor doesn't have an email address on file. You'll need to add their email first before I can send them anything.",
    retryable: false,
  },
];

function formatToolName(toolName: string): string {
  return toolName.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function entityFromTool(toolName: string): string {
  if (toolName.includes('contact') || toolName.includes('donor')) return 'donor';
  if (toolName.includes('campaign')) return 'campaign';
  if (toolName.includes('event')) return 'event';
  if (toolName.includes('donation')) return 'donation';
  if (toolName.includes('email') || toolName.includes('communication')) return 'email';
  if (toolName.includes('task')) return 'task';
  if (toolName.includes('segment')) return 'segment';
  return 'record';
}

function extractValidationDetail(message: string): string {
  const clean = message.split('\n')[0]?.substring(0, 150) ?? 'invalid input';
  return clean.replace(/^\w*Error:\s*/i, '');
}

export function mapToolError(toolName: string, error: unknown): MappedToolError {
  const message = error instanceof Error ? error.message : String(error);

  for (const { pattern, code, message: msgTemplate, retryable } of ERROR_PATTERNS) {
    const match = message.match(pattern);
    if (match) {
      const userMessage =
        typeof msgTemplate === 'function' ? msgTemplate(match, toolName) : msgTemplate;
      return { userMessage, errorCode: code, retryable };
    }
  }

  return {
    userMessage: `I encountered an unexpected error while trying to ${formatToolName(toolName).toLowerCase()}. Please try again or rephrase your request.`,
    errorCode: 'UNKNOWN',
    retryable: true,
  };
}
