export { formatCurrency, formatDate, formatDateTime } from '@dl/shared';

export function formatRelativeDate(iso?: string): string {
  if (!iso) return '—';
  try {
    const { formatDistanceToNow } = require('date-fns');
    return formatDistanceToNow(new Date(iso), { addSuffix: true });
  } catch (err) {
    console.warn('formatRelativeDate failed:', err);
    return iso;
  }
}

export function formatShortDate(iso?: string): string {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(
      new Date(iso)
    );
  } catch (err) {
    console.warn('formatShortDate failed:', err);
    return iso;
  }
}
