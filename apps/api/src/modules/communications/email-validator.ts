export interface EmailValidationIssue {
  severity: 'error' | 'warning' | 'info';
  code: string;
  message: string;
}

export interface EmailValidationResult {
  score: number;
  issues: EmailValidationIssue[];
}

export function validateEmailContent(
  html: string,
  options?: { subject?: string; textContent?: string; previewText?: string }
): EmailValidationResult {
  const issues: EmailValidationIssue[] = [];

  // Error: Empty content
  if (!html || html.trim().length === 0) {
    issues.push({
      severity: 'error',
      code: 'EMPTY_CONTENT',
      message: 'Email HTML content is empty',
    });
  }

  // Error: Missing unsubscribe link
  if (html && !/href\s*=\s*["'][^"']*unsubscribe[^"']*["']/i.test(html)) {
    issues.push({
      severity: 'error',
      code: 'MISSING_UNSUBSCRIBE',
      message: 'Email must contain an unsubscribe link (CAN-SPAM / GDPR requirement)',
    });
  }

  // Warning: No text content
  if (!options?.textContent || options.textContent.trim().length === 0) {
    issues.push({
      severity: 'warning',
      code: 'NO_TEXT_CONTENT',
      message: 'No plain-text version provided — some email clients only display text',
    });
  }

  // Warning: Subject line checks
  const subject = options?.subject;
  if (subject) {
    if (subject.length > 60) {
      issues.push({
        severity: 'warning',
        code: 'SUBJECT_TOO_LONG',
        message: `Subject line is ${subject.length} characters — keep under 60 for best deliverability`,
      });
    }
    if (subject.length < 10) {
      issues.push({
        severity: 'warning',
        code: 'SUBJECT_TOO_SHORT',
        message: 'Subject line is very short — may appear incomplete to recipients',
      });
    }
    if (subject === subject.toUpperCase() && /[A-Z]/.test(subject)) {
      issues.push({
        severity: 'warning',
        code: 'SUBJECT_ALL_CAPS',
        message: 'All-caps subject line triggers spam filters and reduces open rates',
      });
    }
  }

  // Warning: Excessive image-to-text ratio
  if (html) {
    const imgCount = (html.match(/<img\b/gi) || []).length;
    const textOnly = html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    if (imgCount > 0 && textOnly.length < imgCount * 100) {
      issues.push({
        severity: 'warning',
        code: 'HIGH_IMAGE_RATIO',
        message: `${imgCount} image(s) with very little text — may trigger spam filters`,
      });
    }
  }

  // Info: No preview text
  if (!options?.previewText || options.previewText.trim().length === 0) {
    issues.push({
      severity: 'info',
      code: 'NO_PREVIEW_TEXT',
      message: 'No preview text set — email clients will auto-generate from body content',
    });
  }

  // Info: Missing alt text on images
  if (html) {
    const imgsWithoutAlt = html.match(/<img(?![^>]*\balt\s*=\s*["'][^"']+["'])[^>]*>/gi);
    if (imgsWithoutAlt && imgsWithoutAlt.length > 0) {
      issues.push({
        severity: 'info',
        code: 'MISSING_ALT_TEXT',
        message: `${imgsWithoutAlt.length} image(s) missing alt text — impacts accessibility and display when images are blocked`,
      });
    }
  }

  // Calculate score
  let score = 100;
  for (const issue of issues) {
    if (issue.severity === 'error') score -= 20;
    else if (issue.severity === 'warning') score -= 10;
    else if (issue.severity === 'info') score -= 5;
  }
  score = Math.max(0, score);

  return { score, issues };
}
